/**
 * Severed port of upstream `lib/files/get-file.ts` (repo pin `ed19717`).
 *
 * Upstream resolves stored references into signed URLs: blob-stored keys pass
 * through (with a download toggle), object-store keys fetch a presigned URL
 * from an internal API. The clone keeps the exact `GetFileOptions` shape and
 * the `ts-pattern` exhaustive match, replacing both transports with local
 * deterministic resolvers (download params / presign-style expiry query).
 */

import { match } from "ts-pattern";

import type { DocumentStorageType } from "@/lib/types";

export type GetFileOptions = {
  type: DocumentStorageType;
  data: string;
  isDownload?: boolean;
  /** Signed URL lifetime in milliseconds (object-store keys only, capped at 1 hour) */
  expiresIn?: number;
  /**
   * Override the Content-Disposition returned for this single download.
   */
  responseContentDisposition?: string;
};

/** Maximum signed-URL lifetime, matches the upstream server-side cap. */
const MAX_SIGNED_URL_LIFETIME_MS = 3_600_000;

function withQueryParams(url: string, params: URLSearchParams): string {
  const query = params.toString();
  if (!query) return url;
  const joiner = url.includes("?") ? "&" : "?";
  return `${url}${joiner}${query}`;
}

function appendDownloadParams(
  url: string,
  responseContentDisposition?: string,
): string {
  const params = new URLSearchParams({ download: "1" });
  if (responseContentDisposition) {
    params.set("response-content-disposition", responseContentDisposition);
  }
  return withQueryParams(url, params);
}

function fnv1a(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

/**
 * Deterministic presign-style resolver for object-store keys: the expiry and
 * signature ride the query string, mirroring the signed URL the upstream
 * internal API would return.
 */
function buildPresignedUrl(
  key: string,
  expiresIn?: number,
  responseContentDisposition?: string,
): string {
  const lifetime = Math.min(
    expiresIn && expiresIn > 0 ? expiresIn : MAX_SIGNED_URL_LIFETIME_MS,
    MAX_SIGNED_URL_LIFETIME_MS,
  );
  const expiresAt = Date.now() + lifetime;
  const params = new URLSearchParams({
    expires: String(expiresAt),
    signature: fnv1a(`${key}|${expiresAt}`),
  });
  if (responseContentDisposition) {
    params.set("response-content-disposition", responseContentDisposition);
  }
  return withQueryParams(key, params);
}

export const getFile = async ({
  type,
  data,
  isDownload = false,
  expiresIn,
  responseContentDisposition,
}: GetFileOptions): Promise<string> => {
  const url = await match(type)
    .with("VERCEL_BLOB", () => {
      if (isDownload) {
        return appendDownloadParams(data, responseContentDisposition);
      } else {
        return data;
      }
    })
    .with("S3_PATH", () =>
      buildPresignedUrl(data, expiresIn, responseContentDisposition),
    )
    .exhaustive();

  return url;
};
