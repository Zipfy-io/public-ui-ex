"use client";

/**
 * Port of upstream `components/layouts/mobile-dataroom-more-menu.tsx` (pin
 * `ed19717`) — the dataroom-scoped mobile "More" sheet: share, dashboard /
 * all-datarooms rows, the permissions and analytics expandables, Q&A,
 * request list (plan-gated), visitors, branding and the settings
 * expandable. Dataroom detail routes fold onto `?tab=` links (PAGE-1001)
 * and dataroom settings onto `?section=` (PAGE-1001 settings fold), so the
 * sub-link active probe compares pathname + the current search string.
 */

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

import { useEffect, useState } from "react";

import {
  BarChart3Icon,
  BrushIcon,
  ChevronDownIcon,
  CogIcon,
  ContactIcon,
  HouseIcon,
  LinkIcon,
  ListChecksIcon,
  LogsIcon,
  MessagesSquareIcon,
  ServerIcon,
  ShieldCheckIcon,
  UsersIcon,
  XIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { UpgradePlanModal } from "@/components/features/upgrade-plan-modal";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { DataroomLinkSheet } from "@/components/features/dataroom-link-sheet";
import { useLimits } from "@/mocks/hooks/use-limits";
import { useDataroomsStore } from "@/mocks/stores/datarooms-store";
import { usePlanFlags } from "@/lib/hooks/use-plan-flags";

interface MobileDataroomMoreMenuProps {
  open: boolean;
  onClose: () => void;
  dataroomId: string;
}

function permissionsSectionActive(pathname: string, tab: string) {
  return (
    tab === "permissions" ||
    (pathname.includes("permissions") && !pathname.includes("settings")) ||
    pathname.includes("/groups")
  );
}

function analyticsSubActive(tab: string) {
  return tab === "audit-log";
}

export function MobileDataroomMoreMenu({
  open,
  onClose,
  dataroomId,
}: MobileDataroomMoreMenuProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { isTrial } = usePlanFlags();
  const { limits } = useLimits();
  // The dataroom-settings request-list gate lives in the copy-on-boot
  // settings slice (the `requestListEnabled` column fold — PAGE-1001 norm);
  // the upstream ee feature-flag probe severs alongside it.
  const requestListEnabled = useDataroomsStore(
    (state) => state.dataroomSettings[dataroomId]?.requestListEnabled ?? false,
  );
  const tab = searchParams.get("tab") ?? "";
  const section = searchParams.get("section") ?? "";
  const [settingsExpanded, setSettingsExpanded] = useState(() =>
    pathname.includes("/settings"),
  );
  const [permissionsExpanded, setPermissionsExpanded] = useState(() =>
    permissionsSectionActive(pathname, tab),
  );
  const [analyticsExpanded, setAnalyticsExpanded] = useState(() =>
    analyticsSubActive(tab),
  );
  const [linkSheetOpen, setLinkSheetOpen] = useState(false);
  const [qaUpgradeOpen, setQaUpgradeOpen] = useState(false);

  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
      setPermissionsExpanded(permissionsSectionActive(pathname, tab));
      setAnalyticsExpanded(analyticsSubActive(tab));
      if (pathname.includes("/settings")) {
        setSettingsExpanded(true);
      }
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open, pathname, tab]);

  const rowClass = (active: boolean) =>
    cn(
      "flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition-colors",
      active
        ? "bg-muted text-foreground"
        : "text-muted-foreground hover:bg-muted hover:text-foreground",
    );

  // The upstream `router.asPath.split("?")[0]` probe folds to the current
  // pathname + search string comparison against the folded link targets.
  const currentUrl = `${pathname}${searchParams.toString() ? `?${searchParams.toString()}` : ""}`;
  const subLinkClass = (href: string) =>
    cn(
      "block rounded-md px-3 py-2 text-sm transition-colors",
      currentUrl === href || currentUrl.startsWith(`${href}/`)
        ? "font-medium text-foreground"
        : "text-muted-foreground hover:text-foreground",
    );

  const base = `/datarooms/${dataroomId}`;

  const settingsSubItems = [
    { label: "General", href: `${base}/settings` },
    { label: "Introduction", href: `${base}/settings?section=introduction` },
    { label: "Notifications", href: `${base}/settings?section=notifications` },
    { label: "Downloads", href: `${base}/settings?section=downloads` },
    { label: "File Permissions", href: `${base}/settings?section=file-permissions` },
  ];

  return (
    <>
      {open ? (
        <div className="fixed inset-0 z-50 flex flex-col bg-background pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] [-webkit-tap-highlight-color:transparent] touch-manipulation md:hidden">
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
            <div className="space-y-1">
              <Button
                type="button"
                variant="secondary"
                className="mb-3 w-full"
                onClick={() => {
                  onClose();
                  setLinkSheetOpen(true);
                }}
              >
                Share dataroom
              </Button>

              <Link
                href="/dashboard"
                onClick={onClose}
                className={rowClass(false)}
              >
                <HouseIcon className="h-5 w-5" />
                Dashboard
              </Link>

              <Link
                href="/datarooms"
                onClick={onClose}
                className={rowClass(false)}
              >
                <ServerIcon className="h-5 w-5" />
                All datarooms
              </Link>

              <Separator className="my-3" />

              <div>
                <button
                  type="button"
                  onClick={() => setPermissionsExpanded((v) => !v)}
                  className={rowClass(
                    permissionsSectionActive(pathname, tab),
                  )}
                >
                  <ShieldCheckIcon className="h-5 w-5" />
                  Permissions
                  <ChevronDownIcon
                    className={cn(
                      "ml-auto h-4 w-4 transition-transform",
                      permissionsExpanded && "rotate-180",
                    )}
                  />
                </button>
                {permissionsExpanded && (
                  <div className="ml-8 mt-1 space-y-0.5 border-l border-border pl-3">
                    <Link
                      href={`${base}?tab=permissions`}
                      onClick={onClose}
                      className={subLinkClass(`${base}?tab=permissions`)}
                    >
                      <span className="flex items-center gap-2">
                        <LinkIcon className="h-4 w-4 shrink-0" />
                        Access links
                      </span>
                    </Link>
                    <Link
                      href={`${base}/groups`}
                      onClick={onClose}
                      className={subLinkClass(`${base}/groups`)}
                    >
                      <span className="flex items-center gap-2">
                        <UsersIcon className="h-4 w-4 shrink-0" />
                        Groups
                      </span>
                    </Link>
                  </div>
                )}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setAnalyticsExpanded((v) => !v)}
                  className={rowClass(analyticsSubActive(tab))}
                >
                  <BarChart3Icon className="h-5 w-5" />
                  Analytics
                  <ChevronDownIcon
                    className={cn(
                      "ml-auto h-4 w-4 transition-transform",
                      analyticsExpanded && "rotate-180",
                    )}
                  />
                </button>
                {analyticsExpanded && (
                  <div className="ml-8 mt-1 space-y-0.5 border-l border-border pl-3">
                    <Link
                      href={`${base}?tab=analytics`}
                      onClick={onClose}
                      className={subLinkClass(`${base}?tab=analytics`)}
                    >
                      <span className="flex items-center gap-2">
                        <BarChart3Icon className="h-4 w-4 shrink-0" />
                        Overview
                      </span>
                    </Link>
                    <Link
                      href={`${base}?tab=audit-log`}
                      onClick={onClose}
                      className={subLinkClass(`${base}?tab=audit-log`)}
                    >
                      <span className="flex items-center gap-2">
                        <LogsIcon className="h-4 w-4 shrink-0" />
                        Audit log
                      </span>
                    </Link>
                  </div>
                )}
              </div>

              <Separator className="my-3" />

              {!limits?.conversationsInDataroom ? (
                <button
                  type="button"
                  className={rowClass(false)}
                  onClick={() => {
                    onClose();
                    setQaUpgradeOpen(true);
                  }}
                >
                  <MessagesSquareIcon className="h-5 w-5" />
                  Q&A
                </button>
              ) : (
                <Link
                  href={`${base}?tab=conversations`}
                  onClick={onClose}
                  className={rowClass(tab === "conversations")}
                >
                  <MessagesSquareIcon className="h-5 w-5" />
                  Q&A
                </Link>
              )}

              {requestListEnabled ? (
                <Link
                  href={`${base}?tab=tasks`}
                  onClick={onClose}
                  className={rowClass(tab === "tasks")}
                >
                  <ListChecksIcon className="h-5 w-5" />
                  Request List
                </Link>
              ) : null}

              <Link
                href={`${base}/users`}
                onClick={onClose}
                className={rowClass(pathname.includes("/users"))}
              >
                <ContactIcon className="h-5 w-5" />
                Visitors
              </Link>

              <Link
                href={`${base}/settings?section=branding`}
                onClick={onClose}
                className={rowClass(section === "branding")}
              >
                <BrushIcon className="h-5 w-5" />
                Branding
              </Link>

              <div>
                <button
                  type="button"
                  onClick={() => setSettingsExpanded((v) => !v)}
                  className={rowClass(pathname.includes("/settings"))}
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
                        className={subLinkClass(sub.href)}
                      >
                        {sub.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>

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
            </div>
          </div>
        </div>
      ) : null}

      {/* The upstream trigger-wrapper upgrade modal folds to a controlled
          instance (pitfall-114 norm) — mounted outside the sheet body so it
          survives the sheet closing. */}
      <UpgradePlanModal
        open={qaUpgradeOpen}
        setOpen={setQaUpgradeOpen}
        clickedPlan="datarooms-plus"
        trigger="mobile_dataroom_more_qa"
      />

      <DataroomLinkSheet
        isOpen={linkSheetOpen}
        setIsOpen={setLinkSheetOpen}
        dataroomId={dataroomId}
      />
    </>
  );
}
