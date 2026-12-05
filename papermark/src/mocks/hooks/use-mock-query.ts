/**
 * Papermark UI Clone — Mock Data Layer: shared async query hook. Extracted
 * from `use-mock-analytics.ts` (ZIP-4221) so the dataroom stats hooks can
 * share the same `simulateAsync`-backed `loading → data` lifecycle.
 */

import { useEffect, useState } from "react";

import { simulateAsync } from "@/mocks/simulate-async";

export interface MockQueryResult<T> {
  data: T;
  loading: boolean;
}

/**
 * Runs `compute` through `simulateAsync` on mount and whenever `deps`
 * changes, keeping the previous payload visible while loading (the
 * `keepPreviousData` behavior of the upstream data hooks).
 */
export function useMockQuery<T>(compute: () => T, deps: readonly unknown[]): MockQueryResult<T> {
  const [snapshot, setSnapshot] = useState<MockQueryResult<T>>(() => ({
    data: compute(),
    loading: true,
  }));

  useEffect(() => {
    let cancelled = false;
    setSnapshot((previous) => ({ data: previous.data, loading: true }));
    void simulateAsync(compute).then((data) => {
      if (!cancelled) setSnapshot({ data, loading: false });
    });
    return () => {
      cancelled = true;
    };
    // Deps are provided explicitly by each hook (id / range / store slices).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return snapshot;
}
