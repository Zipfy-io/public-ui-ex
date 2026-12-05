/**
 * @file src/components/features/view/viewer/notion-page.tsx
 * @description Mock-notion fold of upstream
 * `components/view/viewer/notion-page.tsx` (pin `ed19717`) — blueprint
 * deviation #2 ("`notion-page` renders mock static notion content"): the
 * `react-notion-x` renderer, `notion-types` recordMap and the notion lib
 * helpers sever, while the viewer chrome stays verbatim — Nav with the
 * notion-breadcrumb portal slot, `?pageid=` sub-page navigation (nuqs kept),
 * adaptive notion surface, tracking wiring, ScreenProtector /
 * ConfidentialViewOverlay / AwayPoster.
 */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { useQueryState } from "nuqs";
import { Slash } from "lucide-react";

import { ConfidentialViewOverlay } from "@/components/features/view/confidential-view-overlay";

import { useSafePageViewTracker } from "@/lib/tracking/safe-page-view-tracker";
import { getTrackingOptions } from "@/lib/tracking/tracking-config";
import type { NotionTheme } from "@/lib/types";
import { cn } from "@/lib/utils";
import { createAdaptiveSurfacePalette } from "@/lib/utils/create-adaptive-surface-palette";

import {
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Portal } from "@/components/ui/portal";

import { ScreenProtector } from "../../view/ScreenProtection";
import Nav, { type TNavData } from "../../view/nav";
import { AwayPoster } from "./away-poster";

import "@/styles/custom-notion-styles.css";

/**
 * Deterministic mock notion page tree standing in for the severed
 * `recordMap` — a title page with two sub-pages, styled after Notion's
 * document surface.
 */
interface MockNotionSubPage {
  id: string;
  title: string;
  paragraphs: string[];
}

const MOCK_NOTION_SUB_PAGES: MockNotionSubPage[] = [
  {
    id: "mock-notion-traction",
    title: "Traction & Metrics",
    paragraphs: [
      "Monthly recurring revenue has grown 4.2x over the trailing twelve months, driven primarily by mid-market expansions.",
      "Net revenue retention sits at 128%, with the top cohort (Series A/B customers) retaining at 141%.",
      "Payback period on new sales is 11 months, down from 14 months a year ago.",
    ],
  },
  {
    id: "mock-notion-roadmap",
    title: "Product Roadmap",
    paragraphs: [
      "Q1: Ship the collaborative workspace beta to the design-partner cohort.",
      "Q2: General availability of the enterprise permissions model.",
      "Q3: International expansion — first localized workspaces in DE and JP.",
    ],
  },
];

const MOCK_NOTION_PAGE_TITLE = "Notion Import";

export const NotionPage = ({
  recordMap,
  versionNumber,
  theme,
  screenshotProtectionEnabled,
  confidentialViewEnabled,
  textSelectionEnabled,
  navData,
}: {
  /** The severed upstream `ExtendedRecordMap` — kept in the signature for shape parity; always null in the clone. */
  recordMap: unknown;
  versionNumber: number;
  theme?: NotionTheme | null;
  screenshotProtectionEnabled: boolean;
  confidentialViewEnabled?: boolean;
  textSelectionEnabled: boolean;
  navData: TNavData;
}) => {
  void recordMap;
  const { isPreview, linkId, documentId, viewId, brand } = navData;
  const navPalette = createAdaptiveSurfacePalette(brand?.brandColor);
  const [pageNumber, setPageNumber] = useState<number>(1); // start on first page
  const [subPageId, setSubPageId] = useQueryState("pageid", {
    history: "push",
    scroll: true,
  });
  const [isWindowFocused, setIsWindowFocused] = useState(true);

  const activeSubPage =
    MOCK_NOTION_SUB_PAGES.find((page) => page.id === subPageId) ?? null;

  const notionContainerRef = useRef<HTMLDivElement>(null);

  const startTimeRef = useRef(Date.now());
  const pageNumberRef = useRef<number>(pageNumber);
  const visibilityRef = useRef<boolean>(true);
  const trackingOptions = getTrackingOptions();
  const {
    trackPageViewSafely,
    resetTrackingState,
    startIntervalTracking,
    stopIntervalTracking,
    getActiveDuration,
    isInactive,
    updateActivity,
  } = useSafePageViewTracker({
    ...trackingOptions,
    externalStartTimeRef: startTimeRef,
  });

  // Start interval tracking when component mounts
  useEffect(() => {
    const trackingData = {
      linkId: linkId,
      documentId: documentId,
      viewId: viewId,
      pageNumber: pageNumberRef.current,
      versionNumber: versionNumber,
      isPreview: isPreview,
      dataroomId: navData?.dataroomId || undefined,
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
    isPreview,
    startIntervalTracking,
    stopIntervalTracking,
  ]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      const trackingData = {
        linkId: linkId,
        documentId: documentId,
        viewId: viewId,
        pageNumber: pageNumberRef.current,
        versionNumber: versionNumber,
        isPreview: isPreview,
        dataroomId: navData?.dataroomId || undefined,
      };

      if (document.visibilityState === "visible") {
        visibilityRef.current = true;
        startTimeRef.current = Date.now();
        resetTrackingState();
        startIntervalTracking(trackingData);
      } else {
        visibilityRef.current = false;
        stopIntervalTracking();
        trackPageViewSafely(
          { ...trackingData, duration: getActiveDuration() },
          true,
        );
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [
    linkId,
    documentId,
    viewId,
    versionNumber,
    navData?.dataroomId,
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
      trackPageViewSafely(
        {
          linkId,
          documentId,
          viewId,
          duration: getActiveDuration(),
          pageNumber: pageNumberRef.current,
          versionNumber,
          dataroomId: navData?.dataroomId || undefined,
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
    linkId,
    documentId,
    viewId,
    versionNumber,
    navData?.dataroomId,
    isPreview,
    trackPageViewSafely,
    stopIntervalTracking,
    getActiveDuration,
  ]);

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

  /** Sub-page navigation mirrors the upstream `?pageid=` push semantics. */
  const openSubPage = useCallback(
    (id: string) => {
      void setSubPageId(id);
      setPageNumber((prev) => prev + 1);
    },
    [setSubPageId],
  );

  const notionBackground =
    theme === "dark" ? "rgb(25, 25, 25)" : theme === "light" ? "#ffffff" : undefined;

  return (
    <>
      <Nav type="notion" navData={navData} />
      {/* notion breadcrumb rides the nav's portal slot */}
      <Portal containerId="view-breadcrump-portal">
        <BreadcrumbItem>
          {activeSubPage ? (
            <>
              <BreadcrumbSeparator>
                <Slash />
              </BreadcrumbSeparator>
              <BreadcrumbLink
                className="cursor-pointer underline underline-offset-4 hover:font-medium"
                onClick={() => void setSubPageId(null)}
                style={{ color: navPalette.textColor }}
              >
                {MOCK_NOTION_PAGE_TITLE}
              </BreadcrumbLink>
              <BreadcrumbSeparator>
                <Slash />
              </BreadcrumbSeparator>
              <BreadcrumbPage
                className="font-medium"
                style={{ color: navPalette.textColor }}
              >
                {activeSubPage.title}
              </BreadcrumbPage>
            </>
          ) : (
            <>
              <BreadcrumbSeparator>
                <Slash />
              </BreadcrumbSeparator>
              <BreadcrumbPage
                className="font-medium"
                style={{ color: navPalette.textColor }}
              >
                {MOCK_NOTION_PAGE_TITLE}
              </BreadcrumbPage>
            </>
          )}
        </BreadcrumbItem>
      </Portal>
      <div
        ref={notionContainerRef}
        className={cn(
          "notion-app light-mode h-[calc(100dvh-64px)] overflow-y-auto",
          !isWindowFocused &&
            screenshotProtectionEnabled &&
            "blur-xl transition-all duration-300",
          !textSelectionEnabled && "select-none",
        )}
        style={{ backgroundColor: notionBackground }}
      >
        <div className="mx-auto w-full max-w-3xl px-6 pb-24 pt-14">
          <h1 className="text-4xl font-bold tracking-tight text-gray-950 dark:text-white">
            {activeSubPage ? activeSubPage.title : MOCK_NOTION_PAGE_TITLE}
          </h1>

          <div className="mt-8 space-y-4">
            {(activeSubPage
              ? activeSubPage.paragraphs
              : [
                  "This document was imported from Notion. Its content renders statically in the UI clone — the live Notion API bridge is severed by design.",
                  "Use the sub-pages below to navigate the imported sections; the ?pageid= URL parameter carries deep links exactly like the upstream viewer.",
                ]
            ).map((paragraph, index) => (
              <p
                key={index}
                className="text-base leading-7 text-gray-700 dark:text-gray-300"
              >
                {paragraph}
              </p>
            ))}
          </div>

          {!activeSubPage ? (
            <div className="mt-10 space-y-3">
              <p className="text-sm font-medium uppercase tracking-wide text-gray-400">
                Sub-pages
              </p>
              {MOCK_NOTION_SUB_PAGES.map((page) => (
                <button
                  key={page.id}
                  onClick={() => openSubPage(page.id)}
                  className="flex w-full items-center justify-between rounded-md border border-gray-200 bg-white px-4 py-3 text-left text-sm font-medium text-gray-800 transition-colors hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800"
                >
                  {page.title}
                  <Slash className="h-3 w-3 rotate-90 text-gray-400" />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {screenshotProtectionEnabled ? <ScreenProtector /> : null}
        {confidentialViewEnabled ? <ConfidentialViewOverlay /> : null}
        <AwayPoster
          isVisible={isInactive}
          inactivityThreshold={trackingOptions.inactivityThreshold || 20000}
          onDismiss={updateActivity}
        />
      </div>
    </>
  );
};

export default NotionPage;
