/**
 * @file src/components/features/view/viewer/excel-viewer.tsx
 * @description Port of upstream `components/view/viewer/excel-viewer.tsx`
 * (pin `ed19717`). The CDN-loaded Handsontable spreadsheet engine severs to a
 * hand-rolled read-only sheet grid (the blueprint deviation: "excel viewers
 * render mock static sheets") with the same chrome — sheet-tab strip, frozen
 * row/column headers, verbatim sizing/selection guards and tracking wiring.
 */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { ConfidentialViewOverlay } from "@/components/features/view/confidential-view-overlay";

import { useSafePageViewTracker } from "@/lib/tracking/safe-page-view-tracker";
import { getTrackingOptions } from "@/lib/tracking/tracking-config";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";

import { ScreenProtector } from "../ScreenProtection";
import Nav, { type TNavData } from "../nav";
import { AwayPoster } from "./away-poster";

// Define the type for the JSON data
type RowData = Record<string, unknown>;
type SheetData = {
  sheetName: string;
  columnData: string[];
  rowData: RowData[];
};

export default function ExcelViewer({
  versionNumber,
  sheetData,
  screenshotProtectionEnabled,
  confidentialViewEnabled,
  navData,
}: {
  versionNumber: number;
  sheetData: SheetData[];
  screenshotProtectionEnabled: boolean;
  confidentialViewEnabled?: boolean;
  navData: TNavData;
}) {
  const [availableWidth, setAvailableWidth] = useState<number>(200);
  const [availableHeight, setAvailableHeight] = useState<number>(200);
  const [selectedSheetIndex, setSelectedSheetIndex] = useState<number>(0);

  const [isWindowFocused, setIsWindowFocused] = useState(true);

  const { linkId, documentId, viewId, isPreview, dataroomId } = navData;

  const startTimeRef = useRef(Date.now());
  const visibilityRef = useRef<boolean>(true);

  const {
    trackPageViewSafely,
    resetTrackingState,
    startIntervalTracking,
    stopIntervalTracking,
    getActiveDuration,
    isInactive,
    updateActivity,
  } = useSafePageViewTracker({
    ...getTrackingOptions(),
    externalStartTimeRef: startTimeRef,
  });

  const containerRef = useRef<HTMLDivElement>(null);

  const calculateSize = () => {
    if (containerRef.current) {
      const offset = containerRef.current.getBoundingClientRect();
      setAvailableWidth(Math.max(offset.width, 200));
      setAvailableHeight(Math.max(offset.height - 50, 200));
    }
  };

  useEffect(() => {
    const handleResize = () => {
      calculateSize();
    };

    window.addEventListener("resize", handleResize);
    calculateSize();

    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Add this effect near your other useEffect hooks
  useEffect(() => {
    if (!screenshotProtectionEnabled) return;

    const handleFocus = () => setIsWindowFocused(true);
    const handleBlur = () => setIsWindowFocused(false);

    window.addEventListener("focus", handleFocus);
    window.addEventListener("blur", handleBlur);

    return () => {
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("blur", handleBlur);
    };
  }, [screenshotProtectionEnabled]);

  // Start interval tracking when component mounts
  useEffect(() => {
    const trackingData = {
      linkId,
      documentId,
      viewId,
      pageNumber: selectedSheetIndex + 1,
      versionNumber,
      dataroomId,
      isPreview,
    };

    startIntervalTracking(trackingData);

    return () => {
      stopIntervalTracking();
    };
  }, [
    linkId,
    documentId,
    viewId,
    versionNumber,
    dataroomId,
    isPreview,
    startIntervalTracking,
    stopIntervalTracking,
  ]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        visibilityRef.current = true;
        resetTrackingState();

        // Restart interval tracking
        const trackingData = {
          linkId,
          documentId,
          viewId,
          pageNumber: selectedSheetIndex + 1,
          versionNumber,
          dataroomId,
          isPreview,
        };
        startIntervalTracking(trackingData);
      } else {
        visibilityRef.current = false;
        stopIntervalTracking();

        // Track final duration using activity-aware calculation
        const duration = getActiveDuration();
        trackPageViewSafely(
          {
            linkId,
            documentId,
            viewId,
            duration,
            pageNumber: selectedSheetIndex + 1,
            versionNumber,
            dataroomId,
            isPreview,
          },
          true,
        );
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [
    selectedSheetIndex,
    linkId,
    documentId,
    viewId,
    versionNumber,
    dataroomId,
    isPreview,
    trackPageViewSafely,
    resetTrackingState,
    startIntervalTracking,
    stopIntervalTracking,
    getActiveDuration,
  ]);

  useEffect(() => {
    const handleBeforeUnload = () => {
      stopIntervalTracking();
      const duration = getActiveDuration();
      trackPageViewSafely(
        {
          linkId,
          documentId,
          viewId,
          duration,
          pageNumber: selectedSheetIndex + 1,
          versionNumber,
          dataroomId,
          isPreview,
        },
        true,
      );
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [
    selectedSheetIndex,
    linkId,
    documentId,
    viewId,
    versionNumber,
    dataroomId,
    isPreview,
    trackPageViewSafely,
    stopIntervalTracking,
    getActiveDuration,
  ]);

  const activeSheet = sheetData[selectedSheetIndex];

  // Read-only sheet grid model (the Handsontable sever): header row from
  // `columnData`, data rows in `rowData` order, cell values stringified the
  // way the spreadsheet engine rendered them.
  const gridRows = useMemo(() => {
    if (!activeSheet) return [];
    return activeSheet.rowData.map((row) =>
      activeSheet.columnData.map((column) => {
        const value = row[column];
        return value === null || value === undefined ? "" : String(value);
      }),
    );
  }, [activeSheet]);

  return (
    <>
      <Nav type="sheet" navData={navData} />
      <div
        style={{ height: "calc(100dvh - 64px)" }}
        className={cn(
          "mx-2 flex h-dvh flex-col sm:mx-6 lg:mx-8",
          !isWindowFocused &&
            screenshotProtectionEnabled &&
            "blur-xl transition-all duration-300",
        )}
        ref={containerRef}
      >
        <div
          className="overflow-auto bg-white"
          style={{ height: availableHeight, width: availableWidth }}
        >
          <table className="border-collapse text-xs">
            <thead>
              <tr>
                <th className="sticky left-0 top-0 z-20 w-10 border border-gray-300 bg-[#f0f0f0] px-1 font-normal text-gray-500" />
                {activeSheet?.columnData.map((column) => (
                  <th
                    key={column}
                    className="sticky top-0 z-10 min-w-[100px] border border-gray-300 bg-[#f0f0f0] px-2 py-1 text-left font-medium text-gray-800"
                  >
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {gridRows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  <td className="sticky left-0 z-10 border border-gray-300 bg-[#f0f0f0] px-1 text-center font-normal text-gray-500">
                    {rowIndex + 1}
                  </td>
                  {row.map((cell, cellIndex) => (
                    <td
                      key={cellIndex}
                      className="min-w-[100px] border border-gray-300 px-2 py-1 text-gray-800"
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex max-w-fit divide-x divide-gray-200 overflow-x-scroll whitespace-nowrap rounded-b-sm bg-[#f0f0f0] px-1">
          {sheetData.map((sheet, index) => (
            <div className="px-1" key={sheet.sheetName}>
              <Button
                onClick={() => setSelectedSheetIndex(index)}
                className={cn(
                  "mb-1 rounded-none rounded-b-sm bg-[#f0f0f0] font-normal text-gray-950 hover:bg-gray-50",
                  index === selectedSheetIndex &&
                    "bg-white font-medium text-black ring-1 ring-gray-500 hover:bg-white",
                )}
              >
                {sheet.sheetName}
              </Button>
            </div>
          ))}
        </div>
        {screenshotProtectionEnabled ? <ScreenProtector /> : null}
        {confidentialViewEnabled ? <ConfidentialViewOverlay /> : null}
        <AwayPoster
          isVisible={isInactive}
          inactivityThreshold={
            getTrackingOptions().inactivityThreshold || 20000
          }
          onDismiss={updateActivity}
        />
      </div>
    </>
  );
}
