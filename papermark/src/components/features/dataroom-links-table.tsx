"use client";

import { useEffect, useMemo, useState } from "react";

import { Check, Copy, LinkIcon, Settings2Icon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TimestampTooltip } from "@/components/ui/timestamp-tooltip";
import { APP_DOMAIN } from "@/lib/constants";
import { useDocumentsStore } from "@/mocks/stores/documents-store";
import type { DocumentLink } from "@/mocks/schemas";

/**
 * The upstream `components/links/links-table.tsx` in DATAROOM mode (pin
 * `ed19717` — the table's `targetType={"DATAROOM"}` fold used by the
 * dataroom overview + permissions surfaces): name + slug copy, views count,
 * created time, archive + edit-sheet actions, empty state. Link rows come
 * from the documents-store links slice filtered to `DATAROOM_LINK` rows of
 * the dataroom (the same slice the `/view/**` dataroom experience reads).
 * The optional `groupId` filter is the PAGE-1014 group-links-tab scoping
 * (upstream `useDataroomGroupLinks`): only rows assigned to the viewer
 * group render.
 */

interface DataroomLinksTableProps {
  dataroomId: string;
  /** Restricts the rows to one viewer group (the group links tab). */
  groupId?: string;
  /** Opens the link settings sheet for a link (the DataroomLinkSheet fold). */
  onEditLink?: (link: DocumentLink) => void;
  /** Switches the sheet to create mode (the header Create-link affordance). */
  onCreateLink?: () => void;
}

export default function DataroomLinksTable({
  dataroomId,
  groupId,
  onEditLink,
}: DataroomLinksTableProps) {
  const allLinks = useDocumentsStore((state) => state.links);

  const links = useMemo(
    () =>
      allLinks.filter(
        (link) =>
          link.linkType === "DATAROOM_LINK" &&
          link.dataroomId === dataroomId &&
          !link.deletedAt &&
          (groupId ? link.groupId === groupId : true),
      ),
    [allLinks, dataroomId, groupId],
  );

  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);

  useEffect(() => {
    if (copiedLinkId) {
      const timeout = setTimeout(() => setCopiedLinkId(null), 2000);
      return () => clearTimeout(timeout);
    }
  }, [copiedLinkId]);

  const linkUrl = (link: DocumentLink) => `${APP_DOMAIN}/view/${link.slug}`;

  const copyLink = (link: DocumentLink) => {
    navigator.clipboard.writeText(linkUrl(link));
    setCopiedLinkId(link.id);
    toast.success("Link copied to clipboard");
  };

  const archiveLink = async (link: DocumentLink) => {
    toast.promise(
      useDocumentsStore
        .getState()
        .updateLinkSettings(link.id, { isArchived: !link.isArchived })
        .then((updated) => {
          if (!updated) throw new Error("Failed to update the link");
        }),
      {
        loading: link.isArchived ? "Unarchiving link..." : "Archiving link...",
        success: link.isArchived
          ? "Link is now visible again."
          : "Link archived.",
        error: (err: Error) => err.message || "Failed to update the link. Try again.",
      },
    );
  };

  const sortedLinks = useMemo(
    () => [...links].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [links],
  );

  if (links.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border py-12">
        <LinkIcon className="mb-4 h-12 w-12 text-gray-400" strokeWidth={1} />
        <h3 className="mb-2 text-lg font-medium text-gray-900 dark:text-gray-100">
          No links yet
        </h3>
        <p className="text-sm text-muted-foreground">
          Create a link to start sharing this data room.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="px-4">Links</TableHead>
            <TableHead className="px-4">Views</TableHead>
            <TableHead className="px-4">Created</TableHead>
            <TableHead className="px-4">Settings</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sortedLinks.map((link) => (
            <TableRow key={link.id} className="group">
              <TableCell className="px-4">
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-6 hover:bg-transparent"
                    onClick={() => copyLink(link)}
                    aria-label="Copy link URL"
                  >
                    {copiedLinkId === link.id ? (
                      <Check className="!size-4 text-emerald-500" />
                    ) : (
                      <Copy className="!size-4 text-muted-foreground" />
                    )}
                  </Button>
                  <div className="flex flex-col">
                    <span className="font-medium">{link.name ?? "Untitled Link"}</span>
                    <span className="text-xs text-muted-foreground">
                      {APP_DOMAIN.replace(/^https?:\/\//, "")}/view/{link.slug}
                    </span>
                  </div>
                </div>
              </TableCell>
              <TableCell className="px-4">{link._count.views}</TableCell>
              <TableCell className="px-4">
                <TimestampTooltip timestamp={link.createdAt} />
              </TableCell>
              <TableCell className="px-4">
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-7 hover:bg-transparent"
                    onClick={() => onEditLink?.(link)}
                    aria-label="Edit link settings"
                  >
                    <Settings2Icon className="!size-4 text-muted-foreground" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs text-muted-foreground hover:bg-transparent hover:text-foreground"
                    onClick={() => archiveLink(link)}
                  >
                    {link.isArchived ? "Unarchive" : "Archive"}
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
