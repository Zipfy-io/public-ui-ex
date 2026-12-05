"use client";

import { useRouter } from "next/navigation";

import { useState } from "react";

import { BoxesIcon, Layers2Icon, Loader2Icon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import { trackMockEvent } from "@/mocks/api/event-sink";
import { useDataroomsStore } from "@/mocks/stores/datarooms-store";
import type { DataroomGroup } from "@/mocks/schemas";

import BarChart from "@/components/shared/icons/bar-chart";
import MoreVertical from "@/components/shared/icons/more-vertical";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { cn, formatNumber } from "@/lib/utils";

/**
 * 1:1 port of upstream `components/datarooms/groups/group-card.tsx`
 * (pin `ed19717`). The duplicate POST severs to the datarooms-store
 * `duplicateGroup` action (copy with its permission rows + access columns)
 * and the delete item navigates to the group detail's `#delete-group`
 * anchor, exactly like the upstream card. `nFormatter` maps to the house
 * `formatNumber`; the pages-router `useRouter` folds to the App Router one.
 */
export default function GroupCard({
  group,
  dataroomId,
}: {
  group: DataroomGroup;
  dataroomId: string;
}) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [isDuplicating, setIsDuplicating] = useState(false);

  const duplicateGroup = useDataroomsStore((state) => state.duplicateGroup);

  // Stop link navigation when interacting with the dropdown trigger or items.
  const stopNavigation = (event: React.SyntheticEvent) => {
    event.preventDefault();
    event.stopPropagation();
  };

  const handleDeleteNavigation = (event: React.MouseEvent) => {
    stopNavigation(event);
    setMenuOpen(false);
    router.push(`/datarooms/${dataroomId}/groups/${group.id}#delete-group`);
  };

  const handleDuplicate = async (event: React.MouseEvent) => {
    stopNavigation(event);
    if (isDuplicating) return;

    setIsDuplicating(true);
    try {
      const duplicated = await duplicateGroup(group.id);

      if (!duplicated) {
        toast.error("Failed to duplicate group. Please try again.");
        return;
      }

      void trackMockEvent("Group Duplicated", {
        groupId: group.id,
        dataroomId,
      });
      toast.success("Group duplicated successfully.");
    } catch (error) {
      console.error("Error duplicating group:", error);
      toast.error("Failed to duplicate group. Please try again.");
    } finally {
      setIsDuplicating(false);
      setMenuOpen(false);
    }
  };

  return (
    <>
      <div className="hover:drop-shadow-card-hover group rounded-xl border border-gray-200 bg-white p-4 transition-[filter] dark:bg-gray-800 sm:p-5">
        <div className="flex items-center justify-between gap-3 sm:gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <div className="hidden rounded-full border border-gray-200 sm:block">
              <div
                className={cn(
                  "rounded-full border border-white bg-gradient-to-t from-gray-100 p-1 md:p-3",
                )}
              >
                <BoxesIcon className="size-5" />
              </div>
            </div>
            <div className="overflow-hidden">
              <div className="flex flex-col gap-1">
                <p className="truncate text-sm font-medium text-foreground">
                  {group.name}
                </p>
                <span className="text-xs text-muted-foreground">
                  {group._count.members} members
                </span>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 sm:gap-3">
            <div className="z-20 flex items-center space-x-1 rounded-md bg-gray-200 px-1.5 py-0.5 transition-all duration-75 hover:scale-105 active:scale-100 dark:bg-gray-700 sm:px-2">
              <BarChart className="h-3 w-3 text-muted-foreground sm:h-4 sm:w-4" />
              <p className="whitespace-nowrap text-xs text-muted-foreground sm:text-sm">
                {formatNumber(group._count.views)}
                <span className="ml-1 hidden sm:inline-block">views</span>
              </p>
            </div>

            <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  className="z-20 h-8 w-8 border-gray-200 bg-transparent p-0 hover:bg-gray-200 dark:border-gray-700 hover:dark:bg-gray-700 lg:h-9 lg:w-9"
                  onClick={stopNavigation}
                >
                  <span className="sr-only">Open menu</span>
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                onClick={(event) => event.stopPropagation()}
              >
                <DropdownMenuLabel>Actions</DropdownMenuLabel>
                <DropdownMenuItem
                  disabled={isDuplicating}
                  onSelect={(event) => {
                    event.preventDefault();
                  }}
                  onClick={handleDuplicate}
                >
                  {isDuplicating ? (
                    <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Layers2Icon className="mr-2 h-4 w-4" />
                  )}
                  Duplicate
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={(event) => {
                    event.preventDefault();
                  }}
                  onClick={handleDeleteNavigation}
                  className="text-destructive focus:bg-destructive focus:text-destructive-foreground"
                >
                  <Trash2Icon className="mr-2 h-4 w-4" />
                  Delete group
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    </>
  );
}
