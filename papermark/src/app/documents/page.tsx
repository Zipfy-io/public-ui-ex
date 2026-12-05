"use client";

import { useRouter, useSearchParams } from "next/navigation";

import { Suspense, useEffect } from "react";

import LoadingSpinner from "@/components/ui/loading-spinner";

/**
 * PAGE-0602 (pin `ed19717`): upstream `pages/documents/index.tsx` is the full
 * "All Documents" workspace listing. The clone folds the workspace into
 * `/dashboard` (PAGE-0601) — the legacy `/documents` route stays alive as a
 * client redirect shim so old links keep working. The full implementation
 * carries the workspace query string (`q`/`page`/`limit`/`folder`/`sort`…)
 * through to `/dashboard`, dropping only the upstream invitation handshake
 * (the mock session provider has no invitation inbox to resolve).
 */

/** Query params worth carrying across the legacy redirect. */
const CARRIED_QUERY_KEYS = ["q", "page", "limit", "folder", "sort", "tag"];

export default function DocumentsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[60vh] items-center justify-center">
          <LoadingSpinner className="h-6 w-6 text-muted-foreground" />
        </div>
      }
    >
      <LegacyDocumentsRedirect />
    </Suspense>
  );
}

function LegacyDocumentsRedirect() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const params = new URLSearchParams();
    for (const key of CARRIED_QUERY_KEYS) {
      const value = searchParams.get(key);
      if (value !== null) {
        params.set(key, value);
      }
    }
    const query = params.toString();
    router.replace(query ? `/dashboard?${query}` : "/dashboard");
  }, [router, searchParams]);

  return (
    <div className="flex h-[60vh] items-center justify-center">
      <LoadingSpinner className="h-6 w-6 text-muted-foreground" />
    </div>
  );
}
