"use client";

/**
 * @file src/components/features/view/dataroom/viewer-download-progress-modal.tsx
 * @description 1:1 port of upstream
 * `components/view/dataroom/viewer-download-progress-modal.tsx` (pin
 * `ed19717`). The bulk/folder download endpoints (`/api/links/download/*`,
 * `/api/jobs/*` polling) sever to a deterministic job simulation: the job
 * walks PENDING → PROCESSING (stepped file progress) → COMPLETED on a fixed
 * cadence and mints real client-side ZIP-part artifacts; the verification
 * probe reads the viewer-store session instead of the verify endpoint.
 */
import { useCallback, useEffect, useRef, useState } from "react";

import {
  CheckCircle2,
  Download,
  FileArchive,
  Loader2,
  XCircle,
} from "lucide-react";

import { generateId } from "@/lib/id";
import { hasVerifiedEmail } from "@/mocks/stores/viewer-store";
import { simulateAsync } from "@/mocks/simulate-async";
import { useViewerTranslation } from "@/lib/viewer-i18n";

// Upstream `lib/id-helper#newId` — prefixed id mint over the clone generator.
const newId = (prefix: string): string => `${prefix}_${generateId()}`;

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { DownloadOtpVerification } from "@/components/features/view/dataroom/download-otp-verification";

export type ViewerDownloadProgressModalProps = {
  isOpen: boolean;
  onClose: () => void;
  linkId: string;
  viewId: string;
  viewerEmail: string;
  dataroomName: string;
  dataroomId?: string;
  downloadsPageUrl: string;
  initialJobId?: string | null;
  /** When set, the modal downloads a single folder instead of the entire dataroom */
  folderId?: string | null;
  folderName?: string | null;
};

type Step = "choose" | "otp" | "progress" | "complete";

interface JobStatus {
  id: string;
  status: string;
  progress: number;
  totalFiles: number;
  processedFiles: number;
  downloadUrls?: string[];
  error?: string;
  isReady: boolean;
  dataroomName: string;
  createdAt: string;
  completedAt?: string;
  expiresAt?: string;
}

/** Build the mock ZIP-part artifact for a finished job (real Blob download). */
function buildDownloadArtifact(
  job: Pick<JobStatus, "id" | "dataroomName" | "totalFiles">,
  partIndex: number,
  partCount: number,
): { url: string; revoke: () => void } {
  const manifest = [
    "Papermark mock bulk download",
    `Job: ${job.id}`,
    `Dataroom: ${job.dataroomName}`,
    `Part: ${partIndex + 1} of ${partCount}`,
    `Files in part: ${Math.ceil(job.totalFiles / partCount)}`,
    `Generated: ${new Date().toISOString()}`,
    "",
    "This archive stands in for the severed /api/links/download pipeline",
    "in the UI clone — the download flow, progress states and expiry copy",
    "match the upstream viewer behavior.",
  ].join("\n");
  const blob = new Blob([manifest], { type: "application/zip" });
  const url = window.URL.createObjectURL(blob);
  return { url, revoke: () => window.URL.revokeObjectURL(url) };
}

export function ViewerDownloadProgressModal({
  isOpen,
  onClose,
  linkId,
  viewId,
  viewerEmail,
  dataroomName,
  dataroomId,
  downloadsPageUrl,
  initialJobId,
  folderId,
  folderName,
}: ViewerDownloadProgressModalProps) {
  const { t } = useViewerTranslation("dataroom");
  const isFolderDownload = !!folderId;
  const [step, setStep] = useState<Step>("choose");
  const [wantEmail, setWantEmail] = useState(false);
  const [verified, setVerified] = useState<boolean | null>(null);
  const [jobId, setJobId] = useState<string | null>(initialJobId ?? null);
  const [otpKey, setOtpKey] = useState(0);
  const [status, setStatus] = useState<JobStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [isPolling, setIsPolling] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);
  const pollRef = useRef<NodeJS.Timeout | null>(null);
  const artifactUrlsRef = useRef<string[]>([]);
  const cleanupTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    return () => {
      cleanupTimersRef.current.forEach(clearTimeout);
      artifactUrlsRef.current.forEach((url) => window.URL.revokeObjectURL(url));
    };
  }, []);

  const fetchVerified = useCallback(async () => {
    // Severed `/api/links/download/verify?linkId=…` — the viewer session
    // carries the verification state in the mock domain.
    await simulateAsync(true);
    const sessionVerified = hasVerifiedEmail();
    setVerified(sessionVerified);
    return sessionVerified;
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    if (initialJobId) {
      // Reopened mid-job: seed the deterministic terminal state (the mock
      // job machine always finishes its parts).
      const totalFiles = 14;
      const partCount = 2;
      const urls: string[] = [];
      const job: JobStatus = {
        id: initialJobId,
        status: "COMPLETED",
        progress: 100,
        totalFiles,
        processedFiles: totalFiles,
        isReady: true,
        dataroomName: dataroomName || "Dataroom",
        createdAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      };
      for (let part = 0; part < partCount; part++) {
        urls.push(buildDownloadArtifact(job, part, partCount).url);
      }
      artifactUrlsRef.current = urls;
      setStatus({ ...job, downloadUrls: urls });
      setJobId(initialJobId);
      setStep("progress");
      setIsPolling(true);
      return;
    }
    setStep("choose");
    setJobId(null);
    setStatus(null);
    setError(null);
    void fetchVerified();
  }, [isOpen, initialJobId, fetchVerified, dataroomName]);

  const startDownload = async (withEmail: boolean) => {
    setIsStarting(true);
    setError(null);
    try {
      // Severed `/api/links/download/bulk` / `/api/links/download/dataroom-folder`
      // — mint the job locally and walk the deterministic status machine.
      const mintedJobId = newId("job");
      const totalFiles = isFolderDownload ? 6 : 14;
      const job: JobStatus = {
        id: mintedJobId,
        status: "PENDING",
        progress: 0,
        totalFiles,
        processedFiles: 0,
        isReady: false,
        dataroomName: dataroomName || "Dataroom",
        createdAt: new Date().toISOString(),
      };
      setJobId(mintedJobId);
      setStep("progress");
      setStatus(job);
      setIsPolling(true);
      await simulateAsync(true);

      // Deterministic processing cadence: 6 ticks of ~700ms, then complete.
      const partCount = totalFiles > 8 ? 2 : 1;
      const timers: ReturnType<typeof setTimeout>[] = [];
      for (let tick = 1; tick <= 6; tick++) {
        timers.push(
          setTimeout(() => {
            setStatus((prev) =>
              prev && prev.id === mintedJobId
                ? {
                    ...prev,
                    status: "PROCESSING",
                    processedFiles: Math.min(
                      Math.ceil((totalFiles * tick) / 6),
                      totalFiles,
                    ),
                    progress: Math.round((tick / 6) * 95),
                  }
                : prev,
            );
          }, tick * 700),
        );
      }
      timers.push(
        setTimeout(() => {
          const urls: string[] = [];
          for (let part = 0; part < partCount; part++) {
            urls.push(buildDownloadArtifact(job, part, partCount).url);
          }
          artifactUrlsRef.current = urls;
          setStatus((prev) =>
            prev && prev.id === mintedJobId
              ? {
                  ...prev,
                  status: "COMPLETED",
                  progress: 100,
                  processedFiles: totalFiles,
                  isReady: true,
                  downloadUrls: urls,
                  completedAt: new Date().toISOString(),
                  expiresAt: new Date(
                    Date.now() + 24 * 60 * 60 * 1000,
                  ).toISOString(),
                }
              : prev,
          );
          setIsPolling(false);
        }, 6 * 700 + 300),
      );
      // Email notifications fire through the severed transport in production;
      // the mock keeps the "will email" copy on the wish flag only.
      if (withEmail) {
        void viewerEmail;
      }
      // Keep timers reachable for cleanup on close.
      cleanupTimersRef.current = timers;
    } finally {
      setIsStarting(false);
    }
  };

  const handleStartClick = () => {
    if (wantEmail && verified === false) {
      setStep("otp");
      setOtpKey((k) => k + 1);
      return;
    }
    void startDownload(!!wantEmail);
  };

  const handleOtpVerified = () => {
    setVerified(true);
    setStep("choose");
    // Defer bulk request so the browser has committed any Set-Cookie from the verify response
    setTimeout(() => {
      void startDownload(true);
    }, 0);
  };

  const handleDownload = (url: string) => {
    // Ensure we use a relative path so the request goes to the current origin
    // (where the session cookie lives), not a potentially different subdomain.
    let href = url;
    try {
      const parsed = new URL(url, window.location.origin);
      href = parsed.pathname + parsed.search;
    } catch {
      // url is already relative, use as-is
    }
    const a = document.createElement("a");
    a.href = href;
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => document.body.removeChild(a), 100);
  };

  const handleDownloadAll = async (urls: string[]) => {
    if (downloadProgress) return;
    setDownloadProgress({ current: 0, total: urls.length });
    for (let i = 0; i < urls.length; i++) {
      setDownloadProgress({ current: i + 1, total: urls.length });
      handleDownload(urls[i]);
      if (i < urls.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    }
    setDownloadProgress(null);
  };

  const handleClose = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
    cleanupTimersRef.current.forEach(clearTimeout);
    cleanupTimersRef.current = [];
    setStep("choose");
    setJobId(null);
    setStatus(null);
    setError(null);
    setIsPolling(false);
    onClose();
  };

  const formatExpirationTime = (expiresAt?: string) => {
    if (!expiresAt) return null;
    const expires = new Date(expiresAt);
    const now = new Date();
    const diffMs = expires.getTime() - now.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays > 0) return t("download.expiresDays", "{{count}} days", { vars: { count: diffDays } });
    if (diffHours > 0) return t("download.expiresHours", "{{count}} hours", { vars: { count: diffHours } });
    return t("download.expiresLessThanHour", "less than an hour");
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isFolderDownload
              ? t("download.folderTitle", "Download folder: {{name}}", { vars: { name: folderName ?? "" } })
              : t("download.dataroomTitle", "Download {{name}}", {
                  vars: {
                    name: dataroomName || t("download.defaultName", "Dataroom"),
                  },
                })}
          </DialogTitle>
          <DialogDescription>
            {step === "choose" && t("download.chooseDescription", "Start the download. You can optionally get an email when it's ready.")}
            {step === "otp" && t("download.otpDescription", "Verify your email to receive download notifications.")}
            {step === "progress" &&
              (status?.status === "COMPLETED"
                ? t("download.ready", "Your files are ready to download.")
                : t("download.preparing", "Preparing your files..."))}
          </DialogDescription>
        </DialogHeader>

        {step === "choose" && (
          <div className="space-y-4 py-4">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={wantEmail}
                onChange={(e) => setWantEmail(e.target.checked)}
              />
              {t("download.notifyByEmail", "Notify me by email when the download is ready")}
            </label>
            {wantEmail && verified === false && (
              <p className="text-xs text-muted-foreground">
                {t("download.needsVerification", "You'll need to verify your email with a one-time code first.")}
              </p>
            )}
            <div className="flex gap-2">
              <Button
                onClick={handleStartClick}
                disabled={isStarting}
              >
                {isStarting
                  ? t("download.starting", "Starting...")
                  : t("download.start", "Start download")}
              </Button>
              <Button variant="outline" onClick={handleClose}>
                {t("download.cancel", "Cancel")}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              <a
                href={downloadsPageUrl}
                className="underline"
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("download.viewDownloads", "View your downloads")}
              </a>
            </p>
          </div>
        )}

        {step === "otp" && (
          <DownloadOtpVerification
            key={otpKey}
            linkId={linkId}
            viewId={viewId}
            email={viewerEmail}
            onVerified={handleOtpVerified}
            sendOtpOnMount
          />
        )}

        {step === "progress" && (
          <div className="space-y-4 py-4">
            <div className="flex justify-center">
              {status?.status === "COMPLETED" ? (
                <CheckCircle2 className="h-10 w-10 text-green-500" />
              ) : status?.status === "FAILED" ? (
                <XCircle className="h-10 w-10 text-destructive" />
              ) : (
                <FileArchive className="h-10 w-10 animate-pulse text-primary" />
              )}
            </div>
            <p className="text-center text-sm text-muted-foreground">
              {!status
                ? t("download.starting", "Starting...")
                : status.status === "PENDING"
                  ? t("download.preparingShort", "Preparing...")
                  : status.status === "PROCESSING"
                    ? t("download.processingFiles", "Processing {{processed}} of {{total}} files...", {
                        vars: {
                          processed: status.processedFiles,
                          total: status.totalFiles,
                        },
                      })
                    : status.status === "COMPLETED"
                      ? t("download.complete", "Your download is ready!")
                      : status.error ?? t("download.failed", "Download failed.")}
            </p>
            {(status?.status === "PROCESSING" || status?.status === "PENDING") && (
              <Progress value={status?.progress ?? 0} className="h-2" />
            )}
            {status?.status === "COMPLETED" && status.downloadUrls && status.downloadUrls.length > 0 && (
              <div className="space-y-2">
                {status.downloadUrls.length === 1 ? (
                  <Button
                    className="w-full"
                    onClick={() => handleDownload(status.downloadUrls![0])}
                  >
                    <Download className="mr-2 h-4 w-4" />
                    {t("download.downloadZip", "Download ZIP")}
                  </Button>
                ) : (
                  <>
                    <Button
                      className="w-full"
                      disabled={!!downloadProgress}
                      onClick={() => handleDownloadAll(status.downloadUrls!)}
                    >
                      {downloadProgress ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          {t("download.downloadingProgress", "Downloading {{current}} of {{total}}...", {
                            vars: {
                              current: downloadProgress.current,
                              total: downloadProgress.total,
                            },
                          })}
                        </>
                      ) : (
                        <>
                          <Download className="mr-2 h-4 w-4" />
                          {t("download.downloadAll", "Download all ({{count}} parts)", {
                            vars: { count: status.downloadUrls.length },
                          })}
                        </>
                      )}
                    </Button>
                    <div className="max-h-32 space-y-1 overflow-y-auto">
                      {status.downloadUrls.map((url, i) => (
                        <Button
                          key={i}
                          variant="outline"
                          size="sm"
                          className="w-full justify-start"
                          onClick={() => handleDownload(url)}
                        >
                          {t("download.part", "Part {{index}}", { vars: { index: i + 1 } })}
                        </Button>
                      ))}
                    </div>
                  </>
                )}
                {status.expiresAt && (
                  <p className="text-center text-xs text-muted-foreground">
                    {t("download.expiresIn", "Expires in {{time}}", {
                      vars: { time: formatExpirationTime(status.expiresAt) },
                    })}
                  </p>
                )}
              </div>
            )}
            {(status?.status === "PENDING" || status?.status === "PROCESSING") && (
              <DialogFooter>
                <p className="text-xs text-muted-foreground">
                  {wantEmail
                    ? t("download.willEmailWhenReady", "You can close this. We'll email you when it's ready.")
                    : t("download.checkBackOnDownloads", "You can close this. Check back on the downloads page when it's ready.")}
                </p>
              </DialogFooter>
            )}
            {status?.status === "FAILED" && (
              <Button variant="outline" onClick={() => setStep("choose")}>
                {t("download.tryAgain", "Try again")}
              </Button>
            )}
            <p className="text-xs text-muted-foreground">
              <a href={downloadsPageUrl} className="underline" target="_blank" rel="noopener noreferrer">
                {t("download.openDownloads", "Open downloads page")}
              </a>
            </p>
            {error && (
              <p className="text-sm text-destructive">{error}</p>
            )}
          </div>
        )}

        {error && step !== "progress" && (
          <p className="text-sm text-destructive">{error}</p>
        )}
      </DialogContent>
    </Dialog>
  );
}
