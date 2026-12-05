"use client";

import { useFeatureFlags } from "@/lib/hooks/use-feature-flags";
import { useIsAdmin } from "@/lib/hooks/use-is-admin";

import { SettingsNav } from "@/components/settings/settings-nav";

/**
 * 1:1 port of upstream `components/settings/settings-header.tsx` (pin
 * `ed19717`). The nav hrefs fold from the upstream `/settings/<segment>`
 * routes to the clone's single-route `?section=` contract.
 */
export function SettingsHeader() {
  const { features } = useFeatureFlags();
  const { isAdmin } = useIsAdmin();

  return (
    <header>
      <section className="mb-4 flex items-center justify-between md:mb-8 lg:mb-12">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            General Settings
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Manage your account settings
          </p>
        </div>
      </section>

      <SettingsNav
        navigation={[
          {
            label: "Overview",
            href: `/settings?section=general`,
            segment: `general`,
          },
          {
            label: "Team",
            href: `/settings?section=people`,
            segment: "people",
          },
          {
            label: "Domains",
            href: `/settings?section=domains`,
            segment: "domains",
          },
          {
            // Upstream hosts a /settings/presets route; the clone surface is
            // out of the PAGE-1101..1115 mock scope — the tab stays verbatim
            // and resolves to the general fallback.
            label: "Presets",
            href: `/settings?section=presets`,
            segment: "presets",
          },
          {
            label: "Tags",
            href: `/settings?section=tags`,
            segment: "tags",
          },
          {
            // Upstream /settings/agreements is out of mock scope — same fold
            // as Presets.
            label: "Agreements",
            href: `/settings?section=agreements`,
            segment: "agreements",
          },
          {
            label: "Notifications",
            href: `/settings?section=notifications`,
            segment: "notifications",
          },
          {
            label: "Slack",
            href: `/settings?section=slack`,
            segment: "slack",
          },
          {
            label: "AI",
            href: `/settings?section=ai`,
            segment: "ai",
            disabled: !features?.ai,
          },
          {
            label: "Webhooks",
            href: `/settings?section=webhooks`,
            segment: "webhooks",
          },
          {
            label: "API Keys",
            href: `/settings?section=tokens`,
            segment: "tokens",
          },
          {
            label: "Security",
            href: `/settings?section=security`,
            segment: "security",
            disabled: !isAdmin,
          },
          {
            label: "Billing",
            href: `/settings?section=billing`,
            segment: "billing",
          },
        ]}
      />
    </header>
  );
}
