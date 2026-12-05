"use client";

import { useEffect, useState } from "react";

import { ChevronLeftIcon, ChevronRightIcon, XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { cn } from "@/lib/utils";
import { useDocumentsStore } from "@/mocks/stores/documents-store";
import { simulateAsync } from "@/mocks/simulate-async";
import type { DocumentVersion } from "@/mocks/schemas";

/**
 * Upstream `components/documents/document-preview-modal.tsx` +
 * `preview-viewers/preview-viewer.tsx` + `preview-pages-viewer.tsx` (pin
 * `ed19717`) folded: the verbatim dialog chrome (99vh dark surface, floating
 * close button, loading state) over a page-panel viewer driven by the
 * documents store's version metadata. The upstream viewer streams
 * S3-hosted page images / react-pdf canvases — SHELL-006 (PDF
 * infrastructure) lands that foundation; until then each page renders as a
 * numbered placeholder panel with the same prev/next chrome.
 */

interface DocumentPreviewModalProps {
  documentId: string;
  isOpen: boolean;
  onClose: () => void;
  initialPage?: number;
}

export function DocumentPreviewModal({
  documentId,
  isOpen,
  onClose,
  initialPage,
}: DocumentPreviewModalProps) {
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState<DocumentVersion | null>(null);

  // Sever note: upstream `useDocumentPreview(documentId, isOpen)` fetched the
  // preview payload; the clone resolves the store's primary version with the
  // standard ~300ms latency so the loading state is exercised.
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setLoading(true);
    setVersion(null);
    void simulateAsync(() => {
      const store = useDocumentsStore.getState();
      const versions = store.versions
        .filter((candidate) => candidate.documentId === documentId)
        .sort((a, b) => b.versionNumber - a.versionNumber);
      return versions[0] ?? null;
    }).then((resolved) => {
      if (!cancelled) {
        setVersion(resolved);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, documentId]);

  const handleClose = () => {
    onClose();
  };

  const handleContentClick = (e: React.MouseEvent) => {
    // Prevent clicks from propagating to underlying elements
    e.stopPropagation();
  };

  const numPages = version?.numPages ?? 0;
  const hasPages = version !== null && version.numPages !== null && version.numPages > 0;

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent
        className="h-[99vh] w-[90%] rounded-lg bg-gray-900 p-0 data-[state=open]:slide-in-from-bottom-0 md:w-[80vw] md:max-w-[80vw]"
        onClick={handleContentClick}
        isPreviewDialog
      >
        {/* Header with close button */}
        <div className="absolute right-4 top-4 z-50">
          <Button
            variant="ghost"
            size="icon"
            onClick={handleClose}
            className="h-8 w-8 rounded-full bg-black/20 text-white hover:bg-black/40"
          >
            <XIcon className="h-4 w-4" />
          </Button>
        </div>

        {/* Loading state */}
        {loading && (
          <div className="flex h-full w-full items-center justify-center">
            <div className="text-center">
              <LoadingSpinner className="mx-auto h-8 w-8 text-white" />
              <p className="mt-2 text-sm text-gray-400">Loading preview...</p>
            </div>
          </div>
        )}

        {/* Document preview */}
        {version !== null && !loading && hasPages && (
          <PreviewPagesPanel
            documentId={documentId}
            documentName={version.file ?? "document"}
            numPages={numPages}
            isVertical={version.isVertical}
            initialPage={initialPage}
          />
        )}

        {/* Unsupported types */}
        {version !== null && !loading && !hasPages && (
          <div className="flex h-full w-full items-center justify-center">
            <div className="text-center">
              <p className="text-gray-400">
                Preview not available for this document type
              </p>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/**
 * Page-panel viewer (SHELL-006 will replace the placeholder panels with the
 * vendored pdf.js / image pipeline; chrome preserved).
 */
function PreviewPagesPanel({
  documentId,
  documentName,
  numPages,
  isVertical,
  initialPage,
}: {
  documentId: string;
  documentName: string;
  numPages: number;
  isVertical: boolean;
  initialPage?: number;
}) {
  const [currentPage, setCurrentPage] = useState(() =>
    Math.min(Math.max(initialPage ?? 1, 1), numPages || 1),
  );
  void documentId;
  void documentName;

  const goPrevious = () => setCurrentPage((page) => Math.max(1, page - 1));
  const goNext = () => setCurrentPage((page) => Math.min(numPages, page + 1));

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center gap-4 overflow-auto bg-gray-900 p-8">
      <div
        className={cn(
          "flex items-center justify-center rounded-lg bg-white shadow-lg",
          isVertical ? "h-[80%] w-[45%]" : "h-[60%] w-[80%]",
        )}
      >
        <div className="flex flex-col items-center justify-center gap-2 text-center">
          <p className="text-4xl font-semibold text-gray-300">{currentPage}</p>
          <p className="text-sm text-muted-foreground">
            Page {currentPage} of {numPages}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-x-3">
        <Button
          variant="outline"
          size="icon"
          onClick={goPrevious}
          disabled={currentPage <= 1}
          className="h-9 w-9 rounded-full border-gray-600 bg-gray-800 text-white hover:bg-gray-700"
        >
          <ChevronLeftIcon className="h-5 w-5" />
          <span className="sr-only">Previous page</span>
        </Button>
        <span className="text-sm text-gray-400">
          {currentPage} / {numPages}
        </span>
        <Button
          variant="outline"
          size="icon"
          onClick={goNext}
          disabled={currentPage >= numPages}
          className="h-9 w-9 rounded-full border-gray-600 bg-gray-800 text-white hover:bg-gray-700"
        >
          <ChevronRightIcon className="h-5 w-5" />
          <span className="sr-only">Next page</span>
        </Button>
      </div>
    </div>
  );
}
