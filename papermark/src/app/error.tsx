"use client";

/**
 * App Router route error boundary (`src/app/error.tsx`).
 * Upstream ships no root error boundary at the pin (`ed19717`); this one is
 * styled with the upstream shadcn token set (bg-background / text-foreground /
 * muted foregrounds) and the house Button atom.
 */

import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Surface the digest for support correlation, mirroring the upstream
    // logging convention for route-level failures.
    console.error(error);
  }, [error]);

  return (
    <main
      className={cn(
        "bg-background text-foreground",
        "flex min-h-svh flex-col items-center justify-center gap-6 p-8 text-center",
      )}
    >
      <div className="flex size-14 items-center justify-center rounded-full bg-destructive/10">
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-destructive"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      </div>
      <div className="space-y-2">
        <h1 className="text-xl font-medium tracking-tight">
          Something went wrong
        </h1>
        <p className="max-w-md text-sm text-muted-foreground">
          An unexpected error occurred while rendering this page
          {error.digest ? (
            <span className="block pt-1 font-mono text-xs text-muted-foreground/70">
              digest: {error.digest}
            </span>
          ) : null}
        </p>
      </div>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}
