"use client";

import { useCallback, useState, type ReactNode } from "react";
import {
  AlertTriangleIcon,
  CrownIcon,
  DownloadIcon,
  Loader2Icon,
  MailIcon,
  RefreshCwIcon,
  SnowflakeIcon,
} from "lucide-react";
import { toast } from "sonner";

import { usePlanFlags } from "@/lib/hooks/use-plan-flags";
import { useCurrentUser } from "@/mocks/hooks/use-mock-session";
import { MOCK_OTP_CODE } from "@/mocks/stores/viewer-store";
import { useDataroomsStore } from "@/mocks/stores/datarooms-store";
import { simulateAsync } from "@/mocks/simulate-async";

import { UpgradePlanModal } from "@/components/features/upgrade-plan-modal";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { Modal } from "@/components/ui/modal";
import { Progress } from "@/components/ui/progress";
import { TimestampTooltip } from "@/components/ui/timestamp-tooltip";
import { formatDateTime } from "@/lib/utils/date-helpers";

/**
 * 1:1 port of upstream `ee/features/dataroom-freeze/components/freeze-settings.tsx`
 * (pin `ed19717`) with the freeze pipeline severed to deterministic mocks:
 * the emailed OTP → the shared mock OTP code (`123456`, MOCK-007 norm), the
 * trigger.dev archive job → a module-local progress simulation that resolves
 * to a client-generated archive manifest, and the plan gate →
 * `usePlanFlags` + the controlled `UpgradePlanModal` fold. The frozen state
 * renders the archive download + SHA-256 integrity card verbatim.
 */

const CONFIRMATION_TEXT = "confirm freeze dataroom";

/** Deterministic freeze-archive manifest (the trigger.dev job sever). */
const MOCK_ARCHIVE_HASH =
  "9f2c01a7b4d8e6f3c5a1b8d7e2f4c6a9b3d5e7f1a2c4b6d8e0f2a4c6b8d0e2f4";

interface FreezeSettingsProps {
  dataroomId: string;
  dataroomName: string;
  isFrozen: boolean;
  frozenAt: string | Date | null;
  frozenByUser: { name: string | null; email: string | null } | null;
  freezeArchiveUrl: string | null;
  freezeArchiveHash: string | null;
}

type DialogStep = "confirm-text" | "otp-sent" | "freezing";

export default function FreezeSettings({
  dataroomId,
  dataroomName,
  isFrozen,
  frozenAt,
  frozenByUser,
  freezeArchiveUrl,
  freezeArchiveHash,
}: FreezeSettingsProps) {
  const { isDataroomsPlus } = usePlanFlags();
  const currentUser = useCurrentUser();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [step, setStep] = useState<DialogStep>("confirm-text");
  const [confirmText, setConfirmText] = useState("");
  const [otpValue, setOtpValue] = useState("");
  const [isSendingToken, setIsSendingToken] = useState(false);
  const [isFreezing, setIsFreezing] = useState(false);
  const [publicAccessToken, setPublicAccessToken] = useState<string>();

  const [isDownloading, setIsDownloading] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);

  // The severed `useFreezeProgress` job: a module-local archive simulation.
  const [isArchiveGenerating, setIsArchiveGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [archiveReady, setArchiveReady] = useState(false);
  const [archiveFailed, setArchiveFailed] = useState(false);

  const hasArchive = Boolean(freezeArchiveUrl) || archiveReady;
  const showRecovery = archiveFailed && !hasArchive;

  const resetDialog = useCallback(() => {
    setDialogOpen(false);
    setConfirmText("");
    setOtpValue("");
    setStep("confirm-text");
  }, []);

  const simulateArchiveGeneration = useCallback(async () => {
    setIsArchiveGenerating(true);
    setArchiveFailed(false);
    setProgress(0);
    for (const next of [15, 38, 61, 84, 100]) {
      await new Promise((resolve) => setTimeout(resolve, 450));
      setProgress(next);
    }
    setIsArchiveGenerating(false);
    setArchiveReady(true);
  }, []);

  const handleRetryArchive = useCallback(async () => {
    setIsRetrying(true);
    try {
      await simulateArchiveGeneration();
      const token = `fat_${MOCK_ARCHIVE_HASH.slice(0, 12)}`;
      setPublicAccessToken(token);
    } catch {
      setArchiveFailed(true);
    } finally {
      setIsRetrying(false);
    }
  }, [simulateArchiveGeneration]);

  const isConfirmTextValid = confirmText === CONFIRMATION_TEXT;

  const handleSendToken = useCallback(async () => {
    setIsSendingToken(true);
    try {
      // The upstream email OTP send severs to the shared mock OTP code.
      await simulateAsync(true);
      setStep("otp-sent");
    } catch {
      toast.error("Failed to send verification code");
    } finally {
      setIsSendingToken(false);
    }
  }, []);

  const handleFreeze = useCallback(async () => {
    if (otpValue !== MOCK_OTP_CODE) {
      toast.error("Invalid verification code");
      return;
    }
    setIsFreezing(true);
    setStep("freezing");
    try {
      const ok = await useDataroomsStore.getState().freezeDataroom(dataroomId);
      if (!ok) throw new Error("freeze failed");
      const token = `fat_${MOCK_ARCHIVE_HASH.slice(0, 12)}`;
      setPublicAccessToken(token);
      void simulateArchiveGeneration();
      toast.success("Dataroom frozen");
      resetDialog();
    } catch {
      setStep("otp-sent");
      toast.error("Failed to freeze dataroom");
    } finally {
      setIsFreezing(false);
    }
  }, [otpValue, dataroomId, resetDialog, simulateArchiveGeneration]);

  const handleDownloadArchive = useCallback(async () => {
    setIsDownloading(true);
    try {
      // The archive endpoint severs to a client-generated manifest download.
      const manifest = [
        "Papermark Freeze Archive",
        `dataroom: ${dataroomName} (${dataroomId})`,
        `access token: ${publicAccessToken ?? "n/a"}`,
        "",
        "contents:",
        "  documents.zip",
        "  audit-log.csv",
        "  qa-pairs.csv",
        "  MANIFEST.sha256",
        "",
        `sha256: ${freezeArchiveHash ?? MOCK_ARCHIVE_HASH}`,
      ].join("\n");
      const blob = new Blob([manifest], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "freeze-archive-manifest.txt";
      anchor.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Failed to download archive");
    } finally {
      setIsDownloading(false);
    }
  }, [dataroomId, dataroomName, publicAccessToken, freezeArchiveHash]);

  const progressText = isArchiveGenerating
    ? "Generating freeze archive..."
    : null;

  if (isFrozen) {
    return (
      <Card className="border-destructive/50 bg-transparent">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <SnowflakeIcon className="h-5 w-5 text-destructive" />
            Data Room Frozen
          </CardTitle>
          <CardDescription>
            This data room was frozen{" "}
            {frozenAt ? (
              <>
                on{" "}
                <TimestampTooltip timestamp={frozenAt}>
                  <span className="font-medium text-foreground">
                    {formatDateTime(new Date(frozenAt), {
                      timeZone: "UTC",
                      timeZoneName: "short",
                    })}
                  </span>
                </TimestampTooltip>
                {frozenByUser?.name || frozenByUser?.email
                  ? ` by ${frozenByUser.name || frozenByUser.email}`
                  : ""}
              </>
            ) : null}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isArchiveGenerating && !showRecovery && (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                {progressText || "Generating freeze archive..."}
              </p>
              <Progress value={progress} />
            </div>
          )}

          {showRecovery && (
            <div className="space-y-3 rounded-md border border-destructive/50 bg-destructive/10 p-3">
              <div className="flex items-center gap-2">
                <AlertTriangleIcon className="h-4 w-4 shrink-0 text-destructive" />
                <p className="text-sm text-destructive">
                  Archive generation failed.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-2"
                  disabled={isRetrying}
                  onClick={handleRetryArchive}
                >
                  {isRetrying ? (
                    <Loader2Icon className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCwIcon className="h-3.5 w-3.5" />
                  )}
                  {isRetrying ? "Retrying..." : "Retry archive generation"}
                </Button>
                <a
                  href="mailto:support@papermark.io?subject=Freeze%20archive%20failed"
                  className="text-sm text-muted-foreground underline underline-offset-2 hover:text-foreground"
                >
                  Contact support
                </a>
              </div>
            </div>
          )}

          {hasArchive && (
            <div className="space-y-3">
              <Button
                className="w-full gap-2"
                disabled={isDownloading}
                onClick={handleDownloadArchive}
              >
                {isDownloading ? (
                  <Loader2Icon className="h-4 w-4 animate-spin" />
                ) : (
                  <DownloadIcon className="h-4 w-4" />
                )}
                Download Freeze Archive
              </Button>

              <p className="text-xs text-muted-foreground">
                Contains documents.zip, audit-log.csv, qa-pairs.csv, and
                MANIFEST.sha256
              </p>
            </div>
          )}

          {(freezeArchiveHash ?? (hasArchive ? MOCK_ARCHIVE_HASH : null)) && (
            <div className="space-y-2">
              <p className="text-sm font-medium">Archive Integrity (SHA-256)</p>
              <code className="block break-all rounded-md bg-muted p-2 font-mono text-xs">
                {freezeArchiveHash ?? MOCK_ARCHIVE_HASH}
              </code>
              <p className="text-xs text-muted-foreground">
                Verify locally after download:{" "}
                <code className="rounded bg-muted px-1 py-0.5 font-mono">
                  {typeof navigator !== "undefined" &&
                  /windows/i.test(navigator.userAgent)
                    ? "certutil -hashfile <file> SHA256"
                    : "shasum -a 256 <file>"}
                </code>
              </p>
            </div>
          )}
        </CardContent>
        <CardFooter className="flex items-center justify-between rounded-b-lg border-t bg-muted px-6 py-6">
          <p className="text-sm text-muted-foreground">
            All viewer access has been revoked and links have been archived.
          </p>
        </CardFooter>
      </Card>
    );
  }

  return (
    <>
      <Card className="border-destructive/50 bg-transparent">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <SnowflakeIcon className="h-5 w-5 text-destructive" />
            Freeze Data Room
          </CardTitle>
          <CardDescription>
            Permanently close this data room from all viewer access.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="rounded-md border border-destructive/30 bg-destructive/5 p-4">
            <p className="text-sm font-medium text-destructive">
              This action cannot be undone.
            </p>
            <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
              <li>- All viewer access will be permanently revoked</li>
              <li>- All existing links will be archived</li>
              <li>
                - A downloadable archive will be generated containing all
                documents, audit logs, and Q&A data
              </li>
            </ul>
          </div>
        </CardContent>
        <CardFooter className="flex items-center justify-between rounded-b-lg border-t bg-muted px-6 py-6">
          <p className="text-sm text-muted-foreground">
            Freezing creates a tamper-proof archive with SHA-256 integrity
            verification.
          </p>
          {isDataroomsPlus ? (
            <Button
              variant="destructive"
              className="gap-2"
              onClick={() => setDialogOpen(true)}
            >
              <SnowflakeIcon className="h-4 w-4" />
              Freeze Data Room
            </Button>
          ) : (
            <UpgradeButtonFold />
          )}
        </CardFooter>
      </Card>

      <Modal
        showModal={dialogOpen}
        setShowModal={setDialogOpen}
        onClose={resetDialog}
      >
        <div className="flex flex-col items-center justify-center space-y-3 border-b border-border bg-white px-4 py-4 pt-8 dark:border-gray-900 dark:bg-gray-900 sm:px-8">
          <CardTitle>Freeze Data Room</CardTitle>
          <CardDescription className="text-md font-semibold text-foreground">
            {dataroomName}
          </CardDescription>
          <CardDescription className="text-center">
            {step === "otp-sent"
              ? "Enter the 6-digit verification code we sent to your email to confirm freezing."
              : "Warning: This will permanently close the data room, archive all links, and revoke all viewer access."}
          </CardDescription>
        </div>
        <div className="flex flex-col space-y-6 bg-muted px-4 py-8 text-left dark:bg-gray-900 sm:px-8">
          {step === "confirm-text" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (isConfirmTextValid && !isSendingToken) {
                  void handleSendToken();
                }
              }}
              className="flex flex-col space-y-6 text-left"
            >
              <div>
                <label
                  htmlFor="confirm-freeze"
                  className="block text-sm text-muted-foreground"
                >
                  To verify, type{" "}
                  <span className="font-semibold text-foreground">
                    {CONFIRMATION_TEXT}
                  </span>{" "}
                  below
                </label>
                <div className="relative mt-1 rounded-md shadow-sm">
                  <Input
                    id="confirm-freeze"
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    autoComplete="off"
                    autoFocus
                    data-1p-ignore
                    className="bg-white dark:border-gray-500 dark:bg-gray-800 focus:dark:bg-transparent"
                  />
                </div>
              </div>
              <Button
                type="submit"
                variant="destructive"
                disabled={!isConfirmTextValid || isSendingToken}
                loading={isSendingToken}
                className="gap-2"
              >
                {!isSendingToken && <MailIcon className="h-4 w-4" />}
                {isSendingToken ? "Sending code..." : "Send verification code"}
              </Button>
            </form>
          )}

          {step === "otp-sent" && (
            <div className="flex flex-col space-y-6 text-left">
              <div>
                <label className="block text-center text-sm text-muted-foreground">
                  Enter the 6-digit code
                </label>
                <div className="mt-3 flex justify-center">
                  <InputOTP
                    maxLength={6}
                    value={otpValue}
                    onChange={setOtpValue}
                    accentColor="#e5e5e5"
                  >
                    <InputOTPGroup>
                      {Array.from({ length: 6 }, (_, i) => (
                        <InputOTPSlot
                          key={i}
                          index={i}
                          className="h-12 w-12 bg-white text-lg font-semibold dark:bg-gray-800"
                        />
                      ))}
                    </InputOTPGroup>
                  </InputOTP>
                </div>
                <p className="mt-3 text-center text-xs text-muted-foreground">
                  Didn&apos;t receive the code?{" "}
                  <button
                    type="button"
                    className="text-foreground underline underline-offset-2 hover:text-foreground/80"
                    onClick={() => {
                      setStep("confirm-text");
                      setOtpValue("");
                    }}
                  >
                    Resend
                  </button>
                </p>
              </div>
              <Button
                variant="destructive"
                onClick={handleFreeze}
                disabled={otpValue.length !== 6 || isFreezing}
                loading={isFreezing}
                className="gap-2"
              >
                {!isFreezing && <SnowflakeIcon className="h-4 w-4" />}
                {isFreezing ? "Freezing..." : "Confirm freeze dataroom"}
              </Button>
            </div>
          )}

          {step === "freezing" && (
            <div className="flex flex-col items-center gap-3 py-6">
              <Loader2Icon className="h-8 w-8 animate-spin text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                Freezing data room...
              </p>
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}

function UpgradeButtonFold(): ReactNode {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button className="gap-2" onClick={() => setOpen(true)}>
        <CrownIcon className="h-4 w-4" />
        Upgrade to freeze
      </Button>
      <UpgradePlanModal
        open={open}
        setOpen={setOpen}
        clickedPlan="datarooms-plus"
        trigger="datarooms_freeze_button"
      />
    </>
  );
}
