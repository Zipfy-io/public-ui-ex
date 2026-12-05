"use client";

/**
 * Mock `useFeatureFlags` — the severed upstream `lib/hooks/use-feature-flags.ts`
 * (Edge-Config-backed flag service, pin `ed19717`). The clone resolves every
 * flag from deterministic mock defaults so the settings surfaces gate exactly
 * like the seeded workspace (AI enabled, admin-gated surfaces controlled by
 * `useIsAdmin`).
 */

export interface FeatureFlags {
  ai: boolean;
  /** SSO/SCIM enterprise flag (the settings security surface reads it). */
  sso: boolean;
  /** Retained upstream surface parity flag (unchecked in the clone). */
  plus: boolean;
  /** Dataroom change-notifications escape hatch (dataroom settings ▸ notifications). */
  roomChangeNotifications: boolean;
  /**
   * The sidebar Workflows entry gate (SHELL-003). The `/workflows` route is
   * absent from the clone's route graph, so the flag stays off and the nav
   * item filters out exactly as upstream renders with the flag disabled.
   */
  workflows: boolean;
}

const MOCK_FEATURE_FLAGS: FeatureFlags = {
  ai: true,
  sso: true,
  plus: false,
  roomChangeNotifications: true,
  workflows: false,
};

export function useFeatureFlags(): { features: FeatureFlags | null } {
  return { features: { ...MOCK_FEATURE_FLAGS } };
}

/** Module-level read for non-hook call sites. */
export function getFeatureFlags(): FeatureFlags {
  return { ...MOCK_FEATURE_FLAGS };
}
