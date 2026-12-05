"use client";

/**
 * Port of upstream `components/sidebar/team-switcher.tsx` (pin `ed19717`) —
 * the sidebar's team dropdown plus the invite button. Folds: the team
 * context binds to the MOCK-009 provider (`switchTeam(id)`), the seat-limit
 * flags derive from the billing `usageLimits.users` cap against the session
 * store's member count (the enterprise limits hook severs), and the
 * premium "Add new team" branch severs to the same upgrade gate (the
 * team-creation modal surface is absent from the mock domain).
 */

import * as React from "react";

import { ChevronsUpDown, UserRoundPlusIcon } from "lucide-react";

import { useSelfMembership } from "@/lib/hooks/use-self-membership";
import { cn } from "@/lib/utils";
import { AddSeatModal } from "@/components/billing/add-seat-modal";
import { UpgradePlanModal } from "@/components/features/upgrade-plan-modal";
import { AddTeamMembers } from "@/components/teams/add-team-member-modal";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useBillingStore } from "@/mocks/stores/billing-store";
import { useMockSession } from "@/mocks/hooks/use-mock-session";
import type { Team } from "@/mocks/schemas";

export function TeamSwitcher({
  currentTeam: activeTeam,
  teams,
  setCurrentTeam,
}: {
  currentTeam: Team | null;
  teams: Team[];
  setCurrentTeam: (team: Team) => void;
}) {
  const [isTeamMemberInviteModalOpen, setTeamMemberInviteModalOpen] =
    React.useState<boolean>(false);
  const [isAddSeatModalOpen, setAddSeatModalOpen] =
    React.useState<boolean>(false);
  const [isAddTeamUpgradeOpen, setAddTeamUpgradeOpen] =
    React.useState<boolean>(false);
  const [isInviteUpgradeOpen, setInviteUpgradeOpen] =
    React.useState<boolean>(false);
  const { isMobile } = useSidebar();
  const { usageLimits } = useBillingStore();
  const { teamMembers } = useMockSession();
  // Dataroom-scoped members can't invite teammates; hide the invite control.
  const { isDataroomMember } = useSelfMembership();

  // The enterprise seat-limit flags fold: a null cap means unlimited seats.
  const usersCap = usageLimits.users;
  const canAddUsers = usersCap === null || teamMembers.length < usersCap;
  const showUpgradePlanModal = usersCap !== null && teamMembers.length >= usersCap;

  const switchTeam = (team: Team) => {
    setCurrentTeam(team);
  };

  if (!activeTeam) return null;

  return (
    <SidebarMenu className="flex flex-row items-center gap-1 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:gap-1.5">
      <SidebarMenuItem className="w-full">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="border data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <Avatar className="size-8 rounded">
                <AvatarFallback className="rounded">
                  {activeTeam?.name?.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate">{activeTeam.name}</span>
              </div>
              <ChevronsUpDown className="ml-auto" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-[--radix-dropdown-menu-trigger-width] min-w-56 rounded-lg"
            align="start"
            side={isMobile ? "bottom" : "right"}
            sideOffset={4}
          >
            <DropdownMenuLabel className="text-xs text-muted-foreground">
              Teams
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {teams.map((team, index) => (
              <DropdownMenuItem
                key={index}
                onClick={() => switchTeam(team)}
                className={cn(
                  "gap-2 p-2",
                  team.id === activeTeam.id && "bg-muted font-medium",
                )}
              >
                <Avatar className="size-6 shrink-0 rounded text-[12px]">
                  <AvatarFallback className="rounded">
                    {team?.name?.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                {team.name}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            {/* The premium branch's team-creation modal severs (absent from
                the mock domain) — both branches render the same upgrade
                gate, so the premium check folds away structurally. */}
            <DropdownMenuItem
              className="cursor-pointer gap-2 p-2"
              onSelect={(e) => e.preventDefault()}
              onClick={() => setAddTeamUpgradeOpen(true)}
            >
              <div className="flex size-6 items-center justify-center rounded-md border bg-background">
                <UserRoundPlusIcon className="size-4" />
              </div>
              <div className="font-medium text-muted-foreground">
                Add new team
              </div>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
      {!isDataroomMember && (
        <SidebarMenuItem>
          {showUpgradePlanModal ? (
            <>
              <SidebarMenuButton
                size="lg"
                className="size-12 justify-center border data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground group-data-[collapsible=icon]:hidden"
                onClick={() => setInviteUpgradeOpen(true)}
              >
                <UserRoundPlusIcon className="!size-5" strokeWidth={1.5} />
              </SidebarMenuButton>
              <UpgradePlanModal
                open={isInviteUpgradeOpen}
                setOpen={setInviteUpgradeOpen}
                clickedPlan="business"
                trigger="invite_team_members"
              />
            </>
          ) : canAddUsers ? (
            <AddTeamMembers
              open={isTeamMemberInviteModalOpen}
              setOpen={setTeamMemberInviteModalOpen}
            >
              <SidebarMenuButton
                size="lg"
                className="size-12 justify-center border data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground group-data-[collapsible=icon]:hidden"
              >
                <UserRoundPlusIcon className="!size-5" strokeWidth={1.5} />
              </SidebarMenuButton>
            </AddTeamMembers>
          ) : (
            <AddSeatModal
              open={isAddSeatModalOpen}
              setOpen={setAddSeatModalOpen}
            >
              <SidebarMenuButton
                size="lg"
                className="size-12 justify-center border data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground group-data-[collapsible=icon]:hidden"
              >
                <UserRoundPlusIcon className="!size-5" strokeWidth={1.5} />
              </SidebarMenuButton>
            </AddSeatModal>
          )}
        </SidebarMenuItem>
      )}

      {/* The trigger-wrapper upgrade modals fold to controlled instances
          driven by local state (pitfall-114). */}
      <UpgradePlanModal
        open={isAddTeamUpgradeOpen}
        setOpen={setAddTeamUpgradeOpen}
        clickedPlan="datarooms-premium"
        trigger="add_new_team"
      />
    </SidebarMenu>
  );
}
