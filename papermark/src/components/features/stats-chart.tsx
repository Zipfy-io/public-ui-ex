"use client";

import BarChartComponent from "@/components/features/bar-chart";
import StatsChartDummy from "@/components/features/stats-chart-dummy";
import StatsChartSkeleton from "@/components/features/stats-chart-skeleton";
import type { DocumentStatsSnapshot } from "@/components/features/stats-card";
import { buildPageDurationSeries } from "@/components/features/chart-utils";
import type { PageDurationRow } from "@/components/features/chart-utils";

/**
 * Upstream `components/documents/stats-chart.tsx` (pin `ed19717`). The mock
 * kernel's per-page averages are seconds; the chart's `timeFormatter` expects
 * milliseconds, so rows are scaled ×1000 at this boundary.
 */

export default function StatsChart({
  documentId,
  statsData,
  totalPagesMax = 0,
}: {
  documentId: string;
  statsData: DocumentStatsSnapshot;
  totalPagesMax?: number;
}) {
  const { stats, loading } = statsData;

  if (loading) {
    return <StatsChartSkeleton className="my-8" />;
  }

  if (!stats || stats.views.length === 0) {
    return <StatsChartDummy totalPagesMax={totalPagesMax} />;
  }

  const durationRows: PageDurationRow[] = (stats.duration?.data ?? []).map(
    (datum) => ({
      versionNumber: 1,
      pageNumber: datum.pageNumber,
      // mock kernel keeps seconds; the chart formats milliseconds
      avg_duration: datum.avg_duration * 1000,
    }),
  );

  return (
    <div className="overflow-x-auto rounded-bl-lg border-b border-l pb-0.5 pl-0.5 md:pb-1 md:pl-1">
      <BarChartComponent
        documentId={documentId}
        data={buildPageDurationSeries(durationRows, totalPagesMax)}
      />
    </div>
  );
}
