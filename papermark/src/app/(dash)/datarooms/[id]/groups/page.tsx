"use client";

import Link from "next/link";

import { useState } from "react";

import { useParams } from "next/navigation";
import { CircleHelpIcon, UsersIcon } from "lucide-react";

import { useDataroom } from "@/mocks/hooks/use-mock-datarooms";
import { useDataroomGroups } from "@/mocks/hooks/use-mock-datarooms";

import { UpgradePlanModal } from "@/components/features/upgrade-plan-modal";
import { TabMenu } from "@/components/features/tab-menu";
import { AddGroupModal } from "@/components/features/datarooms/groups/add-group-modal";
import GroupCard from "@/components/features/datarooms/groups/group-card";
import { GroupCardPlaceholder } from "@/components/features/datarooms/groups/group-card-placeholder";
import { BadgeTooltip } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";

import { usePlanFlags } from "@/lib/hooks/use-plan-flags";
import { cn } from "@/lib/utils";

/**
 * [PAGE-1011] /datarooms/[id]/groups — viewer groups (upstream
 * `pages/datarooms/[id]/groups/index.tsx`, pin `ed19717`). The AppLayout
 * wrapper folds away (the `(dash)` group owns the shell); the ee Stripe
 * `PlanEnum.DataRooms` gate rides the clone `usePlanFlags` datarooms flags
 * with the controlled-only `UpgradePlanModal` (pitfall-114); the mobile
 * Links tab rides the P-10 `?tab=permissions` fold. Shares the `(dash)`
 * route group per the datarooms family norm (pitfall-28).
 */
export default function DataroomGroupPage() {
  const params = useParams<{ id: string }>();
  const dataroomId = params.id;

  const { isDatarooms, isDataroomsPlus, isTrial } = usePlanFlags();
  const { dataroom, loading: dataroomLoading } = useDataroom(dataroomId);
  const { groups: viewerGroups, loading } = useDataroomGroups(dataroomId);

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [upgradeOpen, setUpgradeOpen] = useState<boolean>(false);

  if (dataroomLoading || !dataroom) {
    return (
      <div className="relative mx-2 mb-10 mt-4 space-y-8 overflow-hidden px-1 sm:mx-3 md:mx-5 md:mt-5 lg:mx-7 lg:mt-8 xl:mx-10">
        <div className="space-y-1">
          <h3 className="text-2xl font-semibold tracking-tight text-foreground">
            {dataroom ? "Groups" : "Loading..."}
          </h3>
        </div>
      </div>
    );
  }

  const ButtonComponent = () => {
    if (isDatarooms || isDataroomsPlus || isTrial) {
      return <Button onClick={() => setModalOpen(true)}>Create group</Button>;
    }
    return (
      <>
        <Button onClick={() => setUpgradeOpen(true)}>
          Upgrade to create group
        </Button>
        <UpgradePlanModal
          open={upgradeOpen}
          setOpen={setUpgradeOpen}
          clickedPlan="datarooms"
          trigger="create_group_button"
        />
      </>
    );
  };

  return (
    <div className="relative mx-2 mb-10 mt-4 space-y-8 overflow-hidden px-1 sm:mx-3 md:mx-5 md:mt-5 lg:mx-7 lg:mt-8 xl:mx-10">
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div className="space-y-1">
          <h3 className="text-2xl font-semibold tracking-tight text-foreground">
            Groups
          </h3>
          <p className="flex flex-row items-center gap-2 text-sm text-muted-foreground">
            Control access with granular permissions.
            <BadgeTooltip
              linkText="Learn more"
              content="Manage Access with Granular Permissions for Data Room Groups"
              key="groups"
              link="https://www.papermark.com/help/article/granular-permissions"
            >
              <CircleHelpIcon className="h-4 w-4 shrink-0 text-muted-foreground hover:text-foreground" />
            </BadgeTooltip>
          </p>
        </div>
        <ButtonComponent />
      </div>

      <TabMenu
        navigation={[
          {
            label: "Links",
            href: `/datarooms/${dataroom.id}?tab=permissions`,
            value: "links",
            currentValue: "groups",
          },
          {
            label: "Groups",
            href: `/datarooms/${dataroom.id}/groups`,
            value: "groups",
            currentValue: "groups",
          },
        ]}
        className="md:hidden"
      />

      <div className="space-y-4">
        <div className="grid gap-5">
          <div className="animate-fade-in">
            {!loading ? (
              viewerGroups && viewerGroups.length > 0 ? (
                <ul className="grid grid-cols-1 gap-3">
                  {viewerGroups.map((group) => (
                    <li key={group.id}>
                      <Link
                        href={`/datarooms/${dataroom.id}/groups/${group.id}`}
                      >
                        <GroupCard group={group} dataroomId={dataroom.id} />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="flex flex-col items-center gap-4 rounded-xl border border-gray-200 py-10">
                  <div className="hidden rounded-full border border-gray-200 sm:block">
                    <div
                      className={cn(
                        "rounded-full border border-white bg-gradient-to-t from-gray-100 p-1 md:p-3",
                      )}
                    >
                      <UsersIcon className="size-6" />
                    </div>
                  </div>
                  <p>No groups found for this dataroom</p>
                  <ButtonComponent />
                </div>
              )
            ) : (
              <ul className="grid grid-cols-1 gap-3">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <li key={idx}>
                    <GroupCardPlaceholder />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <AddGroupModal
          dataroomId={dataroom.id}
          open={modalOpen}
          setOpen={setModalOpen}
        />
      </div>
    </div>
  );
}
