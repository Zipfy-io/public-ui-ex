"use client";

import Link from "next/link";

import { useSearchParams } from "next/navigation";

import {
  ChartColumnIcon,
  CogIcon,
  FileSlidersIcon,
  LinkIcon,
  UsersIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * 1:1 port of upstream `components/datarooms/groups/group-navigation.tsx`
 * (pin `ed19717`). The pages-router `router.pathname.includes(...)` active
 * branches fold onto the group-detail `?tab=` query param (the P-10
 * single-route norm, pitfall-136) — the DOM and label set stay verbatim.
 */
export const GroupNavigation = ({
  dataroomId,
  viewerGroupId,
}: {
  dataroomId: string;
  viewerGroupId: string;
}) => {
  const searchParams = useSearchParams();
  const tab = searchParams.get("tab") ?? "general";

  return (
    <nav className="grid space-y-1 text-sm">
      <Link
        href={`/datarooms/${dataroomId}/groups/${viewerGroupId}`}
        className={cn(
          "flex items-center gap-x-2 rounded-md p-2 text-primary hover:bg-muted",
          {
            "bg-muted font-medium": tab === "general",
          },
        )}
      >
        <CogIcon className="h-4 w-4" />
        General
      </Link>
      <Link
        href={`/datarooms/${dataroomId}/groups/${viewerGroupId}?tab=members`}
        className={cn(
          "flex items-center gap-x-2 rounded-md p-2 text-primary hover:bg-muted",
          {
            "bg-muted font-medium": tab === "members",
          },
        )}
      >
        <UsersIcon className="h-4 w-4" />
        Members
      </Link>
      <Link
        href={`/datarooms/${dataroomId}/groups/${viewerGroupId}?tab=permissions`}
        className={cn(
          "flex items-center gap-x-2 rounded-md p-2 text-primary hover:bg-muted",
          {
            "bg-muted font-medium": tab === "permissions",
          },
        )}
      >
        <FileSlidersIcon className="h-4 w-4" />
        Permissions
      </Link>
      <Link
        href={`/datarooms/${dataroomId}/groups/${viewerGroupId}?tab=links`}
        className={cn(
          "flex items-center gap-x-2 rounded-md p-2 text-primary hover:bg-muted",
          {
            "bg-muted font-medium": tab === "links",
          },
        )}
      >
        <LinkIcon className="h-4 w-4" />
        Links
      </Link>
      <Link
        href={`/datarooms/${dataroomId}/groups/${viewerGroupId}?tab=group-analytics`}
        className={cn(
          "flex items-center gap-x-2 rounded-md p-2 text-primary hover:bg-muted",
          {
            "bg-muted font-medium": tab === "group-analytics",
          },
        )}
      >
        <ChartColumnIcon className="h-4 w-4" />
        Group analytics
      </Link>
    </nav>
  );
};
