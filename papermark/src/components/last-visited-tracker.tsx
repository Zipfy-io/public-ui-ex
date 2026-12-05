"use client";

import { useTrackLastVisited } from "@/lib/hooks/use-last-visited";

/**
 * The upstream global last-visited recorder (`pages/_app.tsx`
 * `LastVisitedTracker`, SHELL-001): null render — the hook records the
 * visit. Client boundary so the server `(dash)` layout can mount it.
 */
export function LastVisitedTracker() {
  useTrackLastVisited();
  return null;
}
