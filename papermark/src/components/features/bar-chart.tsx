"use client";

import { useState } from "react";

import { BarChart } from "@tremor/react";

import CustomTooltip from "@/components/features/bar-chart-tooltip";
import {
  type ChartData,
  type ChartSumData,
  type ChartTransformedData,
  type TremorColor,
  getColors,
  timeFormatter,
} from "@/components/features/chart-utils";

/**
 * Upstream `components/charts/bar-chart.tsx` (pin `ed19717`) — the Tremor
 * bar chart behind the document stats page-duration series. Type erasure on
 * the tremor `data`/`onValueChange` params is preserved through typed
 * aliases (upstream used `any`).
 */

const renameDummyDurationKey = (data: ChartData[]): ChartTransformedData[] => {
  return data.reduce((acc, { pageNumber, data }) => {
    const transformedItem: Partial<ChartTransformedData> = { pageNumber };

    data.forEach(({ versionNumber, avg_duration }) => {
      transformedItem[`Example time spent per page`] = avg_duration;
    });

    acc.push(transformedItem as ChartTransformedData);
    return acc;
  }, [] as ChartTransformedData[]);
};

const renameSumDurationKey = (
  data: ChartSumData[],
  versionNumber?: number,
  documentId?: string,
) => {
  return data.map((item) => {
    return {
      ...item,
      "Time spent per page": item.sum_duration,
      sum_duration: undefined,
      versionNumber: versionNumber ?? 1,
      documentId: documentId,
    };
  });
};

// Transform data
const transformData = (data: ChartData[]): ChartTransformedData[] => {
  return data.reduce((acc, { pageNumber, data }) => {
    const transformedItem: Partial<ChartTransformedData> = { pageNumber };

    data.forEach(({ versionNumber, avg_duration }) => {
      transformedItem[`Version ${versionNumber}`] = avg_duration;
    });

    acc.push(transformedItem as ChartTransformedData);
    return acc;
  }, [] as ChartTransformedData[]);
};

const getVersionNumbers = (data: ChartTransformedData[]) => {
  return [
    ...new Set(
      data.flatMap((item) =>
        Object.keys(item).filter((key) => key !== "pageNumber"),
      ),
    ),
  ];
};

export default function BarChartComponent({
  data,
  isSum = false,
  isDummy = false,
  versionNumber,
  documentId,
}: {
  data: ChartData[] | ChartSumData[];
  isSum?: boolean;
  isDummy?: boolean;
  versionNumber?: number;
  documentId?: string;
}) {
  const [, setValue] = useState<unknown>(null);

  if (isSum) {
    const renamedData = renameSumDurationKey(data as ChartSumData[], versionNumber, documentId);

    return (
      <BarChart
        className="mt-6 rounded-tremor-small"
        data={renamedData}
        index="pageNumber"
        categories={["Time spent per page"]}
        colors={["emerald"]}
        valueFormatter={timeFormatter}
        yAxisWidth={50}
        showGridLines={false}
        onValueChange={(v) => setValue(v)}
        customTooltip={isDummy ? undefined : CustomTooltip}
      />
    );
  }

  let renamedData = transformData(data as ChartData[]);
  let versionNumbers = getVersionNumbers(renamedData);
  let colors = getColors(versionNumbers);

  if (isDummy) {
    colors = ["gray-300"];
    renamedData = renameDummyDurationKey(data as ChartData[]);
    versionNumbers = getVersionNumbers(renamedData);
  }

  return (
    <BarChart
      className="mt-6 rounded-tremor-small"
      data={renamedData}
      index="pageNumber"
      categories={versionNumbers}
      colors={colors}
      valueFormatter={timeFormatter}
      yAxisWidth={50}
      showGridLines={false}
      onValueChange={(v) => setValue(v)}
      customTooltip={isDummy ? undefined : CustomTooltip}
    />
  );
}
