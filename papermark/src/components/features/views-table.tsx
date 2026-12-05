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
  AlertTriangleIcon,
  BadgeCheckIcon,
  BadgeInfoIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ChevronsUpDownIcon,
  Download,
  DownloadCloudIcon,
  ServerIcon,
} from "lucide-react";
import { toast } from "sonner";

import { DataTablePagination } from "@/components/features/data-table-pagination";
import {
  durationFormat,
  exportRowsToCsv,
  timeAgo,
} from "@/components/features/documents-table";
import { VisitorAvatar } from "@/components/features/visitor-avatar";
import type { DashboardTimeRange } from "@/components/features/time-range-select";
import { Button } from "@/components/ui/button";
import { Gauge } from "@/components/ui/gauge";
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
import { UpgradeButton } from "@/components/ui/upgrade-button";
import { cn } from "@/lib/utils";
import { useVisits } from "@/mocks/hooks/use-mock-analytics";
import { useDocumentsStore } from "@/mocks/stores/documents-store";
import { useBillingStore } from "@/mocks/stores/billing-store";
import type { ExportRow } from "@/mocks/api/export-engine";
import type { AnalyticsDateRange } from "@/mocks/stores/analytics-store";
import type { Visit } from "@/mocks/schemas";

/**
 * Sever note (pin `ed19717`): upstream fetches this table through
 * `useSWR("/api/analytics?type=views...")`. The clone maps the mock visit
 * stream (`useVisits`) into the upstream `View` row shape, joining document
 * / link names from the documents store. The mock kernel carries no
 * agreement/feedback/download records, so those badges only render for
 * runtime visits that carry the flags; DOM matches upstream verbatim.
 * The completion rate is stored 0..1 and rendered as the upstream 0..100
 * percentage.
 */

interface View {
  id: string;
  viewerEmail: string | null;
  documentName: string;
  linkName: string;
  viewedAt: Date;
  totalDuration: number;
  completionRate: number;
  verified?: boolean;
  internal?: boolean;
  downloadedAt?: Date | null;
  dataroomId?: string | null;
  documentId?: string | null;
}

function toViewRow(
  visit: Visit,
  documentName: string,
  linkName: string,
): View {
  return {
    id: visit.id,
    viewerEmail: visit.viewerEmail,
    documentName,
    linkName,
    viewedAt: new Date(visit.viewedAt),
    totalDuration: visit.duration,
    completionRate: Math.round(visit.completionRate * 100),
    verified: visit.verified,
    internal: visit.internal,
    downloadedAt: null,
    dataroomId: visit.dataroomId,
    documentId: visit.documentId,
  };
}

interface ViewsAnalyticsTableProps {
  startDate: Date;
  endDate: Date;
  /** Active interval label (empty-state copy); upstream read it from the router query. */
  interval?: DashboardTimeRange;
}

export default function ViewsTable({
  startDate,
  endDate,
  interval = "7d",
}: ViewsAnalyticsTableProps) {
  const [sorting, setSorting] = useState<SortingState>([
    { id: "viewedAt", desc: true },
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
  const isPaused = plan.isPaused;

  const hiddenFromPause: number = 0;

  const rows = useMemo<View[]>(
    () =>
      visits.map((visit) => {
        const link = allLinks.find((candidate) => candidate.id === visit.linkId);
        const document = allDocuments.find(
          (candidate) => candidate.id === visit.documentId,
        );
        return toViewRow(
          visit,
          document?.name ?? "Unknown document",
          link?.name ?? "Untitled Link",
        );
      }),
    [visits, allLinks, allDocuments],
  );

  const columns = useMemo<ColumnDef<View>[]>(
    () => [
      {
        accessorKey: "viewerEmail",
        header: "Recent Views",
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
                      {row.original.downloadedAt && (
                        <BadgeTooltip
                          content={`Downloaded ${timeAgo(row.original.downloadedAt)}`}
                          key="download"
                        >
                          <DownloadCloudIcon className="h-4 w-4 text-cyan-500 hover:text-cyan-600" />
                        </BadgeTooltip>
                      )}
                      {row.original.dataroomId && (
                        <BadgeTooltip content={`Dataroom Visitor`} key="download">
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
        accessorKey: "documentName",
        header: "Document",
        cell: ({ row }) => (
          <div className="text-sm">
            {row.original.documentId ? (
              <Link
                href={`/documents/${row.original.documentId}`}
                className="flex items-center gap-x-2 overflow-visible text-sm text-gray-800 hover:text-gray-600 dark:text-gray-200 dark:hover:text-gray-400"
                onClick={(e) => e.stopPropagation()}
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
        accessorKey: "linkName",
        header: "Link",
        cell: ({ row }) => (
          <div className="text-sm text-muted-foreground">
            {row.original.linkName}
          </div>
        ),
      },
      {
        accessorKey: "totalDuration",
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
              Time Spent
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
            {durationFormat(row.original.totalDuration)}
          </div>
        ),
      },
      {
        accessorKey: "completionRate",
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
              Completion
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
          <div className="flex justify-start text-sm text-muted-foreground">
            <Gauge
              value={row.original.completionRate}
              size={"small"}
              showValue={true}
            />
          </div>
        ),
      },
      {
        accessorKey: "viewedAt",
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

    const exportData: ExportRow[] = rows.map((view) => ({
      "Visitor Email": view.viewerEmail || "Anonymous",
      Document: view.documentName,
      Link: view.linkName,
      "Time Spent": durationFormat(view.totalDuration),
      "Completion Rate": `${view.completionRate}%`,
      "Viewed At": new Date(view.viewedAt).toISOString(),
      Verified: view.verified ? "Yes" : "No",
    }));

    void exportRowsToCsv(exportData, "views.csv");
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
      {isPaused && hiddenFromPause > 0 && (
        <div className="flex flex-col items-start justify-center gap-2 rounded-lg border border-orange-200 bg-orange-50 p-4 dark:border-orange-800 dark:bg-orange-950 sm:flex-row sm:items-center">
          <span className="flex items-center gap-x-1 text-sm">
            <AlertTriangleIcon className="inline-block h-4 w-4 text-orange-500" />
            {hiddenFromPause} view{hiddenFromPause !== 1 ? "s" : ""} occurred
            after your team was paused and{" "}
            {hiddenFromPause !== 1 ? "are" : "is"} hidden.{" "}
          </span>
          <Link
            href="/settings/billing"
            className="text-sm font-medium text-orange-600 underline hover:text-orange-700"
          >
            Unpause subscription to see all views
          </Link>
        </div>
      )}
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
                  <p>No views in the last {interval}</p>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <DataTablePagination table={table} name="view" />
    </div>
  );
}
