/**
 * @file src/lib/analytics.ts
 * @description Noop analytics replacement for the severed upstream
 * `lib/analytics` (`@jitsu/js` + `posthog-js`) — the blueprint's mandated
 * `track()` noop (§2 Global Sever Map). The viewer flows keep their
 * `capture`/`identify` call-shapes; product-event capture lands in the
 * `trackMockEvent` event sink (`@/mocks/api/event-sink`) where a flow needs a
 * durable record.
 */
export interface AnalyticsBridge {
  capture: (event: string, properties?: Record<string, unknown>) => void;
  identify: (distinctId?: string, properties?: Record<string, unknown>) => void;
}

/** Noop client analytics bridge — capture/identify are intentional no-ops. */
export function useAnalytics(): AnalyticsBridge {
  return {
    capture: () => undefined,
    identify: () => undefined,
  };
}

/** Server-side tracking sever — the Jitsu client folds to a noop record. */
export const identifyUser = (_userId: string): void => undefined;

export const trackAnalytics = (_args: unknown): void => undefined;
