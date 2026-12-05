"use client";

/**
 * Mock limits hook (SHELL-002) — the stand-in for the severed upstream
 * `lib/swr/use-limits` data hook (pin `ed19717`): plan caps read from the
 * billing store's `usageLimits` slice (MOCK-006) and the live usage
 * counters derive from the documents store's document/link slices, so the
 * mobile "More" usage panel and the dataroom feature gates render real
 * store state with zero backend.
 */

import { useBillingStore } from "@/mocks/stores/billing-store";
import { useDocumentsStore } from "@/mocks/stores/documents-store";

/** Upstream `Limits` shape — caps plus the current usage counters. */
export interface MockLimits {
  links: number | null;
  documents: number | null;
  conversationsInDataroom: boolean | null;
  usage: {
    links: number;
    documents: number;
  };
}

export interface UseLimitsResult {
  limits: MockLimits | null;
  loading: boolean;
}

/**
 * Limits bundle: `links`/`documents` caps straight from the billing store,
 * the datarooms Q&A cap exposed under its upstream key, and usage counted
 * from the documents store (flat document + link slices).
 */
export function useLimits(): UseLimitsResult {
  const { usageLimits } = useBillingStore();
  const documents = useDocumentsStore((state) => state.documents);
  const links = useDocumentsStore((state) => state.links);

  const limits: MockLimits = {
    links: usageLimits.links,
    documents: usageLimits.documents,
    conversationsInDataroom: usageLimits.conversationsInDataroom,
    usage: {
      links: links.length,
      documents: documents.length,
    },
  };

  return { limits, loading: false };
}
