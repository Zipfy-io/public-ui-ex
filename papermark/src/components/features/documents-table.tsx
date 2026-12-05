"use client";

import Link from "next/link";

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
  ChevronDownIcon,
  ChevronUpIcon,
  ChevronsUpDownIcon,
  Download,
  FileIcon,
} from "lucide-react";
import { toast } from "sonner";

import { DataTablePagination } from "@/components/features/data-table-pagination";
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
import { UpgradeButton } from "@/components/ui/upgrade-button";
import { useDocumentsStore } from "@/mocks/stores/documents-store";
import { useVisits } from "@/mocks/hooks/use-mock-analytics";
import { useBillingStore } from "@/mocks/stores/billing-store";
import { generateExport } from "@/mocks/api/export-engine";
import type { ExportArtifact, ExportRow } from "@/mocks/api/export-engine";
import type { AnalyticsDateRange } from "@/mocks/stores/analytics-store";
import type { DashboardTimeRange } from "@/components/features/time-range-select";

/**
 * Sever note (pin `ed19717`): upstream fetches this table through
 * `useSWR("/api/analytics?type=documents...")`. The clone rolls up the mock
 * analytics visit stream (`useVisits`) against the documents store instead
 * (Zero Backend Rule); rows, columns, sorting, pagination and DOM match the
 * upstream component verbatim.
 */

interface Document {
  id: string;
  name: string;
  views: number;
  avgDuration: string;
  lastViewed: Date | null;
}

/** Short relative timestamp, upstream `lib/utils`#`timeAgo` (ms-package free). */
export function timeAgo(timestamp?: Date | string | number): string {
  if (!timestamp) return "Just now";
  const date = new Date(timestamp);
  const diff = Date.now() - date.getTime();
  if (diff < 60000) {
    // less than 1 minute
    return "Just now";
  } else if (diff > 82800000) {
    // more than 23 hours – similar to how Twitter displays timestamps
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year:
        date.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
    });
  }
  return `${shortDuration(diff)} ago`;
}

/** `ms(diff)`-style short duration (`45s`, `5m`, `3h`) used by `timeAgo`. */
function shortDuration(milliseconds: number): string {
  const seconds = Math.round(milliseconds / 1000);
  if (seconds < 60) return `${Math.max(1, seconds)}s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  return `${Math.round(minutes / 60)}h`;
}

/** Clone `durationFormat` — the mock kernel tracks seconds, upstream tracked ms. */
export function durationFormat(durationInSeconds?: number): string {
  if (!durationInSeconds) return "0 secs";

  if (durationInSeconds < 60) {
    return `${Math.round(durationInSeconds)} secs`;
  } else {
    const minutes = Math.floor(durationInSeconds / 60);
    const seconds = Math.round(durationInSeconds % 60);
    return `${minutes}:${seconds.toString().padStart(2, "0")} mins`;
  }
}

/**
 * Sever note (pin `ed19717`): upstream's `downloadCSV` posted the rows to a
 * server-side spreadsheet job. The clone builds the document client-side via
 * the mock export engine (~300ms) and triggers the browser download.
 * Exported as the analytics-table family's download helper.
 */
export async function exportRowsToCsv(rowsData: ExportRow[], filename: string): Promise<void> {
  const artifact: ExportArtifact = await generateExport(rowsData, "csv");
  const link = window.document.createElement("a");
  link.href = URL.createObjectURL(artifact.blob);
  link.setAttribute("download", filename);
  link.rel = "noopener noreferrer";
  link.style.display = "none";
  window.document.body.appendChild(link);
  link.click();
  window.document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
}

interface DocumentsAnalyticsTableProps {
  startDate: Date;
  endDate: Date;
  /** Active interval label (empty-state copy); upstream read it from the router query. */
  interval?: DashboardTimeRange;
}

export default function DocumentsTable({
  startDate,
  endDate,
  interval = "7d",
}: DocumentsAnalyticsTableProps) {
  const [sorting, setSorting] = useState<SortingState>([
    { id: "lastViewed", desc: true },
  ]);

  const range: AnalyticsDateRange = useMemo(
    () => ({ start: startDate.toISOString(), end: endDate.toISOString() }),
    [startDate, endDate],
  );
  const { visits, loading } = useVisits(range);
  const documents = useDocumentsStore((state) => state.documents);
  const { plan, trialInfo } = useBillingStore();
  const isFree = plan.plan === "free";
  const isTrial = trialInfo.isTrial;

  const rows = useMemo<Document[]>(() => {
    const byDocument = new Map<string, { views: number; duration: number; lastViewed: Date | null }>();
    for (const visit of visits) {
      if (visit.isBot) continue;
      const bucket = byDocument.get(visit.documentId) ?? {
        views: 0,
        duration: 0,
        lastViewed: null,
      };
      bucket.views += 1;
      bucket.duration += visit.duration;
      const viewedAt = new Date(visit.viewedAt);
      bucket.lastViewed =
        bucket.lastViewed === null || viewedAt > bucket.lastViewed
          ? viewedAt
          : bucket.lastViewed;
      byDocument.set(visit.documentId, bucket);
    }
    return [...byDocument.entries()]
      .map(([documentId, bucket]) => ({
        id: documentId,
        name:
          documents.find((candidate) => candidate.id === documentId)?.name ??
          "Unknown document",
        views: bucket.views,
        avgDuration: durationFormat(
          bucket.views > 0 ? bucket.duration / bucket.views : 0,
        ),
        lastViewed: bucket.lastViewed,
      }))
      .sort((a, b) => b.views - a.views);
  }, [visits, documents]);

  const columns = useMemo<ColumnDef<Document>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Documents",
        cell: ({ row }) => (
          <div className="flex items-center overflow-visible sm:space-x-3">
            <div className="min-w-0 flex-1">
              <div className="focus:outline-none">
                <Link
                  href={`/documents/${row.original.id}`}
                  className="flex items-center gap-x-2 overflow-visible text-sm font-medium text-gray-800 hover:text-gray-600 dark:text-gray-200 dark:hover:text-gray-400"
                >
                  {row.original.name}
                </Link>
              </div>
            </div>
          </div>
        ),
      },
      {
        accessorKey: "views",
        header: ({ column }) => {
          return (
            <Button
              variant="ghost"
              onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
              className={
                column.getIsSorted()
                  ? "text-nowrap font-medium"
                  : "text-nowrap font-normal"
              }
            >
              Views
              {column.getIsSorted() === "asc" ? (
                <ChevronUpIcon className="ml-2 h-4 w-4" />
              ) : column.getIsSorted() === "desc" ? (
                <ChevronDownIcon className="ml-2 h-4 w-4" />
              ) : (
                <ChevronsUpDownIcon className="ml-2 h-4 w-4" />
              )}
            </Button>
          );
        },
        cell: ({ row }) => (
          <div className="text-sm text-muted-foreground">{row.original.views}</div>
        ),
      },
      {
        accessorKey: "avgDuration",
        header: ({ column }) => {
          return (
            <Button
              variant="ghost"
              onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
              className={
                column.getIsSorted()
                  ? "text-nowrap font-medium"
                  : "text-nowrap font-normal"
              }
            >
              Avg Duration
              {column.getIsSorted() === "asc" ? (
                <ChevronUpIcon className="ml-2 h-4 w-4" />
              ) : column.getIsSorted() === "desc" ? (
                <ChevronDownIcon className="ml-2 h-4 w-4" />
              ) : (
                <ChevronsUpDownIcon className="ml-2 h-4 w-4" />
              )}
            </Button>
          );
        },
        cell: ({ row }) => (
          <div className="text-sm text-muted-foreground">
            {row.original.avgDuration}
          </div>
        ),
      },
      {
        accessorKey: "lastViewed",
        header: ({ column }) => {
          return (
            <Button
              variant="ghost"
              onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
              className={
                column.getIsSorted()
                  ? "text-nowrap font-medium"
                  : "text-nowrap font-normal"
              }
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
          );
        },
        cell: ({ row }) =>
          row.original.lastViewed ? (
            <TimestampTooltip
              timestamp={row.original.lastViewed}
              side="right"
              rows={["local", "utc", "unix"]}
            >
              <div className="select-none text-sm text-muted-foreground">
                {timeAgo(row.original.lastViewed)}
              </div>
            </TimestampTooltip>
          ) : (
            <div className="text-sm text-muted-foreground">-</div>
          ),
      },
    ],
    [],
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

  const handleExport = () => {
    if (isFree && !isTrial) {
      toast.error("Please upgrade to export data");
      return;
    }

    if (!rows.length) {
      toast.error("No data to export");
      return;
    }

    const exportData: ExportRow[] = rows.map((doc) => ({
      "Document Name": doc.name,
      Views: doc.views,
      "Average Duration": doc.avgDuration,
      "Last Viewed": doc.lastViewed
        ? new Date(doc.lastViewed).toISOString()
        : "Never",
    }));

    void exportRowsToCsv(exportData, "documents.csv");
  };

  const UpgradeOrExportButton = () => {
    if (isFree && !isTrial) {
      return (
        <UpgradeButton
          text="Export"
          variant="outline"
          size="sm"
        />
      );
    } else {
      return (
        <Button variant="outline" size="sm" onClick={handleExport}>
          <Download className="!size-4" />
          Export
        </Button>
      );
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <UpgradeOrExportButton />
      </div>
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
                        <FileIcon className="size-6" />
                      </div>
                    </div>
                    <p>No visited documents in the last {interval}</p>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <DataTablePagination table={table} name="document" />
    </div>
  );
}
