/**
 * Mock upload API (MOCK-008.1) — the typed stand-in for the severed upstream
 * file-upload endpoints (repo pin `ed19717`).
 *
 * Upstream streams files through multipart/presigned upload endpoints with a
 * client progress channel. The clone reproduces that lifecycle
 * deterministically: chunked progress ticks (single strategy under the
 * multipart threshold, fixed-size chunks above it) followed by the mock
 * storage engine (`@/lib/files/put-file`). Also provides the notion-import
 * mock used by the import dialog.
 */

import { putFile } from "@/lib/files/put-file";
import type { PutFileResult } from "@/lib/files/put-file";
import { simulateAsync } from "@/mocks/simulate-async";

/** Files above this size take the chunked ("multipart") strategy. */
export const MULTIPART_THRESHOLD_BYTES = 10_485_760; // 10 MB

/** Chunk size used by the chunked strategy (upstream part size). */
export const UPLOAD_CHUNK_SIZE_BYTES = 10_485_760;

export type UploadChunkStrategy = "single" | "multipart";

export interface UploadProgressTick {
  loaded: number;
  total: number;
  percent: number;
  strategy: UploadChunkStrategy;
}

export interface MockUploadOptions {
  teamId: string;
  docId?: string;
  /** Progress sink driven by the upload-progress context. */
  onProgress?: (tick: UploadProgressTick) => void;
  /** Simulated tick cadence in milliseconds (default ~300ms per chunk). */
  tickMs?: number;
}

export interface MockUploadResult extends PutFileResult {
  strategy: UploadChunkStrategy;
  chunks: number;
}

function resolveStrategy(size: number): UploadChunkStrategy {
  return size > MULTIPART_THRESHOLD_BYTES ? "multipart" : "single";
}

/**
 * Runs the full mock upload lifecycle for a file: progress ticks per chunk,
 * then the storage engine mint. Unsupported types surface through the
 * engine's `{ type: null, data: null }` failure shape after the ticks.
 */
export async function runMockUpload(
  file: File,
  options: MockUploadOptions,
): Promise<MockUploadResult> {
  const { teamId, docId, onProgress, tickMs = 300 } = options;
  const strategy = resolveStrategy(file.size);
  const chunks =
    strategy === "single"
      ? 1
      : Math.max(1, Math.ceil(file.size / UPLOAD_CHUNK_SIZE_BYTES));

  for (let chunk = 1; chunk <= chunks; chunk++) {
    await simulateAsync(true, tickMs);
    const loaded = Math.min(file.size, chunk * UPLOAD_CHUNK_SIZE_BYTES);
    onProgress?.({
      loaded,
      total: file.size,
      percent: file.size === 0 ? 100 : Math.round((loaded / file.size) * 100),
      strategy,
    });
  }

  const result = await putFile({ file, teamId, docId });
  return { ...result, strategy, chunks };
}

/* ------------------------------------------------------------------ */
/* Notion import mock                                                  */
/* ------------------------------------------------------------------ */

export interface NotionImportInput {
  notionPageUrl: string;
  teamId: string;
}

export interface NotionImportResult {
  documentId: string;
  name: string;
  pagesImported: number;
}

/**
 * Deterministic notion-import mock: derives a document name from the page
 * URL and reports a fixed page count (the real importer ran server-side).
 */
export async function importNotionDocument(
  input: NotionImportInput,
): Promise<NotionImportResult> {
  await simulateAsync(true);
  const path = input.notionPageUrl.split(/[?#]/)[0] ?? "";
  const segments = path.split("/").filter(Boolean);
  const name = segments[segments.length - 1]
    ?.replace(/-([a-z])/g, (_match, char: string) => char.toUpperCase())
    .replace(/\.[a-z]+$/i, "");
  return {
    documentId: `notion_${generateImportId()}`,
    name: name || "Notion Import",
    pagesImported: 4,
  };
}

let importCounter = 0;

function generateImportId(): string {
  importCounter += 1;
  return `${Date.now().toString(36)}${importCounter.toString(36).padStart(2, "0")}`;
}
