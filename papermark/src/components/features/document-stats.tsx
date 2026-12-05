"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { useMemo, useState } from "react";

import { useStats } from "@/mocks/hooks/use-mock-analytics";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import StatsCard from "@/components/features/stats-card";
import type { DocumentStatsSnapshot } from "@/components/features/stats-card";
import StatsChart from "@/components/features/stats-chart";

/**
 * Upstream `components/documents/stats.tsx` (`StatsComponent`, pin
 * `ed19717`) with `useStats` severed to the mock analytics kernel. The
 * kernel's seconds-based averages stay unconverted here — `StatsChart`
 * scales them to the chart's millisecond formatter at its boundary.
 */

export const StatsComponent = ({
  documentId,
  numPages,
  dataroomId,
}: {
  documentId: string;
  numPages: number;
  /**
   * When set, the stats are scoped to this data room's visits only (used on the
   * dataroom-scoped document page).
   */
  dataroomId?: string;
}) => {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  const initialExclude = searchParams?.get("excludeInternal") === "true";
  const [excludeTeamMembers, setExcludeTeamMembers] =
    useState<boolean>(initialExclude);

  const { stats, loading } = useStats(documentId);
  // Dataroom scoping (PAGE-1004): when the page passes a dataroomId, only the
  // visits recorded against that data room feed the snapshot and the
  // aggregates recompute over the filtered stream (the upstream
  // dataroom-scoped stats endpoint contract).
  const scopedStats = useMemo(() => {
    if (!dataroomId || !stats) return stats;
    const views = stats.views.filter((visit) => visit.dataroomId === dataroomId);
    const totalDuration = views.reduce((sum, visit) => sum + visit.duration, 0);
    const avgCompletionRate =
      views.length > 0
        ? views.reduce((sum, visit) => sum + visit.completionRate, 0) / views.length
        : 0;
    return {
      ...stats,
      views,
      totalViews: views.length,
      totalDuration,
      avgCompletionRate,
    };
  }, [stats, dataroomId]);

  const statsData = useMemo<DocumentStatsSnapshot>(() => {
    const scoped = excludeTeamMembers
      ? scopedStats
        ? {
            ...scopedStats,
            views: scopedStats.views.filter((visit) => !visit.internal),
          }
        : null
      : scopedStats;
    return {
      stats: scoped
        ? {
            totalViews: scoped.totalViews,
            avgCompletionRate: Math.round(scoped.avgCompletionRate * 100),
            totalDurationMs: scoped.totalDuration * 1000,
            views: scoped.views,
            duration: scoped.duration,
          }
        : null,
      loading,
      error: null,
    };
  }, [scopedStats, loading, excludeTeamMembers]);

  const onToggle = (checked: boolean) => {
    setExcludeTeamMembers(checked);
    const params = new URLSearchParams(searchParams?.toString());
    params.set("excludeInternal", checked.toString());
    // Update the query on the current route. Keep the pathname explicit so this
    // works both on /documents/[id] and the dataroom-scoped document page where
    // the route's last segment is not the document id.
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <>
      <div className="flex items-center justify-end space-x-2">
        <Switch
          disabled={loading}
          id="toggle-stats"
          checked={excludeTeamMembers}
          onCheckedChange={onToggle}
        />
        <Label
          htmlFor="toggle-stats"
          className={excludeTeamMembers ? "" : "text-muted-foreground"}
        >
          Exclude internal views
        </Label>
      </div>

      {/* Stats Chart */}
      <StatsChart
        documentId={documentId}
        totalPagesMax={numPages}
        statsData={statsData}
      />

      {/* Stats Card */}
      <StatsCard statsData={statsData} />
    </>
  );
};
