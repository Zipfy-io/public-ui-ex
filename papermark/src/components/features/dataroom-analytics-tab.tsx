"use client";

import { useMemo, useState } from "react";
import { EyeIcon, UsersIcon, TimerIcon } from "lucide-react";

import Link from "next/link";

import { useMockAnalyticsStore } from "@/mocks/stores/analytics-store";
import { useDocumentsStore } from "@/mocks/stores/documents-store";
import { useDataroomStats } from "@/mocks/hooks/use-dataroom-stats";
import {
  bucketViewsByGranularity,
  type AnalyticsGranularity,
  type GranularityPoint,
} from "@/mocks/stores/analytics-store";

import { BarChart as TremorBarChart } from "@tremor/react";

import CustomTooltip from "@/components/features/bar-chart-tooltip";
import StatsElement from "@/components/features/stats-element";

/**
 * Rebuilt dataroom analytics tab (catalog PAGE-1005: the upstream page
 * re-exports `ee/features/dataroom-analytics/pages/dataroom-analytics-page`
 * which is NOT IN CHECKOUT — rebuilt from the analytics-store kernel per the
 * catalog mandate). Views-over-time Tremor bar series bucketed by
 * day/week/month over the dataroom's visit stream, plus the
 * Views/Unique visitors/Total time stats row driven by `useDataroomStats`.
 */

interface DataroomAnalyticsTabProps {
  dataroomId: string;
}

type AnalyticsTabPoint = { date: string; Views: number };

export default function DataroomAnalyticsTab({
  dataroomId,
}: DataroomAnalyticsTabProps) {
  const visits = useMockAnalyticsStore((state) => state.visits);
  const [granularity, setGranularity] = useState<AnalyticsGranularity>("day");

  const stats = useDataroomStats(dataroomId);

  const dataroomVisits = useMemo(
    () => visits.filter((visit) => visit.dataroomId === dataroomId),
    [visits, dataroomId],
  );

  const chartData = useMemo<AnalyticsTabPoint[]>(() => {
    const buckets = bucketViewsByGranularity(dataroomVisits, granularity);
    return buckets.map((point: GranularityPoint) => ({
      date: point.date,
      Views: point.views,
    }));
  }, [dataroomVisits, granularity]);

  const statistics = useMemo(
    () => [
      {
        name: "Number of views",
        shortName: "Views",
        value: (stats.stats?.totalViews ?? 0).toString(),
        active: true,
      },
      {
        name: "Unique visitors",
        shortName: "Visitors",
        value: (stats.stats?.uniqueVisitors ?? 0).toString(),
        active: true,
      },
      {
        name: "Total time spent",
        shortName: "Time",
        value:
          stats.stats?.total_duration == null
            ? "0"
            : stats.stats.total_duration < 60000
              ? `${Math.round(stats.stats.total_duration / 1000)}`
              : `${Math.floor(stats.stats.total_duration / 60000)}:${
                  Math.round((stats.stats.total_duration % 60000) / 1000) < 10
                    ? `0${Math.round((stats.stats.total_duration % 60000) / 1000)}`
                    : Math.round((stats.stats.total_duration % 60000) / 1000)
                }`,
        unit:
          stats.stats?.total_duration != null &&
          stats.stats.total_duration < 60000
            ? "seconds"
            : "minutes",
        active: true,
      },
    ],
    [stats.stats],
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-1.5 border-foreground/5 sm:gap-2 lg:gap-3">
        {statistics.map((stat, statIdx) => (
          <StatsElement key={statIdx} stat={stat} statIdx={statIdx} />
        ))}
      </div>

      <div className="rounded-lg border bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <EyeIcon className="size-4 text-muted-foreground" />
            <h4 className="text-sm font-medium">Views over time</h4>
          </div>
          <div className="flex items-center gap-1 rounded-md border p-0.5 text-xs">
            {(["day", "week", "month"] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setGranularity(option)}
                className={
                  granularity === option
                    ? "rounded bg-primary/10 px-2 py-1 font-medium capitalize"
                    : "rounded px-2 py-1 capitalize text-muted-foreground hover:text-foreground"
                }
              >
                {option}
              </button>
            ))}
          </div>
        </div>
        <div className="h-64">
          {chartData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              No views recorded yet.
            </div>
          ) : (
            <TremorBarChart
              data={chartData}
              index="date"
              categories={["Views"]}
              colors={["blue"]}
              valueFormatter={(value: number) => value.toString()}
              onValueChange={() => {}}
              customTooltip={CustomTooltip}
              showLegend={false}
              allowDecimals={false}
            />
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-center gap-2">
            <UsersIcon className="size-4 text-muted-foreground" />
            <h4 className="text-sm font-medium">Top documents</h4>
          </div>
          <TopDocumentList dataroomId={dataroomId} />
        </div>
        <div className="rounded-lg border bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-center gap-2">
            <TimerIcon className="size-4 text-muted-foreground" />
            <h4 className="text-sm font-medium">Most recent activity</h4>
          </div>
          <RecentActivityList dataroomId={dataroomId} />
        </div>
      </div>
    </div>
  );
}

function TopDocumentList({ dataroomId }: { dataroomId: string }) {
  const visits = useMockAnalyticsStore((state) => state.visits);
  const documents = useDocumentsStoreNames();

  const totals = useMemo(() => {
    const byDocument = new Map<string, { views: number; duration: number }>();
    for (const visit of visits) {
      if (visit.dataroomId !== dataroomId || visit.isBot) continue;
      const existing = byDocument.get(visit.documentId) ?? { views: 0, duration: 0 };
      existing.views += 1;
      existing.duration += visit.duration;
      byDocument.set(visit.documentId, existing);
    }
    return [...byDocument.entries()]
      .sort((a, b) => b[1].views - a[1].views)
      .slice(0, 5);
  }, [visits, dataroomId]);

  if (totals.length === 0) {
    return (
      <p className="mt-3 text-sm text-muted-foreground">No document views yet.</p>
    );
  }

  return (
    <ul className="mt-3 space-y-2">
      {totals.map(([documentId, aggregate]) => (
        <li key={documentId} className="flex items-center justify-between text-sm">
          <Link
            href={`/documents/${documentId}`}
            className="truncate text-muted-foreground hover:text-foreground"
          >
            {documents.get(documentId) ?? "Untitled document"}
          </Link>
          <span className="ml-2 shrink-0 font-medium">{aggregate.views} views</span>
        </li>
      ))}
    </ul>
  );
}

function RecentActivityList({ dataroomId }: { dataroomId: string }) {
  const visits = useMockAnalyticsStore((state) => state.visits);

  const recent = useMemo(
    () =>
      visits
        .filter((visit) => visit.dataroomId === dataroomId)
        .sort((a, b) => b.viewedAt.localeCompare(a.viewedAt))
        .slice(0, 5),
    [visits, dataroomId],
  );

  if (recent.length === 0) {
    return (
      <p className="mt-3 text-sm text-muted-foreground">No recent activity.</p>
    );
  }

  return (
    <ul className="mt-3 space-y-2">
      {recent.map((visit) => (
        <li key={visit.id} className="flex items-center justify-between text-sm">
          <span className="truncate text-muted-foreground">
            {visit.viewerEmail ?? "Anonymous visitor"}
          </span>
          <span className="ml-2 shrink-0 text-xs text-muted-foreground">
            {visit.viewedAt.slice(0, 10)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function useDocumentsStoreNames(): Map<string, string> {
  const documents = useDocumentsStore((state) => state.documents);
  return useMemo(
    () => new Map(documents.map((document) => [document.id, document.name])),
    [documents],
  );
}
