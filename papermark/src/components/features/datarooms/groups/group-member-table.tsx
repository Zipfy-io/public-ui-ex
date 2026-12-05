"use client";

import { useState } from "react";

import {
  MailCheckIcon,
  MoreHorizontalIcon,
  PlusCircleIcon,
  SendIcon,
  UserXIcon,
  XIcon,
} from "lucide-react";
import { toast } from "sonner";

import { useDataroom, useDataroomGroup } from "@/mocks/hooks/use-mock-datarooms";
import { useDataroomsStore } from "@/mocks/stores/datarooms-store";

import { usePlanFlags } from "@/lib/hooks/use-plan-flags";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TimestampTooltip } from "@/components/ui/timestamp-tooltip";
import { VisitorAvatar } from "@/components/features/visitor-avatar";

import { AddGroupMemberModal } from "./add-member-modal";

/**
 * 1:1 port of upstream `components/datarooms/groups/group-member-table.tsx`
 * (pin `ed19717`). The member/domain/allowAll reads ride the datarooms-store
 * `groupAccess` slice via `useDataroomGroup`; the allowAll PATCH, domain
 * removal and member removal sever to their store actions (the optimistic
 * SWR `mutate` ladder drops for the reactive slice). The ee
 * dataroom-invitations domain (useUninvitedMembers + InviteViewersModal) is
 * out of mock scope: the uninvited count resolves 0 and the invite surface
 * folds to the seeded-permission gate `canInviteViewers = isDataroomsPlus`
 * with the button disabled-titled per the request-list placeholder norm
 * (the ee modal and its uninvited-count badge fold out with the domain).
 */
export default function GroupMemberTable({
  dataroomId,
  groupId,
}: {
  dataroomId: string;
  groupId: string;
}) {
  const { dataroom } = useDataroom(dataroomId);
  const { viewerGroupMembers, viewerGroupDomains, viewerGroupAllowAll } =
    useDataroomGroup(dataroomId, groupId);
  const { isDataroomsPlus } = usePlanFlags();
  const canInviteViewers = isDataroomsPlus;

  const setGroupAllowAll = useDataroomsStore((state) => state.setGroupAllowAll);
  const removeGroupMember = useDataroomsStore((state) => state.removeGroupMember);
  const removeGroupDomain = useDataroomsStore((state) => state.removeGroupDomain);

  const [addMembersOpen, setAddMembersOpen] = useState<boolean>(false);

  const handleToggleAllowAll = async () => {
    const updated = await setGroupAllowAll(groupId, !viewerGroupAllowAll);

    if (!updated) {
      toast.error("Failed to update group settings");
      return;
    }
    toast.success(
      viewerGroupAllowAll
        ? "Group access restricted to specific members and domains"
        : "Group now allows access from any email",
    );
  };

  const handleRemoveDomain = async (domain: string) => {
    const updated = await removeGroupDomain(groupId, domain);

    if (!updated) {
      toast.error("Failed to remove domain");
      return;
    }
    toast.success("Domain removed successfully");
  };

  const handleRemoveMember = async (id: string) => {
    const updated = await removeGroupMember(groupId, id);

    if (!updated) {
      toast.error("Failed to remove member");
      return;
    }
    toast.success("Member removed successfully");
  };

  return (
    <>
      <div className="l">
        <div className="mb-2 flex items-center justify-between md:mb-4">
          <h2>All members</h2>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Switch
                checked={viewerGroupAllowAll}
                onCheckedChange={handleToggleAllowAll}
                aria-label="Allow all emails"
              />
              <span className="text-sm text-muted-foreground">
                Allow all emails
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                onClick={() => setAddMembersOpen(true)}
                className="h-8 gap-1"
                disabled={viewerGroupAllowAll}
              >
                <PlusCircleIcon className="h-4 w-4" />
                Add members
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="relative h-8 gap-1"
                disabled={!canInviteViewers}
                title={
                  canInviteViewers
                    ? undefined
                    : "Viewer invitations require Datarooms Plus"
                }
              >
                <SendIcon className="h-4 w-4" />
                Invite via email
              </Button>
            </div>
          </div>
        </div>
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow className="*:whitespace-nowrap *:font-medium hover:bg-transparent">
                <TableHead>Name</TableHead>
                <TableHead className="text-center"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {viewerGroupAllowAll ? (
                <TableRow>
                  <TableCell colSpan={2}>
                    <div className="flex h-40 w-full items-center justify-center">
                      <p className="text-sm text-muted-foreground">
                        All email addresses are allowed to access this group
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : viewerGroupMembers.length === 0 &&
                viewerGroupDomains.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={2}>
                    <div className="flex h-40 w-full items-center justify-center">
                      <p>No views yet. Try sharing a link.</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                <>
                  {viewerGroupDomains.length > 0 &&
                    viewerGroupDomains.map((domain) => (
                      <TableRow key={domain} className="group/row">
                        <TableCell className="">
                          <div className="flex items-center overflow-visible sm:space-x-3">
                            <VisitorAvatar viewerEmail={"@"} />
                            <div className="min-w-0 flex-1">
                              <div className="focus:outline-none">
                                <p className="flex items-center gap-x-2 overflow-visible text-sm font-medium text-gray-800 dark:text-gray-200">
                                  {domain}
                                </p>
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        {/* Actions */}
                        <TableCell className="p-0 text-center">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                className="h-8 w-8 p-0 group-hover/row:ring-1 group-hover/row:ring-gray-200 group-hover/row:dark:ring-gray-700"
                              >
                                <span className="sr-only">Open menu</span>
                                <MoreHorizontalIcon className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuLabel>Actions</DropdownMenuLabel>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                className="gap-x-2 text-destructive focus:bg-destructive focus:text-destructive-foreground"
                                onClick={() => handleRemoveDomain(domain)}
                              >
                                <XIcon className="h-4 w-4" />
                                Remove Domain
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  {viewerGroupMembers ? (
                    viewerGroupMembers.map((viewer) => {
                      return (
                        <TableRow key={viewer.id} className="group/row">
                          {/* Name */}
                          <TableCell className="">
                            <div className="flex items-center overflow-visible sm:space-x-3">
                              <VisitorAvatar
                                viewerEmail={viewer.email}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="focus:outline-none">
                                  <p className="flex items-center gap-x-2 overflow-visible text-sm font-medium text-gray-800 dark:text-gray-200">
                                    {viewer.email}
                                    {viewer.addedAt && (
                                      <TimestampTooltip
                                        timestamp={viewer.addedAt}
                                        side="right"
                                        rows={["local", "utc"]}
                                      >
                                        <MailCheckIcon className="h-4 w-4 text-blue-500 hover:text-blue-600" />
                                      </TimestampTooltip>
                                    )}
                                  </p>
                                </div>
                              </div>
                            </div>
                          </TableCell>
                          {/* Actions */}
                          <TableCell className="p-0 text-center">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  className="h-8 w-8 p-0 group-hover/row:ring-1 group-hover/row:ring-gray-200 group-hover/row:dark:ring-gray-700"
                                >
                                  <span className="sr-only">Open menu</span>
                                  <MoreHorizontalIcon className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  className="gap-x-2 text-destructive focus:bg-destructive focus:text-destructive-foreground"
                                  onClick={() => handleRemoveMember(viewer.id)}
                                >
                                  <UserXIcon className="h-4 w-4" />
                                  Remove Member
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  ) : (
                    <TableRow>
                      <TableCell className="min-w-[100px]">
                        <Skeleton className="h-6 w-full" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-6 w-24" />
                      </TableCell>
                    </TableRow>
                  )}
                </>
              )}
            </TableBody>
          </Table>
        </div>
      </div>
      <AddGroupMemberModal
        dataroomId={dataroomId}
        groupId={groupId}
        open={addMembersOpen}
        setOpen={setAddMembersOpen}
      />
    </>
  );
}
