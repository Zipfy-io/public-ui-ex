/**
 * Mock visit-ingestion API (MOCK-008.2) — the typed stand-in for the severed
 * upstream `record-visits` endpoint (repo pin `ed19717`).
 *
 * Upstream ingests link-view events server-side and fans them out to the
 * analytics pipeline. The clone validates + normalizes the payload shape,
 * builds a runtime visit row from the seed factories, and appends it to the
 * analytics store through its `trackVisit` action.
 */

import { useMockAnalyticsStore } from "@/mocks/stores/analytics-store";
import type { TrackVisitInput } from "@/mocks/stores/analytics-store";
import { simulateAsync } from "@/mocks/simulate-async";

export interface RecordVisitPayload {
  documentId: string;
  linkId: string;
  dataroomId?: string | null;
  viewerId?: string | null;
  viewerEmail?: string | null;
  country?: string;
  city?: string;
  referrer?: string;
}

export interface RecordVisitResult {
  ok: boolean;
  reason?: "missing-document-or-link";
}

/**
 * Records one viewer visit: required ids are validated first (the upstream
 * endpoint rejects payloads without document/link references), then the
 * analytics store ingests the row (~300ms simulation).
 */
export async function recordVisit(
  payload: RecordVisitPayload,
): Promise<RecordVisitResult> {
  if (!payload.documentId || !payload.linkId) {
    return { ok: false, reason: "missing-document-or-link" };
  }

  await simulateAsync(true);

  const input: TrackVisitInput = {
    documentId: payload.documentId,
    linkId: payload.linkId,
    dataroomId: payload.dataroomId ?? null,
    viewerId: payload.viewerId ?? null,
    viewerEmail: payload.viewerEmail ?? null,
    country: payload.country,
    city: payload.city,
    referrer: payload.referrer,
  };
  await useMockAnalyticsStore.getState().trackVisit(input);
  return { ok: true };
}
