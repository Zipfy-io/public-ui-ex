"use client";

/**
 * @file src/components/features/view/dataroom/download-otp-verification.tsx
 * @description 1:1 port of upstream
 * `components/view/dataroom/download-otp-verification.tsx` (pin `ed19717`).
 * The `/api/links/download/verify` POST severs to a module-local mock OTP
 * exchange (~300ms round-trip; the fixed mock code `123456` matches the
 * viewer-store `MOCK_OTP_CODE` convention). The i18n `Trans` folds to
 * prefix/suffix interpolation over the `{{email}}` variable.
 */
import { ReactNode, useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { simulateAsync } from "@/mocks/simulate-async";
import { useViewerTranslation } from "@/lib/viewer-i18n";

const REGEXP_ONLY_DIGITS = "^\\d+$";

/** Fixed mock one-time code accepted by the severed verify endpoint. */
const MOCK_DOWNLOAD_OTP_CODE = "123456";

export interface DownloadOtpVerificationProps {
  linkId: string;
  /** viewId is optional — when omitted the server resolves the view by email + linkId. */
  viewId?: string;
  email: string;
  onVerified: () => void;
  onCancel?: () => void;
  compact?: boolean;
  /** When true, send OTP email automatically on mount (e.g. when user just chose "Notify me" and clicked Start download). */
  sendOtpOnMount?: boolean;
  /**
   * Optional copy shown above the OTP input. Defaults to the
   * download-notification phrasing. Override for other re-auth flows
   * (e.g. viewer-upload access).
   */
  description?: ReactNode;
}

const RESEND_COOLDOWN_SECONDS = 60;

/** The severed `/api/links/download/verify` mock exchange result. */
type MockVerifyResult = { ok: true } | { ok: false; error: string };

/**
 * Mock email-OTP exchange: sending always succeeds; verifying accepts only
 * the fixed mock code (case/space tolerant like a real code input).
 */
async function mockVerifyExchange(
  _body: Record<string, string>,
  code?: string,
): Promise<MockVerifyResult> {
  await simulateAsync(true);
  if (code === undefined) return { ok: true };
  if (code === MOCK_DOWNLOAD_OTP_CODE) return { ok: true };
  return { ok: false, error: "Invalid code" };
}

export function DownloadOtpVerification({
  linkId,
  viewId,
  email,
  onVerified,
  onCancel,
  compact = false,
  sendOtpOnMount = false,
  description,
}: DownloadOtpVerificationProps) {
  const { t } = useViewerTranslation("dataroom");
  const [code, setCode] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const hasSentOnMountRef = useRef(false);

  const sendOtp = useCallback(async () => {
    setIsSending(true);
    setError(null);
    try {
      const body: Record<string, string> = { linkId, email };
      if (viewId) body.viewId = viewId;
      const result = await mockVerifyExchange(body);
      if (!result.ok) {
        setError(result.error || t("downloadOtp.sendFailed", "Failed to send code"));
        return;
      }
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
    } finally {
      setIsSending(false);
    }
  }, [linkId, viewId, email, t]);

  useEffect(() => {
    if (!sendOtpOnMount || hasSentOnMountRef.current) return;
    hasSentOnMountRef.current = true;
    void sendOtp();
  }, [sendOtpOnMount, sendOtp]);

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code || code.length !== 6) return;
    setIsLoading(true);
    setError(null);
    try {
      const body: Record<string, string> = { linkId, email, code: code! };
      if (viewId) body.viewId = viewId;
      const result = await mockVerifyExchange(body, code);
      if (!result.ok) {
        setError(result.error || t("downloadOtp.invalidCode", "Invalid code"));
        return;
      }
      onVerified();
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const interval = setInterval(
      () => setResendCooldown((s) => Math.max(0, s - 1)),
      1000,
    );
    return () => clearInterval(interval);
  }, [resendCooldown]);

  const descriptionCopy = description ?? (
    <p className="text-sm text-muted-foreground">
      {t("downloadOtp.defaultDescriptionPrefix", "We sent a verification code to ")}
      <strong>{email}</strong>
      {t("downloadOtp.defaultDescriptionSuffix", ". Enter the code below to continue.")}
    </p>
  );

  return (
    <form onSubmit={verifyOtp} className="space-y-4" data-compact={compact || undefined}>
      {descriptionCopy}
      <InputOTP
        maxLength={6}
        pattern={REGEXP_ONLY_DIGITS}
        value={code ?? ""}
        onChange={(v) => {
          setError(null);
          setCode(v || null);
        }}
        containerClassName="my-4"
        accentColor="#e5e5e5"
      >
        <InputOTPGroup className="[&>div]:border-input [&>div]:text-foreground [&>div]:caret-foreground">
          {[0, 1, 2, 3, 4, 5].map((index) => (
            <InputOTPSlot key={index} index={index} />
          ))}
        </InputOTPGroup>
      </InputOTP>
      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="submit"
          disabled={!code || code.length !== 6 || isLoading}
        >
          {isLoading ? t("downloadOtp.verifying", "Verifying...") : t("downloadOtp.verify", "Verify")}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        {t("downloadOtp.noEmail", "Didn't receive the email?")}{" "}
        <Button
          type="button"
          variant="link"
          className="h-auto p-0 text-sm font-normal text-muted-foreground underline"
          disabled={isSending || resendCooldown > 0}
          onClick={sendOtp}
        >
          {isSending
            ? t("downloadOtp.resending", "Sending...")
            : resendCooldown > 0
              ? t("downloadOtp.resendIn", "Resend code ({{seconds}}s)", { vars: { seconds: resendCooldown } })
              : t("downloadOtp.resend", "Resend code")}
        </Button>
      </p>
      {onCancel ? (
        <Button type="button" variant="ghost" className="h-auto p-0 text-sm" onClick={onCancel}>
          {t("downloadOtp.cancel", "Cancel")}
        </Button>
      ) : null}
    </form>
  );
}
