"use client";

/**
 * House fold of upstream `components/upload-zone.tsx` (repo pin `ed19717`,
 * ~1.9k lines). The upstream tus multipart transport, directory traversal
 * queue and per-file retry machinery sever to the MOCK-008 upload engine:
 * file/directory pickers (registered through the upload-progress context so
 * the Add dropdown can trigger them), drag-and-drop acceptance over the
 * supported MIME prefixes, ticked batch progress via the traversal callbacks
 * the upstream UploadZone received, and real commits — documents-store
 * `uploadDocument` (+ dataroom folder creation from `webkitRelativePath`)
 * then datarooms-store `addDocumentToDataroom` when `dataroomId` is set.
 * The verbatim drop-surface DOM and the `folderPathName`-aware targeting are
 * preserved.
 */

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";
import { SUPPORTED_DOCUMENT_MIME_PREFIXES } from "@/lib/constants";

import { useUploadProgress } from "@/components/features/documents/upload-progress";
import { useMockDocuments } from "@/mocks/hooks/use-mock-documents";
import { useMockDatarooms } from "@/mocks/hooks/use-mock-datarooms";
import { useTeamContext } from "@/mocks/providers/team-provider";
import { runMockUpload } from "@/mocks/api/upload-engine";

interface UploadFileOutcome {
  fileName: string;
  documentId: string;
  dataroomDocumentId: string;
  topLevelDataroomFolderId?: string;
  folder?: { dataroomFolderId: string; name: string };
}

interface UploadZoneProps {
  folderPathName?: string;
  onTraversalStart?: (preliminaryItems?: { name: string; isFolder: boolean }[]) => void;
  onUploadBatchStart?: (totalEntries: number) => void;
  onUploadBatchUpdate?: (completed: number, failed: number) => void;
  onUploadRejected?: (rejected: { file: File; reason: string }[]) => void;
  onUploadAborted?: () => void;
  onUploadSuccess?: (
    files: UploadFileOutcome[],
    folders?: { dataroomFolderId: string; name: string }[],
  ) => void;
  setRejectedFiles?: React.Dispatch<React.SetStateAction<{ file: File; reason: string }[]>>;
  cancelledItemIdsRef?: React.RefObject<Set<string>>;
  dataroomId?: string;
  dataroomName?: string;
  disabled?: boolean;
  children: ReactNode;
  className?: string;
}

const isSupportedMime = (file: File): boolean =>
  SUPPORTED_DOCUMENT_MIME_PREFIXES.some((prefix) => file.type.startsWith(prefix)) ||
  file.name.toLowerCase().endsWith(".pdf") ||
  file.name.toLowerCase().endsWith(".docx") ||
  file.name.toLowerCase().endsWith(".pptx") ||
  file.name.toLowerCase().endsWith(".xlsx");

export default function UploadZone({
  folderPathName,
  onTraversalStart,
  onUploadBatchStart,
  onUploadBatchUpdate,
  onUploadRejected,
  onUploadAborted,
  onUploadSuccess,
  setRejectedFiles,
  cancelledItemIdsRef,
  dataroomId,
  dataroomName,
  disabled = false,
  children,
  className,
}: UploadZoneProps) {
  const { registerUploadTriggers } = useUploadProgress();
  const teamInfo = useTeamContext();
  const { uploadDocument, createFolder } = useMockDocuments();
  const { addDocumentToDataroom, createDataroomFolder, dataroomFolders } = useMockDatarooms();

  const [isDragging, setIsDragging] = useState(false);
  const filesInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const dragDepth = useRef(0);

  const teamId = teamInfo.currentTeam?.id;

  /** Uploads the selected file list, minting dataroom folders from relative paths. */
  const processFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList).filter((file) => !file.name.startsWith("."));
      const rejected: { file: File; reason: string }[] = [];
      const accepted = files.filter((file) => {
        if (isSupportedMime(file)) return true;
        rejected.push({ file, reason: "Unsupported file type" });
        return false;
      });
      if (rejected.length > 0) {
        onUploadRejected?.(rejected);
        setRejectedFiles?.(rejected);
      }
      if (accepted.length === 0) return;

      onTraversalStart?.();
      onUploadBatchStart?.(accepted.length);

      const outcomes: UploadFileOutcome[] = [];
      const uploadedFolders: { dataroomFolderId: string; name: string }[] = [];
      const folderIdByName = new Map<string, string>();
      let completed = 0;
      let failed = 0;

      for (const file of accepted) {
        if (cancelledItemIdsRef?.current.size) {
          // Cancelled ids are per item id; the mock batch has none, so an
          // aborted batch short-circuits the remainder like the upstream
          // traversal cancel.
          if (cancelledItemIdsRef.current.has(file.name)) {
            failed += 1;
            onUploadBatchUpdate?.(completed, failed);
            continue;
          }
        }
        const relativePath = "webkitRelativePath" in file ? file.webkitRelativePath : "";
        const segments = relativePath ? relativePath.split("/").slice(0, -1) : [];

        // Root folder of the relative path becomes a real dataroom folder.
        let topLevelDataroomFolderId: string | undefined;
        let parentFolderId: string | null = null;
        if (dataroomId && segments.length > 0) {
          const rootName = segments[0];
          let rootFolderId = folderIdByName.get(rootName);
          if (!rootFolderId) {
            const existing = dataroomFolders.find(
              (row) => row.dataroomId === dataroomId && row.name === rootName,
            );
            const created = existing
              ? existing
              : await createDataroomFolder(dataroomId, rootName, null);
            if (created) {
              rootFolderId = created.id;
              folderIdByName.set(rootName, created.id);
              uploadedFolders.push({ dataroomFolderId: created.id, name: created.name });
            }
          }
          topLevelDataroomFolderId = rootFolderId;
          parentFolderId = rootFolderId ?? null;
        } else if (!dataroomId && segments.length > 0) {
          const rootName = segments[0];
          let rootFolderId = folderIdByName.get(rootName);
          if (!rootFolderId) {
            const created = await createFolder(rootName, null);
            if (created) {
              rootFolderId = created.id;
              folderIdByName.set(rootName, created.id);
            }
          }
          parentFolderId = rootFolderId ?? null;
        }

        try {
          const upload = await runMockUpload(file, { teamId: teamId ?? "" });
          const result = await uploadDocument({
            name: file.name,
            contentType: file.type || "application/octet-stream",
            folderId: parentFolderId,
            numPages: upload.numPages ?? null,
            fileSize: upload.fileSize ?? file.size,
          });
          const dataroomDocument = dataroomId
            ? await addDocumentToDataroom(dataroomId, result.id)
            : null;
          outcomes.push({
            fileName: file.name,
            documentId: result.id,
            dataroomDocumentId: dataroomDocument?.id ?? result.id,
            topLevelDataroomFolderId,
          });
          completed += 1;
        } catch {
          failed += 1;
        }
        onUploadBatchUpdate?.(completed, failed);
      }

      onUploadSuccess?.(outcomes, uploadedFolders.length > 0 ? uploadedFolders : undefined);
      onUploadAborted?.();
    },
    [
      addDocumentToDataroom,
      cancelledItemIdsRef,
      createDataroomFolder,
      createFolder,
      dataroomFolders,
      dataroomId,
      folderPathName,
      onTraversalStart,
      onUploadAborted,
      onUploadBatchStart,
      onUploadBatchUpdate,
      onUploadRejected,
      onUploadSuccess,
      setRejectedFiles,
      teamId,
      uploadDocument,
    ],
  );

  // Register the pickers so the Add dropdown works while the zone is mounted.
  useEffect(() => {
    const unregister = registerUploadTriggers({
      openFilesPicker: () => filesInputRef.current?.click(),
      openFolderPicker: () => folderInputRef.current?.click(),
    });
    return unregister;
  }, [registerUploadTriggers]);

  return (
    <div
      className={cn("relative", className)}
      onDragEnter={(e) => {
        e.preventDefault();
        if (disabled) return;
        dragDepth.current += 1;
        setIsDragging(true);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        if (disabled) return;
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (dragDepth.current === 0) setIsDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        dragDepth.current = 0;
        setIsDragging(false);
        if (disabled) return;
        void processFiles(e.dataTransfer.files);
      }}
    >
      <input
        ref={filesInputRef}
        type="file"
        multiple
        className="hidden"
        disabled={disabled}
        onChange={(e) => {
          if (e.target.files) void processFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        type="file"
        multiple
        className="hidden"
        disabled={disabled}
        // The directory picker is the non-standard `webkitdirectory` attribute
        // (no React prop exists for it) — set it imperatively like the upstream
        // React.Dropzone folder input did.
        ref={(el) => {
          folderInputRef.current = el;
          el?.setAttribute("webkitdirectory", "");
        }}
        onChange={(e) => {
          if (e.target.files) void processFiles(e.target.files);
          e.target.value = "";
        }}
      />
      {children}
      {isDragging && !disabled ? (
        <div className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center rounded-lg border-2 border-dashed border-gray-900 bg-gray-100/90 dark:border-gray-100 dark:bg-gray-900/90">
          <div className="text-center">
            <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
              {dataroomName ? `Drop files to upload to ${dataroomName}` : "Drop files to upload"}
            </p>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {folderPathName ? `Into folder ${folderPathName}` : "Into the current folder"}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
