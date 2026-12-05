"use client";

import { Suspense, useMemo, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { Check, CircleHelpIcon, Copy } from "lucide-react";
import { toast } from "sonner";

import SettingsTabs from "@/components/features/datarooms/settings/settings-tabs";
import DataroomTagSection from "@/components/features/datarooms/settings/dataroom-tag-section";
import DuplicateDataroom from "@/components/features/datarooms/settings/duplicate-dataroom";
import NotificationSettings from "@/components/features/datarooms/settings/notification-settings";
import BulkDownloadSettings from "@/components/features/datarooms/settings/bulk-download-settings";
import PermissionSettings from "@/components/features/datarooms/settings/permission-settings";
import IntroductionSettings from "@/components/features/datarooms/settings/introduction-settings";
import DeleteDataroom from "@/components/features/datarooms/settings/delete-dataroom";
import FreezeSettings from "@/components/features/datarooms/settings/freeze-settings";
import DataroomTeamMembers from "@/components/features/datarooms/settings/dataroom-team-members";
import RequestListSettingsCard from "@/components/features/datarooms/settings/request-list-settings-card";
import { AgentsSettingsCard } from "@/components/features/datarooms/settings/agents-settings-card";
import { BrandingLinkPreviewForm } from "@/components/features/branding/branding-link-preview-form";
import type { BrandingLinkPreviewDraft } from "@/components/features/branding/branding-link-preview-form";
import { BrandingPreviewChrome } from "@/components/features/branding/branding-preview-chrome";
import { BrandingSocialPreviewReadonly } from "@/components/features/branding/branding-social-preview-readonly";
import { VisitorLanguageCard } from "@/components/features/branding/visitor-language-card";
import { Button } from "@/components/ui/button";
import { BadgeTooltip } from "@/components/ui/tooltip";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Form } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useDataroom } from "@/mocks/hooks/use-mock-datarooms";
import { useDataroomsStore } from "@/mocks/stores/datarooms-store";
import { useViewerBrand } from "@/mocks/hooks/use-mock-viewer";
import { useViewerStore } from "@/mocks/stores/viewer-store";
import { putFile } from "@/lib/files/put-file";

/**
 * [PAGE-1021..1027 + PAGE-1007] /datarooms/[id]/settings — the dataroom
 * settings surface. The eight upstream settings routes fold onto one
 * `?section=` query-param route (the PAGE-1101 `/settings?section=` norm,
 * pitfall-136): general (the upstream settings/index.tsx Form trio + tag
 * section + agents + request-list + duplicate + dataroom-ID cards),
 * introduction, notifications, downloads, file-permissions, branding
 * (rebuilt forms wired to the viewer-store brand), team, danger.
 */
export default function DataroomSettingsPage() {
  return (
    <Suspense fallback={<SettingsLoading />}>
      <DataroomSettingsContent />
    </Suspense>
  );
}

function SettingsLoading() {
  return (
    <div className="relative mx-2 mb-10 mt-4 space-y-8 overflow-hidden px-1 sm:mx-3 md:mx-5 md:mt-5 lg:mx-7 lg:mt-8 xl:mx-10">
      <div className="space-y-1">
        <h3 className="text-2xl font-semibold tracking-tight text-foreground">
          Loading...
        </h3>
      </div>
    </div>
  );
}

function DataroomSettingsContent() {
  const params = useParams<{ id: string }>();
  const dataroomId = params.id;
  const searchParams = useSearchParams();
  const rawSection = searchParams.get("section") ?? "general";
  // Unknown sections resolve to the general fallback (pitfall-136 norm).
  const section = [
    "general",
    "introduction",
    "notifications",
    "downloads",
    "file-permissions",
    "branding",
    "team",
    "danger",
  ].includes(rawSection)
    ? rawSection
    : "general";

  const { dataroom, loading } = useDataroom(dataroomId);
  const settings = useDataroomsStore((state) => state.dataroomSettings[dataroomId]);

  if (loading && !dataroom) {
    return <SettingsLoading />;
  }

  if (!dataroom) {
    return (
      <div className="relative mx-2 mb-10 mt-4 space-y-8 overflow-hidden px-1 sm:mx-3 md:mx-5 md:mt-5 lg:mx-7 lg:mt-8 xl:mx-10">
        <h3 className="text-2xl font-semibold tracking-tight text-foreground">
          Data room not found
        </h3>
      </div>
    );
  }

  return (
    <div className="relative mx-2 mb-10 mt-4 space-y-8 overflow-hidden px-1 sm:mx-3 md:mx-5 md:mt-5 lg:mx-7 lg:mt-8 xl:mx-10">
      <div className="space-y-1">
        <h3 className="text-2xl font-semibold tracking-tight text-foreground">
          Data Room Settings
        </h3>
        <p className="flex flex-row items-center gap-2 text-sm text-muted-foreground">
          Configure your data room settings.
          <BadgeTooltip
            linkText="Learn more"
            content="Learn about data room configuration options."
            key="settings"
            link="https://www.papermark.com/help/article/create-data-room"
          >
            <CircleHelpIcon className="h-4 w-4 shrink-0 text-muted-foreground hover:text-foreground" />
          </BadgeTooltip>
        </p>
      </div>

      <div className="grid gap-8 md:grid-cols-[220px_1fr]">
        <SettingsTabs dataroomId={dataroomId} currentSection={section} />

        <div className="grid gap-6">
          {section === "general" && (
            <GeneralSection dataroomId={dataroomId} />
          )}
          {section === "introduction" && (
            <IntroductionSettings dataroomId={dataroomId} />
          )}
          {section === "notifications" && (
            <NotificationSettings dataroomId={dataroomId} />
          )}
          {section === "downloads" && (
            <BulkDownloadSettings dataroomId={dataroomId} />
          )}
          {section === "file-permissions" && (
            <PermissionSettings dataroomId={dataroomId} />
          )}
          {section === "branding" && (
            <BrandingSection dataroomId={dataroomId} dataroomName={dataroom.name} />
          )}
          {section === "team" && (
            <DataroomTeamMembers
              dataroomId={dataroomId}
              dataroomName={dataroom.name}
            />
          )}
          {section === "danger" && (
            <DangerSection dataroomId={dataroomId} dataroomName={dataroom.name} />
          )}
        </div>
      </div>
    </div>
  );
}

function GeneralSection({ dataroomId }: { dataroomId: string }) {
  const { dataroom } = useDataroom(dataroomId);
  const settings = useDataroomsStore((state) => state.dataroomSettings[dataroomId]);
  const [isCopied, setIsCopied] = useState(false);

  const updateSettings = async (
    patch: Record<string, string | boolean | null>,
    successMessage: string,
  ) => {
    await useDataroomsStore.getState().updateDataroomSettings(dataroomId, patch);
    toast.success(successMessage);
  };

  if (!dataroom) return null;

  return (
    <div className="grid gap-6">
      <Form
        title="Dataroom Name"
        description="This is the public name of your data room visible to all viewers."
        inputAttrs={{
          name: "name",
          placeholder: "My Dataroom",
          maxLength: 156,
        }}
        defaultValue={dataroom.name}
        helpText="Max 156 characters"
        handleSubmit={(updateData) =>
          updateSettings(
            { name: (updateData as { name?: string }).name ?? "" },
            "Successfully updated dataroom name!",
          )
        }
      />
      <Form
        title="Internal Name"
        description="A private name only visible to you. Useful for distinguishing multiple data rooms with the same public name."
        inputAttrs={{
          name: "internalName",
          placeholder: "e.g., Series A - Sequoia, Buyer Group A",
          maxLength: 156,
        }}
        defaultValue={settings?.internalName ?? ""}
        helpText="Max 156 characters. Leave empty to remove."
        handleSubmit={(updateData) =>
          updateSettings(
            { internalName: (updateData as { internalName?: string }).internalName || null },
            "Successfully updated internal name!",
          )
        }
      />
      <Form
        title="Show Last Updated"
        description="Display the last updated date on your dataroom banner."
        inputAttrs={{
          name: "showLastUpdated",
          type: "checkbox",
          placeholder: "Show last updated date",
        }}
        defaultValue={String(settings?.showLastUpdated ?? true)}
        helpText="When enabled, visitors will see when the dataroom was last updated."
        handleSubmit={(updateData) =>
          updateSettings(
            { showLastUpdated: (updateData as { showLastUpdated?: string }).showLastUpdated === "true" },
            "Successfully updated display settings!",
          )
        }
      />
      <DataroomTagSection
        dataroomId={dataroom.id}
        teamId={dataroom.teamId}
        initialTags={(settings?.tagIds ?? []).map((tagId) => ({
          tag: { id: tagId, name: tagId, color: "blue", description: null },
        }))}
      />
      <AgentsSettingsCard
        dataroomId={dataroom.id}
        agentsEnabled={settings?.agentsEnabled ?? false}
      />
      {settings?.requestListEnabled ? (
        <RequestListSettingsCard
          dataroomId={dataroom.id}
          requestListEnabled={settings.requestListEnabled}
        />
      ) : null}
      <DuplicateDataroom dataroomId={dataroom.id} />
      <DataroomIdCard dataroomId={dataroom.id} isCopied={isCopied} setIsCopied={setIsCopied} />
    </div>
  );
}

function DataroomIdCard({
  dataroomId,
  isCopied,
  setIsCopied,
}: {
  dataroomId: string;
  isCopied: boolean;
  setIsCopied: (copied: boolean) => void;
}) {
  return (
    <Card className="bg-transparent">
      <CardHeader>
        <CardTitle>Dataroom ID</CardTitle>
        <CardDescription>Unique ID of your dataroom on Papermark.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center space-x-2">
          <div className="relative w-full max-w-md">
            <Input value={dataroomId} className="pr-10 font-mono" readOnly />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
              onClick={() => {
                navigator.clipboard.writeText(dataroomId);
                toast.success("Dataroom ID copied to clipboard");
                setIsCopied(true);
                setTimeout(() => setIsCopied(false), 2000);
              }}
            >
              {isCopied ? (
                <Check className="h-4 w-4" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>
      </CardContent>
      <CardFooter className="flex items-center justify-between rounded-b-lg border-t bg-muted px-6 py-6">
        <p className="text-sm text-muted-foreground transition-colors">
          Used to identify your dataroom when interacting with the Papermark
          API.
        </p>
      </CardFooter>
    </Card>
  );
}

function BrandingSection({
  dataroomId,
  dataroomName,
}: {
  dataroomId: string;
  dataroomName: string;
}) {
  const brand = useViewerBrand();
  const [language, setLanguage] = useState("en");
  const [saving, setSaving] = useState(false);
  const { updateBrand } = useViewerStore();

  const handleApply = async (draft: BrandingLinkPreviewDraft) => {
    setSaving(true);
    try {
      await updateBrand({
        welcomeMessage: draft.welcomeMessage,
        ctaLabel: draft.ctaLabel,
        ctaUrl: draft.ctaUrl,
        privacyPolicyUrl: draft.privacyPolicyUrl,
        brandColor: draft.brandColor,
        accentColor: draft.accentColor,
        dataroomId,
      });
      toast.success("Branding updated");
    } finally {
      setSaving(false);
    }
  };

  const handleAssetUpload = async (file: File, kind: "logo" | "banner") => {
    setSaving(true);
    try {
      const uploaded = await putFile({
        file,
        teamId: "team_acme",
        docId: dataroomId,
      });
      await updateBrand(
        kind === "logo" ? { logoUrl: uploaded.data } : { bannerUrl: uploaded.data },
      );
      toast.success(`Dataroom ${kind} updated`);
    } catch {
      toast.error(`Failed to upload ${kind}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-6">
      <Card className="bg-transparent">
        <CardHeader>
          <CardTitle>Dataroom Branding</CardTitle>
          <CardDescription>
            Brand the visitor experience for {dataroomName}: logo, banner,
            accent color, welcome message and calls-to-action.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6">
          <BrandingPreviewChrome brand={brand} />
          <BrandingLinkPreviewForm
            brand={brand}
            onApply={(draft) => void handleApply(draft)}
            onLogoUpload={(file) => void handleAssetUpload(file, "logo")}
            onBannerUpload={(file) => void handleAssetUpload(file, "banner")}
            uploadingAsset={saving ? "logo" : null}
          />
          <VisitorLanguageCard
            language={language}
            onLanguageChange={setLanguage}
          />
          <BrandingSocialPreviewReadonly
            brand={brand}
            title={dataroomName}
            description={brand.welcomeMessage ?? "Shared securely via Papermark"}
          />
        </CardContent>
        <CardFooter className="flex items-center justify-between rounded-b-lg border-t bg-muted px-6 py-6">
          <p className="text-sm text-muted-foreground transition-colors">
            Branding applies to every dataroom link that uses the dataroom
            brand.
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}

function DangerSection({
  dataroomId,
  dataroomName,
}: {
  dataroomId: string;
  dataroomName: string;
}) {
  const dataroom = useDataroomsStore((state) =>
    state.datarooms.find((candidate) => candidate.id === dataroomId),
  );
  const isFrozen = (dataroom?.frozenAt ?? null) !== null;

  return (
    <div className="grid gap-6">
      {isFrozen && (
        <FreezeSettings
          dataroomId={dataroomId}
          dataroomName={dataroomName}
          isFrozen={isFrozen}
          frozenAt={dataroom?.frozenAt ?? null}
          frozenByUser={{ name: null, email: null }}
          freezeArchiveUrl={null}
          freezeArchiveHash={null}
        />
      )}
      <FreezeSettings
        dataroomId={dataroomId}
        dataroomName={dataroomName}
        isFrozen={false}
        frozenAt={null}
        frozenByUser={null}
        freezeArchiveUrl={null}
        freezeArchiveHash={null}
      />
      <DeleteDataroom dataroomId={dataroomId} dataroomName={dataroomName} />
    </div>
  );
}
