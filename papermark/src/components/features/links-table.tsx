"use client";

import Link from "next/link";

import { useEffect, useMemo, useState } from "react";

import {
  ColumnDef,
  SortingState,
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { format } from "date-fns";
import {
  Check,
  ChevronDownIcon,
  ChevronUpIcon,
  ChevronsUpDownIcon,
  Copy,
  Download,
  Link2Icon,
} from "lucide-react";
import { toast } from "sonner";

import { DataTablePagination } from "@/components/features/data-table-pagination";
import {
  durationFormat,
  exportRowsToCsv,
  timeAgo,
} from "@/components/features/documents-table";
import type { DashboardTimeRange } from "@/components/features/time-range-select";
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
import { APP_DOMAIN } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { useVisits } from "@/mocks/hooks/use-mock-analytics";
import { useDocumentsStore } from "@/mocks/stores/documents-store";
import { useBillingStore } from "@/mocks/stores/billing-store";
import type { ExportRow } from "@/mocks/api/export-engine";
import type { AnalyticsDateRange } from "@/mocks/stores/analytics-store";

/**
 * Sever note (pin `ed19717`): upstream fetches this table through
 * `useSWR("/api/analytics?type=links...")`. The clone rolls up the mock
 * analytics visit stream against the documents store's links instead; rows,
 * columns, copy interaction, sorting, pagination and DOM match upstream.
 */

interface Link {
  id: string;
  name: string;
  url: string;
  documentName: string;
  documentId: string | null;
  views: number;
  avgDuration: string;
  lastViewed: Date | null;
}

function CopyButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (copied) {
      toast.success("Link copied to clipboard");
      const timeout = setTimeout(() => setCopied(false), 2000);
      return () => clearTimeout(timeout);
    }
  }, [copied]);

  return (
    <Button
      variant="ghost"
      size="icon"
      className="size-6 hover:bg-transparent"
      onClick={() => {
        navigator.clipboard.writeText(url);
        setCopied(true);
      }}
    >
      {copied ? (
        <Check className="!size-4 text-emerald-500" />
      ) : (
        <Copy className="!size-4 text-muted-foreground" />
      )}
    </Button>
  );
}

interface LinksAnalyticsTableProps {
  startDate: Date;
  endDate: Date;
  /** Active interval label (empty-state copy); upstream read it from the router query. */
  interval?: DashboardTimeRange;
}

export default function LinksTable({
  startDate,
  endDate,
  interval = "7d",
}: LinksAnalyticsTableProps) {
  const [sorting, setSorting] = useState<SortingState>([
    { id: "lastViewed", desc: true },
  ]);

  const range: AnalyticsDateRange = useMemo(
    () => ({ start: startDate.toISOString(), end: endDate.toISOString() }),
    [startDate, endDate],
  );
  const { visits, loading } = useVisits(range);
  const allLinks = useDocumentsStore((state) => state.links);
  const allDocuments = useDocumentsStore((state) => state.documents);
  const { plan, trialInfo } = useBillingStore();
  const isFree = plan.plan === "free";
  const isTrial = trialInfo.isTrial;

  const rows = useMemo<Link[]>(() => {
    const byLink = new Map<string, { views: number; duration: number; lastViewed: Date | null }>();
    for (const visit of visits) {
      if (visit.isBot || visit.dataroomId !== null) continue;
      const bucket = byLink.get(visit.linkId) ?? {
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
      byLink.set(visit.linkId, bucket);
    }
    return [...byLink.entries()]
      .map(([linkId, bucket]) => {
        const link = allLinks.find((candidate) => candidate.id === linkId);
        const document =
          link?.documentId !== null && link?.documentId !== undefined
            ? allDocuments.find((candidate) => candidate.id === link.documentId)
            : undefined;
        return {
          id: linkId,
          name: link?.name ?? "Untitled Link",
          url: `${APP_DOMAIN}/view/${link?.slug ?? linkId}`,
          documentName: document?.name ?? "Unknown document",
          documentId: link?.documentId ?? null,
          views: bucket.views,
          avgDuration: durationFormat(
            bucket.views > 0 ? bucket.duration / bucket.views : 0,
          ),
          lastViewed: bucket.lastViewed,
        };
      })
      .sort((a, b) => b.views - a.views);
  }, [visits, allLinks, allDocuments]);

  const columns = useMemo<ColumnDef<Link>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Links",
        cell: ({ row }) => (
          <div className="flex items-center overflow-visible sm:space-x-3">
            <div className="min-w-0 flex-1">
              <div className="focus:outline-none">
                <p className="flex items-center gap-x-2 overflow-visible text-sm font-medium text-gray-800 dark:text-gray-200">
                  {row.original.name}
                </p>
                <div className="flex items-center gap-x-1">
                  <p className="text-sm text-muted-foreground">
                    {row.original.url}
                  </p>
                  <CopyButton url={row.original.url} />
                </div>
              </div>
            </div>
          </div>
        ),
      },
      {
        accessorKey: "documentName",
        header: "Document",
        cell: ({ row }) => (
          <div className="text-sm">
            {row.original.documentId ? (
              <Link
                href={`/documents/${row.original.documentId}`}
                className="flex items-center gap-x-2 overflow-visible text-sm text-gray-800 hover:text-gray-600 dark:text-gray-200 dark:hover:text-gray-400"
              >
                {row.original.documentName}
              </Link>
            ) : (
              <span className="text-muted-foreground">
                {row.original.documentName}
              </span>
            )}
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
              className={cn(
                column.getIsSorted()
                  ? "text-nowrap font-medium"
                  : "text-nowrap font-normal",
                "px-0",
              )}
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
              className={cn(
                column.getIsSorted()
                  ? "text-nowrap font-medium"
                  : "text-nowrap font-normal",
                "px-0",
              )}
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

    const exportData: ExportRow[] = rows.map((link) => ({
      "Link Name": link.name,
      URL: link.url,
      Document: link.documentName,
      Views: link.views,
      "Average Duration": link.avgDuration,
      "Last Viewed": link.lastViewed
        ? new Date(link.lastViewed).toISOString()
        : "Never",
    }));

    void exportRowsToCsv(exportData, "links.csv");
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
                  <TableHead key={header.id} className="px-4">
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
                        <Link2Icon className="size-6" />
                      </div>
                    </div>
                    <p>
                      No visited links in the last{" "}
                      {interval === "custom"
                        ? `From ${format(startDate, "PP")} to ${format(endDate, "PP")}`
                        : interval}
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <DataTablePagination table={table} name="link" />
    </div>
  );
}
