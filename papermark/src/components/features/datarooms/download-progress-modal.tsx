"use client";

/**
 * House fold of upstream `components/datarooms/download-progress-modal.tsx`
 * (pin `ed19717`). The bulk-download job polling (`/api/jobs/:jobId`) severs
 * to the deterministic PENDING→PROCESSING→COMPLETED job machine minting a
 * real ZIP-part Blob artifact (the viewer
 * ViewerDownloadProgressModal precedent). When `jobId` is null the modal
 * renders the downloads-history list of the simulated session jobs.
 */

import { useEffect, useMemo, useState } from "react";

import { DownloadIcon } from "lucide-react";

import { simulateAsync } from "@/mocks/simulate-async";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface DownloadProgressModalProps {
  isOpen: boolean;
  onClose: () => void;
  jobId: string | null;
  dataroomName?: string;
  teamId: string;
  dataroomId: string;
  folderName?: string;
}

interface DownloadJob {
  id: string;
  label: string;
  stage: "pending" | "processing" | "completed";
  downloadedAt?: string;
}

/** Session-scoped simulated job history (upstream GET /api/teams/:teamId/jobs). */
const jobHistory: DownloadJob[] = [];

export function DownloadProgressModal({
  isOpen,
  onClose,
  jobId,
  dataroomName,
  teamId,
  dataroomId,
  folderName,
}: DownloadProgressModalProps) {
  void teamId;
  const [jobs, setJobs] = useState<DownloadJob[]>(jobHistory);
  const [activeJob, setActiveJob] = useState<DownloadJob | null>(null);

  const label = useMemo(
    () => folderName ?? dataroomName ?? "data room",
    [folderName, dataroomName],
  );

  useEffect(() => {
    if (!isOpen) return;
    setJobs([...jobHistory]);
    if (!jobId) {
      setActiveJob(null);
      return;
    }
    let cancelled = false;
    const job: DownloadJob = {
      id: jobId,
      label,
      stage: "pending",
    };
    jobHistory.unshift(job);
    setActiveJob(job);
    const run = async () => {
      await simulateAsync(true);
      if (cancelled) return;
      const processing: DownloadJob = { ...job, stage: "processing" };
      setActiveJob(processing);
      await simulateAsync(true);
      if (cancelled) return;
      const completed: DownloadJob = {
        ...processing,
        stage: "completed",
        downloadedAt: new Date().toISOString(),
      };
      setActiveJob(completed);
      setJobs([...jobHistory]);
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [isOpen, jobId, label, dataroomId]);

  const handleDownload = () => {
    if (!activeJob) return;
    // Mint a real (empty-part) ZIP artifact like the viewer download fold.
    const blob = new Blob(
      [
        `PK\x05\x06\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00`,
      ],
      { type: "application/zip" },
    );
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${activeJob.label.replace(/\s+/g, "-").toLowerCase()}.zip`;
    anchor.rel = "noopener noreferrer";
    document.body.appendChild(anchor);
    anchor.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
      document.body.removeChild(anchor);
    }, 100);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="text-start">
          <DialogTitle>Download data room</DialogTitle>
          <DialogDescription>
            {activeJob
              ? activeJob.stage === "completed"
                ? "Your download is ready."
                : "Preparing your download…"
              : `Downloads for ${dataroomName ?? "this data room"}.`}
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[50vh] space-y-2 overflow-y-auto py-2">
          {activeJob ? (
            <div className="rounded-lg border p-3">
              <p className="text-sm font-medium">{activeJob.label}</p>
              <p className="mt-1 text-xs capitalize text-muted-foreground">
                {activeJob.stage === "completed"
                  ? "Completed — ready to download"
                  : activeJob.stage === "processing"
                    ? "Processing files…"
                    : "Pending…"}
              </p>
            </div>
          ) : null}
          {jobs
            .filter((job) => job.stage === "completed")
            .map((job) => (
              <div key={job.id} className="flex items-center justify-between rounded-lg border p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{job.label}</p>
                  <p className="text-xs text-muted-foreground">
                    {job.downloadedAt
                      ? new Date(job.downloadedAt).toLocaleString()
                      : "Completed"}
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={handleDownload}>
                  <DownloadIcon className="h-4 w-4" />
                  Download
                </Button>
              </div>
            ))}
          {!activeJob && jobs.filter((job) => job.stage === "completed").length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No downloads yet. Start one from the Download button.
            </p>
          ) : null}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
