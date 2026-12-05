"use client";

import { getColorForVersion, timeFormatter } from "@/components/features/chart-utils";

/**
 * Upstream `components/charts/bar-chart-tooltip.tsx` (pin `ed19717`) with the
 * page-thumbnail preview severed: `useDocumentThumbnail` is a server-image
 * hook with no mock equivalent, so the tooltip renders the verbatim tremor
 * chrome without the `<img>` (the null-thumbnail branch upstream already
 * renders). The dynamic `bg-${color}-500` class is preserved verbatim — the
 * Tailwind JIT cannot see interpolated classes, so the dot renders unstyled
 * exactly as it does upstream (pitfall-104 known upstream defect).
 */

interface TooltipPayloadItem {
  dataKey?: string | number;
  value?: number;
  payload?: {
    pageNumber?: string | number;
    documentId?: string;
    versionNumber?: number;
  };
}

const CustomTooltip = (props: { payload?: unknown; active?: boolean }) => {
  const { active } = props;
  const items: TooltipPayloadItem[] = Array.isArray(props.payload)
    ? (props.payload as TooltipPayloadItem[])
    : [];
  const pageNumber =
    items.length > 0 ? parseInt(String(items[0].payload?.pageNumber ?? "0")) : 0;

  const versionNumber =
    items.length > 0 && !isNaN(Number(items[0].payload?.versionNumber ?? 1))
      ? Number(items[0].payload?.versionNumber ?? 1)
      : 1;
  void versionNumber; // consumed once thumbnails land with SHELL-006

  if (!active || items.length === 0) return null;

  return (
    <>
      <div className="w-52 rounded-md border border-tremor-border bg-tremor-background text-sm leading-6 dark:border-dark-tremor-border dark:bg-dark-tremor-background">
        <div className="rounded-t-md border-b border-tremor-border bg-tremor-background px-2.5 py-2 dark:border-dark-tremor-border dark:bg-dark-tremor-background">
          <p className="font-medium text-tremor-content dark:text-dark-tremor-content">
            Page {pageNumber}
          </p>
        </div>
        {items.map((item, idx) => (
          <div
            className="flex w-full items-center justify-between space-x-4 px-2.5 py-2"
            key={idx}
          >
            <div className="text-overflow-ellipsis flex items-center space-x-2 overflow-hidden whitespace-nowrap">
              <span
                className={`bg-${getColorForVersion(String(item.dataKey ?? ""))}-500 h-2.5 w-2.5 flex-shrink-0 rounded-full`}
                aria-hidden="true"
              ></span>
              <p className="text-overflow-ellipsis overflow-hidden whitespace-nowrap text-tremor-content dark:text-dark-tremor-content">
                {item.dataKey}
              </p>
            </div>
            <p className="font-medium text-tremor-content-emphasis dark:text-dark-tremor-content-emphasis">
              {timeFormatter(Number(item.value ?? 0))}
            </p>
          </div>
        ))}
      </div>
    </>
  );
};

export default CustomTooltip;
