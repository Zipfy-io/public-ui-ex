"use client";

import { useMemo, useState } from "react";

import { useRouter } from "next/navigation";

import { CircleHelpIcon } from "lucide-react";
import { toast } from "sonner";

import { usePlanFlags } from "@/lib/hooks/use-plan-flags";
import { useIsAdmin } from "@/lib/hooks/use-is-admin";
import { trackMockEvent } from "@/mocks/api/event-sink";
import { useMockBilling } from "@/mocks/hooks/use-mock-billing";
import { useDatarooms } from "@/mocks/hooks/use-mock-datarooms";
import { useInvitations, useTeamMembers } from "@/mocks/hooks/use-mock-session";
import { useSessionStore } from "@/mocks/stores/session-store";
import type { TeamRole } from "@/mocks/schemas";

import { AddSeatModal } from "@/components/billing/add-seat-modal";
import { UnlimitedPlanModal } from "@/components/billing/unlimited-plan-modal";
import { SettingsHeader } from "@/components/settings/settings-header";
import {
  ASSIGNABLE_ROLES,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  MembersTable,
  type MemberRow,
} from "@/components/settings/people/members-table";
import { InvitationsTable } from "@/components/settings/people/invitations-table";
import { AddTeamMembers } from "@/components/teams/add-team-member-modal";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Table,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { BadgeTooltip } from "@/components/ui/tooltip";
import { UpgradeButton } from "@/components/ui/upgrade-button";

/**
 * 1:1 port of upstream `pages/settings/people.tsx` (pin `ed19717`) as the
 * `?section=people` section body. `useSession`/`useGetTeam`/`useTeams`/
 * `useInvitations` fold to the session-store hooks, `useLimits` to the
 * billing store usage snapshot, and `useDataroomsSimple` to the datarooms
 * store (names only — the clone carries no `internalName`). The
 * change-role/remove/resend/revoke fetches bind to the session-store
 * mutations in the wiring pass.
 */
export function PeopleSection() {
  const [isTeamMemberInviteModalOpen, setTeamMemberInviteModalOpen] =
    useState<boolean>(false);
  const [isAddSeatModalOpen, setAddSeatModalOpen] = useState<boolean>(false);
  const [leavingUserId, setLeavingUserId] = useState<string>("");

  const currentUser = useSessionStore((s) => s.currentUser);
  const currentTeamId = useSessionStore((s) => s.currentTeamId);
  const teams = useSessionStore((s) => s.teams);
  const switchTeam = useSessionStore((s) => s.switchTeam);
  const teamMembers = useTeamMembers();
  const invitations = useInvitations();
  const { usageLimits } = useMockBilling();
  const { isDataroomsUnlimited } = usePlanFlags();
  const { isAdmin } = useIsAdmin();
  const router = useRouter();
  const { datarooms } = useDatarooms();

  const loading = false;
  const memberDataroomAssignments = useSessionStore(
    (s) => s.memberDataroomAssignments,
  );
  const team = {
    users: teamMembers.filter((member) => member.teamId === currentTeamId),
    // Upstream `team.userDatarooms` — the per-user dataroom assignments
    // resolve from the session-store assignments slice.
    userDatarooms: Object.entries(memberDataroomAssignments).flatMap(
      ([userId, dataroomIds]) =>
        dataroomIds.map((dataroomId) => ({ userId, dataroomId })),
    ),
  };

  // Map of dataroom id -> display name, for rendering assignment tags.
  const dataroomNameById = useMemo(() => {
    const map: Record<string, string> = {};
    (datarooms ?? []).forEach((dataroom) => {
      map[dataroom.id] = dataroom.name;
    });
    return map;
  }, [datarooms]);

  // Map of user id -> assigned dataroom ids (for DATAROOM_MEMBERs).
  const dataroomIdsByUser = useMemo(() => {
    const map: Record<string, string[]> = {};
    (team.userDatarooms ?? []).forEach((ud) => {
      (map[ud.userId] ??= []).push(ud.dataroomId);
    });
    return map;
  }, [team.userDatarooms]);

  const isCurrentUserAdmin = isAdmin;

  // Member currently being edited in the change-role dialog.
  const [roleMember, setRoleMember] = useState<{
    userId: string;
    teamId: string;
    name: string;
    role: TeamRole;
  } | null>(null);

  const removeMember = useSessionStore((s) => s.removeMember);
  const revokeInvitationAction = useSessionStore((s) => s.revokeInvitation);
  const resendInvitationAction = useSessionStore((s) => s.resendInvitation);
  const updateMemberRoleAction = useSessionStore((s) => s.updateMemberRole);

  const changeRole = async (
    _teamId: string,
    userId: string,
    role: TeamRole,
    dataroomIds?: string[],
  ) => {
    // The change-role PUT folds to the session-store `updateMemberRole`
    // widening (role + DATAROOM_MEMBER assignment persistence).
    const member = useSessionStore
      .getState()
      .teamMembers.find(
        (candidate) =>
          candidate.userId === userId && candidate.teamId === currentTeamId,
      );
    if (!member) {
      toast.error("Member not found");
      return;
    }
    await updateMemberRoleAction(member.id, role, dataroomIds);
    trackMockEvent("Team Member Role Changed", { userId, role });
    toast.success("Role changed successfully!");
  };

  const removeTeammate = async (teamId: string, userId: string) => {
    setLeavingUserId(userId);
    // The remove-teammate DELETE folds to the session-store `removeMember`.
    const member = useSessionStore
      .getState()
      .teamMembers.find(
        (candidate) =>
          candidate.userId === userId && candidate.teamId === teamId,
      );
    if (!member) {
      setLeavingUserId("");
      toast.error("Member not found");
      return;
    }
    await removeMember(member.id);
    setLeavingUserId("");
    if (userId === currentUser.id) {
      toast.success("Successfully leaved the team");
      const remaining = useSessionStore.getState().teams;
      if (remaining[0]) {
        await switchTeam(remaining[0].id);
        router.push("/documents");
      }
      return;
    }
    trackMockEvent("Team Member Removed", { userId, teamId });
    toast.success("Teammate removed successfully!");
  };

  const resendInvitation = async (invitation: { email: string }) => {
    // The resend PUT folds to the session-store `resendInvitation` widening.
    const refreshed = await resendInvitationAction(invitation.email);
    if (!refreshed) {
      toast.error("Invitation not found");
      return;
    }
    trackMockEvent("Team Member Invitation Resent", {
      email: invitation.email,
    });
    toast.success("Invitation resent successfully!");
  };

  const revokeInvitation = async (invitation: { email: string }) => {
    // The revoke DELETE folds to the session-store `revokeInvitation`.
    const pending = useSessionStore
      .getState()
      .invitations.find(
        (candidate) =>
          candidate.email === invitation.email &&
          candidate.teamId === currentTeamId,
      );
    if (!pending) {
      toast.error("Invitation not found");
      return;
    }
    await revokeInvitationAction(pending.id);
    trackMockEvent("Team Member Invitation Revoked", {
      email: invitation.email,
    });
    toast.success("Invitation revoked successfully!");
  };

  // Upstream `useLimits().canAddUsers` / `showUpgradePlanModal` folds: the
  // seeded workspace seats gate invites on the usage snapshot; the upgrade
  // nudge stays a Business-plan surface that the paid seed never triggers.
  const limits = usageLimits;
  const canAddUsers =
    limits.users === null || (limits.usage?.users ?? 0) < limits.users;
  const showUpgradePlanModal = false;
  const showInvite = canAddUsers;

  const pendingInvitations = (invitations ?? []).filter(
    (invitation) => invitation.teamId === currentTeamId,
  );

  return (
    <div>
      <main className="relative mx-2 mb-10 mt-4 space-y-8 overflow-hidden px-1 sm:mx-3 md:mx-5 md:mt-5 lg:mx-7 lg:mt-8 xl:mx-10">
        <SettingsHeader />

        <div className="rounded-lg border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
          <div className="flex flex-col items-start justify-between gap-3 border-b border-gray-200 p-5 sm:flex-row sm:items-center sm:p-6 dark:border-gray-800">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">
                  Team Members
                </h2>
                <BadgeTooltip
                  content="Teammates that have access to this workspace."
                  className="max-w-80 text-left leading-5 text-gray-600"
                >
                  <CircleHelpIcon className="h-4 w-4 text-gray-400" />
                </BadgeTooltip>
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Manage your team members.{" "}
                {isDataroomsUnlimited ? (
                  <span className="font-medium text-gray-700 dark:text-gray-300">
                    Your team has unlimited seats 💫
                  </span>
                ) : (
                  <>
                    {limits.users && limits.users !== Infinity ? (
                      <span>
                        {limits.usage?.users ?? 0}/{limits.users} seats used.{" "}
                      </span>
                    ) : null}
                    <UnlimitedPlanModal>
                      <span className="cursor-pointer underline underline-offset-4 hover:text-foreground">
                        Need unlimited seats?
                      </span>
                    </UnlimitedPlanModal>
                  </>
                )}
              </p>
            </div>
            {showUpgradePlanModal ? (
              <UpgradeButton text="Invite Members" />
            ) : (
              <div className="flex items-center gap-2">
                {!isDataroomsUnlimited && (
                  <AddSeatModal
                    open={isAddSeatModalOpen}
                    setOpen={setAddSeatModalOpen}
                  >
                    <Button variant="outline" className="whitespace-nowrap">
                      Add Seat
                    </Button>
                  </AddSeatModal>
                )}
                {showInvite ? (
                  <AddTeamMembers
                    open={isTeamMemberInviteModalOpen}
                    setOpen={setTeamMemberInviteModalOpen}
                  >
                    <Button className="bg-gray-900 text-gray-50 hover:bg-gray-900/90">
                      Invite
                    </Button>
                  </AddTeamMembers>
                ) : (
                  <Button disabled title="Add a seat to invite more members">
                    Invite
                  </Button>
                )}
              </div>
            )}
          </div>

          {loading ? (
            <div className="p-6">
              <div className="space-y-2">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-12 animate-pulse rounded-md bg-gray-100 dark:bg-gray-800"
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="text-xs font-medium tracking-wide text-gray-500">
                      Member
                    </TableHead>
                    <TableHead className="text-right text-xs font-medium tracking-wide text-gray-500">
                      Role
                    </TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <MembersTable
                  members={team.users}
                  currentUserId={currentUser.id}
                  canManage={isCurrentUserAdmin}
                  leavingUserId={leavingUserId}
                  dataroomNameById={dataroomNameById}
                  dataroomIdsByUser={dataroomIdsByUser}
                  onChangeRole={(member) =>
                    setRoleMember({
                      userId: member.userId,
                      teamId: member.teamId,
                      name: member.user.name || member.user.email,
                      role: member.role,
                    })
                  }
                  onRemove={(memberTeamId, userId) =>
                    removeTeammate(memberTeamId, userId)
                  }
                  onLeave={(memberTeamId, userId) =>
                    removeTeammate(memberTeamId, userId)
                  }
                />
                <InvitationsTable
                  invitations={pendingInvitations.map((invitation) => ({
                    id: invitation.id,
                    email: invitation.email,
                    expiresAt: invitation.expiresAt,
                  }))}
                  onResend={(invitation) => resendInvitation(invitation)}
                  onRevoke={(invitation) => revokeInvitation(invitation)}
                />
              </Table>
            </div>
          )}
        </div>
      </main>

      {roleMember ? (
        <ChangeRoleDialog
          member={roleMember}
          currentAssignments={(team.userDatarooms ?? [])
            .filter((ud) => ud.userId === roleMember.userId)
            .map((ud) => ud.dataroomId)}
          onClose={() => setRoleMember(null)}
          onSave={async (role, dataroomIds) => {
            await changeRole(
              roleMember.teamId,
              roleMember.userId,
              role,
              dataroomIds,
            );
            setRoleMember(null);
          }}
        />
      ) : null}
    </div>
  );
}

function ChangeRoleDialog({
  member,
  currentAssignments,
  onClose,
  onSave,
}: {
  member: { userId: string; teamId: string; name: string; role: TeamRole };
  currentAssignments: string[];
  onClose: () => void;
  onSave: (role: TeamRole, dataroomIds: string[]) => Promise<void>;
}) {
  const { datarooms } = useDatarooms();
  const [role, setRole] = useState<TeamRole>(member.role);
  const [selected, setSelected] = useState<string[]>(currentAssignments);
  const [saving, setSaving] = useState(false);

  const toggle = (id: string) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const assignmentsUnchanged =
    selected.length === currentAssignments.length &&
    selected.every((id) => currentAssignments.includes(id));

  const isUnchanged =
    role === member.role &&
    (role !== "DATAROOM_MEMBER" || assignmentsUnchanged);

  const canSave =
    !saving &&
    !isUnchanged &&
    (role !== "DATAROOM_MEMBER" || selected.length > 0);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader className="text-start">
          <DialogTitle>Change role</DialogTitle>
          <DialogDescription>
            Update the role for {member.name}.
          </DialogDescription>
        </DialogHeader>

        <RadioGroup
          value={role}
          onValueChange={(value) => setRole(value as TeamRole)}
          className="gap-2"
        >
          {ASSIGNABLE_ROLES.map((r) => (
            <label
              key={r}
              htmlFor={`role-${r}`}
              className="flex cursor-pointer items-start gap-3 rounded-md border p-3 text-sm transition-colors hover:bg-muted/50 data-[state=checked]:border-primary"
              data-state={role === r ? "checked" : "unchecked"}
              style={
                role === r
                  ? { borderColor: "var(--primary)", background: "var(--muted)" }
                  : undefined
              }
            >
              <RadioGroupItem id={`role-${r}`} value={r} className="mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-medium leading-none">{ROLE_LABELS[r]}</p>
                <p className="text-xs text-muted-foreground">
                  {ROLE_DESCRIPTIONS[r]}
                </p>
              </div>
            </label>
          ))}
        </RadioGroup>

        {role === "DATAROOM_MEMBER" ? (
          <div className="grid gap-1.5">
            <div className="space-y-1">
              <Label className="opacity-80">Data rooms</Label>
              <p className="text-xs text-muted-foreground">
                Select the data rooms {member.name} can manage.
              </p>
            </div>
            <div className="max-h-44 space-y-0.5 overflow-y-auto rounded-md border p-1">
              {datarooms && datarooms.length > 0 ? (
                datarooms.map((dataroom) => (
                  <div
                    key={dataroom.id}
                    className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm hover:bg-muted"
                  >
                    <Checkbox
                      id={`role-dataroom-${dataroom.id}`}
                      checked={selected.includes(dataroom.id)}
                      onCheckedChange={() => toggle(dataroom.id)}
                      className="h-4 w-4"
                    />
                    <label
                      htmlFor={`role-dataroom-${dataroom.id}`}
                      className="flex-1 cursor-pointer truncate"
                    >
                      {dataroom.name}
                    </label>
                  </div>
                ))
              ) : (
                <p className="px-2 py-1.5 text-sm text-muted-foreground">
                  No data rooms available.
                </p>
              )}
            </div>
          </div>
        ) : null}

        <DialogFooter>
          <Button
            type="button"
            disabled={!canSave}
            onClick={async () => {
              setSaving(true);
              try {
                await onSave(role, role === "DATAROOM_MEMBER" ? selected : []);
              } finally {
                setSaving(false);
              }
            }}
            className="h-9 w-full"
          >
            {saving ? "Saving..." : "Save changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
