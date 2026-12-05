import type { ReactNode } from "react";

/**
 * [SHELL-005.2] The viewer route-family layout (the contract's
 * `(view)/layout.tsx`, normalized to the existing ungrouped `view/`
 * segment — the 8 viewer pages landed at `src/app/view/**` before the
 * group existed and route groups add no URL segments, so this segment
 * layout gives the family the identical mount point without moving
 * routes). Upstream renders viewer routes provider-free through
 * `_app.tsx`'s `EXCLUDED_PATHS` branch — the clone's dash provider stack
 * lives in the `(dash)` group and each viewer page mounts its own per-link
 * providers (ViewerI18nProvider, the access-gate shells, per-link
 * metadata), so this boundary stays a DOM-neutral passthrough: any wrapper
 * element here would sit between the fixed-position viewer chrome and the
 * viewport.
 */

export default function ViewLayout({ children }: { children: ReactNode }) {
  return children;
}
