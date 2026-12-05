"use client";

import { useState } from "react";

import { toast } from "sonner";

import { validateContent } from "@/lib/utils/sanitize-html";
import { usePlanFlags } from "@/lib/hooks/use-plan-flags";
import { trackMockEvent } from "@/mocks/api/event-sink";
import { useTeamSettings } from "@/mocks/hooks/use-team-settings";
import { useSessionStore } from "@/mocks/stores/session-store";
import type { BasePlan } from "@/mocks/schemas";

import { UpgradePlanModal } from "@/components/features/upgrade-plan-modal";
import DeleteTeam from "@/components/settings/delete-team";
import GlobalBlockListForm from "@/components/settings/global-block-list-form";
import IgnoredDomainsForm from "@/components/settings/ignored-domains-form";
import { SettingsHeader } from "@/components/settings/settings-header";
import { SurveySettings } from "@/components/settings/survey-settings";
import { TimezoneSelector } from "@/components/settings/timezone-selector";
import { Form } from "@/components/ui/form";

/**
 * 1:1 port of upstream `pages/settings/general.tsx` (pin `ed19717`) as the
 * `?section=general` section body. `useTeam` folds to the session store, the
 * `useTeamSettings` swr read to the seeded team-settings state (the wiring
 * pass binds the settings-store slice + mutations), and the Stripe PATCH
 * endpoints to latency-simulated persistence. The ee `PlanEnum` narrows to
 * the clone plan union.
 */
export function GeneralSection() {
  const currentTeam = useSessionStore((s) =>
    s.teams.find((team) => team.id === s.currentTeamId),
  );
  const updateTeam = useSessionStore((s) => s.updateTeam);
  const { isFree, isPro, isTrial, isStarter } = usePlanFlags();
  const [selectedPlan, setSelectedPlan] = useState<BasePlan>("pro");
  const [planModalTrigger, setPlanModalTrigger] = useState<string>("");
  const [planModalOpen, setPlanModalOpen] = useState<boolean>(false);

  // Fetch fresh team settings with proper revalidation
  const { settings: teamSettings, updateTeamSettings } = useTeamSettings(
    currentTeam?.id,
  );

  const showUpgradeModal = (plan: BasePlan, trigger: string) => {
    setSelectedPlan(plan);
    setPlanModalTrigger(trigger);
    setPlanModalOpen(true);
  };

  const handleExcelAdvancedModeChange = async (data: unknown) => {
    const enableExcelAdvancedMode = (data as { enableExcelAdvancedMode?: string })
      .enableExcelAdvancedMode;
    if (
      (isFree || isPro || isStarter) &&
      !isTrial &&
      enableExcelAdvancedMode === "true"
    ) {
      showUpgradeModal("business", "advanced-excel-mode");
      return;
    }

    trackMockEvent("Toggle Excel Advanced Mode", {
      teamId: currentTeam?.id,
      enableExcelAdvancedMode: enableExcelAdvancedMode === "true",
    });

    const promise = updateTeamSettings({
      enableExcelAdvancedMode: enableExcelAdvancedMode === "true",
    });

    toast.promise(promise, {
      loading: "Updating Excel advanced mode setting...",
      success: "Successfully updated Excel advanced mode setting!",
      error: (err) =>
        err.message || "Failed to update Excel advanced mode setting",
    });

    return promise;
  };

  const handleReplicateFoldersChange = async (data: unknown) => {
    const replicateDataroomFolders = (data as { replicateDataroomFolders?: string })
      .replicateDataroomFolders;

    trackMockEvent("Toggle Replicate Dataroom Folders", {
      teamId: currentTeam?.id,
      replicateDataroomFolders: replicateDataroomFolders === "true",
    });

    const promise = updateTeamSettings({
      replicateDataroomFolders: replicateDataroomFolders === "true",
    });

    toast.promise(promise, {
      loading: "Updating folder replication setting...",
      success: "Successfully updated folder replication setting!",
      error: (err) =>
        err.message || "Failed to update folder replication setting",
    });

    return promise;
  };

  const handleTeamNameChange = async (updateData: unknown) => {
    try {
      // Sanitize and validate team name before sending
      const sanitizedName = validateContent(
        (updateData as { name?: string }).name ?? "",
      );

      trackMockEvent("Update Team Name", {
        teamId: currentTeam?.id,
        name: sanitizedName,
      });

      const promise = updateTeam({ name: sanitizedName });

      toast.promise(promise, {
        loading: "Updating team name...",
        success: "Successfully updated team name!",
        error: (err) => err.message || "Failed to update team name",
      });

      return promise;
    } catch (error) {
      toast.error((error as Error).message || "Failed to validate team name");
      throw error;
    }
  };

  return (
    <main className="relative mx-2 mb-10 mt-4 space-y-8 overflow-hidden px-1 sm:mx-3 md:mx-5 md:mt-5 lg:mx-7 lg:mt-8 xl:mx-10">
        <SettingsHeader />

        <div className="mb-4 flex items-center justify-between md:mb-8 lg:mb-12">
          <div className="space-y-1">
            <h3 className="text-2xl font-semibold tracking-tight text-foreground">
              General
            </h3>
            <p className="text-sm text-muted-foreground">Manage your team</p>
          </div>
        </div>
        <div className="space-y-6">
          <Form
            title="Team Name"
            description="This is the name of your team on Papermark."
            inputAttrs={{
              name: "name",
              placeholder: "My Personal Team",
              maxLength: 32,
            }}
            defaultValue={currentTeam?.name ?? ""}
            helpText="Max 32 characters."
            handleSubmit={handleTeamNameChange}
          />

          <Form
            title="Excel Advanced Mode"
            description="Enable advanced mode for all new Excel files in your team. Existing files will not be affected."
            inputAttrs={{
              name: "enableExcelAdvancedMode",
              type: "checkbox",
              placeholder: "Enable advanced mode for Excel files",
            }}
            defaultValue={String(teamSettings?.enableExcelAdvancedMode ?? false)}
            helpText="When enabled, newly uploaded Excel files will be viewed using the Microsoft Office viewer for better formatting and compatibility."
            handleSubmit={handleExcelAdvancedModeChange}
            plan={(isFree && !isTrial) || isPro ? "Business" : undefined}
          />

          <Form
            title="Replicate Dataroom Folders"
            description="When uploading folders to a dataroom, also replicate the folder structure in 'All Documents'."
            inputAttrs={{
              name: "replicateDataroomFolders",
              type: "checkbox",
              placeholder: "Replicate folder structure in All Documents",
            }}
            defaultValue={String(teamSettings?.replicateDataroomFolders ?? true)}
            helpText="When enabled, folders uploaded to datarooms will be created in 'All Documents' with the same structure. When disabled, all documents will be placed in a single folder named after the dataroom in 'All Documents'."
            handleSubmit={handleReplicateFoldersChange}
          />
          <TimezoneSelector />
          <IgnoredDomainsForm />
          <GlobalBlockListForm />
          <SurveySettings />

          <DeleteTeam />
        </div>

        {planModalOpen ? (
          <UpgradePlanModal
            clickedPlan={selectedPlan}
            trigger={planModalTrigger}
            open={planModalOpen}
            setOpen={setPlanModalOpen}
          />
        ) : null}
      </main>
  );
}
