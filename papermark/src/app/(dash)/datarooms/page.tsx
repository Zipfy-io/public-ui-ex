"use client";

import { Suspense, useEffect, useMemo, useState } from "react";

import { useRouter, useSearchParams } from "next/navigation";

import { PlusIcon } from "lucide-react";

import { AddDataroomModal } from "@/components/features/add-dataroom-modal";
import { EmptyDataroom } from "@/components/features/empty-dataroom";
import DataroomCard from "@/components/features/dataroom-card";
import { DataroomTrialModal } from "@/components/features/dataroom-trial-modal";
import { SearchBoxPersisted } from "@/components/features/search-box";
import { UpgradePlanModal } from "@/components/features/upgrade-plan-modal";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { useCurrentUser, useTeamMembers } from "@/mocks/hooks/use-mock-session";
import { useMockBilling, useUsageLimits } from "@/mocks/hooks/use-mock-billing";
import { useDatarooms } from "@/mocks/hooks/use-mock-datarooms";
import { useSessionStore } from "@/mocks/stores/session-store";

/**
 * PAGE-0901 (pin `ed19717`): upstream `pages/datarooms/index.tsx` folded
 * into the App Router under the `(dash)` group. The datarooms list reads the
 * datarooms store (`useDatarooms`), `?search=` drives the persisted filter,
 * and the header renders the upstream plan branches (dataroom-member hide,
 * business upgrade gate, trial countdown + New Dataroom, paid create,
 * start-trial). The upstream tags MultiSelect filter is out of mock scope —
 * the clone's `Dataroom` schema carries no tags relation, so there is
 * nothing to facet on.
 */

export default function DataroomsPage() {
  return (
    <Suspense
      fallback={
        <main className="p-4 sm:m-4 sm:px-4 sm:py-4">
          <div className="h-48 animate-pulse rounded-lg bg-gray-100" />
        </main>
      }
    >
      <DataroomsContent />
    </Suspense>
  );
}

function DataroomsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchQuery = searchParams.get("search") ?? undefined;

  const { datarooms, loading } = useDatarooms();
  const { plan, trialInfo } = useMockBilling();
  const { usageLimits } = useUsageLimits();
  const teamMembers = useTeamMembers();
  const currentUser = useCurrentUser();
  const currentTeamId = useSessionStore((state) => state.currentTeamId);
  const [isUpgradeOpen, setIsUpgradeOpen] = useState(false);

  // Dataroom-scoped members cannot create datarooms; hide the creation controls.
  const isDataroomMember = useMemo(
    () =>
      teamMembers.some(
        (member) =>
          member.userId === currentUser.id &&
          member.teamId === currentTeamId &&
          member.role === "DATAROOM_MEMBER",
      ),
    [teamMembers, currentUser.id, currentTeamId],
  );

  // Upstream plan flags (`usePlan`) mapped onto the billing store.
  const isFree = plan.plan === "free";
  const isPro = plan.plan === "pro";
  const isBusiness = plan.plan === "business";
  const isDatarooms =
    plan.plan === "datarooms" ||
    plan.plan === "datarooms-premium" ||
    plan.plan === "datarooms-unlimited";
  const isDataroomsPlus = plan.plan === "datarooms-plus";
  const isTrial = trialInfo.isTrial;
  const trialDays = trialInfo.daysRemaining;

  const sortedDatarooms = useMemo(
    () =>
      [...datarooms]
        .filter((dataroom) => dataroom.deletedAt === null)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [datarooms],
  );

  const filteredDatarooms = useMemo(() => {
    if (!searchQuery) return sortedDatarooms;
    const needle = searchQuery.toLowerCase();
    return sortedDatarooms.filter(
      (dataroom) =>
        dataroom.name.toLowerCase().includes(needle) ||
        (dataroom.description ?? "").toLowerCase().includes(needle),
    );
  }, [sortedDatarooms, searchQuery]);

  const totalDatarooms = sortedDatarooms.length;
  const limitDatarooms = usageLimits.datarooms ?? 1;
  const canCreateUnlimitedDatarooms =
    isDatarooms ||
    isDataroomsPlus ||
    (isBusiness && totalDatarooms < limitDatarooms);

  const hasActiveFilters = Boolean(searchQuery);

  // Upstream parity: free/pro plans without a trial have no datarooms surface
  // and are pushed back to the documents workspace (→ /dashboard in the clone).
  useEffect(() => {
    if (!isTrial && (isFree || isPro)) router.replace("/documents");
  }, [isTrial, isFree, isPro, router]);

  const newDataroomButton = (
    <Button
      className="group flex flex-1 items-center justify-start gap-x-1 whitespace-nowrap px-2 text-left sm:gap-x-3 sm:px-3"
      title="Create New Dataroom"
    >
      <PlusIcon className="h-5 w-5 shrink-0" aria-hidden="true" />
      <span className="text-xs sm:text-sm">New Dataroom</span>
    </Button>
  );

  const upgradeButton = (
    <Button
      className="group flex flex-1 items-center justify-start gap-x-1 whitespace-nowrap px-2 text-left sm:gap-x-3 sm:px-3"
      title="Upgrade to Add Data Room"
    >
      <span className="text-xs sm:text-sm">Upgrade to Add Data Room</span>
    </Button>
  );

  return (
    <main className="p-4 sm:m-4 sm:px-4 sm:py-4">
      <section className="mb-4 flex items-center justify-between md:mb-8 lg:mb-12">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Datarooms
          </h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Manage your datarooms
          </p>
        </div>
        <div className="flex items-center gap-x-1">
          {isDataroomMember ? null : isBusiness &&
            !canCreateUnlimitedDatarooms ? (
            <span onClick={() => setIsUpgradeOpen(true)}>{upgradeButton}</span>
          ) : isTrial &&
            !isBusiness &&
            !isDatarooms &&
            !isDataroomsPlus ? (
            <div className="flex items-center gap-x-2 sm:gap-x-4">
              <div className="text-xs text-destructive sm:text-sm">
                <span>Trial: </span>
                <span className="font-medium">
                  {trialDays <= 0
                    ? "Expired"
                    : `${trialDays} ${trialDays === 1 ? "day" : "days"} left`}
                </span>
              </div>
              {totalDatarooms < limitDatarooms ? (
                <AddDataroomModal>{newDataroomButton}</AddDataroomModal>
              ) : (
                <span onClick={() => setIsUpgradeOpen(true)}>
                  <Button
                    className="group flex flex-1 items-center justify-start gap-x-1 whitespace-nowrap px-2 text-left sm:gap-x-3 sm:px-3"
                    title="Upgrade to Add Data Room"
                  >
                    <span className="text-xs sm:text-sm">Upgrade</span>
                  </Button>
                </span>
              )}
            </div>
          ) : isBusiness || isDatarooms || isDataroomsPlus ? (
            <AddDataroomModal>{newDataroomButton}</AddDataroomModal>
          ) : (
            <DataroomTrialModal>
              <Button
                className="group flex flex-1 items-center justify-start gap-x-1 whitespace-nowrap px-2 text-left sm:gap-x-3 sm:px-3"
                title="Start Data Room Trial"
              >
                <span className="text-xs sm:text-sm">Start Trial</span>
              </Button>
            </DataroomTrialModal>
          )}
        </div>
      </section>

      {/* Search and Filters */}
      <div className="mb-4 flex justify-end gap-2 sm:gap-3">
        <div className="w-full sm:w-[280px]">
          <SearchBoxPersisted
            placeholder="Search datarooms..."
            inputClassName="h-9 text-sm sm:h-10"
            loading={loading}
          />
        </div>
      </div>

      {hasActiveFilters && (
        <div className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
          <span>
            Showing {filteredDatarooms.length} of {totalDatarooms}{" "}
            dataroom
            {totalDatarooms !== 1 ? "s" : ""}
          </span>
          <Button
            variant="link"
            size="sm"
            className="h-auto p-0 text-xs"
            onClick={() => {
              router.replace("?");
            }}
          >
            Clear filters
          </Button>
        </div>
      )}

      <Separator className="mb-5 bg-gray-200 dark:bg-gray-800" />

      <div className="space-y-4">
        <ul className="grid grid-cols-1 gap-x-6 gap-y-8 lg:grid-cols-2 xl:grid-cols-3">
          {loading
            ? Array.from({ length: 3 }).map((_, i) => (
                <li key={i}>
                  <Skeleton className="h-64 w-full rounded-xl" />
                </li>
              ))
            : filteredDatarooms.map((dataroom) => (
                <li key={dataroom.id}>
                  <DataroomCard dataroom={dataroom} />
                </li>
              ))}
        </ul>

        {!loading && filteredDatarooms.length === 0 && (
          <div className="flex items-center justify-center">
            <EmptyDataroom />
          </div>
        )}
      </div>

      <UpgradePlanModal
        open={isUpgradeOpen}
        setOpen={setIsUpgradeOpen}
        clickedPlan="datarooms"
        trigger="datarooms"
      />
    </main>
  );
}
