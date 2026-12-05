/**
 * Severed port of upstream `lib/files/put-file.ts` (repo pin `ed19717`).
 *
 * Upstream uploads to the blob/object-store backends (multipart presigning
 * above 10MB, chunked parallel batches, fallback single upload) via server
 * clients. The clone replaces those transports with a deterministic mock
 * upload engine: it validates the file against the house MIME prefixes,
 * mints a stable storage key, and estimates the page count without a PDF
 * parser. The exported signature and `PutFile` result shape are verbatim.
 */

import { SUPPORTED_DOCUMENT_MIME_PREFIXES } from "@/lib/constants";
import { generateId } from "@/lib/id";
import type { DocumentStorageType } from "@/lib/types";

/** Origin of the clone's mock storage (stable, no runtime env dependency). */
export const MOCK_UPLOAD_ORIGIN = "https://mock-storage.papermark.com";

/**
 * Deterministic page-count estimate for PDF uploads (the upstream severing
 * point: page extraction belongs to the removed document pipeline).
 */
const ESTIMATED_BYTES_PER_PAGE = 60_000;

export interface PutFileResult {
  type: DocumentStorageType | null;
  data: string | null;
  numPages: number | undefined;
  fileSize: number | undefined;
}

function isSupportedMimeType(file: File): boolean {
  return SUPPORTED_DOCUMENT_MIME_PREFIXES.some((prefix) =>
    file.type.startsWith(prefix),
  );
}

/**
 * Uploads a file to the mock storage engine.
 *
 * @param file - The file to upload
 * @param teamId - The team ID for storage key namespacing
 * @param docId - Optional document ID (generated if not provided)
 * @returns Upload result with storage type, key, page count, and file size
 */
export const putFile = async ({
  file,
  teamId,
  docId,
}: {
  file: File;
  teamId: string;
  docId?: string;
}): Promise<PutFileResult> => {
  if (!file.name || file.size === 0 || !isSupportedMimeType(file)) {
    return { type: null, data: null, numPages: undefined, fileSize: undefined };
  }

  const documentId = docId ?? generateId();
  const data = `${MOCK_UPLOAD_ORIGIN}/${teamId}/${documentId}/${encodeURIComponent(file.name)}`;
  const numPages =
    file.type === "application/pdf"
      ? Math.max(1, Math.ceil(file.size / ESTIMATED_BYTES_PER_PAGE))
      : undefined;

  return {
    type: "VERCEL_BLOB",
    data,
    numPages,
    fileSize: file.size,
  };
};
