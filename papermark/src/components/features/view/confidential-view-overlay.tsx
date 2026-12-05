/**
 * @file src/components/features/view/confidential-view-overlay.tsx
 * @description Clone fold of upstream
 * `ee/features/permissions/components/confidential-view/confidential-view-overlay`
 * (absent from the sparse checkout). The confidential-view permission surface:
 * a transparent full-viewport layer that blocks text selection / copy /
 * context-menu while the document stays scrollable, and engages the
 * pull-to-refresh body lock on touch devices. Rendered by the viewers whenever
 * the link sets `enableConfidentialView`.
 */
"use client";

import { useEffect } from "react";

import { useDisablePullToRefresh } from "@/lib/hooks/use-disable-pull-to-refresh";
import type { Rotation } from "@/lib/hooks/use-fullscreen";

export function ConfidentialViewOverlay({
  navbarAbove = false,
  rotation = 0,
}: {
  /** Lift the overlay below a visible viewer navbar (upside-down rotations). */
  navbarAbove?: boolean;
  /** Active presentation rotation — quarter turns drop the navbar clearance. */
  rotation?: Rotation;
}) {
  useDisablePullToRefresh(true);

  useEffect(() => {
    const blockCopy = (event: ClipboardEvent) => {
      event.preventDefault();
    };
    const blockContextMenu = (event: MouseEvent) => {
      event.preventDefault();
    };
    document.addEventListener("copy", blockCopy);
    document.addEventListener("contextmenu", blockContextMenu);
    return () => {
      document.removeEventListener("copy", blockCopy);
      document.removeEventListener("contextmenu", blockContextMenu);
    };
  }, []);

  const quarterTurn = rotation === 90 || rotation === 270;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-40 select-none ${navbarAbove && !quarterTurn ? "top-14" : ""}`}
      style={{ pointerEvents: "none" }}
    >
      <style>{`body { user-select: none; -webkit-user-select: none; }`}</style>
    </div>
  );
}
