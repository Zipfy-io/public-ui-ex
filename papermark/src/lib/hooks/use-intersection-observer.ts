/**
 * Intersection-observer utility hook. Not present at the upstream pin
 * (`ed19717`); the issue mandates this destination path as the shared hook
 * home for lazy/viewport-triggered viewer panels. Uses the callback-ref
 * pattern so conditionally rendered targets are observed as soon as they
 * mount.
 */

import { useCallback, useEffect, useState } from "react";
import type { Ref } from "react";

export interface UseIntersectionObserverOptions extends IntersectionObserverInit {
  /** Set to false to pause observation without unmounting the target. */
  enabled?: boolean;
}

export function useIntersectionObserver<T extends Element>(
  options?: UseIntersectionObserverOptions,
): [Ref<T>, boolean] {
  const { enabled = true, root, rootMargin, threshold } = options ?? {};
  const [node, setNode] = useState<T | null>(null);
  const [isIntersecting, setIsIntersecting] = useState(false);

  useEffect(() => {
    if (!enabled || !node || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        setIsIntersecting(entry?.isIntersecting ?? false);
      },
      { root, rootMargin, threshold },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled, node, root, rootMargin, threshold]);

  const ref = useCallback((element: T | null) => setNode(element), []);

  return [ref, isIntersecting];
}
