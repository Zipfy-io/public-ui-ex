/**
 * @file src/lib/tracking/reliable-tracking.ts
 * @description Port of upstream `lib/utils/reliable-tracking.ts` (pin
 * `ed19717`). The multi-strategy `/api/record_view` POST ladder severs to the
 * mock event sink — page-view records land in the bounded event ring through
 * `trackMockEvent`, keeping the awaitable `trackPageViewReliably` /
 * `trackPageView` contract (preview views still short-circuit, and the
 * beacon-mode dedupe semantics stay with the caller).
 */
import { trackMockEvent } from "@/mocks/api/event-sink";

export interface TrackingData {
  linkId: string;
  documentId: string;
  viewId?: string;
  duration: number;
  pageNumber: number;
  versionNumber: number;
  dataroomId?: string;
  isPreview?: boolean;
}

interface TrackingOptions {
  retryAttempts?: number;
  retryDelay?: number;
}

export async function trackPageViewReliably(
  data: TrackingData,
  useBeacon: boolean = false,
  _options: TrackingOptions = {},
): Promise<void> {
  // If the view is a preview, do not track the view
  if (data.isPreview) return;

  void useBeacon;

  // The server ingestion surface severs to the mock event sink; the record
  // name mirrors the upstream view-ingestion endpoint role.
  await trackMockEvent("Page View", {
    linkId: data.linkId,
    documentId: data.documentId,
    viewId: data.viewId ?? null,
    duration: data.duration,
    pageNumber: data.pageNumber,
    versionNumber: data.versionNumber,
    dataroomId: data.dataroomId ?? null,
  });
}

export async function trackPageView(data: TrackingData): Promise<void> {
  return trackPageViewReliably(data, false);
}
