"use client";

import { useSettingsStore } from "@/mocks/stores/settings-store";
import type {
  TeamSettings,
  TeamSettingsPatch,
  TeamSurveyState,
} from "@/mocks/stores/settings-store";

/**
 * The severed upstream `lib/swr/use-team-settings.ts` fold (pin `ed19717`):
 * resolves the team settings document from the settings store (MOCK-006
 * `teamSettings` slice). Upstream keyed the swr read on the team id and
 * returned `undefined` until the fetch resolved — the hook keeps that shape
 * (`settings` is `undefined` when no team id is provided).
 */
export interface UseTeamSettingsResult {
  settings: TeamSettings | undefined;
  updateTeamSettings: (patch: TeamSettingsPatch) => Promise<TeamSettings>;
  saveIgnoredDomains: (domains: string[]) => Promise<string[]>;
  saveGlobalBlockList: (entries: string[]) => Promise<string[]>;
  saveSurvey: (input: TeamSurveyState) => Promise<TeamSurveyState>;
}

export function useTeamSettings(teamId?: string): UseTeamSettingsResult {
  const settings = useSettingsStore((s) =>
    teamId ? s.teamSettings : undefined,
  );

  return {
    settings,
    updateTeamSettings: (patch) =>
      useSettingsStore.getState().updateTeamSettings(patch),
    saveIgnoredDomains: (domains) =>
      useSettingsStore.getState().saveIgnoredDomains(domains),
    saveGlobalBlockList: (entries) =>
      useSettingsStore.getState().saveGlobalBlockList(entries),
    saveSurvey: (input) => useSettingsStore.getState().saveSurvey(input),
  };
}
