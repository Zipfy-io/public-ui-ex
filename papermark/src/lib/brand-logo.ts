/**
 * @file src/lib/brand-logo.ts
 * @description Clone fold of upstream `ee/features/branding/lib/brand-logo`
 * (absent from the sparse checkout — the catalog routes this surface to the
 * viewer-store brand). Resolves the logo an access form / viewer nav should
 * render: a custom uploaded logo when the brand carries one, otherwise the
 * bundled Papermark logotype.
 */
import type { ViewerExperienceBrand } from "@/mocks/viewer-data";

export type ResolvedBrandLogo =
  | { kind: "custom"; src: string }
  | { kind: "papermark"; src: string }
  | { kind: "none" };

/** Bundled Papermark logotype served from `public/_static`. */
export const DEFAULT_BRAND_LOGO_SRC = "/_static/papermark-logo.svg";

/**
 * Resolve the brand logo for a viewer surface. `kind: "custom"` lets callers
 * render the admin-uploaded asset (e.g. the access-form light navbar),
 * `kind: "papermark"` keeps the house Papermark mark, and `kind: "none"`
 * remains available for the white-label flag (not set on mock brands).
 */
export function resolveBrandLogo(
  brand?: Partial<ViewerExperienceBrand> | null,
): ResolvedBrandLogo {
  const logoUrl = brand?.logoUrl;
  if (logoUrl && logoUrl.length > 0) {
    return { kind: "custom", src: logoUrl };
  }
  return { kind: "papermark", src: DEFAULT_BRAND_LOGO_SRC };
}
