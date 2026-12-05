/**
 * Papermark UI Clone — Mock Data Layer: async simulation helper.
 *
 * Every mock store action (fetch/update/delete) resolves through this helper
 * so loading states behave like real SWR-backed components: a ~300ms latency
 * with a ±80ms jitter so spinners/skeletons are exercised realistically.
 */

const DEFAULT_LATENCY_MS = 300;
const MAX_JITTER_MS = 80;

export async function simulateAsync<T>(value: T | (() => T), ms = DEFAULT_LATENCY_MS): Promise<T> {
  const jitter = Math.round((Math.random() * 2 - 1) * MAX_JITTER_MS);
  const delay = Math.max(0, ms + jitter);
  const resolveValue = (): T =>
    typeof value === "function" ? (value as () => T)() : value;

  return new Promise<T>((resolve) => {
    setTimeout(() => {
      resolve(resolveValue());
    }, delay);
  });
}
