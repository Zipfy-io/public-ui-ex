"use client";

import Link from "next/link";

import { useEffect, useMemo, useState } from "react";

import { Check, Copy, EyeOffIcon, LinkIcon, Settings2Icon } from "lucide-react";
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
import { useDocumentLinks } from "@/mocks/hooks/use-mock-documents";
import type { DocumentLink } from "@/mocks/schemas";

/**
 * Upstream `components/links/links-table.tsx` (pin `ed19717`) folded for the
 * clone: the upstream 1274-line table carries dataroom invitations, nuqs
 * filters, watermark/advanced-Excel badges and bulk import — the clone keeps
 * the document-link core (name + slug copy, views count, created time,
 * archive + edit-sheet actions, empty state) driven by the documents store.
 * The link settings sheet mounts in PAGE-0701.3.
 */

interface DocumentLinksTableProps {
  documentId: string;
  /** Opens the link settings sheet for a link (PAGE-0701.3 surface). */
  onEditLink?: (link: DocumentLink) => void;
}

export default function DocumentLinksTable({
  documentId,
  onEditLink,
}: DocumentLinksTableProps) {
  const { links, loading } = useDocumentLinks(documentId);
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
    () =>
      [...links].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [links],
  );

  if (loading) {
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
            <TableRow>
              <TableCell colSpan={4} className="h-24 text-center">
                Loading...
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
    );
  }

  if (links.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border py-12">
        <LinkIcon className="mb-4 h-12 w-12 text-gray-400" strokeWidth={1} />
        <h3 className="mb-2 text-lg font-medium text-gray-900 dark:text-gray-100">
          No links yet
        </h3>
        <p className="text-sm text-muted-foreground">
          Create a link to start sharing this document.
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
            <TableRow key={link.id} className={link.isArchived ? "opacity-60" : undefined}>
              <TableCell>
                <div className="flex min-w-0 flex-col gap-y-0.5">
                  <p className="truncate text-sm font-medium text-gray-800 dark:text-gray-200">
                    {link.name ?? "Untitled Link"}
                    {link.isArchived && (
                      <span className="ml-2 inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <EyeOffIcon className="h-3 w-3" /> archived
                      </span>
                    )}
                  </p>
                  <div className="flex items-center gap-x-1">
                    <p className="truncate text-sm text-muted-foreground">
                      {linkUrl(link)}
                    </p>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-6 hover:bg-transparent"
                      onClick={() => copyLink(link)}
                      aria-label="Copy link"
                    >
                      {copiedLinkId === link.id ? (
                        <Check className="!size-4 text-emerald-500" />
                      ) : (
                        <Copy className="!size-4 text-muted-foreground" />
                      )}
                    </Button>
                  </div>
                </div>
              </TableCell>
              <TableCell>
                <div className="text-sm text-muted-foreground">
                  {link._count.views}
                </div>
              </TableCell>
              <TableCell>
                <TimestampTooltip
                  timestamp={link.createdAt}
                  side="right"
                  rows={["local", "utc", "unix"]}
                >
                  <div className="select-none text-sm text-muted-foreground">
                    {new Date(link.createdAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </div>
                </TimestampTooltip>
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-x-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    onClick={() => onEditLink?.(link)}
                    aria-label="Edit link"
                  >
                    <Settings2Icon className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => void archiveLink(link)}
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
