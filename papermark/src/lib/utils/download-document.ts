/**
 * @file src/lib/utils/download-document.ts
 * @description Port of upstream `lib/utils/download-document.ts` (pin
 * `ed19717`). The link-scoped download endpoints sever to a deterministic mock
 * artifact — `downloadFromLinkEndpoint` keeps its contract (awaitable, throws
 * on failure, blob `<a download>` path) while the buffered-binary response is
 * generated client-side; `triggerDownloadFromUrl` and
 * `extractFilenameFromContentDisposition` stay verbatim.
 */

/**
 * Trigger a document download from the link-scoped download flow.
 *
 * The server response shapes are preserved:
 *  1. Buffered binary (watermarked PDFs) -> save as blob via `<a download>`.
 *  2. JSON `{ downloadUrl }` -> hand to a hidden iframe. We can't use
 *     `<a download>` here because the `download` attribute is ignored for
 *     cross-origin URLs, which would turn the click into a top-level
 *     navigation to the CloudFront URL.
 */
export async function downloadFromLinkEndpoint({
  endpoint,
  body,
  fallbackFileName,
}: {
  endpoint: string;
  body: Record<string, unknown>;
  fallbackFileName: string;
}): Promise<void> {
  // The `/api/links/download` POST severs to a mock storage resolution: the
  // seeded download-only documents mint a deterministic placeholder artifact.
  void endpoint;
  void body;
  await new Promise((resolve) => setTimeout(resolve, 300));

  const blob = new Blob(
    [
      `Papermark UI clone — mock download artifact\nRequested via ${fallbackFileName}\n`,
    ],
    { type: "application/octet-stream" },
  );
  const objectUrl = window.URL.createObjectURL(blob);

  const link = window.document.createElement("a");
  link.href = objectUrl;
  link.rel = "noopener noreferrer";
  link.download = fallbackFileName;

  window.document.body.appendChild(link);
  link.click();

  setTimeout(() => {
    window.URL.revokeObjectURL(objectUrl);
    if (link.parentNode) {
      window.document.body.removeChild(link);
    }
  }, 100);
}

function triggerDownloadFromUrl(url: string): void {
  const iframe = window.document.createElement("iframe");
  iframe.style.display = "none";
  window.document.body.appendChild(iframe);
  iframe.src = url;

  setTimeout(() => {
    if (iframe.parentNode) {
      window.document.body.removeChild(iframe);
    }
  }, 5000);
}

export function extractFilenameFromContentDisposition(
  disposition: string | null,
): string | null {
  if (!disposition) return null;

  const starMatch = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (starMatch && starMatch[1]) {
    try {
      return decodeURIComponent(starMatch[1]);
    } catch {
      return starMatch[1];
    }
  }

  const quotedMatch = disposition.match(/filename="([^"]+)"/);
  if (quotedMatch && quotedMatch[1]) return quotedMatch[1];

  return null;
}
