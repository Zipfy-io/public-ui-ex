"use client";

/**
 * @file src/components/features/view/dataroom/dataroom-view.tsx
 * @description 1:1 port of upstream `components/view/dataroom/dataroom-view.tsx`
 * (pin `ed19717`). The `/api/views-dataroom` POST severs to a deterministic
 * mock resolution (password gate → email-verification gate → view session)
 * with the same response contract (`DEFAULT_DATAROOM_VIEW_TYPE`); the prisma
 * `DataroomBrand` folds to `ViewerExperienceBrand` and `LinkWithDataroom` to
 * the `ViewerLinkWithDataroom` composite. The absent ee request-lists hook
 * severs to `false` (upload tracking keys off the link's visitor-upload
 * toggle alone). `next/router` folds to the App Router pair and the
 * `router.asPath` cookie-path reads to `window.location.pathname`.
 */
import React, { useEffect, useRef, useState } from "react";

import { PendingUploadsProvider } from "@/components/features/view/dataroom/viewer-pending-uploads-context";
import type {
  ViewerDataroomData,
  ViewerExperienceBrand,
  ViewerLinkWithDataroom,
} from "@/mocks/viewer-data";
import Cookies from "js-cookie";
import { toast } from "sonner";

import { useAnalytics } from "@/lib/analytics";
import { SUPPORTED_DOCUMENT_SIMPLE_TYPES } from "@/lib/constants";
import { generateId } from "@/lib/id";
import { useDisablePrint } from "@/lib/hooks/use-disable-print";
import { simulateAsync } from "@/mocks/simulate-async";
import { useViewerTranslation } from "@/lib/viewer-i18n";

import LoadingSpinner from "@/components/ui/loading-spinner";
import AccessForm, {
  DEFAULT_ACCESS_FORM_DATA,
  DEFAULT_ACCESS_FORM_TYPE,
} from "@/components/features/view/access-form";

import EmailVerificationMessage from "../access-form/email-verification-form";
import DataroomViewer from "../viewer/dataroom-viewer";

export type TSupportedDocumentSimpleType =
  (typeof SUPPORTED_DOCUMENT_SIMPLE_TYPES)[number];

export type TDocumentData = {
  id: string;
  name: string;
  hasPages: boolean;
  documentType: TSupportedDocumentSimpleType;
  documentVersionId: string;
  documentVersionNumber: number;
  downloadOnly: boolean;
  isVertical?: boolean;
};

export type DEFAULT_DATAROOM_VIEW_TYPE = {
  viewId?: string;
  isPreview?: boolean;
  verificationToken?: string;
  viewerEmail?: string;
  viewerId?: string;
  conversationsEnabled?: boolean;
  enableVisitorUpload?: boolean;
  /**
   * When the link restricts uploads to specific folders this is the ordered
   * allow-list. `null`/`undefined` means "no restriction — visitor may upload
   * into whichever folder they're currently browsing".
   */
  uploadFolderAllowList?:
    | { id: string; name: string; path: string }[]
    | null;
  isTeamMember?: boolean;
  agentsEnabled?: boolean;
  dataroomName?: string;
};

/** Fixed mock code accepted by the severed email-verification gate. */
const MOCK_EMAIL_VERIFICATION_CODE = "123456";

/** Upstream `newId(prefix)` fold over the size-keyed nanoid clone. */
const newId = (prefix: string): string => `${prefix}_${generateId()}`;

export default function DataroomView({
  link,
  userEmail,
  userId,
  isProtected,
  brand,
  token,
  verifiedEmail,
  previewToken,
  disableEditEmail,
  urlPasscode,
  disableEditPassword,
  hideFooterOnAccessForm,
  logoOnAccessForm,
  isEmbedded,
  preview,
  dataroomIndexEnabled,
  textSelectionEnabled,
}: {
  link: ViewerLinkWithDataroom;
  userEmail: string | null | undefined;
  userId: string | null | undefined;
  isProtected: boolean;
  brand?: ViewerExperienceBrand | null;
  token?: string;
  verifiedEmail?: string;
  previewToken?: string;
  disableEditEmail?: boolean;
  urlPasscode?: string;
  disableEditPassword?: boolean;
  hideFooterOnAccessForm?: boolean;
  isEmbedded?: boolean;
  preview?: boolean;
  logoOnAccessForm?: boolean;
  dataroomIndexEnabled?: boolean;
  textSelectionEnabled?: boolean;
}) {
  useDisablePrint();
  const {
    linkType,
    dataroom,
    emailProtected,
    password: linkPassword,
    enableAgreement,
  } = link;

  const analytics = useAnalytics();
  const { t } = useViewerTranslation("dataroom");
  const [folderId, setFolderId] = useState<string | null>(null);

  const didMount = useRef<boolean>(false);
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [viewData, setViewData] = useState<DEFAULT_DATAROOM_VIEW_TYPE>({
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
  const shouldApplyAccentToDataroomView =
    !!brand?.applyAccentColorToDataroomView;
  const dataroomViewBackgroundColor = shouldApplyAccentToDataroomView
    ? brand?.accentColor
    : "#ffffff";

  // The ee request-lists family is absent from the checkout — uploads track
  // off the link's generic visitor-upload toggle alone (dataroom-viewer
  // request-list sever precedent).
  const trackViewerUploads = !!viewData.enableVisitorUpload;

  const handleSubmission = async (): Promise<void> => {
    setIsLoading(true);
    // Severed `/api/views-dataroom` — deterministic mock resolution with the
    // same response contract (email-verification branch → view session).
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
        dataroomId: dataroom?.id,
        dataroomName: dataroom?.name,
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

    const viewerId = newId("viewer");
    const viewerEmail = submittedEmail ?? undefined;

    analytics.capture("Link Viewed", {
      linkId: link.id,
      dataroomId: dataroom?.id,
      linkType: linkType,
      viewerId: viewerId,
      viewerEmail: viewerEmail,
      isEmbedded,
      isTeamMember: false,
      teamId: link.teamId,
    });

    setViewData({
      viewId: newId("view"),
      isPreview: !!preview || !!previewToken,
      viewerEmail,
      viewerId,
      conversationsEnabled: link.enableConversation,
      enableVisitorUpload: link.enableUpload,
      uploadFolderAllowList: null,
      isTeamMember: false,
      agentsEnabled: false,
      dataroomName: dataroom?.name,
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
  // If link is not submitted and does not have email / password protection, show the access form
  useEffect(() => {
    if (!didMount.current) {
      if ((!submitted && !isProtected) || token || preview || previewToken) {
        handleSubmission();
        didMount.current = true;
      }
    }
  }, [submitted, isProtected, token, preview, previewToken]);

  // Components to render when email is submitted but verification is pending
  if (verificationRequested) {
    return (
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
    );
  }

  // If link is not submitted and does not have email / password protection, show the access form
  if (!submitted && isProtected) {
    return (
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
        // The upstream `agreement` relation (name/content/contentType/
        // signingProvider/requireName) and `customFields` have no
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
        linkWelcomeMessage={link.welcomeMessage}
      />
    );
  }

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <LoadingSpinner className="h-20 w-20" />
      </div>
    );
  }

  if (submitted) {
    return (
      <PendingUploadsProvider
        linkId={trackViewerUploads ? link.id : undefined}
        dataroomId={trackViewerUploads ? dataroom?.id : undefined}
      >
        <div
          className="flex min-h-screen flex-col bg-white"
          style={{ backgroundColor: dataroomViewBackgroundColor ?? undefined }}
        >
          <DataroomViewer
            accessControls={link.accessControls}
            brand={brand!}
            viewId={viewData.viewId}
            isPreview={viewData.isPreview}
            linkId={link.id}
            dataroom={dataroom}
            allowDownload={link.allowDownload}
            enableIndexFile={link.enableIndexFile}
            folderId={folderId}
            setFolderId={setFolderId}
            viewerId={viewData.viewerId}
            viewData={viewData}
            dataroomIndexEnabled={dataroomIndexEnabled}
            showPoweredByBanner={link.showBanner}
            viewerEmail={
              viewData.viewerEmail ??
              data.email ??
              verifiedEmail ??
              userEmail ??
              undefined
            }
          />
        </div>
      </PendingUploadsProvider>
    );
  }

  return (
    <div
      className="min-h-screen bg-white"
      style={{ backgroundColor: dataroomViewBackgroundColor ?? undefined }}
    >
      <div className="flex h-screen items-center justify-center">
        <LoadingSpinner className="h-20 w-20" />
      </div>
    </div>
  );
}
