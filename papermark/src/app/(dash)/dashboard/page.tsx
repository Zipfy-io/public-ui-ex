"use client";

import Link from "next/link";

import { useSearchParams, useRouter } from "next/navigation";

import { Suspense, useMemo, useRef, useState } from "react";

import { addDays } from "date-fns";
import { BarChart3, FileTextIcon, FolderIcon, LinkIcon } from "lucide-react";

import { useEntryRedirect } from "@/lib/hooks/use-last-visited";
import { AnalyticsCard } from "@/components/features/analytics-card";
import DashboardViewsChart from "@/components/features/dashboard-views-chart";
import DocumentsTable from "@/components/features/documents-table";
import LinksTable from "@/components/features/links-table";
import {
  DASHBOARD_TIME_RANGES,
  DashboardTimeRange,
  TimeRangeSelect,
  isDashboardTimeRange,
} from "@/components/features/time-range-select";
import ViewsTable from "@/components/features/views-table";
import VisitorsTable from "@/components/features/visitors-table";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { usePlan } from "@/mocks/hooks/use-mock-billing";
import { useDocumentsStore } from "@/mocks/stores/documents-store";
import {
  computeRangeTotals,
  filterVisitsByRange,
  useMockAnalyticsStore,
} from "@/mocks/stores/analytics-store";
import type { AnalyticsDateRange, AnalyticsGranularity } from "@/mocks/stores/analytics-store";

/**
 * Sever note (pin `ed19717`): upstream composes this page from the Pages
 * Router `pages/dashboard.tsx` — the clone folds it into the App Router at
 * `/(dash)/dashboard`. SWR overview fetches resolve from the mock analytics
 * store, the plan gate reads the billing store, and the upstream
 * `TabMenu` (`components/tab-menu.tsx`, SHELL-004 upstream surface) ships as
 * a module-local component below so the dashboard owns no extra exports.
 * `/documents/tree/[...name]` folds into this page via the `?folder=` query
 * (PAGE-0605) — the folder scope renders in place of the analytics content.
 */

const defaultRange = {
  start: addDays(new Date(), -7),
  end: addDays(new Date(), 0),
};

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[60vh] items-center justify-center">
          <LoadingSpinner className="h-6 w-6 text-muted-foreground" />
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}

function DashboardContent() {
  const router = useRouter();
  // On platform entry, route the user back to where they last were (Option 2).
  const isRedirecting = useEntryRedirect();
  const { plan, trialInfo } = usePlan();
  const slug = useRef<boolean>(false);
  const [customRange, setCustomRange] = useState<{
    start: Date;
    end: Date;
  }>(defaultRange);

  // Check if user has access to data beyond 30 days
  const isPremium = plan.plan !== "free" || trialInfo.isTrial;

  const searchParams = useSearchParams();
  const typeParam = searchParams.get("type") ?? "links";
  const startParam = searchParams.get("start");
  const endParam = searchParams.get("end");
  const folderParam = searchParams.get("folder");

  // A hand-edited "?interval=all" would 400 against the analytics API, so fall back to the default.
  const rawInterval = searchParams.get("interval");
  const interval: DashboardTimeRange = isDashboardTimeRange(rawInterval)
    ? rawInterval
    : "7d";

  const range = useMemo<AnalyticsDateRange>(() => {
    if (interval === "custom" && startParam && endParam) {
      const start = new Date(startParam);
      const end = new Date(endParam);
      if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) {
        return { start: start.toISOString(), end: end.toISOString() };
      }
    }
    if (interval === "24h") {
      return {
        start: addDays(new Date(), -1).toISOString(),
        end: new Date().toISOString(),
      };
    }
    if (interval === "30d") {
      return {
        start: addDays(new Date(), -30).toISOString(),
        end: new Date().toISOString(),
      };
    }
    return {
      start: addDays(new Date(), -7).toISOString(),
      end: new Date().toISOString(),
    };
  }, [interval, startParam, endParam]);

  const visits = useMockAnalyticsStore((state) => state.visits);
  const allLinks = useDocumentsStore((state) => state.links);

  const overview = useMemo(() => {
    const rangeVisits = filterVisitsByRange(visits, range);
    const totals = computeRangeTotals(rangeVisits);
    const graphGranularity: AnalyticsGranularity =
      interval === "custom"
        ? range.end !== null &&
          new Date(range.end).getTime() - new Date(range.start).getTime() >
            30 * 86_400_000
          ? "week"
          : "day"
        : "day";
    const graph = bucketizeViews(rangeVisits, graphGranularity);
    return {
      counts: {
        links: new Set(
          rangeVisits
            .filter((visit) => visit.dataroomId === null)
            .map((visit) => visit.linkId),
        ).size,
        documents: new Set(rangeVisits.map((visit) => visit.documentId)).size,
        visitors: totals.totalVisitors,
        views: totals.totalViews,
      },
      graph,
      hasLinks: allLinks.length > 0,
    };
  }, [visits, range, interval, allLinks]);

  // Update the URL when time range changes
  const handleTimeRangeChange = (newTimeRange: DashboardTimeRange) => {
    const params = new URLSearchParams(window.location.search);
    params.set("interval", newTimeRange);
    if (typeParam) {
      params.set("type", typeParam);
    }
    // Only remove date params when switching to preset ranges
    if (newTimeRange !== "custom") {
      params.delete("start");
      params.delete("end");
    }
    router.push(`/dashboard?${params.toString()}`);
  };

  // Handle custom range URL updates
  const handleCustomRangeComplete = (range: { start: Date; end: Date }) => {
    const params = new URLSearchParams(window.location.search);
    params.set("interval", "custom");
    params.set("start", range.start.toISOString());
    params.set("end", range.end.toISOString());
    if (typeParam) {
      params.set("type", typeParam);
    }
    router.push(`/dashboard?${params.toString()}`);
  };

  const hasNoActivity = overview.counts.views === 0;
  const hasLinks = overview.hasLinks;
  const showEmptyOverlay = hasNoActivity && !hasLinks;
  const showSharePrompt = hasNoActivity && hasLinks;

  if (isRedirecting) {
    return (
      <div className="flex-1 space-y-4 p-4 pt-6 md:p-8">
        <div className="flex h-[60vh] items-center justify-center">
          <LoadingSpinner className="h-6 w-6 text-muted-foreground" />
        </div>
      </div>
    );
  }

  // PAGE-0605 fold: /documents/tree/[...name] lands here as ?folder=<path>
  // and renders the folder scope in place of the analytics content.
  if (folderParam) {
    return <FolderContent folderPath={folderParam} />;
  }

  return (
    <div className="flex-1 space-y-4 p-4 pt-6 md:p-8">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold tracking-tight sm:text-3xl">Dashboard</h2>
        <TimeRangeSelect
          value={interval}
          onChange={handleTimeRangeChange}
          ranges={DASHBOARD_TIME_RANGES}
          customRange={customRange}
          setCustomRange={setCustomRange}
          onCustomRangeComplete={handleCustomRangeComplete}
          slug={slug}
          isPremium={isPremium}
        />
      </div>

      <div className="relative space-y-4">
        <AnalyticsCard
          title="Views Overview"
          icon={<BarChart3 className="h-4 w-4" />}
          contentClassName="space-y-4"
        >
          <div className="relative">
            <DashboardViewsChart
              timeRange={interval}
              data={overview.graph}
              startDate={customRange.start}
              endDate={customRange.end}
            />
            {showSharePrompt && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="rounded-lg border bg-background/95 px-6 py-4 shadow-lg backdrop-blur-sm">
                  <div className="flex flex-col items-center gap-2 text-center">
                    <LinkIcon className="h-8 w-8 text-muted-foreground" />
                    <p className="text-sm font-medium text-foreground">
                      Share access link to see activity
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Share your document or data room link with your audience
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </AnalyticsCard>

        <TabMenu
          navigation={[
            {
              label: "Links",
              href: `/dashboard?interval=${interval}&type=links`,
              value: "links",
              currentValue: typeParam,
              count: overview.counts.links,
            },
            {
              label: "Documents",
              href: `/dashboard?interval=${interval}&type=documents`,
              value: "documents",
              currentValue: typeParam,
              count: overview.counts.documents,
            },
            {
              label: "Visitors",
              href: `/dashboard?interval=${interval}&type=visitors`,
              value: "visitors",
              currentValue: typeParam,
              count: overview.counts.visitors,
            },
            {
              label: "Recent Views",
              href: `/dashboard?interval=${interval}&type=views`,
              value: "views",
              currentValue: typeParam,
              count: overview.counts.views,
            },
          ]}
          className="z-10"
        />

        <div className="grid grid-cols-1">
          {typeParam === "links" && (
            <LinksTable
              startDate={customRange.start}
              endDate={customRange.end}
              interval={interval}
            />
          )}
          {typeParam === "documents" && (
            <DocumentsTable
              startDate={customRange.start}
              endDate={customRange.end}
              interval={interval}
            />
          )}
          {typeParam === "visitors" && (
            <VisitorsTable
              startDate={customRange.start}
              endDate={customRange.end}
              interval={interval}
            />
          )}
          {typeParam === "views" && (
            <ViewsTable
              startDate={customRange.start}
              endDate={customRange.end}
              interval={interval}
            />
          )}
        </div>

        {showEmptyOverlay && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-background/60 backdrop-blur-[2px]">
            <div className="max-w-md rounded-xl border bg-background p-8 shadow-lg">
              <div className="flex flex-col items-center gap-4 text-center">
                <div className="flex gap-3">
                  <div className="rounded-full border bg-muted p-3">
                    <FileTextIcon className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div className="rounded-full border bg-muted p-3">
                    <LinkIcon className="h-5 w-5 text-muted-foreground" />
                  </div>
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-foreground">
                    No activity yet
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Start sharing documents and data rooms to see visitor
                    activity and engagement analytics here.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** Day/week bucketed `{ date, views }` slots for the overview chart. */
function bucketizeViews(
  rangeVisits: ReturnType<typeof filterVisitsByRange>,
  granularity: AnalyticsGranularity,
): { date: string; views: number }[] {
  const buckets = new Map<string, number>();
  for (const visit of rangeVisits) {
    if (visit.isBot) continue;
    const key =
      granularity === "week" ? weekBucketKey(visit.viewedAt) : visit.viewedAt.slice(0, 10);
    buckets.set(key, (buckets.get(key) ?? 0) + 1);
  }
  return [...buckets.entries()]
    .map(([date, views]) => ({ date, views }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** UTC Monday 00:00 bucket key (ISO week start). */
function weekBucketKey(iso: string): string {
  const date = new Date(iso);
  const utcMidnight = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const daysSinceMonday = (date.getUTCDay() + 6) % 7;
  return new Date(utcMidnight - daysSinceMonday * 86_400_000).toISOString().slice(0, 10);
}

/**
 * PAGE-0605 folder scope (upstream `pages/documents/tree/[...name].tsx`
 * folded into this route): the upstream tree-page heading + separator over
 * the folder's subfolders and documents, wired to the documents store and
 * the analytics view counts. Subfolder cards re-enter the scope via the
 * same `?folder=<path>` query.
 */
function FolderContent({ folderPath }: { folderPath: string }) {
  const router = useRouter();
  const documents = useDocumentsStore((state) => state.documents);
  const folders = useDocumentsStore((state) => state.folders);
  const visits = useMockAnalyticsStore((state) => state.visits);

  const folder = useMemo(
    () => folders.find((candidate) => candidate.path === decodeURIComponent(folderPath)),
    [folders, folderPath],
  );

  const childFolders = useMemo(
    () =>
      folder
        ? folders.filter(
            (candidate) =>
              candidate.parentId === folder.id && candidate.deletedAt === null,
          )
        : [],
    [folders, folder],
  );

  const folderDocuments = useMemo(
    () =>
      folder
        ? documents.filter(
            (doc) =>
              doc.folderId === folder.id &&
              doc.deletedAt === null &&
              doc.archivedAt === null,
          )
        : [],
    [documents, folder],
  );

  const viewsByDocument = useMemo(() => {
    const counts = new Map<string, number>();
    for (const visit of visits) {
      if (visit.isBot) continue;
      counts.set(visit.documentId, (counts.get(visit.documentId) ?? 0) + 1);
    }
    return counts;
  }, [visits]);

  if (!folder) {
    return (
      <div className="flex-1 space-y-4 p-4 pt-6 md:p-8">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Folder not found
          </h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            The folder &ldquo;{folderPath}&rdquo; does not exist.
          </p>
        </div>
        <Button variant="outline" onClick={() => router.push("/dashboard")}>
          Back to dashboard
        </Button>
      </div>
    );
  }

  return (
    <div className="flex-1 space-y-4 p-4 pt-6 md:p-8">
      <section className="mb-4 flex items-center justify-between md:mb-8 lg:mb-12">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            All Documents
          </h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {folder.path}
          </p>
        </div>
        <div className="flex items-center gap-x-2">
          <Button variant="outline" onClick={() => router.push("/dashboard")}>
            Back to dashboard
          </Button>
        </div>
      </section>

      {/* Portaled in from DocumentsList component (upstream anchor) */}
      <section id="documents-header-count" />

      <Separator className="mb-5 bg-gray-200 dark:bg-gray-800" />

      {childFolders.length > 0 && (
        <ul role="list" className="space-y-4">
          {childFolders.map((child) => (
            <li key={child.id}>
              <button
                type="button"
                onClick={() =>
                  router.push(
                    `/dashboard?folder=${encodeURIComponent(child.path)}`,
                  )
                }
                className="relative flex w-full items-center space-x-3 rounded-lg border px-4 py-5 text-left transition-colors hover:bg-secondary sm:px-6 lg:px-6"
              >
                <span className="flex w-8 items-center justify-center text-center">
                  <FolderIcon className="h-8 w-8" strokeWidth={1} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold leading-6 text-foreground">
                    {child.name}
                  </span>
                  <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                    {child._count.documents}{" "}
                    {child._count.documents === 1 ? "Document" : "Documents"}
                    {" • "}
                    {child._count.childFolders}{" "}
                    {child._count.childFolders === 1 ? "Folder" : "Folders"}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <ul role="list" className="space-y-4">
        {folderDocuments.map((document) => (
          <li key={document.id}>
            <Link
              href={`/documents/${document.id}`}
              className="relative flex w-full items-center space-x-3 rounded-lg border px-4 py-5 transition-colors hover:bg-secondary sm:px-6 lg:px-6"
            >
              <span className="flex w-8 items-center justify-center text-center">
                <FileTextIcon className="h-8 w-8 text-muted-foreground" strokeWidth={1} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold leading-6 text-foreground">
                  {document.name}
                </span>
                <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                  {document._count.links}{" "}
                  {document._count.links === 1 ? "Link" : "Links"}
                </span>
              </span>
              <span className="shrink-0 text-xs text-muted-foreground sm:text-sm">
                {viewsByDocument.get(document.id) ?? 0} views
              </span>
            </Link>
          </li>
        ))}
        {folderDocuments.length === 0 && childFolders.length === 0 && (
          <li className="flex flex-col items-center justify-center py-12">
            <FolderIcon className="mb-4 h-12 w-12 text-gray-400" strokeWidth={1} />
            <h3 className="mb-2 text-lg font-medium text-gray-900 dark:text-gray-100">
              Nothing in this folder yet
            </h3>
            <p className="text-sm text-muted-foreground">
              Documents and subfolders of {folder.name} will appear here.
            </p>
          </li>
        )}
      </ul>
    </div>
  );
}

interface TabMenuNavigationItem {
  label: string;
  href: string;
  value: string;
  currentValue: string;
  count?: number;
  tag?: string;
  disabled?: boolean;
}

function TabMenu({
  navigation,
  className,
}: {
  navigation: TabMenuNavigationItem[];
  className?: string;
}) {
  return (
    <nav
      className={cn("sticky top-0 bg-background dark:bg-gray-950", className)}
    >
      <div className="flex w-full items-center overflow-x-auto px-0 md:px-4">
        <ul className="flex flex-row gap-4">
          {navigation.map(
            ({ label, href, value, currentValue, count, tag, disabled }) => (
              <TabItem
                key={label}
                label={label}
                href={href}
                value={value}
                currentValue={currentValue}
                count={count}
                tag={tag}
                disabled={disabled}
              />
            ),
          )}
        </ul>
      </div>
      <Separator />
    </nav>
  );
}

function TabItem({
  label,
  href,
  value,
  currentValue,
  count,
  tag,
  disabled,
}: TabMenuNavigationItem) {
  const active = value === currentValue;

  return (
    <li
      className={cn(
        "flex shrink-0 list-none border-b-2 border-transparent p-2",
        {
          "border-primary": active,
          hidden: disabled,
        },
      )}
    >
      <Link
        href={href}
        className={cn(
          "-mx-3 flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-muted hover:text-primary",
          {
            "font-medium": active,
          },
        )}
      >
        {label}
        {count !== undefined && (
          <Badge
            variant="secondary"
            className={cn("ml-auto", {
              "bg-primary/10 hover:bg-primary/20": active,
            })}
          >
            {count}
          </Badge>
        )}
        {tag ? (
          <div className="rounded border bg-background px-1 py-0.5 font-mono text-xs">
            {tag}
          </div>
        ) : null}
      </Link>
    </li>
  );
}
