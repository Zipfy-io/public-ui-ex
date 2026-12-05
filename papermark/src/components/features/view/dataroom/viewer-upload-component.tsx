"use client";

/**
 * @file src/components/features/view/dataroom/viewer-upload-component.tsx
 * @description 1:1 port of upstream `components/viewer-upload-component.tsx`
 * (pin `ed19717`). The `/api/links/[linkId]/upload` POST severs to the mock
 * store flow: the document is minted through the documents store
 * (`uploadDocument`) and attached to the dataroom (`addDocumentToDataroom`),
 * so the uploaded file resolves a real `dataroomDocumentId` the pending card
 * can link into. `newId` maps to the clone `generateId`.
 */
import { useRef, useState } from "react";

import { FileUp } from "lucide-react";
import { toast } from "sonner";

import { generateId } from "@/lib/id";
import { cn } from "@/lib/utils";
import { simulateAsync } from "@/mocks/simulate-async";
import { useDocumentsStore } from "@/mocks/stores/documents-store";
import { useDataroomsStore } from "@/mocks/stores/datarooms-store";
import { useViewerTranslation } from "@/lib/viewer-i18n";

// Upstream `lib/id-helper#newId` — prefixed id mint over the clone generator.
const newId = (prefix: string): string => `${prefix}_${generateId()}`;

import { Progress } from "@/components/ui/progress";
import ViewerUploadZone, {
  type ViewerUploadDocumentData,
} from "@/components/features/view/dataroom/viewer-upload-zone";
import { usePendingUploads } from "@/components/features/view/dataroom/viewer-pending-uploads-context";

export function ViewerUploadComponent({
  viewerData,
  teamId,
  folderId,
  taskId,
  onUploadSuccess,
}: {
  viewerData: { id: string; linkId: string; dataroomId?: string };
  teamId: string;
  folderId?: string;
  /** When set, the upload fulfills a Request List task (links it to the task
   *  and auto-submits the request). */
  taskId?: string;
  onUploadSuccess?: () => void;
}) {
  // Viewer-only component: it is mounted exclusively inside the data room
  // viewer tree, so the `dataroom` namespace is always available.
  const { t } = useViewerTranslation("dataroom");
  const [uploads, setUploads] = useState<
    { uploadId: string; fileName: string; progress: number }[]
  >([]);
  const [rejectedFiles, setRejectedFiles] = useState<
    { fileName: string; message: string }[]
  >([]);

  const { addPendingUpload, updatePendingUpload } = usePendingUploads();

  // Map each active upload item to its pending upload record
  const pendingUploadIds = useRef<Map<string, string>>(new Map());
  const activeUploadIds = useRef<Set<string>>(new Set());
  const failedCountRef = useRef(0);

  const finalizeSessionIfIdle = () => {
    if (activeUploadIds.current.size > 0) return;
    const hasFailures = failedCountRef.current > 0;
    failedCountRef.current = 0;

    if (!hasFailures) {
      onUploadSuccess?.();
    }
  };

  const handleUploadStart = (
    newUploads: { uploadId: string; fileName: string; progress: number }[],
  ) => {
    const isStartingFreshSession = activeUploadIds.current.size === 0;
    if (isStartingFreshSession) {
      failedCountRef.current = 0;
      setRejectedFiles([]);
    }
    setUploads((prev) => [...prev, ...newUploads]);

    newUploads.forEach((upload) => {
      activeUploadIds.current.add(upload.uploadId);
      const pendingId = newId("pending");
      pendingUploadIds.current.set(upload.uploadId, pendingId);

      addPendingUpload({
        id: pendingId,
        name: upload.fileName,
        folderId: folderId ?? null,
        uploadedAt: new Date(),
        status: "uploading",
        progress: 0,
      });
    });
  };

  const handleUploadProgress = (uploadId: string, progress: number) => {
    setUploads((prev) => {
      const updated = prev.map((upload) =>
        upload.uploadId === uploadId ? { ...upload, progress } : upload,
      );

      const pendingId = pendingUploadIds.current.get(uploadId);
      if (pendingId) {
        updatePendingUpload(pendingId, { progress });
      }

      return updated;
    });
  };

  const settleUpload = (uploadId: string, failed: boolean) => {
    if (failed) {
      failedCountRef.current += 1;
    }

    activeUploadIds.current.delete(uploadId);
    pendingUploadIds.current.delete(uploadId);
    setUploads((prev) => prev.filter((upload) => upload.uploadId !== uploadId));
    finalizeSessionIfIdle();
  };

  const handleUploadComplete = async (
    documentData: ViewerUploadDocumentData,
    uploadId: string,
  ) => {
    const pendingId = pendingUploadIds.current.get(uploadId);

    // Update status to processing (file uploaded to storage, now being processed)
    if (pendingId) {
      updatePendingUpload(pendingId, {
        status: "processing",
        progress: 100,
      });
    }

    // Severed `/api/links/[linkId]/upload` — mint the document row and attach
    // it to the dataroom through the mock stores.
    try {
      const documentsStore = useDocumentsStore.getState();
      const document = await documentsStore.uploadDocument({
        name: documentData.name,
        contentType: documentData.contentType ?? "application/octet-stream",
        folderId: folderId ?? null,
        numPages: documentData.numPages ?? null,
        fileSize: documentData.fileSize ?? null,
      });
      const version =
        useDocumentsStore
          .getState()
          .versions.find((row) => row.documentId === document.id) ?? null;

      let dataroomDocumentId: string | undefined;
      if (viewerData.dataroomId) {
        const dataroomsStore = useDataroomsStore.getState();
        const dataroomDocument = await dataroomsStore.addDocumentToDataroom(
          viewerData.dataroomId,
          document.id,
        );
        dataroomDocumentId = dataroomDocument?.id;
      }

      await simulateAsync(true);

      // Determine if the file needs background processing (PDF, docs, slides)
      // Images and Excel/CSV files are ready immediately after upload
      const FILE_TYPES_NEEDING_PROCESSING = ["pdf", "docs", "slides"];
      const needsProcessing = FILE_TYPES_NEEDING_PROCESSING.includes(
        documentData.supportedFileType,
      );

      if (pendingId) {
        updatePendingUpload(pendingId, {
          status: needsProcessing ? "processing" : "complete",
          documentId: document.id,
          dataroomDocumentId,
          documentVersionId: version?.id,
          fileType: documentData.supportedFileType,
          folderId: folderId ?? null,
        });
      }

      settleUpload(uploadId, false);
    } catch (error) {
      console.error("Error processing upload:", error);
      const fallback = t(
        "uploadZone.toastUploadFailed",
        "Failed to upload document",
      );
      toast.error((error as Error).message || fallback);

      if (pendingId) {
        updatePendingUpload(pendingId, {
          status: "error",
          errorMessage: (error as Error).message || fallback,
        });
      }

      settleUpload(uploadId, true);
    }
  };

  const isUploading = uploads.length > 0;

  return (
    <ViewerUploadZone
      onUploadStart={handleUploadStart}
      onUploadProgress={handleUploadProgress}
      onUploadComplete={handleUploadComplete}
      onUploadRejected={(rejected) => setRejectedFiles(rejected)}
      viewerData={viewerData}
      teamId={teamId}
      taskId={taskId}
    >
      {isUploading ? (
        <div className="min-w-0 space-y-3">
          {uploads.map((upload) => (
            <div
              key={upload.uploadId}
              className="flex min-w-0 items-center gap-3 rounded-lg border border-gray-200 bg-gray-50 p-3 dark:border-gray-700 dark:bg-gray-800"
            >
              <FileUp className="h-5 w-5 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">
                  {upload.fileName}
                </p>
                <div className="mt-1.5 flex items-center gap-2">
                  <Progress value={upload.progress} className="h-1.5 flex-1" />
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                    {upload.progress}%
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div
          className={cn(
            "flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors",
            "border-gray-300 hover:border-gray-400 dark:border-gray-600 dark:hover:border-gray-500",
          )}
        >
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800">
            <FileUp className="h-5 w-5 text-muted-foreground" />
          </div>
          <p className="text-sm font-medium text-foreground">
            {t(
              "uploadZone.dropzoneTitle",
              "Drag & drop files here, or click to select files",
            )}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {t(
              "uploadZone.dropzoneHint",
              "Supported: PDF, Office, spreadsheets, images, ZIP, and more",
            )}
          </p>
        </div>
      )}

      {/* Display rejected files */}
      {rejectedFiles.length > 0 && (
        <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-800 dark:bg-red-950/30">
          <p className="text-xs font-medium text-red-600 dark:text-red-400">
            {t("uploadZone.rejectedTitle", "Some files were rejected:")}
          </p>
          <ul className="mt-1.5 space-y-0.5">
            {rejectedFiles.map((file, index) => (
              <li
                key={index}
                className="text-xs text-red-500 dark:text-red-400"
              >
                {file.fileName}: {file.message}
              </li>
            ))}
          </ul>
        </div>
      )}
    </ViewerUploadZone>
  );
}
