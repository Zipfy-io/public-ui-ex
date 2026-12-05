"use client";

/**
 * @file src/components/features/view/dataroom/dataroom-document-view.tsx
 * @description 1:1 port of upstream
 * `components/view/dataroom/dataroom-document-view.tsx` (pin `ed19717`). The
 * `/api/views-dataroom` POST severs to a deterministic mock resolution over
 * the `ViewerLinkWithDataroomDocument` composite (same contract as the
 * dataroom-view sever: password gate → email-verification OTP gate → view
 * session derived from the real version row). The inline viewer-upload OTP
 * re-auth branch stays verbatim — the severed endpoint never returns the
 * `requiresVerification` 401, so the branch is typed and real but
 * unreachable in the mock domain (DataroomLinkSheet create-branch precedent).
 */
import { useSearchParams } from "next/navigation";

import React, { useEffect, useRef, useState } from "react";

import Cookies from "js-cookie";
import { toast } from "sonner";

import { useAnalytics } from "@/lib/analytics";
import { generateId } from "@/lib/id";
import { useDisablePrint } from "@/lib/hooks/use-disable-print";
import type {
  ViewerExperienceBrand,
  ViewerLinkWithDataroomDocument,
} from "@/mocks/viewer-data";
import { simulateAsync } from "@/mocks/simulate-async";
import { useViewerTranslation } from "@/lib/viewer-i18n";

import LoadingSpinner from "@/components/ui/loading-spinner";
import AccessForm, {
  DEFAULT_ACCESS_FORM_DATA,
  DEFAULT_ACCESS_FORM_TYPE,
} from "@/components/features/view/access-form";

import EmailVerificationMessage from "../access-form/email-verification-form";
import ViewData, { TViewDocumentData } from "../view-data";
import {
  DEFAULT_VIEWER_BACKGROUND_COLOR,
  ViewerThemeColor,
} from "../viewer-theme-color";
import { DownloadOtpVerification } from "./download-otp-verification";

type RowData = Record<string, unknown>;
type SheetData = {
  sheetName: string;
  columnData: string[];
  rowData: RowData[];
};

export type DEFAULT_DATAROOM_DOCUMENT_VIEW_TYPE = {
  viewId?: string;
  dataroomViewId?: string;
  file?: string | null;
  pages?:
    | {
        file: string | null;
        pageNumber: string;
        embeddedLinks: string[];
        pageLinks?:
          | {
              href: string;
              coords: string;
              isInternal?: boolean;
              targetPage?: number;
            }[]
          | null;
        metadata: { width: number; height: number; scaleFactor: number } | null;
      }[]
    | null;
  sheetData?: SheetData[] | null;
  htmlContent?: string | null;
  notionData?: {
    recordMap: unknown;
    theme: "light" | "dark" | null | undefined;
  };
  fileType?: string;
  ipAddress?: string;
  useAdvancedExcelViewer?: boolean;
  isPreview?: boolean;
  canDownload?: boolean;
  verificationToken?: string;
  viewerEmail?: string;
  viewerId?: string;
  conversationsEnabled?: boolean;
  isTeamMember?: boolean;
  agentsEnabled?: boolean;
  isEmbeddable?: boolean;
  dataroomName?: string;
};

/** Fixed mock code accepted by the severed email-verification gate. */
const MOCK_EMAIL_VERIFICATION_CODE = "123456";

/** Upstream `newId(prefix)` fold over the size-keyed nanoid clone. */
const newId = (prefix: string): string => `${prefix}_${generateId()}`;

/** Deterministic viewer IP for the severed geo/audit resolution. */
const MOCK_VIEWER_IP = "203.0.113.42";

/**
 * Build the mock view session from the real version row — the same
 * `DEFAULT_DATAROOM_DOCUMENT_VIEW_TYPE` contract the upstream views API
 * returns (mirrors the document-view mock builder with the dataroom fields).
 */
function buildMockDataroomDocumentViewData(
  link: ViewerLinkWithDataroomDocument,
): DEFAULT_DATAROOM_DOCUMENT_VIEW_TYPE {
  const version = link.dataroomDocument.document.versions[0];
  const versionType: string = version?.type ?? "pdf";
  const fileType =
    versionType === "excel"
      ? "sheet"
      : versionType === "programmatic"
        ? "pdf"
        : versionType;

  const base: DEFAULT_DATAROOM_DOCUMENT_VIEW_TYPE = {
    viewId: newId("view"),
    dataroomViewId: newId("dataroom-view"),
    file: version?.file ?? null,
    fileType,
    ipAddress: MOCK_VIEWER_IP,
    useAdvancedExcelViewer: false,
    isPreview: false,
    canDownload: link.dataroomDocument.canDownload,
    viewerEmail: undefined,
    viewerId: newId("viewer"),
    conversationsEnabled: link.enableConversation,
    isTeamMember: false,
    agentsEnabled: false,
    isEmbeddable: false,
    dataroomName: link.dataroom.name,
  };

  if (versionType === "excel") {
    // Deterministic mock static sheet (the severed server-side excel parse).
    base.sheetData = [
      {
        sheetName: "Sheet1",
        columnData: ["A", "B", "C", "D"],
        rowData: [
          { A: "Metric", B: "Value", C: "Unit", D: "Source" },
          { A: "Document", B: link.dataroomDocument.name, C: "—", D: "Mock storage" },
          { A: "Version", B: version?.versionNumber ?? 1, C: "—", D: "Mock storage" },
          { A: "Dataroom", B: link.dataroom.name, C: "—", D: "Mock storage" },
          { A: "Pages", B: version?.numPages ?? 1, C: "count", D: "Mock storage" },
        ],
      },
    ];
    return base;
  }

  if (versionType === "html") {
    base.htmlContent = [
      "<!doctype html><html><head><meta charset=\"utf-8\" />",
      `<title>${link.dataroomDocument.name}</title>`,
      "<style>body{font-family:ui-sans-serif,system-ui,sans-serif;margin:48px auto;max-width:720px;color:#111827;line-height:1.6}",
      "h1{font-size:28px;margin-bottom:8px}p{color:#4b5563}</style></head><body>",
      `<h1>${link.dataroomDocument.name}</h1>`,
      "<p>This is the mock HTML document surface rendered from the mock storage version.</p>",
      "</body></html>",
    ].join("");
    return base;
  }

  return base;
}

export default function DataroomDocumentView({
  link,
  userEmail,
  userId,
  isProtected,
  notionData,
  brand,
  token,
  verifiedEmail,
  useAdvancedExcelViewer,
  previewToken,
  disableEditEmail,
  urlPasscode,
  disableEditPassword,
  hideFooterOnAccessForm,
  isEmbedded,
  preview,
  logoOnAccessForm,
  textSelectionEnabled,
}: {
  link: ViewerLinkWithDataroomDocument;
  userEmail: string | null | undefined;
  userId: string | null | undefined;
  isProtected: boolean;
  notionData?: {
    rootNotionPageId: string | null;
    recordMap: unknown;
    theme: "light" | "dark" | null;
  };
  brand?: ViewerExperienceBrand | null;
  token?: string;
  verifiedEmail?: string;
  useAdvancedExcelViewer?: boolean;
  previewToken?: string;
  disableEditEmail?: boolean;
  urlPasscode?: string;
  disableEditPassword?: boolean;
  hideFooterOnAccessForm?: boolean;
  isEmbedded?: boolean;
  preview?: boolean;
  logoOnAccessForm?: boolean;
  textSelectionEnabled?: boolean;
}) {
  void userId;
  void notionData;
  useDisablePrint();
  const {
    linkType,
    emailProtected,
    password: linkPassword,
    enableAgreement,
  } = link;

  const analytics = useAnalytics();
  const searchParams = useSearchParams();
  const { t } = useViewerTranslation("access-form");

  const didMount = useRef<boolean>(false);
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [viewData, setViewData] = useState<DEFAULT_DATAROOM_DOCUMENT_VIEW_TYPE>(
    { viewId: "" },
  );
  const [data, setData] = useState<DEFAULT_ACCESS_FORM_TYPE>(
    DEFAULT_ACCESS_FORM_DATA,
  );
  const [verificationRequested, setVerificationRequested] =
    useState<boolean>(false);
  const [verificationToken, setVerificationToken] = useState<string | null>(
    token ?? null,
  );

  const [code, setCode] = useState<string | null>(null);
  const [isInvalidCode, setIsInvalidCode] = useState<boolean>(false);
  const viewerBackgroundColor =
    brand?.accentColor || DEFAULT_VIEWER_BACKGROUND_COLOR;

  // Set when the server requires inline OTP re-auth before granting access.
  // The severed endpoint never returns the `requiresVerification` 401, so
  // this stays null in the mock domain (branch kept for contract parity).
  const [uploadReauth, setUploadReauth] = useState<{
    email: string;
  } | null>(null);

  const handleSubmission = async (): Promise<void> => {
    setIsLoading(true);
    // Severed `/api/views-dataroom` — deterministic mock resolution with the
    // same response contract (email-verification branch → view session).
    await simulateAsync(true);

    const submittedEmail = data.email ?? verifiedEmail ?? userEmail ?? null;
    const submittedPassword = data.password ?? urlPasscode ?? undefined;
    const startPageParam = searchParams.get("p");

    // Password gate: a protected link with a mismatched passcode errors like
    // the upstream 401 branch (toast + retry on the same form).
    if (linkPassword && submittedPassword !== linkPassword) {
      toast.error(t("errors.incorrectPassword", "Incorrect password"));
      setIsLoading(false);
      return;
    }

    // Email-verification gate: an email-protected link without an
    // authenticated email first requires the OTP round-trip (mock code
    // `123456`, matching the viewer MOCK_OTP_CODE convention).
    const needsVerification =
      emailProtected &&
      !link.emailAuthenticated &&
      !verificationToken &&
      !verifiedEmail &&
      !code;
    if (needsVerification) {
      analytics.capture("Email Verification Requested", {
        linkId: link.id,
        documentId: link.dataroomDocument.document.id,
        documentName: link.dataroomDocument.document.name,
        dataroomId: link.dataroomId,
        linkType: "DATAROOM_LINK",
        viewerEmail: submittedEmail,
        teamId: link.teamId,
      });
      setVerificationRequested(true);
      setIsLoading(false);
      return;
    }

    // Verification round-trip: an invalid code resets the code like the
    // upstream `resetVerification` error branch.
    if (code && code !== MOCK_EMAIL_VERIFICATION_CODE) {
      toast.error(
        t("errors.invalidVerificationCode", "Invalid verification code"),
      );
      const currentPath = window.location.pathname;
      Cookies.remove("pm_vft", { path: currentPath });
      setVerificationToken(null);
      setCode(null);
      setIsInvalidCode(true);
      setIsLoading(false);
      return;
    }

    analytics.capture("Link Viewed", {
      linkId: link.id,
      documentId: link.dataroomDocument.document.id,
      dataroomId: link.dataroomId,
      linkType: linkType,
      viewerId: viewData.viewerId,
      viewerEmail: submittedEmail,
      isEmbedded,
      isTeamMember: false,
      teamId: link.teamId,
    });

    const mockViewData = buildMockDataroomDocumentViewData(link);
    void startPageParam;
    setViewData((prev) => ({
      ...mockViewData,
      dataroomViewId: prev.dataroomViewId,
      isPreview: !!preview || !!previewToken,
    }));
    setSubmitted(true);
    setVerificationRequested(false);
    setIsLoading(false);
  };

  const handleSubmit: React.FormEventHandler<HTMLFormElement> = async (
    event: React.FormEvent,
  ): Promise<void> => {
    event.preventDefault();
    await handleSubmission();
  };

  // If token is present, run handle submit which will verify token and get document
  // If link is not submitted and does not have email / password protection, show the access form
  useEffect(() => {
    if (!didMount.current) {
      if (
        (!submitted && !isProtected) ||
        token ||
        preview ||
        viewData.dataroomViewId ||
        previewToken
      ) {
        handleSubmission();
        didMount.current = true;
      }
    }
  }, [
    submitted,
    isProtected,
    token,
    preview,
    viewData.dataroomViewId,
    previewToken,
  ]);

  // Components to render when email is submitted but verification is pending
  if (verificationRequested) {
    return (
      <>
        <ViewerThemeColor color={brand?.accentColor} />
        <EmailVerificationMessage
          onSubmitHandler={handleSubmit}
          data={data}
          isLoading={isLoading}
          code={code}
          setCode={setCode}
          isInvalidCode={isInvalidCode}
          setIsInvalidCode={setIsInvalidCode}
          brand={brand}
        />
      </>
    );
  }

  // Inline OTP re-auth step. On success the session flips to verified and
  // `handleSubmission` retries cleanly.
  if (uploadReauth) {
    return (
      <>
        <ViewerThemeColor color={brand?.accentColor} />
        <div className="flex min-h-screen items-center justify-center bg-background px-4">
          <div className="w-full max-w-sm space-y-4 rounded-lg border bg-card p-6 shadow-sm">
            <div className="space-y-1">
              <h1 className="text-lg font-semibold">
                {t("reauth.title", "Verify it's you")}
              </h1>
              <p className="text-sm text-muted-foreground">
                {t(
                  "reauth.descriptionPrefix",
                  "Confirm your identity for ",
                )}
                <strong>{uploadReauth.email}</strong>
                {t("reauth.descriptionSuffix", " to continue.")}
              </p>
            </div>
            <DownloadOtpVerification
              linkId={link.id}
              email={uploadReauth.email}
              sendOtpOnMount
              description={
                <p className="text-sm text-muted-foreground">
                  {t("reauth.otpDescriptionPrefix", "We sent a code to ")}
                  <strong>{uploadReauth.email}</strong>
                  {t(
                    "reauth.otpDescriptionSuffix",
                    ". Enter it below to verify it's you.",
                  )}
                </p>
              }
              onVerified={() => {
                setUploadReauth(null);
                void handleSubmission();
              }}
            />
          </div>
        </div>
      </>
    );
  }

  if (!submitted && isProtected) {
    return (
      <>
        <ViewerThemeColor color={brand?.accentColor} />
        <AccessForm
          data={data}
          email={userEmail}
          password={urlPasscode}
          setData={setData}
          onSubmitHandler={handleSubmit}
          requireEmail={emailProtected}
          requirePassword={!!linkPassword}
          requireAgreement={enableAgreement}
          agreementId={link.agreementId ?? undefined}
          // The upstream `agreement` relation and `customFields` have no
          // clone-link counterpart — the mock domain's links carry the
          // agreement gate flag only, so the relation fields fold out.
          isLoading={isLoading}
          linkId={link.id}
          disableEditEmail={disableEditEmail}
          disableEditPassword={disableEditPassword}
          hideFooterOnAccessForm={hideFooterOnAccessForm}
          linkType="DATAROOM_LINK"
          brand={brand}
          logoOnAccessForm={logoOnAccessForm}
        />
      </>
    );
  }

  if (isLoading) {
    return (
      <>
        <ViewerThemeColor color={brand?.accentColor} />
        <div className="flex h-screen items-center justify-center">
          <LoadingSpinner className="h-20 w-20" />
        </div>
      </>
    );
  }
  return (
    <>
      <ViewerThemeColor color={viewerBackgroundColor} />
      <div
        className="bg-gray-950"
        style={{
          backgroundColor: viewerBackgroundColor,
        }}
      >
        {submitted ? (
          <ViewData
            dataroomId={link.dataroomId ?? undefined}
            link={link}
            document={link.dataroomDocument.document}
            viewData={viewData}
            notionData={notionData}
            brand={brand}
            showPoweredByBanner={false}
            showAccountCreationSlide={false}
            useAdvancedExcelViewer={
              viewData.useAdvancedExcelViewer ?? useAdvancedExcelViewer
            }
            viewerEmail={
              viewData.viewerEmail ??
              data.email ??
              verifiedEmail ??
              userEmail ??
              undefined
            }
            canDownload={viewData.canDownload}
            textSelectionEnabled={textSelectionEnabled}
            previewToken={previewToken}
          />
        ) : (
          <div className="flex h-screen items-center justify-center">
            <LoadingSpinner className="h-20 w-20" />
          </div>
        )}
      </div>
    </>
  );
}
