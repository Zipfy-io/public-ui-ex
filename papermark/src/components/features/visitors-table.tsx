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
  ChevronDownIcon,
  ChevronUpIcon,
  ChevronsUpDownIcon,
  Download,
  UserIcon,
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { BadgeTooltip } from "@/components/ui/tooltip";
import { UpgradeButton } from "@/components/ui/upgrade-button";
import { useVisitors } from "@/mocks/hooks/use-mock-analytics";
import { useBillingStore } from "@/mocks/stores/billing-store";
import type { ExportRow } from "@/mocks/api/export-engine";
import type { AnalyticsDateRange } from "@/mocks/stores/analytics-store";
import type { Visitor } from "@/mocks/schemas";

/**
 * Sever note (pin `ed19717`): upstream fetches this table through a
 * `useSWR`-shaped billing/analytics data layer
 * (`use-billing` + the analytics endpoint). The clone rolls visitors up from
 * the mock visit
 * stream (`useVisitors`) and reads the paused/free/trial flags from the
 * billing store; the server-side `hiddenFromPause` counter has no mock
 * equivalent and stays at 0 (the pause banner renders when the seeded plan
 * is paused). Rows, columns, pagination and DOM match upstream verbatim.
 */

interface VisitorsAnalyticsTableProps {
  startDate: Date;
  endDate: Date;
  /** Active interval label (empty-state copy); upstream read it from the router query. */
  interval?: DashboardTimeRange;
}

export default function VisitorsTable({
  startDate,
  endDate,
  interval = "7d",
}: VisitorsAnalyticsTableProps) {
  const [sorting, setSorting] = useState<SortingState>([
    { id: "lastActive", desc: true },
  ]);

  const range: AnalyticsDateRange = useMemo(
    () => ({ start: startDate.toISOString(), end: endDate.toISOString() }),
    [startDate, endDate],
  );
  const { visitors, loading } = useVisitors(range);
  const { plan, trialInfo } = useBillingStore();
  const isFree = plan.plan === "free";
  const isTrial = trialInfo.isTrial;
  const isPaused = plan.isPaused;

  const hiddenFromPause: number = 0;

  const columns = useMemo<ColumnDef<Visitor>[]>(
    () => [
      {
        accessorKey: "email",
        header: "Visitor",
        cell: ({ row }) => (
          <div className="flex items-center overflow-visible sm:space-x-3">
            <VisitorAvatar viewerEmail={row.original.email} />
            <div className="min-w-0 flex-1">
              <div className="focus:outline-none">
                <p className="flex items-center gap-x-2 overflow-visible text-sm font-medium text-gray-800 dark:text-gray-200">
                  {row.original.viewerName || row.original.email}{" "}
                  {row.original.verified && (
                    <BadgeTooltip content="Verified visitor">
                      <BadgeCheckIcon className="h-4 w-4 text-emerald-500 hover:text-emerald-600" />
                    </BadgeTooltip>
                  )}
                </p>
                {row.original.viewerName && row.original.email && (
                  <p className="text-xs text-muted-foreground/60">
                    {row.original.email}
                  </p>
                )}
                <p className="text-sm text-muted-foreground">
                  {row.original.uniqueDocuments} document
                  {row.original.uniqueDocuments !== 1 ? "s" : ""} viewed
                </p>
              </div>
            </div>
          </div>
        ),
      },
      {
        accessorKey: "totalViews",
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
              Total Views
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
            {row.original.totalViews}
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
              className={
                column.getIsSorted()
                  ? "text-nowrap font-medium"
                  : "text-nowrap font-normal"
              }
            >
              Total Time Spent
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
        accessorKey: "lastActive",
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
              Last Active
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
            {timeAgo(row.original.lastActive)}
          </div>
        ),
      },
    ],
    [],
  );

  const table = useReactTable({
    data: visitors,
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

    if (!visitors.length) {
      toast.error("No data to export");
      return;
    }

    const exportData: ExportRow[] = visitors.map((visitor) => ({
      Email: visitor.email,
      "Total Views": visitor.totalViews,
      "Unique Documents": visitor.uniqueDocuments,
      "Total Duration": durationFormat(visitor.totalDuration),
      "Last Active": new Date(visitor.lastActive).toISOString(),
      Verified: visitor.verified ? "Yes" : "No",
    }));

    void exportRowsToCsv(exportData, "visitors.csv");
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
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                >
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
                    <p>No visitors in the last {interval}</p>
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
