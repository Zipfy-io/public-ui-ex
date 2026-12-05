"use client";

import {
  InfoIcon,
  MoreHorizontalIcon,
  Settings2Icon,
  TagIcon,
  TrashIcon,
} from "lucide-react";

import type { Tag } from "@/mocks/schemas";
import { cn } from "@/lib/utils";

import { COLORS_LIST } from "@/components/tags/tag-badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BadgeTooltip } from "@/components/ui/tooltip";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

/**
 * The tags table of upstream `pages/settings/tags.tsx` (pin `ed19717`).
 * `_count.items` resolves to 0 in the mock domain (the clone `DocumentLink`
 * carries no tags relation — the link-count join is out of mock scope).
 */
export function TagsTable({
  tags,
  onEdit,
  onDelete,
}: {
  tags: Tag[];
  onEdit: (tag: Tag) => void;
  onDelete: (tagId: string) => void;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="text-xs font-medium tracking-wide text-gray-500">
            Name
          </TableHead>
          <TableHead className="text-xs font-medium tracking-wide text-gray-500">
            Links
          </TableHead>
          <TableHead className="w-10" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {tags.map((tag) => (
          <TableRow key={tag.id} className="group/row">
            <TableCell>
              <div className="flex items-center gap-2">
                <TagIcon
                  size={24}
                  className={cn(
                    "shrink-0 rounded-sm border p-1",
                    COLORS_LIST.find((c) => c.color === tag.color)?.css ?? "",
                  )}
                />
                <span className="font-medium text-gray-900 dark:text-gray-100">
                  {tag.name}
                </span>
                {!!tag.description && (
                  <BadgeTooltip content={tag.description} key="tag_tooltip">
                    <InfoIcon className="h-4 w-4 shrink-0 cursor-pointer text-muted-foreground hover:text-foreground" />
                  </BadgeTooltip>
                )}
              </div>
            </TableCell>
            <TableCell className="text-sm text-gray-700 dark:text-gray-300">
              {tag._count?.items || 0} links
            </TableCell>
            <TableCell
              className="text-right"
              onClick={(event) => event.stopPropagation()}
            >
              <RowMenu
                onEdit={() => onEdit(tag)}
                onDelete={() => onDelete(tag.id)}
              />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function RowMenu({
  onEdit,
  onDelete,
}: {
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          aria-label="Open tag actions"
        >
          <MoreHorizontalIcon className="!h-4 !w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-36">
        <DropdownMenuItem
          onSelect={() => {
            // Defer until the menu has fully closed so opening the edit
            // dialog doesn't get cancelled by the menu's focus/pointer events.
            setTimeout(() => onEdit(), 0);
          }}
        >
          <Settings2Icon className="!h-4 !w-4 text-gray-500" />
          Edit
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => onDelete()}
          className="text-red-600 focus:bg-red-50 focus:text-red-700 dark:focus:bg-red-900/20"
        >
          <TrashIcon className="!h-4 !w-4" />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
