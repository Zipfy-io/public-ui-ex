"use client";

import { useState } from "react";

import {
  BadgeCheckIcon,
  BadgeInfoIcon,
  ArrowUpRightIcon,
  ChevronDownIcon,
  DownloadCloudIcon,
  FileCheckIcon,
  MailOpenIcon,
  SendIcon,
} from "lucide-react";
import Link from "next/link";

import type {
  DataroomViewerRow,
  DataroomViewerView,
  DataroomViewerViewDocument,
} from "@/mocks/stores/analytics-store";
import { useDataroomViewers } from "@/mocks/hooks/use-mock-analytics";
import { durationFormat, timeAgo } from "@/components/features/documents-table";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Gauge } from "@/components/ui/gauge";
import { Skeleton } from "@/components/ui/skeleton";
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

import { VisitorAvatar } from "@/components/features/visitor-avatar";

/**
 * [PAGE-1020] DataroomViewersTable (verbatim upstream
 * `components/visitors/dataroom-viewers.tsx` + its
 * `dataroom-view-stats.tsx` companion, pin `ed19717`; FEAT-1032
 * prerequisite built inside the PAGE-1020 packet per the pitfall-142
 * norm): the expandable per-visitor table — Name (avatar + verified/
 * internal/invited glyph row), conditional View Duration / View Completion
 * headers (render once a row is expanded), Last Viewed and the chevron
 * trigger; each view session renders the "Accessed … dataroom" row and its
 * document-event timeline via the module-local `DataroomViewStats` (the
 * upstream per-view fetch hooks fold to the kernel-embedded aggregates;
 * the upload/bulk-download/download event rows fold out — viewer uploads
 * and downloads are outside the mock visit dimension).
 */
export default function DataroomViewersTable({
  dataroomId,
}: {
  dataroomId: string;
}) {
  const { viewers } = useDataroomViewers({ dataroomId });
  const [expandedViewerIds, setExpandedViewerIds] = useState<Set<string>>(
    new Set(),
  );

  const handleOpenChange = (viewerId: string, open: boolean) => {
    setExpandedViewerIds((prev) => {
      const next = new Set(prev);
      if (open) {
        next.add(viewerId);
      } else {
        next.delete(viewerId);
      }
      return next;
    });
  };

  return (
    <div className="w-full">
      <div>
        <h2 className="mb-2 md:mb-4">All dataroom visitors</h2>
      </div>
      <div className="rounded-md border">
        <Table className="table-fixed">
          <TableHeader>
            <TableRow className="*:whitespace-nowrap *:font-medium hover:bg-transparent">
              <TableHead>Name</TableHead>
              <TableHead className="w-[120px]">
                {expandedViewerIds.size > 0 ? "View Duration" : null}
              </TableHead>
              <TableHead className="w-[140px]">
                {expandedViewerIds.size > 0 ? "View Completion" : null}
              </TableHead>
              <TableHead className="w-[120px]">Last Viewed</TableHead>
              <TableHead className="w-[48px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {viewers?.length === 0 && (
              <TableRow>
                <TableCell colSpan={5}>
                  <div className="flex h-40 w-full items-center justify-center">
                    <p>No Data Available</p>
                  </div>
                </TableCell>
              </TableRow>
            )}
            {viewers ? (
              viewers.map((viewer) => {
                const rowKey = viewer.id ?? viewer.email ?? "anonymous";
                return (
                <Collapsible
                  key={rowKey}
                  asChild
                  onOpenChange={(open) =>
                    handleOpenChange(rowKey, open)
                  }
                >
                  <>
                    <TableRow className="group/row">
                      {/* Name */}
                      <TableCell className="">
                        <div className="flex items-center overflow-visible sm:space-x-3">
                          <VisitorAvatar viewerEmail={viewer.email} />
                          <div className="min-w-0 flex-1">
                            <div className="focus:outline-none">
                              <p className="flex items-center gap-x-2 overflow-visible text-sm font-medium text-gray-800 dark:text-gray-200">
                                {viewer.email ? (
                                  <>
                                    {viewer.viewerName || viewer.email}{" "}
                                    {viewer.verified && (
                                      <BadgeTooltip
                                        content="Verified visitor"
                                        key={`verified-${rowKey}`}
                                      >
                                        <BadgeCheckIcon className="h-4 w-4 text-emerald-500 hover:text-emerald-600" />
                                      </BadgeTooltip>
                                    )}
                                    {viewer.internal && (
                                      <BadgeTooltip
                                        content="Internal visitor"
                                        key={`internal-${rowKey}`}
                                      >
                                        <BadgeInfoIcon className="h-4 w-4 text-blue-500 hover:text-blue-600" />
                                      </BadgeTooltip>
                                    )}
                                    {viewer.invitedAt && (
                                      <BadgeTooltip
                                        content={`Invited ${timeAgo(viewer.invitedAt)}`}
                                        key={`invited-${rowKey}`}
                                      >
                                        <SendIcon className="h-4 w-4 text-sky-500 hover:text-sky-600" />
                                      </BadgeTooltip>
                                    )}
                                  </>
                                ) : (
                                  "Anonymous"
                                )}
                              </p>
                              {viewer.viewerName && viewer.email && (
                                <p className="text-xs text-muted-foreground/60">
                                  {viewer.email}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell />
                      <TableCell />
                      {/* Last Viewed */}
                      <TableCell className="text-sm text-muted-foreground">
                        {viewer.lastViewedAt ? (
                          <TimestampTooltip
                            timestamp={viewer.lastViewedAt}
                            side="right"
                            rows={["local", "utc", "unix"]}
                          >
                            <time
                              className="select-none"
                              dateTime={new Date(
                                viewer.lastViewedAt,
                              ).toISOString()}
                            >
                              {timeAgo(viewer.lastViewedAt)}
                            </time>
                          </TimestampTooltip>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                      {/* Actions */}
                      <TableCell className="cursor-pointer p-0 text-center sm:text-right">
                        {viewer.views.length > 0 ? (
                          <CollapsibleTrigger asChild>
                            <div className="flex justify-end space-x-1 p-5 [&[data-state=open]>svg.chevron]:rotate-180">
                              <ChevronDownIcon className="chevron h-4 w-4 shrink-0 transition-transform duration-200" />
                            </div>
                          </CollapsibleTrigger>
                        ) : null}
                      </TableCell>
                    </TableRow>

                    {viewer.views.length > 0
                      ? viewer.views.map((view) => (
                          <CollapsibleContent asChild key={view.id}>
                            <>
                              <TableRow className="[&>td]:py-3">
                                <TableCell>
                                  <div className="flex items-center gap-x-4 overflow-visible">
                                    <MailOpenIcon className="h-5 w-5 text-[#fb7a00]" />
                                    Accessed {viewer.dataroomName} dataroom
                                  </div>
                                </TableCell>
                                <TableCell />
                                <TableCell />
                                <TableCell>
                                  <TimestampTooltip
                                    timestamp={view.viewedAt}
                                    side="right"
                                    rows={["local", "utc", "unix"]}
                                  >
                                    <time
                                      className="select-none truncate text-sm text-muted-foreground"
                                      dateTime={new Date(
                                        view.viewedAt,
                                      ).toISOString()}
                                    >
                                      {timeAgo(view.viewedAt)}
                                    </time>
                                  </TimestampTooltip>
                                </TableCell>
                                <TableCell />
                              </TableRow>

                              {view.downloadedAt ? (
                                <TableRow
                                  key={`download-${view.id}`}
                                  className="[&>td]:py-3"
                                >
                                  <TableCell>
                                    <div className="flex items-center gap-x-4 overflow-visible">
                                      <DownloadCloudIcon className="h-5 w-5 text-cyan-500 hover:text-cyan-600" />
                                      Downloaded {viewer.dataroomName} dataroom
                                    </div>
                                  </TableCell>
                                  <TableCell />
                                  <TableCell />
                                  <TableCell>
                                    <TimestampTooltip
                                      timestamp={view.downloadedAt}
                                      side="right"
                                      rows={["local", "utc", "unix"]}
                                    >
                                      <time
                                        className="select-none truncate text-sm text-muted-foreground"
                                        dateTime={new Date(
                                          view.downloadedAt,
                                        ).toISOString()}
                                      >
                                        {timeAgo(view.downloadedAt)}
                                      </time>
                                    </TimestampTooltip>
                                  </TableCell>
                                  <TableCell />
                                </TableRow>
                              ) : null}

                              <DataroomViewStats
                                view={view}
                                isExpanded={expandedViewerIds.has(rowKey)}
                              />
                            </>
                          </CollapsibleContent>
                        ))
                      : null}
                  </>
                </Collapsible>
                );
              })
            ) : (
              <TableRow>
                <TableCell className="min-w-[100px]">
                  <Skeleton className="h-6 w-full" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-6 w-14" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-6 w-6 rounded-full" />
                </TableCell>
                <TableCell className="min-w-[100px]">
                  <Skeleton className="h-6 w-24" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-6 w-6" />
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

/**
 * Per-view document-event timeline (upstream `DataroomViewStats`): the
 * session's document views render as verbatim DocumentViewRows — name +
 * document link, aggregated duration, completion Gauge and the viewed-at
 * tooltip. The upstream upload / bulk-download / download event rows and
 * the page-by-page / playback detail expanders fold out (viewer uploads,
 * downloads and page-level stats are outside the mock visit dimension);
 * the skeleton branch fires while the kernel payload resolves.
 */
function DataroomViewStats({
  view,
}: {
  view: DataroomViewerView;
  /** Upstream gates the per-view stats fetch; the clone embeds the
   * aggregates in the kernel payload so the flag stays signature-only. */
  isExpanded: boolean;
}) {
  return (
    <>
      {view.documents.length > 0 ? (
        view.documents.map((document) => (
          <DocumentViewRow
            key={`view-${document.id}`}
            document={document}
            timestamp={document.viewedAt}
          />
        ))
      ) : (
        <TableRow className="[&>td]:py-3">
          <TableCell>
            <Skeleton className="h-6 w-24" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-6 w-16" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-6 w-6 rounded-full" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-6 w-16" />
          </TableCell>
          <TableCell />
        </TableRow>
      )}
    </>
  );
}

/** One "Viewed {document}" event row (upstream `DocumentViewRow`). */
function DocumentViewRow({
  document,
  timestamp,
}: {
  document: DataroomViewerViewDocument;
  timestamp: string;
}) {
  return (
    <TableRow>
      <TableCell>
        <div className="flex items-center gap-x-4 overflow-visible">
          <FileCheckIcon className="h-5 w-5 shrink-0 text-[#fb7a00]" />

          <div className="flex items-center gap-x-2">
            <span className="truncate">Viewed {document.documentName}</span>
            <Link
              href={`/documents/${document.documentId}`}
              className="shrink-0 text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowUpRightIcon className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </TableCell>
      <TableCell>
        <span className="text-sm text-muted-foreground">
          {durationFormat(document.totalDuration)}
        </span>
      </TableCell>
      <TableCell>
        <Gauge
          value={Math.round(document.completionRate * 100)}
          size="xs"
          showValue={true}
        />
      </TableCell>
      <TableCell>
        <TimestampTooltip
          timestamp={timestamp}
          side="right"
          rows={["local", "utc", "unix"]}
        >
          <time
            className="select-none truncate text-sm text-muted-foreground"
            dateTime={new Date(timestamp).toISOString()}
          >
            {timeAgo(timestamp)}
          </time>
        </TimestampTooltip>
      </TableCell>
      <TableCell />
    </TableRow>
  );
}
