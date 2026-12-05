"use client";

import { useMemo, useState } from "react";
import { BadgeCheckIcon, ChevronDownIcon, SearchIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { useDataroomVisitors } from "@/mocks/hooks/use-mock-analytics";
import type { DataroomVisitorRow } from "@/mocks/stores/analytics-store";

import VisitorUserAgentBase from "@/components/features/visitor-useragent-base";
import { VisitorAvatar } from "@/components/features/visitor-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TimestampTooltip } from "@/components/ui/timestamp-tooltip";

/**
 * House fold of upstream `components/visitors/dataroom-visitors-table.tsx`
 * (pin `ed19717`; the 22KB upstream table carries the per-visit agreement +
 * custom-field + view-stats expansion cluster): the dataroom visitor rollup
 * table — avatar/email/verified identity column, views, total duration,
 * last-viewed timestamp, search + sort + pagination — with the expandable
 * per-visit history rows (document name, duration, user-agent line) driven
 * by the analytics-store `useDataroomVisitors` kernel (ZIP-4221). The
 * agreement download / custom-fields / ExportVisitsModal surfaces are out of
 * mock scope (no agreements or custom-fields domains in the clone mocks).
 */

interface DataroomVisitorsTableProps {
  dataroomId: string;
  /**
   * Restricts the rollup to one viewer group (the PAGE-1016 group-analytics
   * tab — upstream `GET /datarooms/:id/groups/:groupId/views`): the visit
   * stream scopes to the group's links before the same kernel runs.
   */
  groupId?: string;
  /**
   * The viewer-group display name (upstream feeds the ExportVisitsModal +
   * agreement surfaces, which are out of mock scope — the prop stays in the
   * signature per the page-contract norm).
   */
  name?: string;
}

const PAGE_SIZE = 5;

export default function DataroomVisitorsTable({
  dataroomId,
  groupId,
}: DataroomVisitorsTableProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("lastViewed");
  const [sortOrder, setSortOrder] = useState("desc");
  const [currentPage, setCurrentPage] = useState(1);

  const { visitors, pagination, loading } = useDataroomVisitors({
    dataroomId,
    groupId,
    currentPage,
    pageSize: PAGE_SIZE,
    sortBy,
    sortOrder,
    searchQuery,
  });

  const toggleSort = (column: string) => {
    if (sortBy === column) {
      setSortOrder(sortOrder === "desc" ? "asc" : "desc");
    } else {
      setSortBy(column);
      setSortOrder("desc");
    }
    setCurrentPage(1);
  };

  const formatDuration = (seconds: number): string => {
    const totalSeconds = Math.round(seconds);
    const minutes = Math.floor(totalSeconds / 60);
    const remaining = totalSeconds % 60;
    return minutes > 0 ? `${minutes}m ${remaining}s` : `${remaining}s`;
  };

  const headerCell = (label: string, column: string) => (
    <TableHead className="px-4">
      <button
        type="button"
        className="inline-flex items-center gap-1 hover:text-foreground"
        onClick={() => toggleSort(column)}
      >
        {label}
        <ChevronDownIcon
          className={cn(
            "size-3 transition-transform",
            sortBy === column ? (sortOrder === "asc" ? "rotate-180" : "") : "opacity-30",
          )}
        />
      </button>
    </TableHead>
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="relative max-w-sm flex-1">
          <SearchIcon className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(event) => {
              setSearchQuery(event.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search by email or name"
            className="pl-8"
          />
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border bg-white dark:border-gray-800 dark:bg-gray-900">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              {headerCell("Visitor", "email")}
              <TableHead className="px-4">
                <button
                  type="button"
                  className="inline-flex items-center gap-1 hover:text-foreground"
                  onClick={() => toggleSort("views")}
                >
                  Views
                  <ChevronDownIcon
                    className={cn(
                      "size-3 transition-transform",
                      sortBy === "views"
                        ? sortOrder === "asc"
                          ? "rotate-180"
                          : ""
                        : "opacity-30",
                    )}
                  />
                </button>
              </TableHead>
              <TableHead className="px-4">Total time</TableHead>
              {headerCell("Last viewed", "lastViewed")}
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && visitors.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-24 text-center">
                  Loading...
                </TableCell>
              </TableRow>
            ) : visitors.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-24 text-center text-sm text-muted-foreground">
                  No visitor data available yet.
                </TableCell>
              </TableRow>
            ) : (
              visitors.map((visitor) => (
                <VisitorRow key={visitor.email} visitor={visitor} formatDuration={formatDuration} />
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {pagination.totalItems > PAGE_SIZE && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            {pagination.totalItems} visitors shown
          </p>
          <div className="flex items-center gap-2 text-sm">
            <span className="font-medium">
              Page {pagination.currentPage} of {pagination.totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={!pagination.hasPrev}
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!pagination.hasNext}
              onClick={() => setCurrentPage((page) => page + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function VisitorRow({
  visitor,
  formatDuration,
}: {
  visitor: DataroomVisitorRow;
  formatDuration: (seconds: number) => string;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <Collapsible open={expanded} onOpenChange={setExpanded} asChild>
      <>
        <TableRow className="group hover:bg-muted/50">
          <CollapsibleTrigger asChild>
            <TableCell className="cursor-pointer px-4">
              <div className="flex items-center gap-3">
                <VisitorAvatar viewerEmail={visitor.email} />
                <div className="flex flex-col">
                  <span className="flex items-center gap-1.5 font-medium">
                    {visitor.viewerName || visitor.email}
                    {visitor.verified ? (
                      <BadgeCheckIcon className="h-3.5 w-3.5 text-muted-foreground" />
                    ) : null}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {visitor.email}
                  </span>
                </div>
              </div>
            </TableCell>
          </CollapsibleTrigger>
          <TableCell className="px-4">{visitor.totalViews}</TableCell>
          <TableCell className="px-4">
            {formatDuration(visitor.totalDuration)}
          </TableCell>
          <TableCell className="px-4">
            {visitor.lastViewed ? (
              <TimestampTooltip timestamp={visitor.lastViewed} />
            ) : (
              "-"
            )}
          </TableCell>
          <CollapsibleTrigger asChild>
            <TableCell className="cursor-pointer px-4 text-right">
              <Button variant="ghost" size="icon" className="size-6 hover:bg-transparent" aria-label="Toggle visit history">
                <ChevronDownIcon
                  className={cn(
                    "size-4 text-muted-foreground transition-transform",
                    expanded && "rotate-180",
                  )}
                />
              </Button>
            </TableCell>
          </CollapsibleTrigger>
        </TableRow>
        <CollapsibleContent asChild>
          <>
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={5} className="bg-muted/40 px-4 py-3">
                <div className="space-y-2">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Visit history ({visitor.visits.length})
                  </p>
                  {visitor.visits.map((visit) => (
                    <div
                      key={visit.id}
                      className="rounded-md border bg-white px-3 py-2 dark:border-gray-800 dark:bg-gray-900"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <span className="font-medium">
                          {visit.documentName ?? "Dataroom visit"}
                          {visit.isBot ? " (bot)" : ""}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {formatDuration(visit.duration)} ·{" "}
                          <TimestampTooltip timestamp={visit.viewedAt} />
                        </span>
                      </div>
                      <div className="mt-1.5 text-xs text-muted-foreground">
                        <VisitorUserAgentBase
                          userAgent={{
                            device: visit.device,
                            browser: visit.browser,
                            os: visit.os,
                            country: visit.country,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </TableCell>
            </TableRow>
          </>
        </CollapsibleContent>
      </>
    </Collapsible>
  );
}
