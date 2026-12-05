"use client";

/**
 * @file src/components/features/view/dataroom/viewer-upload-zone.tsx
 * @description 1:1 port of upstream `components/viewer-upload-zone.tsx`
 * (pin `ed19717`). The tus `viewerUpload` transport severs to a module-local
 * mock transfer (progress ticks + mint), `getPagesCount` folds to a
 * dependency-free PDF page counter, and `newId` maps to the clone
 * `generateId`. Dropzone behavior, accept map and DOM stay verbatim.
 */
import { useCallback } from "react";

import { FileRejection, useDropzone } from "react-dropzone";
import { toast } from "sonner";

import { VIEWER_ACCEPTED_FILE_TYPES } from "@/lib/constants";
import { generateId } from "@/lib/id";
import { cn } from "@/lib/utils";
import { getSupportedContentType } from "@/lib/utils/get-content-type";
import type { DocumentStorageType } from "@/lib/types";
import { useViewerTranslation } from "@/lib/viewer-i18n";

// Upstream `lib/id-helper#newId` — prefixed id mint over the clone generator.
const newId = (prefix: string): string => `${prefix}_${generateId()}`;
// File types allowed for viewer uploads
const acceptableViewerFileTypes = VIEWER_ACCEPTED_FILE_TYPES;

/** Upstream `DocumentData` (lib/documents/create-document) call-shape. */
export interface ViewerUploadDocumentData {
  name: string;
  key: string;
  storageType: DocumentStorageType;
  contentType: string | null;
  supportedFileType: string;
  fileSize: number | undefined;
  numPages?: number;
}

interface MockViewerUploadResult {
  id: string;
  fileName: string;
  fileType: string;
}

/**
 * Count `/Type /Page` objects in a PDF byte buffer (dependency-free fold of
 * upstream `getPagesCount`; falls back to 1 when parsing fails).
 */
async function getPagesCount(arrayBuffer: ArrayBuffer): Promise<number> {
  try {
    const marker = "/Type /Page";
    const bytes = new Uint8Array(arrayBuffer);
    let text = "";
    const chunkSize = 8192;
    const chunkBytes = new Array<number>(chunkSize);
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      const slice = bytes.subarray(offset, offset + chunkSize);
      for (let i = 0; i < slice.length; i++) {
        chunkBytes[i] = slice[i]!;
      }
      text += String.fromCharCode(...chunkBytes.slice(0, slice.length));
    }
    const matches = text.split(marker).length - 1;
    // Exclude the `/Type /Pages` root from the count.
    const pagesMarker = text.split("/Type /Pages").length - 1;
    const count = matches - pagesMarker;
    return count > 0 ? count : 1;
  } catch (error) {
    console.warn("Could not determine PDF page count", error);
    return 1;
  }
}

/** Simulated tus transfer: ~1s of progress ticks, then the upload mint. */
function mockViewerUpload({
  file,
  onProgress,
  onError,
}: {
  file: File;
  onProgress: (bytesUploaded: number, bytesTotal: number) => void;
  onError: (error: Error) => void;
  // viewerData/teamId/numPages/taskId remain in the call-shape for parity.
  viewerData: { id: string; linkId: string; dataroomId?: string };
  teamId: string;
  numPages: number;
  taskId?: string;
}): { complete: Promise<MockViewerUploadResult> } {
  const total = file.size;
  const ticks = 10;
  let current = 0;
  let cancelled = false;

  const complete = new Promise<MockViewerUploadResult>((resolve) => {
    const step = () => {
      if (cancelled) return;
      current += 1;
      const bytesUploaded = Math.floor((total * current) / ticks);
      onProgress(Math.min(bytesUploaded, total), total);
      if (current < ticks) {
        setTimeout(step, 100);
        return;
      }
      resolve({
        id: newId("viewer-upload"),
        fileName: file.name,
        fileType: file.type,
      });
    };
    setTimeout(step, 100);
  });

  // The mock transfer never fails mid-flight; errors surface only for empty
  // files (nothing to transfer), mirroring a rejected tus create call.
  if (total === 0) {
    cancelled = true;
    onError(new Error(`Empty file: ${file.name}`));
  }

  return { complete };
}

export default function ViewerUploadZone({
  children,
  onUploadStart,
  onUploadProgress,
  onUploadComplete,
  onUploadRejected,
  viewerData,
  teamId,
  taskId,
  maxFileSize = 350, // 350 MB default, matches paid admin document limits
  disabled = false,
}: {
  children: React.ReactNode;
  onUploadStart: (
    uploads: { uploadId: string; fileName: string; progress: number }[],
  ) => void;
  onUploadProgress: (uploadId: string, progress: number) => void;
  onUploadComplete: (documentData: ViewerUploadDocumentData, uploadId: string) => void;
  onUploadRejected: (rejected: { fileName: string; message: string }[]) => void;
  viewerData: {
    id: string;
    linkId: string;
    dataroomId?: string;
  };
  teamId: string;
  /** When set, uploads fulfill a Request List task and bypass the link's
   *  generic upload toggle (gated by task assignment server-side). */
  taskId?: string;
  maxFileSize?: number;
  disabled?: boolean;
}) {
  // Viewer-only component: it is mounted exclusively inside the data room
  // viewer tree, so the `dataroom` namespace is always available.
  const { t } = useViewerTranslation("dataroom");

  const onDropRejected = useCallback(
    (rejectedFiles: FileRejection[]) => {
      const rejected = rejectedFiles.map(({ file, errors }) => {
        let message = "";
        if (errors.find(({ code }) => code === "file-too-large")) {
          message = t(
            "uploadZone.rejectedTooLarge",
            "File size too big (max. {{size}} MB).",
            { vars: { size: maxFileSize } },
          );
        } else if (errors.find(({ code }) => code === "file-invalid-type")) {
          message = t("uploadZone.rejectedType", "File type not supported.");
        }
        return { fileName: file.name, message };
      });
      onUploadRejected(rejected);
    },
    [onUploadRejected, maxFileSize, t],
  );

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      const trackedFiles = acceptedFiles.map((file) => ({
        uploadId: newId("pending"),
        file,
      }));

      const newUploads = trackedFiles.map(({ uploadId, file }) => ({
        uploadId,
        fileName: file.name,
        progress: 0,
      }));

      onUploadStart(newUploads);

      const uploadPromises = trackedFiles.map(async ({ uploadId, file }) => {
        // count the number of pages in the file
        let numPages = 1;
        if (file.type === "application/pdf") {
          const buffer = await file.arrayBuffer();
          numPages = await getPagesCount(buffer);
        }

        const { complete } = mockViewerUpload({
          file,
          onProgress: (bytesUploaded, bytesTotal) => {
            const progress = Math.min(
              Math.round((bytesUploaded / bytesTotal) * 100),
              99,
            );
            onUploadProgress(uploadId, progress);
          },
          onError: (error) => {
            console.error("Upload error:", error);
            toast.error(
              t("uploadZone.toastFileFailed", "Failed to upload {{name}}", {
                vars: { name: file.name },
              }),
            );
          },
          viewerData,
          teamId,
          numPages,
          taskId,
        });

        const uploadResult = await complete;

        let contentType = uploadResult.fileType;
        let supportedFileType = getSupportedContentType(contentType) ?? "";

        if (
          uploadResult.fileName.toLowerCase().endsWith(".md") ||
          uploadResult.fileName.toLowerCase().endsWith(".markdown")
        ) {
          supportedFileType = "docs";
          contentType = "text/markdown";
        }

        if (uploadResult.fileName.endsWith(".xlsm")) {
          supportedFileType = "sheet";
          contentType = "application/vnd.ms-excel.sheet.macroEnabled.12";
        }

        if (
          uploadResult.fileName.endsWith(".tif") ||
          uploadResult.fileName.endsWith(".tiff")
        ) {
          supportedFileType = "other";
          contentType = "image/tiff";
        }

        if (uploadResult.fileName.endsWith(".ecw")) {
          supportedFileType = "other";
          contentType = "image/x-ecw";
        }

        if (uploadResult.fileName.endsWith(".bak")) {
          supportedFileType = "other";
          contentType = "application/x-bak";
        }

        const documentData: ViewerUploadDocumentData = {
          key: uploadResult.id,
          supportedFileType: supportedFileType,
          name: file.name,
          storageType: "S3_PATH",          contentType: contentType,
          fileSize: file.size,
          numPages: numPages,
        };

        onUploadComplete(documentData, uploadId);

        onUploadProgress(uploadId, 100); // Mark upload as complete

        return uploadResult;
      });

      try {
        await Promise.all(uploadPromises);
        toast.success(t("uploadZone.toastComplete", "File upload complete!"));
      } catch (error) {
        console.error("Upload error:", error);
        toast.error(
          t("uploadZone.toastError", "An error occurred during upload"),
        );
      }
    },
    [
      onUploadStart,
      onUploadProgress,
      onUploadComplete,
      viewerData,
      teamId,
      taskId,
      t,
    ],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: acceptableViewerFileTypes,
    multiple: true,
    maxSize: maxFileSize * 1024 * 1024,
    onDrop,
    onDropRejected,
    disabled,
  });

  return (
    <div {...getRootProps()} className="relative min-h-[200px] min-w-0">
      <div
        className={cn(
          "absolute inset-0 z-40 -m-1 rounded-lg border-2 border-dashed",
          isDragActive
            ? "pointer-events-auto border-primary/50 bg-gray-100/75 backdrop-blur-sm dark:bg-gray-800/75"
            : "pointer-events-none border-none",
        )}
      >
        <input
          {...getInputProps()}
          name="file"
          id="viewer-upload-files-zone"
          className="sr-only"
        />

        {isDragActive && (
          <div className="flex h-full items-center justify-center">
            <div className="inline-flex flex-col rounded-lg bg-background/95 px-6 py-4 text-center ring-1 ring-gray-900/5 dark:bg-gray-900/95 dark:ring-white/10">
              <span className="font-medium text-foreground">
                {t("uploadZone.dropActive", "Drop your file(s) here")}
              </span>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                {t(
                  "uploadZone.dropActiveHint",
                  "PDF, Office, images, ZIP, and more",
                )}
              </p>
            </div>
          </div>
        )}
      </div>

      {children}
    </div>
  );
}
