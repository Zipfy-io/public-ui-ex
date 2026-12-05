"use client";

/**
 * Port of upstream `components/layouts/app.tsx` (the `AppLayout` shell, pin
 * `ed19717`) — the `(dash)` group body SHELL-002 binds in the group layout:
 * the collapsible inset sidebar, the desktop breadcrumb header, the trial
 * banner, the dataroom-member route guard, and the fixed mobile chrome
 * (header + bottom nav) around a single flex child.
 *
 * Folds at the pin: the Pages Router `useRouter().pathname` probes fold to
 * real App Router pathnames; the `SidebarPanels` mount takes the SHELL-003
 * sidebar family (ZIP-3560) inside its own Suspense boundary; the
 * `BlockingModal` mount severs (the trial-expiration
 * blocker keys on the upstream member `BLOCKED_TRIAL_EXPIRED` status and the
 * AddTeamModal surface, both absent from the mock domain); the `/welcome`
 * and `/partners` pages render bare (the upstream pages wrap themselves in
 * AppLayout per page, and those two do not).
 */

import { usePathname, useRouter } from "next/navigation";

import { Suspense, useCallback, useEffect, useState } from "react";

import Cookies from "js-cookie";

import { useSelfMembership } from "@/lib/hooks/use-self-membership";

import { AppBreadcrumb } from "@/components/layouts/breadcrumb";
import { MobileBottomNav } from "@/components/layouts/mobile-bottom-nav";
import { MobileHeader } from "@/components/layouts/mobile-header";
import TrialBanner from "@/components/layouts/trial-banner";
import { SidebarPanels } from "@/components/sidebar/sidebar-panels";
import { Separator } from "@/components/ui/separator";
import {
  SIDEBAR_COOKIE_NAME,
  Sidebar,
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";

const DEFAULT_SIDEBAR_OPEN = true;

// SSR and the first client render must return the same value to avoid a
// hydration mismatch; the cookie is only read after hydration.
let sidebarHydrated = false;

function getInitialSidebarState(isDataroom: boolean): boolean {
  if (typeof window === "undefined" || !sidebarHydrated) {
    return DEFAULT_SIDEBAR_OPEN;
  }

  if (isDataroom) {
    return true;
  }

  const mainCookie = Cookies.get(SIDEBAR_COOKIE_NAME);
  if (mainCookie !== undefined) {
    return mainCookie === "true";
  }

  return DEFAULT_SIDEBAR_OPEN;
}

/** Real-pathname fold of the upstream `/datarooms/[id]` prefix probes. */
function isDataroomPathname(pathname: string): boolean {
  return pathname.startsWith("/datarooms/");
}

/**
 * UX-only redirect guard for dataroom-scoped members. The mock domain is
 * the real security boundary; this just keeps the scoped member from landing
 * on pages they cannot use. Redirects off non-dataroom paths and off
 * datarooms they are not assigned to, sending them to the datarooms list.
 */
function DataroomMemberRouteGuard() {
  const router = useRouter();
  const pathname = usePathname();
  const { isDataroomMember, allowedDataroomIds, loading } = useSelfMembership();

  useEffect(() => {
    if (loading || !isDataroomMember) return;

    const onDataroomsArea =
      pathname === "/datarooms" || isDataroomPathname(pathname);

    if (!onDataroomsArea) {
      router.replace("/datarooms");
      return;
    }

    if (isDataroomPathname(pathname)) {
      const id = pathname.split("/").filter(Boolean)[1] ?? "";
      if (id && !allowedDataroomIds.includes(id)) {
        router.replace("/datarooms");
      }
    }
  }, [router, pathname, isDataroomMember, loading, allowedDataroomIds]);

  return null;
}

/**
 * The SHELL-002 seam mount: upstream renders `SidebarPanels` here — the
 * SHELL-003 (ZIP-3560) sidebar family fills it 1:1. The whole panel probes
 * the `?section=` / `?tab=` folds, so its Suspense boundary keeps the
 * group's static prerenders intact.
 */
function SidebarPanelsBoundary() {
  return (
    <Suspense fallback={<div className="h-full w-0" />}>
      <SidebarPanels />
    </Suspense>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isDataroom = isDataroomPathname(pathname);

  // The upstream pages wrap themselves in AppLayout per page; `/welcome` and
  // `/partners` do not, so they render bare inside the provider ladder.
  if (pathname === "/welcome" || pathname === "/partners") {
    return <>{children}</>;
  }

  return (
    <SidebarShell isDataroom={isDataroom}>{children}</SidebarShell>
  );
}

/**
 * The chrome body — split out so the bare-passthrough branch above keeps the
 * sidebar state hooks out of the tree on the bare pages (rules-of-hooks).
 */
function SidebarShell({
  isDataroom,
  children,
}: {
  isDataroom: boolean;
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    getInitialSidebarState(isDataroom),
  );

  // Restore the persisted sidebar state after the first render has hydrated.
  useEffect(() => {
    sidebarHydrated = true;
    setSidebarOpen(getInitialSidebarState(isDataroom));
  }, [isDataroom]);

  const handleSidebarOpenChange = useCallback((open: boolean) => {
    setSidebarOpen(open);
  }, []);

  return (
    <SidebarProvider open={sidebarOpen} onOpenChange={handleSidebarOpenChange}>
      <DataroomMemberRouteGuard />
      {/* Single flex child of SidebarProvider so fixed mobile chrome is not laid out as extra row siblings (WebKit / in-app browsers). */}
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-x-1 overflow-x-hidden bg-gray-50 dark:bg-black md:flex-row">
          <Sidebar
            className="bg-gray-50 dark:bg-black"
            sidebarClassName="bg-gray-50 dark:bg-black"
            side="left"
            variant="inset"
            collapsible="icon"
          >
            <SidebarPanelsBoundary />
          </Sidebar>
          <SidebarInset className="min-w-0 overflow-x-hidden ring-0 md:ring-1 md:ring-gray-200 md:dark:ring-gray-800">
            <header className="hidden h-10 shrink-0 items-center gap-2 md:flex">
              <div className="flex items-center gap-2 px-4">
                <SidebarTrigger className="-ml-1" />
                <Separator orientation="vertical" className="mr-1 h-4" />
                {/* The breadcrumb probes the `?section=` / `?tab=` / `?type=`
                    folds — its own Suspense boundary keeps the group's static
                    prerenders intact. */}
                <Suspense fallback={null}>
                  <AppBreadcrumb />
                </Suspense>
              </div>
            </header>
            <TrialBanner />
            <main className="min-w-0 flex-1 overflow-x-hidden pt-[calc(3.5rem+env(safe-area-inset-top,0px))] pb-[calc(4rem+env(safe-area-inset-bottom,0px))] md:pt-0 md:pb-0">
              {children}
            </main>
          </SidebarInset>
        </div>
        <MobileHeader />
        {/* The bottom nav probes the `?tab=` folds — its own Suspense boundary
            keeps the group's static prerenders intact. */}
        <Suspense fallback={null}>
          <MobileBottomNav />
        </Suspense>
      </div>
    </SidebarProvider>
  );
}
