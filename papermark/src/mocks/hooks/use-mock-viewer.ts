/**
 * @file src/mocks/hooks/use-mock-viewer.ts
 * @description Viewer-side mock data hooks replacing the viewer usage of upstream
 * `lib/[folded-segment]/use-link.ts` and the viewer data fetchers behind `components/view/*`
 * (access form, session, brand, page progress) — every read now resolves from the
 * Zustand viewer store (ZIP-3543 / MOCK-007.1, parent ZIP-3536 / MOCK-007).
 */
import type { AccessFormData, DocumentLink, PageProgress, ViewerBrand, ViewerSession } from "@/mocks/schemas";
import { useViewerStore } from "@/mocks/stores/viewer-store";
import type { ViewerStoreStateOutput } from "@/mocks/stores/viewer-store";

/* -------------------------------------------------------------------------- */
/* Output contracts                                                            */
/* -------------------------------------------------------------------------- */

/**
 * Aggregate viewer state replacing the SWR `{ data, loading, error }` shapes of
 * the upstream viewer hooks — mock reads resolve synchronously from the store,
 * so `isLoading` is always false and `error` always null.
 */
export interface UseMockViewerOutput extends ViewerStoreStateOutput {
  isLoading: boolean;
  error: null;
}

/* -------------------------------------------------------------------------- */
/* Hooks                                                                       */
/* -------------------------------------------------------------------------- */

/**
 * Master viewer hook replacing the upstream viewer data access
 * (`lib/[folded-segment]/use-link.ts` viewer usage + viewer session/brand/progress fetchers):
 * exposes session, brand, access form, page progress and all mock actions.
 */
export function useMockViewer(): UseMockViewerOutput {
  const store = useViewerStore();
  return {
    ...store,
    isLoading: false,
    error: null,
  };
}

/**
 * Replaces the viewer-side link resolution of upstream `useLink()`.
 *
 * Until the M2 documents-store wave registers its `getLink` selector, callers
 * supply the seeded `DocumentLink` (e.g. from `SEED_DOCUMENT_LINKS`); the hook
 * returns it only when its id matches `linkId`, mirroring the upstream 404
 * behavior for unknown link ids.
 */
export function useViewerLink(linkId: string, link?: DocumentLink | null): DocumentLink | null {
  return link !== undefined && link !== null && link.id === linkId ? link : null;
}

/**
 * Replaces the upstream viewer session read: the granted `/view/<slug>` session,
 * or null until submitAccessForm grants access.
 */
export function useViewerSession(): ViewerSession | null {
  return useViewerStore().session;
}

/**
 * Replaces the upstream viewer brand fetch (`lib/[folded-segment]/use-brand.ts` viewer usage):
 * branding applied to the viewer experience.
 */
export function useViewerBrand(): ViewerBrand {
  return useViewerStore().brand;
}

/**
 * Replaces the upstream access-form data fetch: agreement, custom fields and
 * submitted responses for the viewer gate.
 */
export function useAccessForm(): AccessFormData {
  return useViewerStore().accessForm;
}

/**
 * Replaces the upstream page-progress tracking reads: per-page dwell entries
 * appended by `trackPageView`.
 */
export function usePageProgress(): PageProgress[] {
  return useViewerStore().pageProgress;
}
