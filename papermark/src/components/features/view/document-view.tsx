"use client";

/**
 * @file src/components/features/view/document-view.tsx
 * @description 1:1 port of upstream `components/view/document-view.tsx`
 * (pin `ed19717`). The `/api/views` POST severs to a deterministic mock
 * resolution with the same response contract (`DEFAULT_DOCUMENT_VIEW_TYPE`):
 * password gate → email-verification OTP gate (fixed code `123456`) → view
 * session derived from the real document version row (file/page count/type).
 * The prisma `Brand` folds to `ViewerExperienceBrand`, `LinkWithDocument` to
 * the `ViewerLinkWithDocument` composite and `next/router` to the App Router
 * pair. Because the mock storage mints whole-file blobs (no per-page image
 * renders), pdf versions route through the react-pdf pager via the fallback
 * branch instead of the paged image viewers.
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
  ViewerLinkWithDocument,
} from "@/mocks/viewer-data";
import { simulateAsync } from "@/mocks/simulate-async";
import { useViewerTranslation } from "@/lib/viewer-i18n";

import LoadingSpinner from "@/components/ui/loading-spinner";
import AccessForm, {
  DEFAULT_ACCESS_FORM_DATA,
  DEFAULT_ACCESS_FORM_TYPE,
} from "@/components/features/view/access-form";

import EmailVerificationMessage from "./access-form/email-verification-form";
import ViewData, { TViewDocumentData } from "./view-data";
import {
  DEFAULT_VIEWER_BACKGROUND_COLOR,
  ViewerThemeColor,
} from "./viewer-theme-color";

type RowData = Record<string, unknown>;
type SheetData = {
  sheetName: string;
  columnData: string[];
  rowData: RowData[];
};

export type DEFAULT_DOCUMENT_VIEW_TYPE = {
  viewId?: string;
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
  fileType?: string;
  isPreview?: boolean;
  ipAddress?: string;
  verificationToken?: string;
  isTeamMember?: boolean;
  agentsEnabled?: boolean;
  isEmbeddable?: boolean;
  viewerId?: string;
};

/** Fixed mock code accepted by the severed email-verification gate. */
const MOCK_EMAIL_VERIFICATION_CODE = "123456";

/** Upstream `newId(prefix)` fold over the size-keyed nanoid clone. */
const newId = (prefix: string): string => `${prefix}_${generateId()}`;

/** Deterministic viewer IP for the severed geo/audit resolution. */
const MOCK_VIEWER_IP = "203.0.113.42";

/**
 * Build the mock view session from the real version row — the same
 * `DEFAULT_DOCUMENT_VIEW_TYPE` contract the upstream views API returns.
 * Excel renders the deterministic static sheet; html renders a minimal
 * sandboxed document; everything else keeps the whole-file blob URL.
 */
function buildMockDocumentViewData(
  document: ViewerLinkWithDocument["document"],
): DEFAULT_DOCUMENT_VIEW_TYPE {
  const version = document.versions[0];
  const versionType: string = version?.type ?? "pdf";
  const fileType =
    versionType === "excel"
      ? "sheet"
      : versionType === "programmatic"
        ? "pdf"
        : versionType;

  const base: DEFAULT_DOCUMENT_VIEW_TYPE = {
    viewId: newId("view"),
    file: version?.file ?? null,
    fileType,
    isPreview: false,
    ipAddress: MOCK_VIEWER_IP,
    isTeamMember: false,
    agentsEnabled: false,
    isEmbeddable: false,
    viewerId: newId("viewer"),
  };

  if (versionType === "excel") {
    // Deterministic mock static sheet (the severed server-side excel parse).
    base.sheetData = [
      {
        sheetName: "Sheet1",
        columnData: ["A", "B", "C", "D"],
        rowData: [
          { A: "Metric", B: "Value", C: "Unit", D: "Source" },
          { A: "Document", B: document.name, C: "—", D: "Mock storage" },
          { A: "Version", B: version?.versionNumber ?? 1, C: "—", D: "Mock storage" },
          { A: "Pages", B: version?.numPages ?? 1, C: "count", D: "Mock storage" },
          { A: "Size", B: "—", C: "bytes", D: "Mock storage" },
        ],
      },
    ];
    return base;
  }

  if (versionType === "html") {
    base.htmlContent = [
      "<!doctype html><html><head><meta charset=\"utf-8\" />",
      `<title>${document.name}</title>`,
      "<style>body{font-family:ui-sans-serif,system-ui,sans-serif;margin:48px auto;max-width:720px;color:#111827;line-height:1.6}",
      "h1{font-size:28px;margin-bottom:8px}p{color:#4b5563}</style></head><body>",
      `<h1>${document.name}</h1>`,
      "<p>This is the mock HTML document surface rendered from the mock storage version.</p>",
      "</body></html>",
    ].join("");
    return base;
  }

  return base;
}

export default function DocumentView({
  link,
  userEmail,
  userId,
  isProtected,
  notionData,
  brand,
  token,
  verifiedEmail,
  showPoweredByBanner,
  showAccountCreationSlide,
  useAdvancedExcelViewer,
  previewToken,
  disableEditEmail,
  urlPasscode,
  disableEditPassword,
  hideFooterOnAccessForm,
  logoOnAccessForm,
  isEmbedded,
  annotationsEnabled,
  textSelectionEnabled,
}: {
  link: ViewerLinkWithDocument;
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
  showPoweredByBanner?: boolean;
  showAccountCreationSlide?: boolean;
  useAdvancedExcelViewer?: boolean;
  previewToken?: string;
  disableEditEmail?: boolean;
  urlPasscode?: string;
  disableEditPassword?: boolean;
  hideFooterOnAccessForm?: boolean;
  isEmbedded?: boolean;
  logoOnAccessForm?: boolean;
  annotationsEnabled?: boolean;
  textSelectionEnabled?: boolean;
}) {
  void userId;
  void isEmbedded;
  void useAdvancedExcelViewer;
  useDisablePrint();
  const {
    document,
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
  const [viewData, setViewData] = useState<DEFAULT_DOCUMENT_VIEW_TYPE>({
    viewId: "",
  });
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

  const handleSubmission = async (): Promise<void> => {
    setIsLoading(true);
    // Severed `/api/views` — deterministic mock resolution with the same
    // response contract (email-verification branch → view session).
    await simulateAsync(true);

    const submittedEmail = data.email ?? verifiedEmail ?? userEmail ?? null;
    const submittedPassword = data.password ?? urlPasscode ?? undefined;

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
        documentId: document.id,
        documentName: document.name,
        linkType: "DOCUMENT_LINK",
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
      documentId: document.id,
      linkType: "DOCUMENT_LINK",
      viewerId: viewData.viewId,
      viewerEmail: submittedEmail,
      isEmbedded,
      isTeamMember: false,
      teamId: link.teamId,
    });

    const mockViewData = buildMockDocumentViewData(document);
    setViewData({
      ...mockViewData,
      isPreview: !!previewToken || (searchParams.get("preview") === "1"),
    });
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
  // If link is not submitted and is protected by email / password, show the access form
  useEffect(() => {
    if (!didMount.current) {
      if ((!submitted && !isProtected) || token || previewToken) {
        handleSubmission();
      }
      didMount.current = true;
    }
  }, [submitted, isProtected, token, previewToken]);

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

  // If link is not submitted and is protected by email / password, show the access form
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
          brand={brand}
          linkId={link.id}
          disableEditEmail={disableEditEmail}
          disableEditPassword={disableEditPassword}
          hideFooterOnAccessForm={hideFooterOnAccessForm}
          linkType="DOCUMENT_LINK"
          logoOnAccessForm={logoOnAccessForm}
          linkWelcomeMessage={link.welcomeMessage}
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
            link={link}
            viewData={viewData}
            document={document as TViewDocumentData}
            notionData={notionData}
            brand={brand}
            showPoweredByBanner={showPoweredByBanner}
            showAccountCreationSlide={showAccountCreationSlide}
            useAdvancedExcelViewer={useAdvancedExcelViewer}
            viewerEmail={data.email ?? verifiedEmail ?? userEmail ?? undefined}
            annotationsEnabled={annotationsEnabled}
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
