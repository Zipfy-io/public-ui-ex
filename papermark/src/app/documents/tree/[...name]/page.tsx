"use client";

import { useParams, useRouter } from "next/navigation";

import { Suspense, useEffect } from "react";

import LoadingSpinner from "@/components/ui/loading-spinner";

/**
 * PAGE-0605 (pin `ed19717`): upstream `pages/documents/tree/[...name].tsx`
 * renders the folder listing. The clone folds the folder view into
 * `/dashboard?folder=<path>` (PAGE-0601) — the catch-all route stays alive
 * as a client redirect shim so `HiddenFolderCard` links and legacy
 * `/documents/tree/...` URLs land on the dashboard's folder scope.
 */

export default function DocumentTreePage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[60vh] items-center justify-center">
          <LoadingSpinner className="h-6 w-6 text-muted-foreground" />
        </div>
      }
    >
      <DocumentTreeRedirect />
    </Suspense>
  );
}

function DocumentTreeRedirect() {
  const router = useRouter();
  // Catch-all segments: /documents/tree/Sales/Pitches → name = ["Sales", "Pitches"].
  const params = useParams<{ name: string[] }>();
  const name = Array.isArray(params.name) ? params.name : [params.name].filter(Boolean);

  useEffect(() => {
    const folder = name.join("/");
    router.replace(
      folder
        ? `/dashboard?folder=${encodeURIComponent(folder)}`
        : "/dashboard",
    );
  }, [router, name]);

  return (
    <div className="flex h-[60vh] items-center justify-center">
      <LoadingSpinner className="h-6 w-6 text-muted-foreground" />
    </div>
  );
}
