"use client";

import { useEffect } from "react";

/**
 * @file src/app/(auth)/verify/invitation/status/ClientRedirect.tsx
 * @description 1:1 port of upstream `app/(auth)/verify/invitation/status/ClientRedirect.tsx`
 * (pin `ed19717`) — strips the `?token=` query from the address bar once the
 * invitation is expired or revoked, so a refresh doesn't re-evaluate the
 * dead token.
 */

export default function CleanUrlOnExpire({
  shouldClean,
}: {
  shouldClean: boolean;
}) {
  useEffect(() => {
    if (shouldClean && typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.search = "";
      window.history.replaceState({}, "", url.toString());
    }
  }, [shouldClean]);

  return null;
}
