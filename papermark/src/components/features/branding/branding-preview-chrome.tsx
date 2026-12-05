"use client";

import { ChevronRightIcon } from "lucide-react";

import type { ViewerBrand } from "@/mocks/schemas";

/**
 * PAGE-1504.2 (rebuilt — blueprint deviation #6): catalog-named
 * `branding-preview-chrome` (upstream `ee/features/branding/components/`
 * absent from the checkout). Renders the mock link-viewer chrome with the
 * brand applied — banner strip, logo header, welcome message, brand-colored
 * CTA and the privacy-policy footer — so the editor shows the ripple the
 * viewer experience will get when the standalone viewer page assembles
 * (QA flow #3: viewer nav + sidebar reflect brand).
 */
export function BrandingPreviewChrome({ brand }: { brand: ViewerBrand }) {
  const hasCta = Boolean(brand.ctaLabel && brand.ctaUrl);

  return (
    <div className="overflow-hidden rounded-lg border bg-background">
      {brand.bannerUrl ? (
        <div
          className="h-16 w-full bg-cover bg-center"
          style={{
            backgroundImage: brand.bannerUrl.startsWith("http")
              ? `url(${brand.bannerUrl})`
              : `linear-gradient(to right, ${brand.brandColor}, ${brand.accentColor ?? brand.brandColor})`,
          }}
          aria-hidden
        />
      ) : (
        <div
          className="h-2 w-full"
          style={{ backgroundColor: brand.brandColor }}
          aria-hidden
        />
      )}

      <div className="space-y-4 p-4">
        <div className="flex items-center gap-x-2">
          {brand.logoUrl ? (
            <img
              src={brand.logoUrl}
              alt="Brand logo"
              className="h-8 w-8 rounded border object-contain p-0.5"
            />
          ) : null}
          <div
            className="h-2 w-24 rounded-full"
            style={{ backgroundColor: brand.accentColor ?? brand.brandColor, opacity: 0.35 }}
            aria-hidden
          />
        </div>

        <p className="text-sm text-foreground">
          {brand.welcomeMessage ?? "Welcome to the document."}
        </p>

        {hasCta ? (
          <a
            href={brand.ctaUrl ?? "#"}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-x-1 rounded-md px-3 py-1.5 text-sm font-medium text-white"
            style={{ backgroundColor: brand.brandColor }}
          >
            {brand.ctaLabel}
            <ChevronRightIcon className="h-4 w-4" />
          </a>
        ) : null}

        {brand.privacyPolicyUrl ? (
          <p className="text-xs text-muted-foreground">
            Protected by{" "}
            <a
              href={brand.privacyPolicyUrl}
              target="_blank"
              rel="noreferrer"
              className="underline"
              style={{ color: brand.brandColor }}
            >
              privacy policy
            </a>
          </p>
        ) : null}
      </div>
    </div>
  );
}
