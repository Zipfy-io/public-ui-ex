"use client";

import { useState } from "react";

import { MoreHorizontalIcon, UserCogIcon, UserMinusIcon } from "lucide-react";

import { generateGravatarHash } from "@/lib/utils/gravatar";
import type { TeamRole } from "@/mocks/schemas";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableRow,
} from "@/components/ui/table";

/** Member row shape (upstream `useGetTeam().team.users` entry). */
export interface MemberRow {
  userId: string;
  teamId: string;
  role: TeamRole;
  status: string;
  user: { name: string | null; email: string; image: string | null };
}

/**
 * The members table of upstream `pages/settings/people.tsx` (pin `ed19717`):
 * avatar cell (gravatar fold via `generateGravatarHash`), role/status cell
 * with DATAROOM_MEMBER assignment tags, and the row actions menu.
 */
export function MembersTable({
  members,
  currentUserId,
  canManage,
  leavingUserId,
  dataroomNameById,
  dataroomIdsByUser,
  onChangeRole,
  onRemove,
  onLeave,
}: {
  members: MemberRow[];
  currentUserId: string;
  canManage: boolean;
  leavingUserId: string;
  dataroomNameById: Record<string, string>;
  dataroomIdsByUser: Record<string, string[]>;
  onChangeRole: (member: MemberRow) => void;
  onRemove: (teamId: string, userId: string) => void;
  onLeave: (teamId: string, userId: string) => void;
}) {
  const isCurrentUser = (userId: string) => currentUserId === userId;

  return (
    <Table>
      <TableBody>
        {members.map((member) => {
          return (
            <TableRow key={member.userId} className="hover:bg-transparent">
              <TableCell>
                <div className="flex items-center gap-3">
                  <PersonAvatar email={member.user.email} name={member.user.name} />
                  <div className="flex flex-col">
                    <span className="flex items-center gap-2 font-medium text-gray-900 dark:text-gray-100">
                      {member.user.name || member.user.email}
                      {isCurrentUser(member.userId) ? (
                        <span className="rounded-full bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                          You
                        </span>
                      ) : null}
                    </span>
                    <span className="text-xs text-gray-500">
                      {member.user.email}
                    </span>
                  </div>
                </div>
              </TableCell>
              <TableCell className="text-right text-sm text-gray-700 dark:text-gray-300">
                <div className="flex flex-col items-end gap-1">
                  <span>{formatRole(member.role)}</span>
                  {member.role === "DATAROOM_MEMBER" &&
                  (dataroomIdsByUser[member.userId]?.length ?? 0) > 0 ? (
                    <div className="flex max-w-[240px] flex-wrap justify-end gap-1">
                      {dataroomIdsByUser[member.userId].map((id) => (
                        <span
                          key={id}
                          className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
                          title={dataroomNameById[id] || "Data room"}
                        >
                          {dataroomNameById[id] || "Data room"}
                        </span>
                      ))}
                    </div>
                  ) : null}
                  {member.status === "BLOCKED_TRIAL_EXPIRED" ? (
                    <span className="text-xs font-medium text-red-500">
                      Blocked (Trial Expired)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs text-gray-500">
                      <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
                      Active
                    </span>
                  )}
                </div>
              </TableCell>
              <TableCell className="text-right">
                {leavingUserId === member.userId ? (
                  <span className="text-xs text-gray-500">leaving...</span>
                ) : (
                  <MemberRowMenu
                    canManage={canManage && !isCurrentUser(member.userId)}
                    isCurrentUser={isCurrentUser(member.userId)}
                    onChangeRole={() => onChangeRole(member)}
                    onRemove={() => onRemove(member.teamId, member.userId)}
                    onLeave={() => onLeave(member.teamId, member.userId)}
                  />
                )}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

export const ROLE_LABELS: Record<TeamRole, string> = {
  ADMIN: "Admin",
  MANAGER: "Manager",
  MEMBER: "Member",
  DATAROOM_MEMBER: "Data Room Member",
};

export const ROLE_DESCRIPTIONS: Record<TeamRole, string> = {
  ADMIN: "Full access to the team, billing, and all settings.",
  MANAGER: "Manage content and members, except admin-only settings.",
  MEMBER: "Create and manage documents, links, and data rooms.",
  DATAROOM_MEMBER: "Access limited to the specific data rooms you assign.",
};

export const ASSIGNABLE_ROLES: TeamRole[] = [
  "ADMIN",
  "MANAGER",
  "MEMBER",
  "DATAROOM_MEMBER",
];

export function formatRole(role: string): string {
  return ROLE_LABELS[role as TeamRole] ?? role;
}

function PersonAvatar({
  email,
  name,
}: {
  email: string;
  name?: string | null;
}) {
  const label = (name || email || "").trim();
  return (
    <Avatar className="h-8 w-8 shrink-0 border border-gray-200 dark:border-gray-800">
      <AvatarImage
        src={`https://gravatar.com/avatar/${generateGravatarHash(email)}?s=80&d=404`}
        alt={label}
      />
      <AvatarFallback className="bg-gray-100 text-xs font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300">
        {label.charAt(0).toUpperCase()}
      </AvatarFallback>
    </Avatar>
  );
}

function MemberRowMenu({
  canManage,
  isCurrentUser,
  onChangeRole,
  onRemove,
  onLeave,
}: {
  canManage: boolean;
  isCurrentUser: boolean;
  onChangeRole: () => void;
  onRemove: () => void;
  onLeave: () => void;
}) {
  const [open, setOpen] = useState(false);

  const handleSelect = (event: Event, action: () => void) => {
    event.preventDefault();
    setOpen(false);
    action();
  };

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          aria-label="Open member actions"
        >
          <MoreHorizontalIcon className="!h-4 !w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {isCurrentUser ? (
          <DropdownMenuItem
            onSelect={(event) => handleSelect(event, onLeave)}
            className="text-red-600 focus:bg-red-50 focus:text-red-700 dark:focus:bg-red-900/20"
          >
            <UserMinusIcon className="!h-4 !w-4" />
            Leave team
          </DropdownMenuItem>
        ) : canManage ? (
          <>
            <DropdownMenuItem
              onSelect={(event) => handleSelect(event, onChangeRole)}
            >
              <UserCogIcon className="!h-4 !w-4 text-gray-500" />
              Change role
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={(event) => handleSelect(event, onRemove)}
              className="text-red-600 focus:bg-red-50 focus:text-red-700 dark:focus:bg-red-900/20"
            >
              <UserMinusIcon className="!h-4 !w-4" />
              Remove member
            </DropdownMenuItem>
          </>
        ) : (
          <DropdownMenuItem
            disabled
            className="text-red-600 focus:bg-red-50 focus:text-red-700 dark:focus:bg-red-900/20"
          >
            <UserMinusIcon className="!h-4 !w-4" />
            Remove member
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
