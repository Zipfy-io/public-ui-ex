/**
 * Papermark UI Clone — Mock Data Layer: settings hooks (MOCK-006.1).
 *
 * Replaces the severed upstream settings data hooks
 * (`lib/[folded-segment]/use-domains.ts` / `use-tags.ts` / `use-tokens.ts` /
 * `use-webhooks.ts` and the notification-preferences reader) with typed read
 * hooks over the `@/mocks/stores/settings-store` Zustand store. State resolves
 * synchronously from the seed; mutations (add/verify/delete domain, tag CRUD,
 * token mint/revoke, webhook CRUD, notification preference updates) run the
 * store's ~300ms `simulateAsync` actions.
 */

import type {
  Domain,
  NotificationPreferences,
  SamlConfig,
  Tag,
  Token,
  Webhook,
} from "@/mocks/schemas";
import { useSettingsStore } from "@/mocks/stores/settings-store";
import type { SettingsStoreState } from "@/mocks/stores/settings-store";
import { simulateAsync } from "@/mocks/simulate-async";

/* ------------------------------------------------------------------ */
/* Master hook                                                         */
/* ------------------------------------------------------------------ */

export interface UseMockSettingsResult extends SettingsStoreState {}

/**
 * Full settings store access: domains/tags/tokens/webhooks/notifications/SAML
 * state and every mutation callback.
 */
export function useMockSettings(): UseMockSettingsResult {
  return useSettingsStore();
}

/* ------------------------------------------------------------------ */
/* Domains (upstream `use-domains`)                                    */
/* ------------------------------------------------------------------ */

export interface UseDomainsResult {
  domains: Domain[];
}

/** Team custom domains, newest first (verification handled by the store). */
export function useDomains(): UseDomainsResult {
  const domains = useSettingsStore((state) => state.domains);
  return { domains };
}

/* ------------------------------------------------------------------ */
/* Tags (upstream `use-tags`)                                          */
/* ------------------------------------------------------------------ */

export interface UseTagsResult {
  tags: Tag[];
}

/** Team tag palette used by document/dataroom tag pickers. */
export function useTags(): UseTagsResult {
  const tags = useSettingsStore((state) => state.tags);
  return { tags };
}

export interface UseTagsQueryInput {
  sortBy?: "createdAt" | "name";
  sortOrder?: "asc" | "desc";
  page?: number;
  pageSize?: number;
  search?: string;
}

export interface UseTagsQueryResult {
  tagCount: number;
  tags: Tag[];
  loading: boolean;
  isValidating: boolean;
  mutate: () => Promise<void>;
}

/**
 * The swr `useTags({query})` fold for the settings Tags surface: resolves
 * through the settings store with a client-side sort → search → paginate
 * pipeline. `mutate` re-runs the simulated fetch latency (the settings store
 * mutations already update the reactive list).
 */
export function useTagsQuery({
  sortBy = "createdAt",
  sortOrder = "desc",
  page = 1,
  pageSize = 10,
  search,
}: UseTagsQueryInput): UseTagsQueryResult {
  const tags = useSettingsStore((state) => state.tags);

  const searched = search
    ? tags.filter(
        (tag) =>
          tag.name.toLowerCase().includes(search.toLowerCase()) ||
          (tag.description ?? "").toLowerCase().includes(search.toLowerCase()),
      )
    : tags;

  const sorted = [...searched].sort((a, b) => {
    const dir = sortOrder === "asc" ? 1 : -1;
    if (sortBy === "name") {
      return a.name.localeCompare(b.name) * dir;
    }
    return (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * dir;
  });

  const start = (page - 1) * pageSize;
  const tagsPage = sorted.slice(start, start + pageSize);

  return {
    tagCount: sorted.length,
    tags: tagsPage,
    loading: false,
    isValidating: false,
    mutate: async () => {
      await simulateAsync(true);
    },
  };
}

/* ------------------------------------------------------------------ */
/* API tokens (upstream `use-tokens`)                                  */
/* ------------------------------------------------------------------ */

export interface UseTokensResult {
  tokens: Token[];
}

/** API tokens (masked keys only — the plaintext key is returned once). */
export function useTokens(): UseTokensResult {
  const tokens = useSettingsStore((state) => state.tokens);
  return { tokens };
}

/* ------------------------------------------------------------------ */
/* Webhooks (upstream `use-webhooks`)                                  */
/* ------------------------------------------------------------------ */

export interface UseWebhooksResult {
  webhooks: Webhook[];
}

/** Configured webhook endpoints with their subscribed triggers. */
export function useWebhooks(): UseWebhooksResult {
  const webhooks = useSettingsStore((state) => state.webhooks);
  return { webhooks };
}

/* ------------------------------------------------------------------ */
/* Notification preferences                                            */
/* ------------------------------------------------------------------ */

export interface UseNotificationPreferencesResult {
  notificationPreferences: NotificationPreferences;
}

/** Per-event notification frequency/scope map plus the viewer's role. */
export function useNotificationPreferences(): UseNotificationPreferencesResult {
  const notificationPreferences = useSettingsStore(
    (state) => state.notificationPreferences,
  );
  return { notificationPreferences };
}

/* ------------------------------------------------------------------ */
/* SAML snapshot                                                       */
/* ------------------------------------------------------------------ */

export interface UseSamlConfigResult {
  saml: SamlConfig;
}

/** The workspace SAML connection snapshot (severed `ee` settings read). */
export function useSamlConfig(): UseSamlConfigResult {
  const saml = useSettingsStore((state) => state.saml);
  return { saml };
}
