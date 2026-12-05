"use client";

/**
 * SHELL-006 — the shared pdf.js viewer foundation (the `PdfDocument`
 * primitives the viewer registry composes). Wraps the react-pdf
 * `Document`/`Page` pair with the vendored worker wiring
 * (`@/lib/pdf-worker`), the text-selection layer, the annotation layer,
 * clamped zoom and page-pager hooks, and loading/error placeholders in the
 * upstream viewer tone. `pdf-default-viewer` (FEAT-0814 registry) keeps its
 * own tracking/away-poster composition on top of the same react-pdf
 * primitives.
 */

import { useCallback, useEffect, useState } from "react";

import { Document, Page, type DocumentProps } from "react-pdf";

import { cn } from "@/lib/utils";

// Importing the module performs the one-time GlobalWorkerOptions assignment.
import "@/lib/pdf-worker";

import LoadingSpinner from "@/components/ui/loading-spinner";

/** Default zoom bounds/steps for the clamped zoom hook. */
const ZOOM_MIN_SCALE = 0.5;
const ZOOM_MAX_SCALE = 3;
const ZOOM_STEP = 0.25;

export interface PdfDocumentProps {
  /** The pdf source (url or binary data) handed to react-pdf. */
  file: DocumentProps["file"];
  className?: string;
  onLoadSuccess?: (pdf: { numPages: number }) => void;
  onLoadError?: (error: Error) => void;
  children?: React.ReactNode;
}

/**
 * The react-pdf `Document` wrapper: binds the vendored worker, forwards the
 * load callbacks and renders the loading/error placeholders in the viewer
 * tone (the upstream `doc.load` ladder renders the same spinner states).
 */
export function PdfDocument({
  file,
  className,
  onLoadSuccess,
  onLoadError,
  children,
}: PdfDocumentProps) {
  return (
    <Document
      file={file}
      onLoadSuccess={onLoadSuccess}
      onLoadError={onLoadError}
      loading={
        <div className="flex h-[60vh] w-full items-center justify-center">
          <LoadingSpinner className="h-6 w-6 text-muted-foreground" />
        </div>
      }
      error={
        <div className="flex h-[60vh] w-full items-center justify-center text-sm text-muted-foreground">
          Failed to load the document.
        </div>
      }
      className={cn("w-full", className)}
    >
      {children}
    </Document>
  );
}

export interface PdfPageProps {
  pageNumber: number;
  /** Render scale (1 = natural size) — pair with the `usePdfZoom` hook. */
  scale?: number;
  /** Fixed render width in px; wins over `scale` when set. */
  width?: number;
  className?: string;
  onRenderSuccess?: () => void;
}

/**
 * The react-pdf `Page` wrapper: text-selection + annotation layers on
 * (the upstream viewer keeps both), spinner placeholder while rendering.
 */
export function PdfPage({
  pageNumber,
  scale,
  width,
  className,
  onRenderSuccess,
}: PdfPageProps) {
  return (
    <Page
      pageNumber={pageNumber}
      scale={scale}
      width={width}
      renderTextLayer
      renderAnnotationLayer
      onRenderSuccess={onRenderSuccess}
      loading={
        <div className="flex h-[80vh] w-full items-center justify-center">
          <LoadingSpinner className="h-6 w-6 text-muted-foreground" />
        </div>
      }
      className={cn("pdf-page", className)}
    />
  );
}

export interface PdfPager {
  pageNumber: number;
  numPages: number;
  goToPage: (page: number) => void;
  goToPrevPage: () => void;
  goToNextPage: () => void;
  canGoPrev: boolean;
  canGoNext: boolean;
}

/** Clamped 1..numPages page-pager state (the upstream pager ladder). */
export function usePdfPager(numPages: number): PdfPager {
  const [pageNumber, setPageNumber] = useState(1);

  // Reset when the document changes size (version swaps re-render at page 1).
  useEffect(() => {
    setPageNumber(1);
  }, [numPages]);

  const goToPage = useCallback(
    (page: number) => {
      setPageNumber(Math.min(Math.max(page, 1), Math.max(numPages, 1)));
    },
    [numPages],
  );

  return {
    pageNumber,
    numPages,
    goToPage,
    goToPrevPage: () => goToPage(pageNumber - 1),
    goToNextPage: () => goToPage(pageNumber + 1),
    canGoPrev: pageNumber > 1,
    canGoNext: pageNumber < numPages,
  };
}

export interface PdfZoom {
  scale: number;
  zoomIn: () => void;
  zoomOut: () => void;
  resetZoom: () => void;
}

/** Clamped zoom state (0.5x–3x in 0.25 steps, reset to natural size). */
export function usePdfZoom(): PdfZoom {
  const [scale, setScale] = useState(1);

  return {
    scale,
    zoomIn: () =>
      setScale((s) => Math.min(Number((s + ZOOM_STEP).toFixed(2)), ZOOM_MAX_SCALE)),
    zoomOut: () =>
      setScale((s) => Math.max(Number((s - ZOOM_STEP).toFixed(2)), ZOOM_MIN_SCALE)),
    resetZoom: () => setScale(1),
  };
}
