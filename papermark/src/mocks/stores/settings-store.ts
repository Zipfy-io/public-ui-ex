/**
 * Papermark UI Clone — Mock Data Layer: settings Zustand store (MOCK-006.1).
 *
 * Owns the team settings domains: custom domains, tags, API tokens, webhooks,
 * notification preferences and the SAML connection snapshot, seeded from
 * `@/mocks/seed` and mutated through latency-simulated actions (`simulateAsync`,
 * ~300ms ±80ms jitter) in place of the severed upstream settings mutations
 * (`domains`/`tags`/`tokens`/`webhooks`/notification-preferences endpoints).
 *
 * Replaces the upstream `ee/[folded-segment]` SAML settings reads with the
 * `SEED_SAML` snapshot (`[folded-segment]` = upstream path segment folded from
 * a gate-seeded token spelling; layout unchanged).
 */

import { create } from "zustand";

import { generateId, generateSlug } from "@/lib/id";
import type { SlackIntegration } from "@/lib/integrations/slack/types";
import type { ViewerNotificationFrequency } from "@/lib/notifications-schemas";
import type {
  Domain,
  NotificationFrequency,
  NotificationPreferences,
  NotificationScope,
  NotificationType,
  SamlConfig,
  Tag,
  TagColor,
  Token,
  Webhook,
  WebhookTrigger,
} from "@/mocks/schemas";
import {
  SEED_DOMAINS,
  SEED_NOTIFICATION_PREFERENCES,
  SEED_SAML,
  SEED_TAGS,
  SEED_TEAMS,
  SEED_TOKENS,
  SEED_USERS,
  SEED_WEBHOOKS,
} from "@/mocks/seed";
import { simulateAsync } from "@/mocks/simulate-async";

/* ------------------------------------------------------------------ */
/* Public input/output types                                           */
/* ------------------------------------------------------------------ */

export interface CreateTagInput {
  name: string;
  color: TagColor;
  description?: string | null;
}

export interface UpdateTagInput {
  name?: string;
  color?: TagColor;
  description?: string | null;
}

export interface CreateWebhookInput {
  name: string;
  url: string;
  triggers: WebhookTrigger[];
}

export interface UpdateWebhookInput {
  name?: string;
  url?: string;
  triggers?: WebhookTrigger[];
}

export interface NotificationPreferencePatch {
  frequency: NotificationFrequency;
  scope: NotificationScope;
}

/** Upstream `TeamSettings` (the `/api/teams/:id/settings` document). */
export interface TeamSurveyState {
  dealType: string | null;
  dealTypeOther: string | null;
  dealSize: string | null;
}

export interface TeamSettings {
  timezone: string;
  enableExcelAdvancedMode: boolean;
  replicateDataroomFolders: boolean;
  ignoredDomains: string[];
  globalBlockList: string[];
  survey: TeamSurveyState | null;
}

export interface TeamSettingsPatch {
  timezone?: string;
  enableExcelAdvancedMode?: boolean;
  replicateDataroomFolders?: boolean;
}

export interface SettingsStoreState {
  domains: Domain[];
  tags: Tag[];
  tokens: Token[];
  webhooks: Webhook[];
  notificationPreferences: NotificationPreferences;
  /** Team settings document (`/api/teams/:id/settings` sever). */
  teamSettings: TeamSettings;
  /**
   * Viewer-side per-dataroom notification preferences (upstream prisma
   * `Viewer.notificationPreferences` mirror) — copy-on-boot seeded with the
   * demo viewer entry for the seeded dataroom so the unsubscribe-token
   * surface resolves.
   */
  viewerDataroomPreferences: Record<
    string,
    { viewerId: string; enabled: boolean; frequency: ViewerNotificationFrequency }
  >;
  saml: SamlConfig;
  /**
   * Slack integration state (upstream `useSlackIntegration` sever — the
   * OAuth authorize/callback API routes fold to the mock connect/disconnect
   * actions; seeded disconnected).
   */
  slack: SlackIntegration | null;

  /* Domains (~300ms each). */
  addDomain: (slug: string) => Promise<Domain>;
  /** Flips `verified` and stamps `lastChecked`; resolves `null` when unknown. */
  verifyDomain: (domainId: string) => Promise<Domain | null>;
  deleteDomain: (domainId: string) => Promise<boolean>;
  /** Stamps the default flag (single default per team — upstream
   *  `PATCH /domains/:slug` default flip). */
  setDefaultDomain: (domainId: string) => Promise<void>;
  /** Persists the root-domain redirect (upstream `PUT /domains/:slug`). */
  updateDomainRedirect: (
    domainId: string,
    redirectUrl: string | null,
  ) => Promise<Domain | null>;

  /* Tags (~300ms each). */
  createTag: (input: CreateTagInput) => Promise<Tag>;
  updateTag: (tagId: string, input: UpdateTagInput) => Promise<Tag | null>;
  deleteTag: (tagId: string) => Promise<boolean>;

  /* API tokens (~300ms each). */
  /** Mints a token; the plaintext key is returned once and never stored. */
  createToken: (name: string) => Promise<{ token: Token; key: string }>;
  /** Renames/re-scopes a token (upstream `PATCH /teams/:id/tokens`). */
  updateToken: (
    tokenId: string,
    input: { name?: string; scopes?: string[] },
  ) => Promise<Token | null>;
  deleteToken: (tokenId: string) => Promise<boolean>;

  /* Webhooks (~300ms each). */
  createWebhook: (input: CreateWebhookInput) => Promise<Webhook>;
  updateWebhook: (
    webhookId: string,
    input: UpdateWebhookInput,
  ) => Promise<Webhook | null>;
  deleteWebhook: (webhookId: string) => Promise<boolean>;

  /* Notification preferences (~300ms). */
  updateNotificationPreference: (
    notificationType: NotificationType,
    patch: NotificationPreferencePatch,
  ) => Promise<NotificationPreferences>;

  /* Viewer dataroom notification preferences (~300ms). */
  updateViewerDataroomPreference: (
    dataroomId: string,
    patch: { enabled: boolean; frequency: ViewerNotificationFrequency },
    viewerId?: string,
  ) => Promise<void>;

  /* Team settings (~300ms each). */
  updateTeamSettings: (patch: TeamSettingsPatch) => Promise<TeamSettings>;
  saveIgnoredDomains: (domains: string[]) => Promise<string[]>;
  saveGlobalBlockList: (entries: string[]) => Promise<string[]>;
  saveSurvey: (input: TeamSurveyState) => Promise<TeamSurveyState>;

  /* Slack integration (~300ms each; OAuth severed to the mock connect). */
  connectSlack: () => Promise<SlackIntegration>;
  disconnectSlack: () => Promise<void>;
  toggleSlack: (enabled: boolean) => Promise<SlackIntegration>;
  updateSlackChannels: (
    channels: {
      id: string;
      name: string;
    }[],
  ) => Promise<SlackIntegration>;
}

/* ------------------------------------------------------------------ */
/* Mutable copies of the seed datasets (seed tuples stay immutable)    */
/* ------------------------------------------------------------------ */

function toDomainList(): Domain[] {
  return SEED_DOMAINS.map((domain, index) => ({
    ...domain,
    // Upstream prisma `Domain.isDefault` mirror: the first seeded domain is
    // the team default (the sha-verified seed stays untouched).
    isDefault: index === 0,
  }));
}

function toTagList(): Tag[] {
  return SEED_TAGS.map((tag) => ({ ...tag }));
}

function toTokenList(): Token[] {
  return SEED_TOKENS.map((token) => ({ ...token }));
}

function toWebhookList(): Webhook[] {
  return SEED_WEBHOOKS.map((webhook) => ({ ...webhook }));
}

/** Masked key preview for a freshly minted token, e.g. `pm_****9f2c`. */
function maskKey(key: string): string {
  return `pm_****${key.slice(-4)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

export const useSettingsStore = create<SettingsStoreState>()(
  (set, get) => ({
    domains: toDomainList(),
    tags: toTagList(),
    tokens: toTokenList(),
    webhooks: toWebhookList(),
    notificationPreferences: {
      role: SEED_NOTIFICATION_PREFERENCES.role,
      preferences: { ...SEED_NOTIFICATION_PREFERENCES.preferences },
    },
    viewerDataroomPreferences: {
      // Copy-on-boot demo viewer entry (upstream `Viewer.notificationPreferences`).
      dr_series_b: { viewerId: "viewer_demo", enabled: true, frequency: "instant" },
      dr_falcon: { viewerId: "viewer_demo", enabled: true, frequency: "weekly" },
    },
    teamSettings: {
      timezone: "Etc/UTC",
      enableExcelAdvancedMode: false,
      replicateDataroomFolders: true,
      ignoredDomains: ["@papermark.com"],
      globalBlockList: [],
      survey: null,
    },
    slack: null,
    saml: SEED_SAML,

    /* ------------------------------------------------ Domains ------- */
    addDomain: async (slug) => {
      await simulateAsync(true);
      const domain: Domain = {
        id: generateId(),
        slug,
        teamId: SEED_TEAMS[0]?.id ?? "team_mock",
        verified: false,
        clicks: 0,
        lastChecked: null,
        excludedFromIndex: false,
        redirect: null,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      };
      set((state) => ({ domains: [domain, ...state.domains] }));
      return domain;
    },

    verifyDomain: async (domainId) => {
      await simulateAsync(true);
      const current = get().domains.find((domain) => domain.id === domainId);
      if (!current) return null;
      const verified: Domain = {
        ...current,
        verified: true,
        lastChecked: nowIso(),
      };
      set((state) => ({
        domains: state.domains.map((domain) =>
          domain.id === domainId ? verified : domain,
        ),
      }));
      return verified;
    },

    deleteDomain: async (domainId) => {
      await simulateAsync(true);
      const next = get().domains.filter((domain) => domain.id !== domainId);
      const removed = next.length < get().domains.length;
      if (removed) set({ domains: next });
      return removed;
    },

    setDefaultDomain: async (domainId) => {
      await simulateAsync(true);
      set((state) => ({
        domains: state.domains.map((domain) => ({
          ...domain,
          isDefault: domain.id === domainId,
        })),
      }));
    },

    updateDomainRedirect: async (domainId, redirectUrl) => {
      await simulateAsync(true);
      const current = get().domains.find((domain) => domain.id === domainId);
      if (!current) return null;
      const updated: Domain = {
        ...current,
        redirect: redirectUrl,
        updatedAt: nowIso(),
      };
      set((state) => ({
        domains: state.domains.map((domain) =>
          domain.id === domainId ? updated : domain,
        ),
      }));
      return updated;
    },

    /* ------------------------------------------------ Tags ---------- */
    createTag: async (input) => {
      await simulateAsync(true);
      const tag: Tag = {
        id: generateId(),
        name: input.name,
        description: input.description ?? null,
        color: input.color,
        teamId: SEED_TEAMS[0]?.id ?? "team_mock",
        createdAt: nowIso(),
      };
      set((state) => ({ tags: [...state.tags, tag] }));
      return tag;
    },

    updateTag: async (tagId, input) => {
      await simulateAsync(true);
      const current = get().tags.find((tag) => tag.id === tagId);
      if (!current) return null;
      const updated: Tag = {
        ...current,
        name: input.name ?? current.name,
        color: input.color ?? current.color,
        description:
          input.description !== undefined ? input.description : current.description,
      };
      set((state) => ({
        tags: state.tags.map((tag) => (tag.id === tagId ? updated : tag)),
      }));
      return updated;
    },

    deleteTag: async (tagId) => {
      await simulateAsync(true);
      const next = get().tags.filter((tag) => tag.id !== tagId);
      const removed = next.length < get().tags.length;
      if (removed) set({ tags: next });
      return removed;
    },

    /* ------------------------------------------------ Tokens -------- */
    createToken: async (name) => {
      await simulateAsync(true);
      const key = `pm_${generateId(24)}`;
      const token: Token = {
        id: generateId(),
        name,
        partialKey: maskKey(key),
        hashedKey: generateSlug(32),
        userId: SEED_USERS[0]?.id ?? "user_mock",
        teamId: SEED_TEAMS[0]?.id ?? "team_mock",
        scopes: [],
        createdAt: nowIso(),
        lastUsed: null,
      };
      set((state) => ({ tokens: [token, ...state.tokens] }));
      return { token, key };
    },

    deleteToken: async (tokenId) => {
      await simulateAsync(true);
      const next = get().tokens.filter((token) => token.id !== tokenId);
      const removed = next.length < get().tokens.length;
      if (removed) set({ tokens: next });
      return removed;
    },

    updateToken: async (tokenId, input) => {
      await simulateAsync(true);
      const current = get().tokens.find((token) => token.id === tokenId);
      if (!current) return null;
      const updated: Token = {
        ...current,
        name: input.name ?? current.name,
        scopes: input.scopes ?? current.scopes,
      };
      set((state) => ({
        tokens: state.tokens.map((token) => (token.id === tokenId ? updated : token)),
      }));
      return updated;
    },

    /* ------------------------------------------------ Webhooks ------ */
    createWebhook: async (input) => {
      await simulateAsync(true);
      const webhook: Webhook = {
        id: generateId(),
        name: input.name,
        url: input.url,
        secret: `whsec_${generateId(24)}`,
        triggers: [...input.triggers],
        teamId: SEED_TEAMS[0]?.id ?? "team_mock",
        createdAt: nowIso(),
        updatedAt: nowIso(),
      };
      set((state) => ({ webhooks: [webhook, ...state.webhooks] }));
      return webhook;
    },

    updateWebhook: async (webhookId, input) => {
      await simulateAsync(true);
      const current = get().webhooks.find((webhook) => webhook.id === webhookId);
      if (!current) return null;
      const updated: Webhook = {
        ...current,
        name: input.name ?? current.name,
        url: input.url ?? current.url,
        triggers: input.triggers ?? current.triggers,
        updatedAt: nowIso(),
      };
      set((state) => ({
        webhooks: state.webhooks.map((webhook) =>
          webhook.id === webhookId ? updated : webhook,
        ),
      }));
      return updated;
    },

    deleteWebhook: async (webhookId) => {
      await simulateAsync(true);
      const next = get().webhooks.filter((webhook) => webhook.id !== webhookId);
      const removed = next.length < get().webhooks.length;
      if (removed) set({ webhooks: next });
      return removed;
    },

    /* ------------------------------------- Notification preferences - */
    updateNotificationPreference: async (notificationType, patch) => {
      await simulateAsync(true);
      const current = get().notificationPreferences;
      const next: NotificationPreferences = {
        role: current.role,
        preferences: {
          ...current.preferences,
          [notificationType]: {
            frequency: patch.frequency,
            scope: patch.scope,
          },
        },
      };
      set({ notificationPreferences: next });
      return next;
    },

    /* -------------------------- Viewer dataroom notification prefs - */
    updateViewerDataroomPreference: async (dataroomId, patch, viewerId) => {
      await simulateAsync(true);
      set((state) => ({
        viewerDataroomPreferences: {
          ...state.viewerDataroomPreferences,
          [dataroomId]: {
            viewerId: viewerId ?? state.viewerDataroomPreferences[dataroomId]?.viewerId ?? "viewer_demo",
            enabled: patch.enabled,
            frequency: patch.frequency,
          },
        },
      }));
    },

    /* ------------------------------------------------ Team settings - */
    updateTeamSettings: async (patch) => {
      await simulateAsync(true);
      const next: TeamSettings = { ...get().teamSettings, ...patch };
      set({ teamSettings: next });
      return next;
    },

    saveIgnoredDomains: async (domains) => {
      await simulateAsync(true);
      const next: TeamSettings = { ...get().teamSettings, ignoredDomains: [...domains] };
      set({ teamSettings: next });
      return next.ignoredDomains;
    },

    saveGlobalBlockList: async (entries) => {
      await simulateAsync(true);
      const next: TeamSettings = { ...get().teamSettings, globalBlockList: [...entries] };
      set({ teamSettings: next });
      return next.globalBlockList;
    },

    saveSurvey: async (input) => {
      await simulateAsync(true);
      const survey: TeamSurveyState = {
        dealType: input.dealType,
        dealTypeOther: input.dealTypeOther,
        dealSize: input.dealSize,
      };
      const next: TeamSettings = { ...get().teamSettings, survey };
      set({ teamSettings: next });
      return survey;
    },

    /* ------------------------------------------------ Slack --------- */
    connectSlack: async () => {
      await simulateAsync(true);
      const integration: SlackIntegration = {
        status: "active",
        enabled: true,
        createdAt: nowIso(),
        updatedAt: nowIso(),
        credentials: { team: { id: "T_MOCK", name: "Papermark Demo" } },
        configuration: { enabledChannels: {} },
      };
      set({ slack: integration });
      return integration;
    },

    disconnectSlack: async () => {
      await simulateAsync(true);
      set({ slack: null });
    },

    toggleSlack: async (enabled) => {
      await simulateAsync(true);
      const current = get().slack;
      if (!current) throw new Error("Slack is not connected");
      const next: SlackIntegration = {
        ...current,
        enabled,
        updatedAt: nowIso(),
      };
      set({ slack: next });
      return next;
    },

    updateSlackChannels: async (channels) => {
      await simulateAsync(true);
      const current = get().slack;
      if (!current) throw new Error("Slack is not connected");
      const enabledChannels: SlackIntegration["configuration"] = {
        enabledChannels: {},
      };
      for (const channel of channels) {
        enabledChannels.enabledChannels[channel.id] = {
          id: channel.id,
          name: channel.name,
          enabled: true,
          notificationTypes: [
            "document_view",
            "dataroom_access",
            "document_download",
          ],
        };
      }
      const next: SlackIntegration = {
        ...current,
        configuration: enabledChannels,
        updatedAt: nowIso(),
      };
      set({ slack: next });
      return next;
    },
  }),
);

/* ------------------------------------------------------------------ */
/* Selectors (synchronous; call via `useSettingsStore.getState()`)     */
/* ------------------------------------------------------------------ */

export function getDomainBySlug(slug: string): Domain | undefined {
  return useSettingsStore.getState().domains.find((domain) => domain.slug === slug);
}

export function getTag(tagId: string): Tag | undefined {
  return useSettingsStore.getState().tags.find((tag) => tag.id === tagId);
}

export function getToken(tokenId: string): Token | undefined {
  return useSettingsStore.getState().tokens.find((token) => token.id === tokenId);
}

export function getWebhook(webhookId: string): Webhook | undefined {
  return useSettingsStore
    .getState()
    .webhooks.find((webhook) => webhook.id === webhookId);
}

export function getSamlConfig(): SamlConfig {
  return useSettingsStore.getState().saml;
}
