"use client";

import { Skeleton } from "@/components/ui/skeleton";
import StatsElement from "@/components/features/stats-element";

/**
 * Upstream `components/documents/stats-card.tsx` (pin `ed19717`) adapted to
 * the mock analytics kernel: `AggregatedStats` carries seconds and 0..1
 * completion, converted at the boundary into the upstream display shape
 * (`total_duration` ms + percent completion).
 */

/**
 * The snapshot shape the document stats surface consumes — the clone's
 * equivalent of the upstream SWR-backed stats hook data type, with the mock
 * kernel's seconds-based duration converted to the upstream millisecond
 * display basis and the completion rate to a 0..100 percentage.
 */
export interface DocumentStatsSnapshot {
  stats: {
    totalViews: number;
    /** 0..100 percentage (upstream display basis). */
    avgCompletionRate: number;
    /** Milliseconds (upstream display basis; kernel stores seconds). */
    totalDurationMs: number | null;
    /** Visit rows behind the stats (drives the empty state). */
    views: unknown[];
    /** Per-page average durations in milliseconds (chart input). */
    duration: { data: { pageNumber: string; avg_duration: number }[] };
  } | null;
  loading: boolean;
  /** The mock layer never fails; kept for upstream return-shape parity. */
  error: null;
}

export default function StatsCard({
  statsData,
}: {
  statsData: DocumentStatsSnapshot;
}) {
  const { stats, loading } = statsData;

  if (loading) {
    return (
      <div className="grid grid-cols-3 gap-1.5 border-foreground/5 sm:gap-2 lg:gap-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            className="rounded-lg border border-foreground/5 px-2 py-2 sm:px-6 sm:py-6 lg:px-8"
            key={i}
          >
            <Skeleton className="h-3 w-[85%] rounded-sm sm:h-6 sm:w-[80%]" />
            <Skeleton className="mt-2 h-6 w-8 rounded-sm sm:mt-4 sm:h-8 sm:w-9" />
          </div>
        ))}
      </div>
    );
  }

  const statistics = [
    {
      name: "Number of views",
      shortName: "Views",
      value: stats?.totalViews.toString() ?? "0",
      active: true,
    },
    {
      name: "Average view completion",
      shortName: "Avg. completion",
      value: `${stats?.avgCompletionRate ?? 0}%`,
      active: true,
    },
    {
      name: "Total average view duration",
      shortName: "Duration",
      value:
        stats?.totalDurationMs == null
          ? "46"
          : stats?.totalDurationMs < 60000
            ? `${Math.round(stats?.totalDurationMs / 1000)}`
            : `${Math.floor(stats?.totalDurationMs / 60000)}:${
                Math.round((stats?.totalDurationMs % 60000) / 1000) < 10
                  ? `0${Math.round((stats?.totalDurationMs % 60000) / 1000)}`
                  : Math.round((stats?.totalDurationMs % 60000) / 1000)
              }`,
      unit: (stats?.totalDurationMs ?? 0) < 60000 ? "seconds" : "minutes",
      active: stats?.totalDurationMs ? true : false,
    },
  ];

  return stats && stats.views.length > 0 ? (
    <div className="grid grid-cols-3 gap-1.5 border-foreground/5 sm:gap-2 lg:gap-3">
      {statistics.map((stat, statIdx) => (
        <StatsElement key={statIdx} stat={stat} statIdx={statIdx} />
      ))}
    </div>
  ) : null;
}
