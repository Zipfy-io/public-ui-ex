"use client";

/**
 * @file src/components/hooks/use-optimistic-update.ts
 * @description Fold of upstream `components/hooks/use-optimistic-update.tsx`
 * (pin `ed19717`) — the SWR `mutate` optimistic engine severs to a React
 * state cache with the same `{data, isLoading, update(fn, optimisticData)}`
 * contract and the verbatim `toast.promise` copy ladder. The `url` stays in
 * the signature as the cache key label for parity.
 */
import { useCallback, useEffect, useState } from "react";

import { toast } from "sonner";

import { simulateAsync } from "@/mocks/simulate-async";

export function useOptimisticUpdate<T>(
  url: string,
  toastCopy?: { loading: string; success: string; error: string },
) {
  void url;
  const [data, setData] = useState<T | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // The severed GET resolves empty on the first tick so consumers render the
  // loading state once, like the network-backed upstream.
  useEffect(() => {
    let active = true;
    simulateAsync(true).then(() => {
      if (active) setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const update = useCallback(
    async (fn: (data: T) => Promise<T>, optimisticData: T) => {
      setData(optimisticData);
      const promise = (async () => {
        await simulateAsync(true);
        const next = await fn(optimisticData);
        setData(next);
        return next;
      })();
      return toast.promise(promise, {
        loading: toastCopy?.loading || "Updating...",
        success: toastCopy?.success || "Successfully updated",
        error: toastCopy?.error || "Failed to update",
      });
    },
    [toastCopy],
  );

  return { data, isLoading, update };
}
