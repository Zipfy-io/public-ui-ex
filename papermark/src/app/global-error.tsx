"use client";

/**
 * App Router global error boundary (`src/app/global-error.tsx`).
 * Not present upstream at the pin (`ed19717`); per the Next.js contract it
 * renders its own `<html>`/`<body>` and stays dependency-light so it can
 * paint even when the rest of the app shell failed to load. Styled with the
 * upstream shadcn token set.
 */

import { useEffect } from "react";

import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="bg-background text-foreground">
        <main
          style={{ minHeight: "100svh" }}
          className="flex flex-col items-center justify-center gap-6 p-8 text-center"
        >
          <div
            style={{ width: 56, height: 56 }}
            className="flex items-center justify-center rounded-full bg-destructive/10"
          >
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
              A critical error occurred and the application could not be
              rendered.
            </p>
          </div>
          <Button onClick={reset}>Try again</Button>
        </main>
      </body>
    </html>
  );
}
