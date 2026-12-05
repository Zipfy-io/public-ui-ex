"use client";

import { useMemo, useState } from "react";

import {
  ColumnDef,
  SortingState,
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import {
  BadgeCheckIcon,
  BadgeInfoIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ChevronsUpDownIcon,
  ServerIcon,
  UserIcon,
} from "lucide-react";

import { DataTablePagination } from "@/components/features/data-table-pagination";
import { durationFormat, timeAgo } from "@/components/features/documents-table";
import { VisitorAvatar } from "@/components/features/visitor-avatar";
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
import { BadgeTooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useStats } from "@/mocks/hooks/use-mock-analytics";
import { useDocumentsStore } from "@/mocks/stores/documents-store";
import type { Visit } from "@/mocks/schemas";

/**
 * Upstream `components/visitors/visitors-table.tsx` (document-scoped variant,
 * pin `ed19717`) folded for the clone: the table reads the document's visits
 * from the analytics kernel (`useStats` → stats.views) instead of the
 * document-scoped SWR endpoint, and keeps the upstream row language
 * (visitor avatar + verified/internal/dataroom badges, document/link names,
 * time spent, completion gauge, last-viewed timestamp).
 */

interface DocumentViewRow {
  id: string;
  viewerEmail: string | null;
  verified: boolean;
  internal: boolean;
  dataroomId: string | null;
  linkName: string;
  totalDuration: number;
  completionRate: number;
  viewedAt: Date;
}

function toRow(visit: Visit, linkName: string): DocumentViewRow {
  return {
    id: visit.id,
    viewerEmail: visit.viewerEmail,
    verified: visit.verified,
    internal: visit.internal,
    dataroomId: visit.dataroomId,
    linkName,
    totalDuration: visit.duration,
    completionRate: Math.round(visit.completionRate * 100),
    viewedAt: new Date(visit.viewedAt),
  };
}

export default function DocumentVisitorsTable({
  documentId,
  isVideo = false,
  dataroomId,
  title,
  emptyMessage,
}: {
  documentId: string;
  isVideo?: boolean;
  /** When set, rows scope to the data room's visits (PAGE-1004 viewScope="dataroom"). */
  dataroomId?: string;
  /** Overrides the default "Recent Views" table title. */
  title?: string;
  /** Overrides the default empty-state message. */
  emptyMessage?: string;
}) {
  const [sorting, setSorting] = useState<SortingState>([
    { id: "viewedAt", desc: true },
  ]);

  const { stats, loading } = useStats(documentId);
  const allLinks = useDocumentsStore((state) => state.links);

  const rows = useMemo<DocumentViewRow[]>(() => {
    const allVisits = stats?.views ?? [];
    const visits = dataroomId
      ? allVisits.filter((visit) => visit.dataroomId === dataroomId)
      : allVisits;
    return visits.map((visit) => {
      const link = allLinks.find((candidate) => candidate.id === visit.linkId);
      return toRow(visit, link?.name ?? "Untitled Link");
    });
  }, [stats, allLinks, dataroomId]);

  const columns = useMemo<ColumnDef<DocumentViewRow>[]>(
    () => [
      {
        accessorKey: "viewerEmail",
        header: title ?? (isVideo ? "Video Viewers" : "Recent Views"),
        cell: ({ row }) => (
          <div className="flex items-center overflow-visible sm:space-x-3">
            <VisitorAvatar viewerEmail={row.original.viewerEmail} />
            <div className="min-w-0 flex-1">
              <div className="focus:outline-none">
                <p className="flex items-center gap-x-2 overflow-visible text-sm font-medium text-gray-800 dark:text-gray-200">
                  {row.original.viewerEmail ? (
                    <>
                      {row.original.viewerEmail}{" "}
                      {row.original.verified && (
                        <BadgeTooltip content="Verified visitor" key="verified">
                          <BadgeCheckIcon className="h-4 w-4 text-emerald-500 hover:text-emerald-600" />
                        </BadgeTooltip>
                      )}
                      {row.original.internal && (
                        <BadgeTooltip content="Internal visitor" key="internal">
                          <BadgeInfoIcon className="h-4 w-4 text-blue-500 hover:text-blue-600" />
                        </BadgeTooltip>
                      )}
                      {row.original.dataroomId && (
                        <BadgeTooltip content={`Dataroom Visitor`} key="dataroom">
                          <ServerIcon className="h-4 w-4 text-[#fb7a00] hover:text-[#fb7a00]/90" />
                        </BadgeTooltip>
                      )}
                    </>
                  ) : (
                    "Anonymous"
                  )}
                </p>
              </div>
            </div>
          </div>
        ),
      },
      {
        accessorKey: "totalDuration",
        header: ({ column }) => (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className={cn(
              column.getIsSorted()
                ? "text-nowrap font-medium"
                : "text-nowrap font-normal",
              "px-0",
            )}
          >
            Time Spent
            {column.getIsSorted() === "asc" ? (
              <ChevronUpIcon className="ml-2 h-4 w-4" />
            ) : column.getIsSorted() === "desc" ? (
              <ChevronDownIcon className="ml-2 h-4 w-4" />
            ) : (
              <ChevronsUpDownIcon className="ml-2 h-4 w-4" />
            )}
          </Button>
        ),
        cell: ({ row }) => (
          <div className="text-sm text-muted-foreground">
            {durationFormat(row.original.totalDuration)}
          </div>
        ),
      },
      {
        accessorKey: "completionRate",
        header: "Completion",
        cell: ({ row }) => (
          <div className="text-sm text-muted-foreground">
            {row.original.completionRate}%
          </div>
        ),
      },
      {
        accessorKey: "viewedAt",
        header: ({ column }) => (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className={cn(
              column.getIsSorted()
                ? "text-nowrap font-medium"
                : "text-nowrap font-normal",
              "px-0",
            )}
          >
            Last Viewed
            {column.getIsSorted() === "asc" ? (
              <ChevronUpIcon className="ml-2 h-4 w-4" />
            ) : column.getIsSorted() === "desc" ? (
              <ChevronDownIcon className="ml-2 h-4 w-4" />
            ) : (
              <ChevronsUpDownIcon className="ml-2 h-4 w-4" />
            )}
          </Button>
        ),
        cell: ({ row }) => (
          <TimestampTooltip
            timestamp={row.original.viewedAt}
            side="right"
            rows={["local", "utc", "unix"]}
          >
            <div className="select-none text-sm text-muted-foreground">
              {timeAgo(row.original.viewedAt)}
            </div>
          </TimestampTooltip>
        ),
      },
    ],
    [isVideo],
  );

  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    onSortingChange: setSorting,
    getSortedRowModel: getSortedRowModel(),
    state: {
      sorting,
    },
  });

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-xl border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id} className="px-0 first:px-4">
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-24 text-center"
                >
                  Loading...
                </TableCell>
              </TableRow>
            ) : table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-24 text-center"
                >
                  <div className="flex w-full flex-col items-center justify-center gap-4 rounded-xl py-4">
                    <div className="hidden rounded-full sm:block">
                      <div className="rounded-full border border-white bg-gradient-to-t from-gray-100 p-1 md:p-3">
                        <UserIcon className="size-6" />
                      </div>
                    </div>
                    <p>{emptyMessage ?? "No visitors yet"}</p>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <DataTablePagination table={table} name="visitor" />
    </div>
  );
}
