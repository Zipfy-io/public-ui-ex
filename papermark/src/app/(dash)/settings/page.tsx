"use client";

import { Suspense } from "react";

import { useSearchParams } from "next/navigation";

import { AiSection } from "@/components/settings/sections/ai-section";
import { BillingSection } from "@/components/settings/sections/billing-section";
import { DomainsSection } from "@/components/settings/sections/domains-section";
import { GeneralSection } from "@/components/settings/sections/general-section";
import { IncomingWebhooksSection } from "@/components/settings/sections/incoming-webhooks-section";
import { InvoicesSection } from "@/components/settings/sections/invoices-section";
import { NotificationsSection } from "@/components/settings/sections/notifications-section";
import { PeopleSection } from "@/components/settings/sections/people-section";
import { SecuritySection } from "@/components/settings/sections/security-section";
import { SlackSection } from "@/components/settings/sections/slack-section";
import { TagsSection } from "@/components/settings/sections/tags-section";
import { TokensSection } from "@/components/settings/sections/tokens-section";
import { WebhooksSection } from "@/components/settings/sections/webhooks-section";
import { WebhooksDetailSection } from "@/components/settings/sections/webhooks-detail-section";
import { WebhooksNewSection } from "@/components/settings/sections/webhooks-new-section";

/**
 * The section-tabbed settings route (PAGE-1101..1115): upstream hosts one
 * route per section (`/settings/<section>`); the clone folds them onto the
 * single `/settings` route keyed by the `section` search param. Unknown
 * sections resolve to the general fallback (the out-of-scope Presets and
 * Agreements tabs use it).
 */
function SettingsPageBody() {
  const searchParams = useSearchParams();
  const section = searchParams.get("section") ?? "general";
  const detailId = searchParams.get("id") ?? undefined;

  switch (section) {
    case "people":
      return <PeopleSection />;
    case "domains":
      return <DomainsSection />;
    case "tags":
      return <TagsSection />;
    case "notifications":
      return <NotificationsSection />;
    case "slack":
      return <SlackSection />;
    case "ai":
      return <AiSection />;
    case "webhooks":
      return <WebhooksSection />;
    case "webhooks-new":
      return <WebhooksNewSection />;
    case "webhooks-detail":
      return <WebhooksDetailSection key={detailId ?? "detail"} />;
    case "incoming-webhooks":
      return <IncomingWebhooksSection />;
    case "tokens":
      return <TokensSection />;
    case "security":
      return <SecuritySection />;
    case "billing":
      return <BillingSection />;
    case "invoices":
      return <InvoicesSection />;
    case "general":
    default:
      return <GeneralSection />;
  }
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-muted-foreground" />
        </div>
      }
    >
      <SettingsPageBody />
    </Suspense>
  );
}
