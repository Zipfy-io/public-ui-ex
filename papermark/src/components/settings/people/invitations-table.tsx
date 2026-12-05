"use client";

import { useState } from "react";

import { MoreHorizontalIcon, SendIcon, XCircleIcon } from "lucide-react";

import { generateGravatarHash } from "@/lib/utils/gravatar";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TableCell, TableRow } from "@/components/ui/table";

/**
 * The pending-invitations table of upstream `pages/settings/people.tsx`
 * (pin `ed19717`). Upstream `invitation.expires` folds to the clone
 * `Invitation.expiresAt`.
 */
export function InvitationsTable({
  invitations,
  onResend,
  onRevoke,
}: {
  invitations: { id: string; email: string; expiresAt: string }[];
  onResend: (invitation: { email: string }) => void;
  onRevoke: (invitation: { email: string }) => void;
}) {
  return (
    <>
      {invitations.map((invitation) => {
        const isPending =
          new Date(invitation.expiresAt) >= new Date(Date.now());
        return (
          <TableRow key={invitation.email} className="hover:bg-transparent">
            <TableCell>
              <div className="flex items-center gap-3">
                <PersonAvatar email={invitation.email} />
                <span className="font-medium text-gray-900 dark:text-gray-100">
                  {invitation.email}
                </span>
              </div>
            </TableCell>
            <TableCell className="text-right text-sm text-gray-700 dark:text-gray-300">
              <div className="flex flex-col items-end gap-1">
                <span className="text-gray-500">Invited</span>
                <span
                  className="text-xs text-gray-500"
                  title={`Expires on ${new Date(
                    invitation.expiresAt,
                  ).toLocaleString()}`}
                >
                  {isPending ? "Pending" : "Expired"}
                </span>
              </div>
            </TableCell>
            <TableCell className="text-right">
              <InvitationRowMenu
                onResend={() => onResend(invitation)}
                onRevoke={() => onRevoke(invitation)}
              />
            </TableCell>
          </TableRow>
        );
      })}
    </>
  );
}

function PersonAvatar({ email }: { email: string }) {
  return (
    <Avatar className="h-8 w-8 shrink-0 border border-gray-200 dark:border-gray-800">
      <AvatarImage
        src={`https://gravatar.com/avatar/${generateGravatarHash(email)}?s=80&d=404`}
        alt={email}
      />
      <AvatarFallback className="bg-gray-100 text-xs font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300">
        {email.charAt(0).toUpperCase()}
      </AvatarFallback>
    </Avatar>
  );
}

function InvitationRowMenu({
  onResend,
  onRevoke,
}: {
  onResend: () => void;
  onRevoke: () => void;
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
          aria-label="Open invitation actions"
        >
          <MoreHorizontalIcon className="!h-4 !w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem onSelect={(event) => handleSelect(event, onResend)}>
          <SendIcon className="!h-4 !w-4 text-gray-500" />
          Resend
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={(event) => handleSelect(event, onRevoke)}
          className="text-red-600 focus:bg-red-50 focus:text-red-700 dark:focus:bg-red-900/20"
        >
          <XCircleIcon className="!h-4 !w-4" />
          Revoke invitation
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
