"use client";

import { useState } from "react";

import { PaletteIcon } from "lucide-react";
import { toast } from "sonner";

import { BannerEditor } from "@/components/features/branding/banner-editor";
import { BrandingPreviewChrome } from "@/components/features/branding/branding-preview-chrome";
import {
  BrandingLinkPreviewForm,
  type BrandingLinkPreviewDraft,
} from "@/components/features/branding/branding-link-preview-form";
import { CollapsibleBrandingSection } from "@/components/features/branding/collapsible-branding-section";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { putFile } from "@/lib/files/put-file";
import { useMockViewer } from "@/mocks/hooks/use-mock-viewer";
import { useMockSession } from "@/mocks/hooks/use-mock-session";
import type { Team } from "@/mocks/schemas";

/**
 * PAGE-1504 (pin `ed19717`): upstream `pages/branding.tsx` re-exports the
 * `ee/features/branding` editor, which is absent from the checkout — the
 * page is rebuilt mock-backed per blueprint deviation #6 and folded into the
 * App Router `(dash)` group. The editor edits the viewer-store brand through
 * `updateBrand` (~300ms): the link-preview form commits its draft, asset
 * uploads route through the mock storage engine (`putFile`) before the brand
 * patch, the team switcher re-targets the brand, and the sticky preview panel
 * renders the ripple the viewer experience gets from the committed brand
 * (QA flow #3: viewer nav + sidebar reflect brand — the standalone viewer
 * page lands later and reads the same store).
 */

export default function BrandingPage() {
  const { brand, updateBrand } = useMockViewer();
  const { teams } = useMockSession();
  const [uploadingAsset, setUploadingAsset] = useState<"logo" | "banner" | null>(null);

  const activeTeamId = brand.teamId ?? teams[0]?.id ?? "";

  const handleApplyDraft = async (draft: BrandingLinkPreviewDraft) => {
    await updateBrand({
      brandColor: draft.brandColor,
      accentColor: draft.accentColor,
      welcomeMessage: draft.welcomeMessage,
      ctaLabel: draft.ctaLabel,
      ctaUrl: draft.ctaUrl,
      privacyPolicyUrl: draft.privacyPolicyUrl,
    });
    toast.success("Branding updated");
  };

  const handleAssetUpload = (asset: "logo" | "banner") => {
    return async (file: File) => {
      const teamId = activeTeamId;
      if (teamId === "") {
        toast.error("Select a team before uploading branding assets.");
        return;
      }
      setUploadingAsset(asset);
      try {
        const result = await putFile({ file, teamId });
        if (!result.data) {
          toast.error("Upload an image file (PNG, SVG or JPG).");
          return;
        }
        await updateBrand(asset === "logo" ? { logoUrl: result.data } : { bannerUrl: result.data });
        toast.success(asset === "logo" ? "Logo updated" : "Banner updated");
      } finally {
        setUploadingAsset(null);
      }
    };
  };

  const handleTeamChange = async (teamId: string) => {
    await updateBrand({ teamId });
    toast.success("Brand retargeted to the selected workspace");
  };

  return (
    <main className="p-4 pb-0 sm:m-4 sm:py-4">
      <section className="mb-4 flex flex-col justify-between gap-3 md:mb-8 lg:flex-row lg:items-center lg:mb-12">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Branding
          </h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Customize the viewer experience with your logo, colors, banner and
            welcome message — changes apply to every branded link.
          </p>
        </div>
        <div className="w-full sm:w-64">
          <TeamBrandSwitcher
            teams={teams}
            value={activeTeamId}
            onChange={(teamId) => void handleTeamChange(teamId)}
          />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 sm:m-4 sm:py-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          <CollapsibleBrandingSection
            title="Logo, colors & link preview"
            description="Welcome message, call-to-action and the colors viewers see."
            defaultOpen
          >
            <BrandingLinkPreviewForm
              brand={brand}
              uploadingAsset={uploadingAsset}
              onApply={(draft) => void handleApplyDraft(draft)}
              onLogoUpload={(file) => void handleAssetUpload("logo")(file)}
              onBannerUpload={(file) => void handleAssetUpload("banner")(file)}
            />
          </CollapsibleBrandingSection>

          <CollapsibleBrandingSection
            title="Banner"
            description="Wide strip rendered above the document pages."
          >
            <BannerEditor
              bannerUrl={brand.bannerUrl}
              brandColor={brand.brandColor}
              accentColor={brand.accentColor}
              uploading={uploadingAsset === "banner"}
              onUpload={(file) => void handleAssetUpload("banner")(file)}
            />
          </CollapsibleBrandingSection>
        </div>

        <div className="space-y-2 lg:sticky lg:top-4 lg:self-start">
          <p className="flex items-center gap-x-2 text-sm font-medium text-foreground">
            <PaletteIcon className="h-4 w-4 text-muted-foreground" />
            Live preview
          </p>
          <p className="text-xs text-muted-foreground">
            How a branded link renders for viewers with the saved brand.
          </p>
          <BrandingPreviewChrome brand={brand} />
        </div>
      </div>
    </main>
  );
}

/** Workspace picker re-targeting the edited brand (catalog `team-brand-switcher`). */
function TeamBrandSwitcher({
  teams,
  value,
  onChange,
}: {
  teams: Team[];
  value: string;
  onChange: (teamId: string) => void;
}) {
  if (teams.length === 0) {
    return null;
  }

  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label="Workspace brand">
        <SelectValue placeholder="Select workspace" />
      </SelectTrigger>
      <SelectContent>
        {teams.map((team) => (
          <SelectItem key={team.id} value={team.id}>
            {team.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
