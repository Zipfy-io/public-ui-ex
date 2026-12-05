"use client";

/**
 * @file src/app/view/[linkId]/page.tsx
 * @description /view/[linkId] secure public viewer (1:1 port of upstream
 * `pages/view/[linkId]/index.tsx`, pin `ed19717`). `getStaticProps` folds to
 * the `useViewerLinkData(linkId)` client hydration (`router.isFallback` →
 * `isLoading`) and `useSession` folds to an anonymous viewer constant (the
 * public viewer never carries a team session in the mock domain). The
 * `WORKFLOW_LINK` resolution folds to the `workflow_` id-prefix convention
 * so the entry-gate surface stays reachable. The severed Notion server
 * fetch keeps `recordMap` null — notion versions route through the mock
 * `NotionPage` by version type. Feature-flag reads resolve to the
 * deterministic mock flags documented below.
 */
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import Cookies from "js-cookie";

import { getPlan } from "@/mocks/stores/billing-store";
import {
  useViewerLinkData,
  type ViewerExperienceBrand,
  type ViewerLinkWithDataroom,
  type ViewerLinkWithDocument,
} from "@/mocks/viewer-data";
import { useUrlPasscode } from "@/lib/hooks/use-url-passcode";
import { useDataroomIndexDisplayEnabled } from "@/lib/utils/hierarchical-display";
import { asSupportedLocale } from "@/lib/viewer-i18n";

import LoadingSpinner from "@/components/ui/loading-spinner";
import CustomMetaTag from "@/components/features/view/custom-metatag";
import DataroomView from "@/components/features/view/dataroom/dataroom-view";
import DocumentView from "@/components/features/view/document-view";
import WorkflowAccessView from "@/components/features/view/workflow-access-view";
import { ViewerI18nProvider } from "@/components/features/view/viewer-i18n-provider";
import { ViewerNotFound } from "@/components/features/view/viewer-not-found";

/** Mock feature-flag sever: annotations + text selection default on. */
const ANNOTATIONS_ENABLED = true;
const TEXT_SELECTION_ENABLED = true;
/** Mock feature-flag sever: access-form chrome flags default off. */
const LOGO_ON_ACCESS_FORM_ENABLED = false;
const HIDE_FOOTER_ON_ACCESS_FORM_ENABLED = false;

/** Anonymous viewer session parity fold (pages-horizontal precedent). */
const sessionStatus = "unauthenticated" as
  | "authenticated"
  | "unauthenticated"
  | "loading";

function ViewPageInner() {
  const params = useParams<{ linkId: string }>();
  const linkId = params?.linkId ?? "";
  const searchParams = useSearchParams();
  const { linkData: result, isLoading } = useViewerLinkData(linkId);
  const [storedToken, setStoredToken] = useState<string | undefined>(undefined);
  const [storedEmail, setStoredEmail] = useState<string | undefined>(undefined);
  const urlPasscode = useUrlPasscode();
  const dataroomIndexEnabled = useDataroomIndexDisplayEnabled();

  useEffect(() => {
    // Retrieve token from cookie on component mount
    const cookieToken =
      Cookies.get("pm_vft") || Cookies.get(`pm_drs_flag_${linkId}`);
    const storedEmail = window.localStorage.getItem("papermark.email");
    if (cookieToken) {
      setStoredToken(cookieToken);
      if (storedEmail) {
        setStoredEmail(storedEmail.toLowerCase());
      }
    }
  }, [linkId]);

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-black">
        <LoadingSpinner className="h-20 w-20" />
      </div>
    );
  }

  // The `WORKFLOW_LINK` resolution folds to the id-prefix convention (the
  // clone kernel union has no workflow row type) so the entry-gate surface
  // stays reachable and testable.
  if (linkId.startsWith("workflow_")) {
    return (
      <>
        <CustomMetaTag
          favicon={null}
          enableBranding={false}
          title="Access Workflow | Powered by Papermark"
          description={null}
          imageUrl={null}
          url={`https://www.papermark.com/view/${linkId}`}
        />
        <WorkflowAccessView entryLinkId={linkId} />
      </>
    );
  }

  if (!result || result.status === "notFound") {
    // The upstream `notFound: true` getStaticProps return folds to the
    // viewer not-found surface (client routes can't flip the server 404).
    return <ViewerNotFound reason="loadErrorRefresh" />;
  }

  if (result.status === "frozen") {
    return <ViewerNotFound reason="dataroomClosed" />;
  }

  const linkData = result.linkData;
  const brand: ViewerExperienceBrand | null = linkData.brand;
  const locale = asSupportedLocale(brand?.defaultLanguage ?? "en") ?? "en";

  const {
    email: verifiedEmail,
    d: disableEditEmail,
    previewToken,
    preview,
  } = {
    email: searchParams.get("email") ?? undefined,
    d: searchParams.get("d") ?? undefined,
    previewToken: searchParams.get("previewToken") ?? undefined,
    preview: searchParams.get("preview") ?? undefined,
  } as {
    email: string | undefined;
    d: string | undefined;
    previewToken?: string;
    preview?: string;
  };
  const disableEditPassword = !!disableEditEmail && !!urlPasscode;

  // Anonymous viewer identity — the public viewer session is unauthenticated
  // in the mock domain (the mock session provider serves the (dash) shell),
  // so the session-derived email/id fields resolve empty.
  const userEmail: string | undefined = undefined;
  const userId: string | undefined = undefined;

  // Render the document view for DOCUMENT_LINK
  if (linkData.linkType === "DOCUMENT_LINK") {
    const link: ViewerLinkWithDocument = linkData.link;

    if (!linkData || sessionStatus === "loading") {
      return (
        <>
          <CustomMetaTag
            favicon={link.enableCustomMetatag ? link.metaFavicon : null}
            enableBranding={link.enableCustomMetatag ?? false}
            title={
              link.enableCustomMetatag
                ? (link.metaTitle ?? `${link.document?.name} | Powered by Papermark`)
                : `${link.document?.name} | Powered by Papermark`
            }
            description={link.metaDescription ?? null}
            imageUrl={link.metaImage ?? null}
            url={`https://www.papermark.com/view/${linkId}`}
          />
          <div className="flex h-screen items-center justify-center">
            <LoadingSpinner className="h-20 w-20" />
          </div>
        </>
      );
    }

    const {
      expiresAt,
      emailProtected,
      password: linkPassword,
      enableAgreement,
      isArchived,
    } = link;

    const teamPlan = getPlan().plan;

    // If the link is expired, show a 404 page
    if (expiresAt && new Date(expiresAt) < new Date()) {
      return <ViewerNotFound reason="expired" />;
    }

    if (isArchived) {
      return <ViewerNotFound reason="archived" />;
    }

    return (
      <ViewerI18nProvider locale={locale} resources={{}}>
        <CustomMetaTag
          favicon={link.enableCustomMetatag ? link.metaFavicon : null}
          enableBranding={link.enableCustomMetatag ?? false}
          title={
            link.enableCustomMetatag
              ? (link.metaTitle ?? `${link.document?.name} | Powered by Papermark`)
              : `${link.document?.name} | Powered by Papermark`
          }
          description={link.enableCustomMetatag ? (link.metaDescription ?? null) : null}
          imageUrl={link.enableCustomMetatag ? (link.metaImage ?? null) : null}
          url={`https://www.papermark.com/view/${linkId}`}
        />
        <DocumentView
          link={link}
          userEmail={verifiedEmail ?? storedEmail ?? userEmail}
          userId={userId}
          isProtected={!!(emailProtected || linkPassword || enableAgreement)}
          notionData={{
            rootNotionPageId: null,
            recordMap: null,
            theme: null,
          }}
          brand={brand}
          showPoweredByBanner={link.showBanner || teamPlan === "free"}
          showAccountCreationSlide={link.showBanner || teamPlan === "free"}
          useAdvancedExcelViewer={false}
          previewToken={previewToken}
          disableEditEmail={!!disableEditEmail}
          urlPasscode={urlPasscode}
          disableEditPassword={disableEditPassword}
          hideFooterOnAccessForm={HIDE_FOOTER_ON_ACCESS_FORM_ENABLED}
          logoOnAccessForm={LOGO_ON_ACCESS_FORM_ENABLED}
          token={storedToken}
          verifiedEmail={verifiedEmail}
          annotationsEnabled={ANNOTATIONS_ENABLED}
          textSelectionEnabled={TEXT_SELECTION_ENABLED}
        />
      </ViewerI18nProvider>
    );
  }

  // Render the dataroom view for DATAROOM_LINK
  const link: ViewerLinkWithDataroom = linkData.link;

  if (!link || sessionStatus === "loading") {
    return (
      <>
        <CustomMetaTag
          favicon={link.enableCustomMetatag ? link.metaFavicon : null}
          enableBranding={link.enableCustomMetatag ?? false}
          title={
            link.enableCustomMetatag
              ? (link.metaTitle ?? `${link.dataroom?.name} | Powered by Papermark`)
              : `${link.dataroom?.name} | Powered by Papermark`
          }
          description={link.metaDescription ?? null}
          imageUrl={link.metaImage ?? null}
          url={`https://www.papermark.com/view/${linkId}`}
        />
        <div className="flex h-screen items-center justify-center">
          <LoadingSpinner className="h-20 w-20" />
        </div>
      </>
    );
  }

  const {
    expiresAt,
    emailProtected,
    password: linkPassword,
    enableAgreement,
    isArchived,
  } = link;

  // If the link is expired, show a 404 page
  if (expiresAt && new Date(expiresAt) < new Date()) {
    return <ViewerNotFound reason="expired" />;
  }

  if (isArchived) {
    return <ViewerNotFound reason="archived" />;
  }

  return (
    <ViewerI18nProvider locale={locale} resources={{}}>
      <CustomMetaTag
        favicon={link.enableCustomMetatag ? link.metaFavicon : null}
        enableBranding={link.enableCustomMetatag ?? false}
        title={
          link.enableCustomMetatag
            ? (link.metaTitle ?? `${link.dataroom?.name} | Powered by Papermark`)
            : `${link.dataroom?.name} | Powered by Papermark`
        }
        description={link.enableCustomMetatag ? (link.metaDescription ?? null) : null}
        imageUrl={link.enableCustomMetatag ? (link.metaImage ?? null) : null}
        url={`https://www.papermark.com/view/${linkId}`}
      />
      <DataroomView
        link={link}
        userEmail={verifiedEmail ?? storedEmail ?? userEmail}
        verifiedEmail={verifiedEmail}
        userId={userId}
        isProtected={!!(emailProtected || linkPassword || enableAgreement)}
        brand={brand}
        disableEditEmail={!!disableEditEmail}
        urlPasscode={urlPasscode}
        disableEditPassword={disableEditPassword}
        hideFooterOnAccessForm={HIDE_FOOTER_ON_ACCESS_FORM_ENABLED}
        logoOnAccessForm={LOGO_ON_ACCESS_FORM_ENABLED}
        token={storedToken}
        previewToken={previewToken}
        preview={!!preview}
        dataroomIndexEnabled={dataroomIndexEnabled}
        textSelectionEnabled={TEXT_SELECTION_ENABLED}
      />
    </ViewerI18nProvider>
  );
}

export default function ViewPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center bg-black">
          <LoadingSpinner className="h-20 w-20" />
        </div>
      }
    >
      <ViewPageInner />
    </Suspense>
  );
}
