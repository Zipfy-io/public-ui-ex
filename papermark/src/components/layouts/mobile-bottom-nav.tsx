"use client";

/**
 * Port of upstream `components/layouts/mobile-bottom-nav.tsx` (pin
 * `ed19717`) — the fixed mobile bottom tab bar with three scopes: the
 * dataroom detail bar (Documents / Permissions / share FAB / Analytics /
 * More), the dataroom-member minimal bar, and the global bar. The dataroom
 * detail routes fold onto `?tab=` query links (PAGE-1001 norm), so the
 * Permissions/Analytics active probes read the search param.
 */

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

import { useState } from "react";

import {
  BarChart3Icon,
  FolderIcon,
  HouseIcon,
  MoreHorizontalIcon,
  ServerIcon,
  ShieldCheckIcon,
} from "lucide-react";

import { useSelfMembership } from "@/lib/hooks/use-self-membership";
import { cn } from "@/lib/utils";
import { UpgradePlanModal } from "@/components/features/upgrade-plan-modal";
import { usePlanFlags } from "@/lib/hooks/use-plan-flags";

import { MobileDataroomMoreMenu } from "./mobile-dataroom-more-menu";
import { MobileMoreMenu } from "./mobile-more-menu";
import { MobileShareFab } from "./mobile-share-fab";

export function MobileBottomNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [moreOpen, setMoreOpen] = useState(false);
  const { isBusiness, isDatarooms, isDataroomsPlus, isTrial } = usePlanFlags();
  // Dataroom-scoped members only ever see their assigned data rooms.
  const { isDataroomMember } = useSelfMembership();

  const dataroomsEnabled =
    isBusiness || isDatarooms || isDataroomsPlus || isTrial;

  const dataroomId = pathname.startsWith("/datarooms/")
    ? (pathname.split("/").filter(Boolean)[1] ?? "")
    : "";
  const inDataroomDetail = pathname.startsWith("/datarooms/") && !!dataroomId;

  const isActive = (match: string) => {
    if (match === "documents") {
      return (
        pathname.includes("documents") &&
        !pathname.includes("datarooms")
      );
    }
    return pathname.includes(match);
  };

  const moreIsActive = !["dashboard", "documents", "datarooms"].some((m) =>
    isActive(m),
  );

  const tabClass = (active: boolean) =>
    cn(
      "flex min-w-0 flex-1 flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition-colors",
      active
        ? "text-foreground"
        : "text-muted-foreground hover:text-foreground",
    );

  const documentsTabActive =
    inDataroomDetail &&
    (pathname === `/datarooms/${dataroomId}` ||
      pathname.startsWith(`/datarooms/${dataroomId}/documents`));

  const permissionsTabActive =
    inDataroomDetail &&
    ((searchParams.get("tab") === "permissions" &&
      !pathname.includes("settings")) ||
      pathname.includes("/groups"));

  const analyticsTabActive =
    inDataroomDetail &&
    searchParams.get("tab") === "analytics" &&
    !pathname.includes("/groups");

  const dataroomMoreTabActive =
    inDataroomDetail &&
    !documentsTabActive &&
    !permissionsTabActive &&
    !analyticsTabActive;

  if (inDataroomDetail && dataroomId) {
    const base = `/datarooms/${dataroomId}`;
    return (
      <>
        <nav className="fixed inset-x-0 bottom-0 z-50 touch-manipulation border-t border-border bg-background pb-[env(safe-area-inset-bottom,0px)] [-webkit-tap-highlight-color:transparent] md:hidden">
          <div className="flex min-h-[4.5rem] items-end justify-between gap-0.5 px-0.5">
            <Link
              href={`${base}/documents`}
              className={tabClass(!!documentsTabActive)}
            >
              <FolderIcon className="h-6 w-6" />
              <span>Documents</span>
            </Link>
            <Link
              href={`${base}?tab=permissions`}
              className={tabClass(!!permissionsTabActive)}
            >
              <ShieldCheckIcon className="h-6 w-6" />
              <span>Permissions</span>
            </Link>
            <div className="flex w-12 shrink-0 items-center justify-center self-center">
              <MobileShareFab mode="dataroom" dataroomId={dataroomId} />
            </div>
            <Link
              href={`${base}?tab=analytics`}
              className={tabClass(!!analyticsTabActive)}
            >
              <BarChart3Icon className="h-6 w-6" />
              <span>Analytics</span>
            </Link>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className={tabClass(!!dataroomMoreTabActive)}
            >
              <MoreHorizontalIcon className="h-6 w-6" />
              <span>More</span>
            </button>
          </div>
        </nav>

        <MobileDataroomMoreMenu
          open={moreOpen}
          onClose={() => setMoreOpen(false)}
          dataroomId={dataroomId}
        />
      </>
    );
  }

  // Scoped members get a minimal nav: only their data rooms plus the More
  // sheet (for team switching). Everything else is hidden, mirroring the
  // desktop sidebar.
  if (isDataroomMember) {
    return (
      <>
        <nav className="fixed inset-x-0 bottom-0 z-50 touch-manipulation border-t border-border bg-background pb-[env(safe-area-inset-bottom,0px)] [-webkit-tap-highlight-color:transparent] md:hidden">
          <div className="flex min-h-[4.5rem] items-end justify-around gap-0.5 px-0.5">
            <Link href="/datarooms" className={tabClass(isActive("datarooms"))}>
              <ServerIcon className="h-6 w-6" />
              <span>Data Rooms</span>
            </Link>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className={tabClass(!isActive("datarooms"))}
            >
              <MoreHorizontalIcon className="h-6 w-6" />
              <span>More</span>
            </button>
          </div>
        </nav>

        <MobileMoreMenu open={moreOpen} onClose={() => setMoreOpen(false)} />
      </>
    );
  }

  return (
    <>
      <nav className="fixed inset-x-0 bottom-0 z-50 touch-manipulation border-t border-border bg-background pb-[env(safe-area-inset-bottom,0px)] [-webkit-tap-highlight-color:transparent] md:hidden">
        <div className="flex min-h-[4.5rem] items-end justify-between gap-0.5 px-0.5">
          <Link href="/dashboard" className={tabClass(isActive("dashboard"))}>
            <HouseIcon className="h-6 w-6" />
            <span>Dashboard</span>
          </Link>
          <Link href="/documents" className={tabClass(isActive("documents"))}>
            <FolderIcon className="h-6 w-6" />
            <span>Documents</span>
          </Link>
          <div className="flex w-12 shrink-0 items-center justify-center self-center">
            <MobileShareFab mode="global" />
          </div>
          {dataroomsEnabled ? (
            <Link href="/datarooms" className={tabClass(isActive("datarooms"))}>
              <ServerIcon className="h-6 w-6" />
              <span>Datarooms</span>
            </Link>
          ) : (
            <UpgradeBottomNavGate />
          )}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={tabClass(moreIsActive)}
          >
            <MoreHorizontalIcon className="h-6 w-6" />
            <span>More</span>
          </button>
        </div>
      </nav>

      <MobileMoreMenu open={moreOpen} onClose={() => setMoreOpen(false)} />
    </>
  );
}

/**
 * The gated Datarooms tab: the upstream trigger-wrapper upgrade modal folds
 * to a controlled instance driven by local state (pitfall-114 norm); the
 * `highlightItem` array drops (the clone modal carries no highlight prop).
 */
function UpgradeBottomNavGate() {
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className="flex min-w-0 flex-1 flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition-colors text-muted-foreground hover:text-foreground"
        onClick={() => setUpgradeOpen(true)}
      >
        <ServerIcon className="h-6 w-6" />
        <span>Datarooms</span>
      </button>
      <UpgradePlanModal
        open={upgradeOpen}
        setOpen={setUpgradeOpen}
        clickedPlan="business"
        trigger="mobile_nav_datarooms"
      />
    </>
  );
}
