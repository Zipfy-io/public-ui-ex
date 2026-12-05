"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { format } from "date-fns";

import type { DashboardTimeRange } from "@/components/features/time-range-select";

/**
 * Sever note (pin `ed19717`): upstream renders this chart with `recharts`
 * (`<ResponsiveContainer><BarChart/></ResponsiveContainer>`). The recharts
 * package is not part of the clone's dependency set, so the identical slot
 * bucketing / tick selection / bar-size rules run through a hand-rolled
 * SVG bar chart with the same geometry (margins `top:10 right:30 left:0
 * bottom:0`, bar fill `rgb(16 185 129)`, grid `strokeDasharray="3 3"`) and
 * the verbatim upstream tooltip markup.
 */

interface ChartSlot {
  date: Date;
  name: string;
  views: number;
}

interface DashboardViewsChartProps {
  timeRange: DashboardTimeRange;
  data?: { date: string; views: number }[];
  startDate?: Date;
  endDate?: Date;
}

const CHART_HEIGHT = 300;
const MARGIN = { top: 10, right: 30, left: 0, bottom: 20 };

/** Measures the container width so the SVG bars stay responsive. */
function useContainerWidth(): { ref: React.RefObject<HTMLDivElement | null>; width: number } {
  const ref = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) setWidth(entry.contentRect.width);
    });
    observer.observe(element);
    setWidth(element.clientWidth);
    return () => observer.disconnect();
  }, []);

  return { ref, width };
}

export default function DashboardViewsChart({
  timeRange,
  data = [],
  startDate,
  endDate,
}: DashboardViewsChartProps) {
  const totalDays =
    startDate && endDate
      ? Math.ceil(
          (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24),
        )
      : 0;
  // Format the data for display
  const formattedData = useMemo<ChartSlot[]>(() => {
    // Generate all possible time slots
    const now = new Date();
    const slots: { date: Date; views: number }[] = [];
    if (timeRange === "custom" && startDate && endDate) {
      if (totalDays > 365) {
        // More than a year: Group by months
        let current = new Date(
          startDate.getFullYear(),
          startDate.getMonth(),
          1,
        );

        while (current <= endDate) {
          slots.push({ date: new Date(current), views: 0 });
          current.setMonth(current.getMonth() + 1);
        }
      } else if (totalDays > 30) {
        // More than a month but less than a year: Group by weeks
        for (let i = 0; i <= totalDays; i += 7) {
          const date = new Date(startDate);
          date.setDate(date.getDate() + i);
          date.setHours(0, 0, 0, 0);
          slots.push({ date, views: 0 });
        }
      } else {
        // Less than a month: Show daily data
        for (let i = 0; i <= totalDays; i++) {
          const date = new Date(startDate);
          date.setDate(date.getDate() + i);
          date.setHours(0, 0, 0, 0);
          slots.push({ date, views: 0 });
        }
      }
    } else if (timeRange === "24h") {
      // Generate 24 hourly slots
      for (let i = 23; i >= 0; i--) {
        const date = new Date(now);
        date.setHours(date.getHours() - i);
        date.setMinutes(0, 0, 0); // Reset minutes, seconds, milliseconds
        slots.push({ date, views: 0 });
      }
    } else {
      // Generate daily slots for 7d or 30d
      const days = timeRange === "7d" ? 7 : 30;
      for (let i = days - 1; i >= 0; i--) {
        const date = new Date(now);
        date.setDate(date.getDate() - i);
        date.setHours(0, 0, 0, 0); // Reset hours, minutes, seconds, milliseconds
        slots.push({ date, views: 0 });
      }
    }

    // Fill in actual data points
    if (data) {
      data.forEach((point) => {
        const pointDate = new Date(point.date);

        let slotIndex = -1;

        if (timeRange === "24h") {
          slotIndex = slots.findIndex(
            (slot) => slot.date.getHours() === pointDate.getHours(),
          );
        } else if (timeRange === "custom") {
          if (totalDays > 365) {
            // If range is more than a year, match by month
            slotIndex = slots.findIndex(
              (slot) =>
                slot.date.getFullYear() === pointDate.getFullYear() &&
                slot.date.getMonth() === pointDate.getMonth(),
            );
          } else if (totalDays > 30) {
            // If range is more than a month but less than a year, match by week
            slotIndex = slots.findIndex(
              (slot) =>
                pointDate >= slot.date &&
                pointDate <
                  new Date(slot.date.getTime() + 7 * 24 * 60 * 60 * 1000), // Within the week
            );
          } else {
            // If range is less than a month, match by exact day
            slotIndex = slots.findIndex(
              (slot) => slot.date.toDateString() === pointDate.toDateString(),
            );
          }
        } else {
          // Default case: match by exact day for '7d' and '30d'
          slotIndex = slots.findIndex(
            (slot) => slot.date.toDateString() === pointDate.toDateString(),
          );
        }

        if (slotIndex !== -1) {
          slots[slotIndex].views += point.views;
        }
      });
    }

    // Format for display
    return slots.map((slot) => ({
      date: slot.date,
      name: format(
        slot.date,
        timeRange === "24h"
          ? "h:mm aa"
          : totalDays > 365
            ? "MMM yyyy"
            : totalDays > 30
              ? "MMM d"
              : "EEE, MMM d",
      ),
      views: slot.views,
    }));
  }, [data, timeRange, startDate, endDate, totalDays]);

  // Calculate tick values based on time range
  const ticks = useMemo(() => {
    if (!formattedData.length) return [];

    if (timeRange === "24h") {
      // Show current hour and every 5th hour working backwards
      const tickIndices = [];
      for (let i = formattedData.length - 1; i >= 0; i -= 5) {
        tickIndices.unshift(i);
      }
      return tickIndices.map((i) => formattedData[i].name);
    } else if (timeRange === "7d") {
      // Show all days
      return formattedData.map((d) => d.name);
    } else if (timeRange === "30d") {
      // Show current day and every 5th day working backwards
      const tickIndices = [];
      for (let i = formattedData.length - 1; i >= 0; i -= 5) {
        tickIndices.unshift(i);
      }
      return tickIndices.map((i) => formattedData[i].name);
    } else if (timeRange === "custom") {
      if (totalDays > 365) {
        // Show every 2rd month
        return formattedData.filter((_, i) => i % 2 === 0).map((d) => d.name);
      }

      if (totalDays > 30) {
        // Show every 2nd week
        return formattedData.filter((_, i) => i % 2 === 0).map((d) => d.name);
      }
      return formattedData.map((d) => d.name);
    }
    return formattedData.map((d) => d.name);
  }, [timeRange, formattedData, totalDays]);

  const barSize = useMemo(() => {
    if (timeRange === "24h") return 14;
    if (timeRange === "7d") return 32;
    if (timeRange === "30d") return 16;

    if (startDate && endDate) {
      if (totalDays > 365) return 32;
      if (totalDays > 30) return 22;
    }

    return 16;
  }, [timeRange, startDate, endDate, totalDays]);

  const { ref, width } = useContainerWidth();
  const [activeSlot, setActiveSlot] = useState<ChartSlot | null>(null);

  const plotWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
  const plotHeight = CHART_HEIGHT - MARGIN.top - MARGIN.bottom;
  const maxValue = formattedData.reduce((max, slot) => Math.max(max, slot.views), 0);
  const yTicks = useMemo(() => {
    if (maxValue <= 0) return [0, 1];
    const step = Math.max(1, Math.ceil(maxValue / 4));
    const top = Math.ceil(maxValue / step) * step;
    const values: number[] = [];
    for (let value = 0; value <= top; value += step) values.push(value);
    return values;
  }, [maxValue]);
  const yScaleTop = yTicks[yTicks.length - 1] ?? 1;

  return (
    <div ref={ref} className="h-[300px] w-full">
      {width > 0 && (
        <div className="relative h-[300px] w-full">
          <svg width="100%" height={CHART_HEIGHT} role="img">
            {/* Horizontal grid lines (recharts CartesianGrid vertical={false}) */}
            {yTicks.map((tick) => {
              const y = MARGIN.top + plotHeight - (tick / yScaleTop) * plotHeight;
              return (
                <line
                  key={`grid-${tick}`}
                  x1={MARGIN.left}
                  x2={MARGIN.left + plotWidth}
                  y1={y}
                  y2={y}
                  stroke="#e5e7eb"
                  strokeDasharray="3 3"
                />
              );
            })}
            {/* Y axis labels (recharts YAxis: stroke #888888, fontSize 12, no tick/axis lines) */}
            {yTicks.map((tick) => {
              const y = MARGIN.top + plotHeight - (tick / yScaleTop) * plotHeight;
              return (
                <text
                  key={`y-${tick}`}
                  x={MARGIN.left + plotWidth + 6}
                  y={y + 4}
                  fill="#888888"
                  fontSize={12}
                  textAnchor="start"
                >
                  {tick}
                </text>
              );
            })}
            {/* X axis labels (recharts XAxis ticks, interval="preserveStartEnd") */}
            {ticks.map((tickName) => {
              const slotIndex = formattedData.findIndex((slot) => slot.name === tickName);
              if (slotIndex === -1) return null;
              const slotCenter =
                MARGIN.left +
                (slotIndex + 0.5) * (plotWidth / Math.max(1, formattedData.length));
              return (
                <text
                  key={`x-${tickName}`}
                  x={slotCenter}
                  y={CHART_HEIGHT - MARGIN.bottom + 16}
                  fill="#888888"
                  fontSize={12}
                  textAnchor="middle"
                >
                  {tickName}
                </text>
              );
            })}
            {/* Bars (recharts Bar: fill/stroke rgb(16 185 129), strokeWidth 1, radius 0) */}
            {formattedData.map((slot, index) => {
              const barHeight =
                yScaleTop <= 0 ? 0 : (slot.views / yScaleTop) * plotHeight;
              const x =
                MARGIN.left +
                index * (plotWidth / Math.max(1, formattedData.length)) +
                (plotWidth / Math.max(1, formattedData.length) - barSize) / 2;
              const y = MARGIN.top + plotHeight - barHeight;
              return (
                <rect
                  key={`${slot.name}-${index}`}
                  x={x}
                  y={y}
                  width={barSize}
                  height={Math.max(0, barHeight)}
                  fill="rgb(16 185 129)"
                  stroke="rgb(16 185 129)"
                  strokeWidth={1}
                  onMouseEnter={() => setActiveSlot(slot)}
                  onMouseLeave={() => setActiveSlot(null)}
                />
              );
            })}
          </svg>
          {/* Verbatim upstream tooltip markup */}
          {activeSlot !== null && (
            <div className="pointer-events-none absolute left-1/2 top-4 z-10 -translate-x-1/2">
              <div className="rounded-lg border bg-background p-2 shadow-sm">
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex flex-col">
                    <span className="text-[0.70rem] uppercase text-muted-foreground">
                      Time
                    </span>
                    <span className="font-bold text-muted-foreground">
                      {format(
                        activeSlot.date,
                        timeRange === "24h"
                          ? "h:mm aa"
                          : totalDays > 365
                            ? "MMM yyyy"
                            : totalDays > 30
                              ? "'Week of' MMM d"
                              : "MMM d, yyyy",
                      )}
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[0.70rem] uppercase text-muted-foreground">
                      Views
                    </span>
                    <span className="font-bold">{activeSlot.views}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
