"use client";

/**
 * Port of upstream `components/sidebar/app-sidebar.tsx` (pin `ed19717`) —
 * the workspace sidebar body: team switcher, main nav, the Slack/Pro
 * banners and the usage-progress footer. Folds: the team context binds to
 * the MOCK-009 provider, plan flags/limits read the mock stores, the Slack
 * integration reads the settings store, the dataroom list comes from the
 * datarooms store (titles preferring the dataroomSettings `internalName`
 * fold), settings sub-item links carry the `?section=` fold, and the
 * out-of-mock-scope Workflows entry stays flag-gated off (the `/workflows`
 * route is absent from the clone).
 */

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

import * as React from "react";
import { useEffect, useState } from "react";

import Cookies from "js-cookie";
import {
  BrushIcon,
  CogIcon,
  ContactIcon,
  FolderIcon,
  HouseIcon,
  Loader,
  ServerIcon,
  WorkflowIcon,
} from "lucide-react";

import { useFeatureFlags } from "@/lib/hooks/use-feature-flags";
import { useIsAdmin } from "@/lib/hooks/use-is-admin";
import { useSelfMembership } from "@/lib/hooks/use-self-membership";
import { usePlanFlags } from "@/lib/hooks/use-plan-flags";
import { formatNumber } from "@/lib/utils";
import { NavMain, type NavItem } from "@/components/sidebar/nav-main";
import { TeamSwitcher } from "@/components/sidebar/team-switcher";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Progress } from "@/components/ui/progress";
import { useLimits } from "@/mocks/hooks/use-limits";
import { useDatarooms } from "@/mocks/hooks/use-mock-datarooms";
import { useSettingsStore } from "@/mocks/stores/settings-store";
import { useDataroomsStore } from "@/mocks/stores/datarooms-store";
import { useTeamContext } from "@/mocks/providers/team-provider";

import ProBanner from "@/components/billing/pro-banner";
import SlackBanner from "@/components/sidebar/banners/slack-banner";

export function AppSidebarContent() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // The settings sub-item `current` probes fold to the single settings
  // route's `?section=` param (upstream matched template sub-paths).
  const settingsSection = searchParams.get("section") ?? "general";
  const [showProBanner, setShowProBanner] = useState<boolean | null>(null);
  const [showSlackBanner, setShowSlackBanner] = useState<boolean | null>(null);
  const { currentTeam, teams, switchTeam, isSwitching } = useTeamContext();
  const { isBusiness, isDatarooms, isDataroomsPlus, isFree, isTrial } =
    usePlanFlags();

  const { limits } = useLimits();
  const linksLimit = limits?.links;
  const documentsLimit = limits?.documents;

  // Check Slack integration status (the settings-store slice fold)
  const slackIntegration = useSettingsStore((state) => state.slack);

  // Check feature flags
  const { features } = useFeatureFlags();

  // Check if current user is admin (for gating Security)
  const { isAdmin } = useIsAdmin();

  // Dataroom-scoped members only ever see their assigned datarooms.
  const { isDataroomMember } = useSelfMembership();

  // Fetch datarooms for the current team (simple mode - no filters or extra data)
  // For scoped members the store already restricts this to their assigned rooms.
  const { datarooms } = useDatarooms();
  const dataroomSettings = useDataroomsStore((state) => state.dataroomSettings);

  useEffect(() => {
    if (Cookies.get("hideProBanner") !== "pro-banner") {
      setShowProBanner(true);
    } else {
      setShowProBanner(false);
    }
    if (Cookies.get("hideSlackBanner") !== "slack-banner") {
      setShowSlackBanner(true);
    } else {
      setShowSlackBanner(false);
    }
  }, []);

  const activeDataroomId = pathname.startsWith("/datarooms/")
    ? (pathname.split("/").filter(Boolean)[1] ?? "")
    : "";

  // Prepare datarooms items for sidebar (limit to first 5, sorted by most recent)
  const dataroomItems =
    datarooms && datarooms.length > 0
      ? datarooms.slice(0, 5).map((dataroom) => ({
          title: dataroomSettings[dataroom.id]?.internalName || dataroom.name,
          url: `/datarooms/${dataroom.id}/documents`,
          current:
            pathname.startsWith("/datarooms/") &&
            activeDataroomId === dataroom.id,
        }))
      : undefined;

  const data: { navMain: NavItem[] } = {
    navMain: [
      {
        title: "Dashboard",
        url: "/dashboard",
        icon: HouseIcon,
        current: pathname.includes("dashboard"),
      },
      {
        title: "All Documents",
        url: "/documents",
        icon: FolderIcon,
        current:
          pathname.includes("documents") &&
          !pathname.includes("datarooms"),
      },
      {
        title: "All Datarooms",
        url: "/datarooms",
        icon: ServerIcon,
        current: pathname === "/datarooms",
        disabled: !isBusiness && !isDatarooms && !isDataroomsPlus && !isTrial,
        trigger: "sidebar_datarooms",
        plan: "business",
        highlightItem: ["datarooms"],
        isActive:
          pathname.includes("datarooms") &&
          (isBusiness || isDatarooms || isDataroomsPlus || isTrial),
        items:
          isBusiness || isDatarooms || isDataroomsPlus || isTrial
            ? dataroomItems
            : undefined,
      },
      {
        title: "Visitors",
        url: "/visitors",
        icon: ContactIcon,
        current: pathname.includes("visitors"),
        disabled: isFree && !isTrial,
        trigger: "sidebar_visitors",
        plan: "pro",
        highlightItem: ["visitors"],
      },
      {
        title: "Workflows",
        url: "/workflows",
        icon: WorkflowIcon,
        current: pathname.includes("/workflows"),
        disabled: !features?.workflows,
        trigger: "sidebar_workflows",
        plan: "datarooms-plus",
        highlightItem: ["workflows"],
      },
      {
        title: "Branding",
        url: "/branding",
        icon: BrushIcon,
        current:
          pathname.includes("branding") &&
          !pathname.includes("datarooms"),
      },
      {
        title: "General Settings",
        url: "/settings?section=general",
        icon: CogIcon,
        isActive:
          pathname === "/settings" &&
          !pathname.includes("branding") &&
          !pathname.includes("datarooms") &&
          !pathname.includes("documents"),
        items: [
          {
            title: "General",
            url: "/settings?section=general",
            current: settingsSection === "general",
          },
          {
            title: "Team",
            url: "/settings?section=people",
            current: settingsSection === "people",
          },
          {
            title: "Domains",
            url: "/settings?section=domains",
            current: settingsSection === "domains",
          },
          {
            title: "Notifications",
            url: "/settings?section=notifications",
            current: settingsSection === "notifications",
          },
          {
            title: "Slack",
            url: "/settings?section=slack",
            current: settingsSection === "slack",
          },
          {
            title: "Webhooks",
            url: "/settings?section=webhooks",
            current: settingsSection === "webhooks",
          },
          {
            title: "API Keys",
            url: "/settings?section=tokens",
            current: settingsSection === "tokens",
          },
          ...(isAdmin
            ? [
                {
                  title: "Security",
                  url: "/settings?section=security",
                  current: settingsSection === "security",
                },
              ]
            : []),
          {
            title: "Billing",
            url: "/settings?section=billing",
            current: settingsSection === "billing",
          },
        ],
      },
    ],
  };

  // Filter out items that should be hidden based on feature flags
  let filteredNavMain = data.navMain.filter((item) => {
    if (item.title === "Workflows" && !features?.workflows) {
      return false;
    }
    return true;
  });

  // Dataroom-scoped members get a single Datarooms section listing only their
  // assigned rooms. Dashboard, All Documents, Visitors, Workflows, Branding and
  // Settings are hidden — they have no access to those areas.
  if (isDataroomMember) {
    const scopedDataroomItems =
      datarooms && datarooms.length > 0
        ? datarooms.map((dataroom) => ({
            title:
              dataroomSettings[dataroom.id]?.internalName || dataroom.name,
            url: `/datarooms/${dataroom.id}/documents`,
            current:
              pathname.startsWith("/datarooms/") &&
              activeDataroomId === dataroom.id,
          }))
        : undefined;

    filteredNavMain = [
      {
        title: "Data Rooms",
        url: "/datarooms",
        icon: ServerIcon,
        current: pathname === "/datarooms",
        isActive: pathname.includes("datarooms"),
        items: scopedDataroomItems,
      },
    ] as typeof filteredNavMain;
  }

  return (
    <>
      <SidebarHeader className="gap-y-0 pt-0">
        {isSwitching ? (
          <div className="flex items-center gap-2 text-sm">
            <Loader className="h-5 w-5 animate-spin" /> Loading teams...
          </div>
        ) : (
          <TeamSwitcher
            currentTeam={currentTeam}
            teams={teams}
            setCurrentTeam={(team) => void switchTeam(team.id)}
          />
        )}
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={filteredNavMain} />
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu className="group-data-[collapsible=icon]:hidden">
          <SidebarMenuItem>
            <div>
              {!slackIntegration && showSlackBanner ? (
                <SlackBanner setShowSlackBanner={setShowSlackBanner} />
              ) : null}
              {isFree && !isTrial && showProBanner ? (
                <ProBanner setShowProBanner={setShowProBanner} />
              ) : null}

              <div className="mb-2">
                {linksLimit ? (
                  <UsageProgress
                    title="Links"
                    unit="links"
                    usage={limits?.usage.links}
                    usageLimit={linksLimit}
                  />
                ) : null}
                {documentsLimit ? (
                  <UsageProgress
                    title="Documents"
                    unit="documents"
                    usage={limits?.usage.documents}
                    usageLimit={documentsLimit}
                  />
                ) : null}
                {linksLimit || documentsLimit ? (
                  <p className="mt-2 px-2 text-xs text-muted-foreground">
                    <Link
                      href="/settings?section=billing"
                      className="font-medium text-foreground underline-offset-2 hover:underline"
                    >
                      Change plan
                    </Link>{" "}
                    to increase limits
                  </p>
                ) : null}
              </div>
            </div>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </>
  );
}

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  return (
    <Sidebar
      className="bg-gray-50 dark:bg-black"
      sidebarClassName="bg-gray-50 dark:bg-black"
      side="left"
      variant="inset"
      collapsible="icon"
      {...props}
    >
      <AppSidebarContent />
    </Sidebar>
  );
}

function UsageProgress(data: {
  title: string;
  unit: string;
  usage?: number;
  usageLimit?: number;
}) {
  let { title, unit, usage, usageLimit } = data;
  let usagePercentage = 0;
  if (usage !== undefined && usageLimit !== undefined) {
    usagePercentage = (usage / usageLimit) * 100;
  }

  return (
    <div className="p-2">
      <div className="mt-1 flex flex-col space-y-1">
        {usage !== undefined && usageLimit !== undefined ? (
          <p className="text-xs text-foreground">
            <span>{formatNumber(usage)}</span> / {formatNumber(usageLimit)} {unit}
          </p>
        ) : (
          <div className="h-5 w-32 animate-pulse rounded-md bg-muted" />
        )}
        <Progress value={usagePercentage} className="h-1 bg-muted" max={100} />
      </div>
    </div>
  );
}
