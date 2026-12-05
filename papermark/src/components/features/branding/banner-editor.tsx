"use client";

import { useState } from "react";

import { LogoUpload } from "@/components/features/branding/logo-upload";

/**
 * PAGE-1504.2 (rebuilt — blueprint deviation #6): catalog-named
 * `banner-editor` (upstream `ee/features/branding/components/` absent from
 * the checkout). Previews the banner strip the way the viewer chrome renders
 * it and routes the replacement upload to the caller (mock storage + viewer
 * store commit in the wiring page).
 */
export function BannerEditor({
  bannerUrl,
  brandColor,
  accentColor,
  uploading = false,
  onUpload,
}: {
  bannerUrl: string | null;
  brandColor: string;
  accentColor: string | null;
  uploading?: boolean;
  onUpload: (file: File) => void;
}) {
  const [broken, setBroken] = useState<boolean>(false);

  const showImage = Boolean(bannerUrl) && !broken;

  return (
    <div className="space-y-3">
      <div
        className="flex h-24 w-full items-center justify-center overflow-hidden rounded-lg border bg-cover bg-center"
        style={
          showImage
            ? { backgroundImage: `url(${bannerUrl})` }
            : bannerUrl
              ? undefined
              : {
                  backgroundColor: brandColor,
                  backgroundImage: `linear-gradient(to right, ${brandColor}, ${accentColor ?? brandColor})`,
                }
        }
      >
        {showImage ? (
          <img
            src={bannerUrl ?? undefined}
            alt="Brand banner preview"
            className="h-full w-full object-cover"
            onError={() => setBroken(true)}
          />
        ) : (
          <span className="text-xs text-white/90">
            {bannerUrl
              ? "Saved banner unavailable — upload a replacement."
              : "Fallback gradient banner (brand + accent colors)."}
          </span>
        )}
      </div>

      <LogoUpload
        id="brand-banner-editor-upload"
        label="Banner image"
        description="Wide strip shown above the document pages (fallback: brand gradient)."
        currentUrl={bannerUrl}
        uploading={uploading}
        onUpload={(file) => {
          setBroken(false);
          onUpload(file);
        }}
      />
    </div>
  );
}
