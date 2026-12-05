"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useCurrentUser } from "@/mocks/hooks/use-mock-session";
import { useMockAnalyticsStore, buildVisitsCsv } from "@/mocks/stores/analytics-store";
import { simulateAsync } from "@/mocks/simulate-async";
import type { Document } from "@/mocks/schemas";

/**
 * Sever note (pin `ed19717`): upstream drives this modal against four API
 * routes (list/start export jobs, poll status, email delivery) backed by a
 * job store and an email worker. The clone runs the same modal lifecycle
 * against a deterministic in-component job engine: listing resolves the
 * (empty) history, starting a job walks `PROCESSING → COMPLETED` through
 * `simulateAsync`, and the finished job downloads the mock CSV built from
 * the analytics store's in-range visits for the document. Email delivery is
 * severed to its upstream success toast.
 */

interface ExportStatus {
  status: string;
  progress?: string;
  exportId?: string;
  startTime?: number;
}

/** Shape of the upstream persisted export job (list rows + download action). */
interface ExportJob {
  id: string;
  status: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
  createdAt: string;
  resourceName: string;
  error?: string;
}

interface ExportVisitsModalProps {
  document: Document;
  teamId: string;
  onClose: () => void;
}

export function ExportVisitsModal({
  document,
  teamId,
  onClose,
}: ExportVisitsModalProps) {
  const currentUser = useCurrentUser();
  const visits = useMockAnalyticsStore((state) => state.visits);
  const [exportStatus, setExportStatus] = useState<ExportStatus | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [viewCount, setViewCount] = useState<number | null>(null);
  const [existingExports, setExistingExports] = useState<ExportJob[]>([]);
  const [showNewExport, setShowNewExport] = useState(false);
  const [loading, setLoading] = useState(true);
  const pollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exportStartedRef = useRef<boolean>(false);

  const documentVisits = visits.filter((visit) => visit.documentId === document.id);

  // Cleanup timers on component unmount
  useEffect(() => {
    return () => {
      if (pollTimeoutRef.current) {
        clearTimeout(pollTimeoutRef.current);
      }
    };
  }, []);

  // Fetch existing exports when modal opens
  useEffect(() => {
    const fetchExistingExports = async () => {
      setLoading(true);
      setShowModal(true);

      // Mock listing: the deterministic engine keeps no persisted job history,
      // so every modal opens with an empty recent-exports list.
      const exports = await simulateAsync<ExportJob[]>([]);
      setExistingExports(exports);
      setLoading(false);
    };

    void fetchExistingExports();
  }, [teamId, document.id]);

  const startNewExport = useCallback(async () => {
    // Prevent double triggering
    if (exportStartedRef.current) {
      return;
    }
    exportStartedRef.current = true;
    setShowNewExport(true);

    // View count preview for the export body copy
    setViewCount(documentVisits.length);

    const exportId = `export_mock_${document.id}_${Date.now()}`;
    setExportStatus({
      status: "PROCESSING",
      exportId,
      progress: "Preparing export...",
      startTime: Date.now(),
    });

    // Deterministic one-tick job: PROCESSING (~1.2s) → COMPLETED + download.
    pollTimeoutRef.current = setTimeout(async () => {
      setExportStatus((prev) =>
        prev
          ? {
              ...prev,
              status: "COMPLETED",
              progress: "Export ready",
            }
          : prev,
      );

      const csv = buildVisitsCsv(documentVisits);
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      const link = window.document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.setAttribute(
        "download",
        `${document.name}_visits_${new Date().toISOString().split("T")[0]}.csv`,
      );
      link.rel = "noopener noreferrer";
      link.style.display = "none";
      window.document.body.appendChild(link);
      link.click();
      window.document.body.removeChild(link);
      URL.revokeObjectURL(link.href);

      handleClose();
      toast.success("Export successfully downloaded");
    }, 1200);
    // documentVisits is a stable derived slice of the analytics store; the
    // export is started at most once per modal lifetime (latch above).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [document.id, document.name, teamId, documentVisits]);

  // Send export via email
  const sendExportEmail = async () => {
    if (!exportStatus?.exportId || !currentUser.email) return;

    // Email delivery is severed — the upstream flow surfaces the same toast
    // on success, so the mock resolves identically.
    await simulateAsync(true);
    toast.success("Export will be sent to your email when ready");
    handleClose();
  };

  // Cancel export
  const cancelExport = async () => {
    if (!exportStatus?.exportId) return;

    if (pollTimeoutRef.current) {
      clearTimeout(pollTimeoutRef.current);
      pollTimeoutRef.current = null;
    }
    await simulateAsync(true);
    toast.success("Export cancelled successfully");
    handleClose();
  };

  // Handle close - cleanup and call parent onClose
  const handleClose = () => {
    if (pollTimeoutRef.current) {
      clearTimeout(pollTimeoutRef.current);
      pollTimeoutRef.current = null;
    }
    setShowModal(false);
    setExportStatus(null);
    setShowNewExport(false);
    setExistingExports([]); // Reset existing exports
    setViewCount(null); // Reset view count
    setLoading(true); // Reset loading state
    exportStartedRef.current = false; // Reset for potential reuse
    onClose();
  };

  // Don't render anything if not visible and no modal to show
  if (!showModal) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="mx-4 w-full max-w-md rounded-lg bg-white p-6 dark:bg-gray-800">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold">Export Views</h3>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <svg
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary"></div>
          </div>
        ) : showNewExport ? (
          // Show export progress
          <div className="space-y-4">
            <div className="flex items-center space-x-2">
              <div className="h-4 w-4 animate-spin rounded-full border-b-2 border-muted-foreground"></div>
              <span className="text-sm text-gray-600">
                {exportStatus?.progress || "Processing export..."}
              </span>
            </div>

            {viewCount !== null && (
              <div className="text-sm text-gray-600">
                Found {viewCount} view{viewCount !== 1 ? "s" : ""} to export
              </div>
            )}

            {viewCount !== null && viewCount > 10 && currentUser.email && (
              <div className="rounded-md bg-gray-50 p-3 text-sm dark:bg-gray-900">
                <p className="mb-2 font-medium text-muted-foreground">
                  Large export detected ({viewCount} views)
                </p>
                <p className="mb-3 text-muted-foreground">
                  This export may take several minutes. We recommend getting it
                  emailed to you when ready.
                </p>
                <button
                  onClick={sendExportEmail}
                  className="w-full rounded-md bg-primary px-4 py-2 text-primary-foreground transition-colors hover:bg-primary/80"
                >
                  Email to {currentUser.email}
                </button>
              </div>
            )}

            {(!viewCount || viewCount <= 10) && (
              <div className="text-sm text-gray-500">
                Your export will be ready shortly...
              </div>
            )}

            {/* Cancel button - only show if export is in progress */}
            {exportStatus?.exportId && exportStatus.status === "PROCESSING" && (
              <div className="flex gap-2 px-3">
                <Button
                  onClick={cancelExport}
                  variant="outline"
                  size="sm"
                  className="flex-1 rounded-md border border-red-300 bg-white px-4 py-2 text-sm text-red-600 transition-colors hover:bg-red-50 dark:border-red-600 dark:bg-gray-900 dark:text-red-400 dark:hover:bg-red-950"
                >
                  Cancel Export
                </Button>
              </div>
            )}
          </div>
        ) : (
          // Show existing exports and new export option
          <div className="space-y-4">
            <div className="text-sm text-gray-600">
              Exports for: {document.name}
            </div>

            {existingExports.length > 0 ? (
              <div className="space-y-3">
                <h4 className="text-sm font-medium text-gray-900 dark:text-gray-100">
                  Recent Exports
                </h4>
                <div className="max-h-48 space-y-2 overflow-y-auto">
                  {existingExports.map((exportJob) => (
                    <div
                      key={exportJob.id}
                      className="flex items-center justify-between rounded-md border border-gray-200 p-3 dark:border-gray-700"
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${getStatusColor(exportJob.status)}`}
                          >
                            {exportJob.status}
                          </span>
                          <span className="text-xs text-gray-500">
                            {formatDate(exportJob.createdAt)}
                          </span>
                        </div>
                        {exportJob.error && (
                          <p className="mt-1 text-xs text-red-600">
                            {exportJob.error}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-center text-sm text-gray-500">
                No previous exports found
              </div>
            )}

            <div className="border-t border-gray-200 pt-4 dark:border-gray-700">
              <button
                onClick={startNewExport}
                className="w-full rounded-md bg-primary px-4 py-2 text-primary-foreground transition-colors hover:bg-primary/80"
              >
                Start New Export
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Format date for display
function formatDate(dateString: string) {
  return new Date(dateString).toLocaleString();
}

// Get status badge color
function getStatusColor(status: string) {
  switch (status) {
    case "COMPLETED":
      return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300";
    case "PROCESSING":
      return "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300";
    case "PENDING":
      return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300";
    case "FAILED":
      return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300";
    default:
      return "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300";
  }
}
