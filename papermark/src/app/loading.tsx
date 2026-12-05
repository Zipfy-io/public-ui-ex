/**
 * App Router route loading state (`src/app/loading.tsx`).
 * Upstream ships no root loading file at the pin (`ed19717`); the house
 * `LoadingSpinner` atom (upstream parity) centers on the background token.
 */

import LoadingSpinner from "@/components/ui/loading-spinner";
import { cn } from "@/lib/utils";

export default function Loading() {
  return (
    <div
      className={cn(
        "bg-background text-foreground",
        "flex min-h-svh items-center justify-center p-8",
      )}
      role="status"
      aria-label="Loading"
    >
      <LoadingSpinner className="text-muted-foreground" />
    </div>
  );
}
