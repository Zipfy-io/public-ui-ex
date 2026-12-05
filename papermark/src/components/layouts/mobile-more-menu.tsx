"use client";

/**
 * Port of upstream `components/layouts/mobile-more-menu.tsx` (pin
 * `ed19717`) — the full-screen mobile "More" sheet: team switcher,
 * visitors/branding/settings entries, the Slack connect row, the usage
 * panel (limits fold), and the upgrade CTAs. Settings sub-item links carry
 * the `?section=` fold (the single settings route), and the upgrade links
 * fold onto the billing section.
 */

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

import { useEffect, useState } from "react";

import {
  BrushIcon,
  ChevronDownIcon,
  CogIcon,
  ContactIcon,
  XIcon,
} from "lucide-react";

import { useIsAdmin } from "@/lib/hooks/use-is-admin";
import { useSelfMembership } from "@/lib/hooks/use-self-membership";
import { usePlanFlags } from "@/lib/hooks/use-plan-flags";
import { cn, formatNumber } from "@/lib/utils";
import { UpgradePlanModal } from "@/components/features/upgrade-plan-modal";
import { Progress } from "@/components/ui/progress";
import { useLimits } from "@/mocks/hooks/use-limits";
import { useSettingsStore } from "@/mocks/stores/settings-store";
import { useTeamContext } from "@/mocks/providers/team-provider";
import type { Team } from "@/mocks/schemas";

import { SlackIcon } from "@/components/shared/icons/slack-icon";
import { MobileTeamSwitcher } from "./mobile-team-switcher";

interface MobileMoreMenuProps {
  open: boolean;
  onClose: () => void;
}

export function MobileMoreMenu({ open, onClose }: MobileMoreMenuProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const settingsSection = searchParams.get("section") ?? "general";
  const { currentTeam, teams, switchTeam } = useTeamContext();
  const { isFree, isTrial } = usePlanFlags();
  const { limits } = useLimits();
  const { isAdmin } = useIsAdmin();
  // Scoped members can't reach team-wide areas (visitors, branding, settings).
  const { isDataroomMember } = useSelfMembership();
  const slackIntegration = useSettingsStore((state) => state.slack);
  const [settingsExpanded, setSettingsExpanded] = useState(() =>
    pathname.includes("settings"),
  );

  const switchTeamById = (team: Pick<Team, "id" | "name">) => {
    const target = teams?.find((t) => t.id === team.id);
    if (!target || target.id === currentTeam?.id) return;
    void switchTeam?.(target.id);
    onClose();
  };

  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  if (!open) return null;

  const linksLimit = limits?.links;
  const documentsLimit = limits?.documents;

  const settingsSubItems = [
    { label: "General", href: "/settings?section=general", section: "general" },
    { label: "Team", href: "/settings?section=people", section: "people" },
    { label: "Domains", href: "/settings?section=domains", section: "domains" },
    { label: "Notifications", href: "/settings?section=notifications", section: "notifications" },
    { label: "Webhooks", href: "/settings?section=webhooks", section: "webhooks" },
    { label: "Slack", href: "/settings?section=slack", section: "slack" },
    ...(isAdmin ? [{ label: "Security", href: "/settings?section=security", section: "security" }] : []),
    { label: "Billing", href: "/settings?section=billing", section: "billing" },
  ];

  return (
    <div className="fixed inset-0 z-50 flex touch-manipulation flex-col bg-background pb-[env(safe-area-inset-bottom,0px)] pt-[env(safe-area-inset-top,0px)] [-webkit-tap-highlight-color:transparent] md:hidden">
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
        <span className="text-lg font-semibold">More</span>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <XIcon className="h-5 w-5" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-4 py-4">
        {currentTeam && teams && teams.length > 0 && (
          <MobileTeamSwitcher
            currentTeam={currentTeam}
            teams={teams}
            onSwitch={switchTeamById}
          />
        )}

        <div className="space-y-1">
          {!isDataroomMember && (
            <>
              {isFree && !isTrial ? (
                <UpgradeMoreMenuGate />
              ) : (
                <Link
                  href="/visitors"
                  onClick={onClose}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition-colors",
                    pathname.includes("visitors")
                      ? "bg-muted text-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <ContactIcon className="h-5 w-5" />
                  Visitors
                </Link>
              )}

              <Link
                href="/branding"
                onClick={onClose}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition-colors",
                  pathname.includes("branding")
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <BrushIcon className="h-5 w-5" />
                Branding
              </Link>

              {/* Settings with expandable sub-items */}
              <div>
                <button
                  onClick={() => setSettingsExpanded((v) => !v)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition-colors",
                    pathname.includes("settings")
                      ? "bg-muted text-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <CogIcon className="h-5 w-5" />
                  Settings
                  <ChevronDownIcon
                    className={cn(
                      "ml-auto h-4 w-4 transition-transform",
                      settingsExpanded && "rotate-180",
                    )}
                  />
                </button>
                {settingsExpanded && (
                  <div className="ml-8 mt-1 space-y-0.5 border-l border-border pl-3">
                    {settingsSubItems.map((sub) => (
                      <Link
                        key={sub.href}
                        href={sub.href}
                        onClick={onClose}
                        className={cn(
                          "block rounded-md px-3 py-2 text-sm transition-colors",
                          pathname === "/settings" &&
                            settingsSection === sub.section
                            ? "font-medium text-foreground"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {sub.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {!slackIntegration && (
                <Link
                  href="/settings?section=slack"
                  onClick={onClose}
                  className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <SlackIcon className="h-5 w-5" />
                  Connect Slack
                </Link>
              )}
            </>
          )}
        </div>

        {(linksLimit || documentsLimit) && (
          <div className="mt-6 space-y-3 rounded-lg border border-border p-4">
            <p className="text-xs font-medium text-muted-foreground">Usage</p>
            {linksLimit ? (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-foreground">Links</span>
                  <span className="text-muted-foreground">
                    {formatNumber(limits?.usage.links ?? 0)} /{" "}
                    {formatNumber(linksLimit)}
                  </span>
                </div>
                <Progress
                  value={
                    limits?.usage.links
                      ? (limits.usage.links / linksLimit) * 100
                      : 0
                  }
                  className="h-1 bg-muted"
                  max={100}
                />
              </div>
            ) : null}
            {documentsLimit ? (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-foreground">Documents</span>
                  <span className="text-muted-foreground">
                    {formatNumber(limits?.usage.documents ?? 0)} /{" "}
                    {formatNumber(documentsLimit)}
                  </span>
                </div>
                <Progress
                  value={
                    limits?.usage.documents
                      ? (limits.usage.documents / documentsLimit) * 100
                      : 0
                  }
                  className="h-1 bg-muted"
                  max={100}
                />
              </div>
            ) : null}
          </div>
        )}

        {isTrial && (
          <div className="mt-4">
            <Link
              href="/settings?section=billing"
              onClick={onClose}
              className="flex w-full items-center justify-center rounded-lg bg-foreground px-4 py-3 text-sm font-medium text-background transition-colors hover:bg-foreground/90"
            >
              Upgrade Plan
            </Link>
          </div>
        )}
        {isFree && !isTrial && (
          <div className="mt-4">
            <Link
              href="/settings?section=billing"
              onClick={onClose}
              className="flex w-full items-center justify-center rounded-lg bg-foreground px-4 py-3 text-sm font-medium text-background transition-colors hover:bg-foreground/90"
            >
              Upgrade Papermark
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * The gated Visitors row: the upstream trigger-wrapper upgrade modal folds
 * to a controlled instance driven by local state (pitfall-114 norm).
 */
function UpgradeMoreMenuGate() {
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  return (
    <>
      <button
        className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        onClick={() => setUpgradeOpen(true)}
      >
        <ContactIcon className="h-5 w-5" />
        Visitors
      </button>
      <UpgradePlanModal
        open={upgradeOpen}
        setOpen={setUpgradeOpen}
        clickedPlan="pro"
        trigger="mobile_more_visitors"
      />
    </>
  );
}
