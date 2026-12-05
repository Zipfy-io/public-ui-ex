"use client";

import { GlobeIcon, LinkIcon, MailIcon, Share2Icon } from "lucide-react";

import type { ViewerBrand } from "@/mocks/schemas";

/**
 * House sibling of the branding family (catalog PAGE-1007.1 — the upstream
 * `branding-social-preview-readonly` ee component is absent from the
 * checkout): the read-only social-card preview of how a shared dataroom
 * link renders — logo, accent-tinted title strip, description and the
 * social links row.
 */
export function BrandingSocialPreviewReadonly({
  brand,
  title,
  description,
}: {
  brand: ViewerBrand;
  title: string;
  description: string;
}) {
  const accent = brand.accentColor ?? brand.brandColor;
  return (
    <div className="overflow-hidden rounded-lg border">
      <div
        className="flex items-center gap-2 px-4 py-3"
        style={{ backgroundColor: `${accent}1A` }}
      >
        {brand.logoUrl ? (
          <img
            src={brand.logoUrl}
            alt={title}
            className="h-6 w-6 rounded object-contain"
          />
        ) : (
          <GlobeIcon className="h-5 w-5 text-muted-foreground" />
        )}
        <p className="truncate text-sm font-medium" style={{ color: accent }}>
          {title}
        </p>
      </div>
      <div className="space-y-2 px-4 py-3">
        <p className="line-clamp-2 text-sm text-muted-foreground">{description}</p>
        <div className="flex items-center gap-3 text-muted-foreground">
          <Share2Icon className="h-4 w-4" />
          <LinkIcon className="h-4 w-4" />
          <MailIcon className="h-4 w-4" />
        </div>
      </div>
    </div>
  );
}
