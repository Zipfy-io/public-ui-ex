"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { LogoUpload } from "@/components/features/branding/logo-upload";
import { BrandColorPicker } from "@/components/features/branding/color-picker";
import type { ViewerBrand } from "@/mocks/schemas";

/** Editable `ViewerBrand` fields of the link-preview form. */
export interface BrandingLinkPreviewDraft {
  welcomeMessage: string;
  ctaLabel: string;
  ctaUrl: string;
  privacyPolicyUrl: string;
  brandColor: string;
  accentColor: string;
}

/**
 * PAGE-1504.1 (rebuilt — blueprint deviation #6): catalog-named
 * `branding-link-preview-form` (upstream `ee/features/branding/components/`
 * absent from the checkout). Edits the viewer-gate fields of the team brand —
 * welcome message, CTA label/url, privacy policy url and the brand/accent
 * colors — with local draft state and invalid-URL error states; "Apply"
 * hands the draft to the parent, which commits it through the viewer store.
 */
export function BrandingLinkPreviewForm({
  brand,
  onApply,
  onLogoUpload,
  onBannerUpload,
  uploadingAsset,
}: {
  brand: ViewerBrand;
  onApply: (draft: BrandingLinkPreviewDraft) => void;
  onLogoUpload: (file: File) => void;
  onBannerUpload: (file: File) => void;
  uploadingAsset?: "logo" | "banner" | null;
}) {
  const [welcomeMessage, setWelcomeMessage] = useState<string>(brand.welcomeMessage ?? "");
  const [ctaLabel, setCtaLabel] = useState<string>(brand.ctaLabel ?? "");
  const [ctaUrl, setCtaUrl] = useState<string>(brand.ctaUrl ?? "");
  const [privacyPolicyUrl, setPrivacyPolicyUrl] = useState<string>(brand.privacyPolicyUrl ?? "");
  const [brandColor, setBrandColor] = useState<string>(brand.brandColor);
  const [accentColor, setAccentColor] = useState<string>(brand.accentColor ?? "#0EA5E9");
  const [urlError, setUrlError] = useState<string | null>(null);

  useEffect(() => {
    setWelcomeMessage(brand.welcomeMessage ?? "");
    setCtaLabel(brand.ctaLabel ?? "");
    setCtaUrl(brand.ctaUrl ?? "");
    setPrivacyPolicyUrl(brand.privacyPolicyUrl ?? "");
    setBrandColor(brand.brandColor);
    setAccentColor(brand.accentColor ?? "#0EA5E9");
  }, [brand]);

  const optionalUrlIsValid = (value: string): boolean => {
    if (value.trim() === "") return true;
    try {
      const parsed = new URL(value.trim());
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  };

  const handleApply = () => {
    const ctaOk = optionalUrlIsValid(ctaUrl);
    const privacyOk = optionalUrlIsValid(privacyPolicyUrl);
    if (!ctaOk || !privacyOk) {
      setUrlError("Enter a full URL starting with http:// or https://, or leave the field empty.");
      return;
    }
    setUrlError(null);
    onApply({
      welcomeMessage,
      ctaLabel,
      ctaUrl,
      privacyPolicyUrl,
      brandColor,
      accentColor,
    });
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <LogoUpload
          id="brand-logo-upload"
          label="Logo"
          description="Shown in the viewer header and access gate."
          currentUrl={brand.logoUrl}
          uploading={uploadingAsset === "logo"}
          onUpload={onLogoUpload}
        />
        <LogoUpload
          id="brand-banner-upload"
          label="Banner"
          description="Strip rendered above the document pages."
          currentUrl={brand.bannerUrl}
          uploading={uploadingAsset === "banner"}
          onUpload={onBannerUpload}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="brand-welcome-message">Welcome message</Label>
        <Textarea
          id="brand-welcome-message"
          value={welcomeMessage}
          onChange={(event) => setWelcomeMessage(event.target.value)}
          placeholder="Welcome — sign in with your verified email to enter the data room."
          rows={3}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="brand-cta-label">CTA label</Label>
          <Input
            id="brand-cta-label"
            value={ctaLabel}
            onChange={(event) => setCtaLabel(event.target.value)}
            placeholder="Visit Acme"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="brand-cta-url">CTA URL</Label>
          <Input
            id="brand-cta-url"
            value={ctaUrl}
            onChange={(event) => setCtaUrl(event.target.value)}
            placeholder="https://acme.com"
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="brand-privacy-url">Privacy policy URL</Label>
        <Input
          id="brand-privacy-url"
          value={privacyPolicyUrl}
          onChange={(event) => setPrivacyPolicyUrl(event.target.value)}
          placeholder="https://acme.com/privacy"
        />
        {urlError ? (
          <p className="text-xs text-red-600 dark:text-red-400">{urlError}</p>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <BrandColorPicker
          id="brand-color"
          label="Brand color"
          value={brandColor}
          onChange={setBrandColor}
          description="Buttons, links and the access-gate accent."
        />
        <BrandColorPicker
          id="brand-accent-color"
          label="Accent color"
          value={accentColor}
          onChange={setAccentColor}
          description="Secondary highlights behind the brand color."
        />
      </div>

      <div className="flex justify-end">
        <Button type="button" onClick={handleApply}>
          Apply changes
        </Button>
      </div>
    </div>
  );
}
