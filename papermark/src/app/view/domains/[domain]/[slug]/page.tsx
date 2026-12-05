"use client";

/**
 * @file src/app/view/domains/[domain]/[slug]/page.tsx
 * @description /view/domains/[domain]/[slug] custom-domain viewer mirror
 * (1:1 port of upstream `pages/view/domains/[domain]/[slug]/index.tsx`, pin
 * `ed19717`). `getStaticProps` folds to the `useViewerLinkDataByDomainSlug`
 * client hydration (domain DNS resolution severed to the settings-store
 * lookup); same viewer routing, workflow-entry prefix convention, meta-url
 * (`https://<domain>/<slug>`) and anonymous-session folds as the direct
 * `/view/[linkId]` route.
 */
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import Cookies from "js-cookie";

import { getPlan } from "@/mocks/stores/billing-store";
import {
  useViewerLinkDataByDomainSlug,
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

function DomainViewPageInner() {
  const params = useParams<{ domain: string; slug: string }>();
  const domain = params?.domain ?? "";
  const slug = params?.slug ?? "";
  const searchParams = useSearchParams();
  const { linkData: result, isLoading } = useViewerLinkDataByDomainSlug(
    domain,
    slug,
  );
  const [storedToken, setStoredToken] = useState<string | undefined>(undefined);
  const [storedEmail, setStoredEmail] = useState<string | undefined>(undefined);
  const urlPasscode = useUrlPasscode();
  const dataroomIndexEnabled = useDataroomIndexDisplayEnabled();

  useEffect(() => {
    // Retrieve token from cookie on component mount
    const cookieToken =
      Cookies.get("pm_vft") || Cookies.get(`pm_drs_flag_${slug}`);
    const storedEmail = window.localStorage.getItem("papermark.email");
    if (cookieToken) {
      setStoredToken(cookieToken);
      if (storedEmail) {
        setStoredEmail(storedEmail.toLowerCase());
      }
    }
  }, [slug]);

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
  if (slug.startsWith("workflow_")) {
    return (
      <>
        <CustomMetaTag
          favicon={null}
          enableBranding={false}
          title="Access Workflow | Powered by Papermark"
          description={null}
          imageUrl={null}
          url={`https://${domain}/${slug}`}
        />
        <WorkflowAccessView entryLinkId={slug} domain={domain} slug={slug} />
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
  };
  const disableEditPassword = !!disableEditEmail && !!urlPasscode;

  // Anonymous viewer identity — the public viewer session is unauthenticated
  // in the mock domain (the mock session provider serves the (dash) shell).
  const userEmail: string | undefined = undefined;
  const userId: string | undefined = undefined;

  // Render the document view for DOCUMENT_LINK
  if (linkData.linkType === "DOCUMENT_LINK") {
    const link: ViewerLinkWithDocument = linkData.link;

    if (!linkData || link === undefined) {
      return (
        <>
          <CustomMetaTag
            favicon={link?.enableCustomMetatag ? link.metaFavicon : null}
            enableBranding={link?.enableCustomMetatag ?? false}
            title={`Powered by Papermark`}
            description={null}
            imageUrl={null}
            url={`https://${domain}/${slug}`}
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
          url={`https://${domain}/${slug}`}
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

  if (!link) {
    return (
      <>
        <CustomMetaTag
          favicon={null}
          enableBranding={false}
          title={`Powered by Papermark`}
          description={null}
          imageUrl={null}
          url={`https://${domain}/${slug}`}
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
        url={`https://${domain}/${slug}`}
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

export default function DomainViewPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center bg-black">
          <LoadingSpinner className="h-20 w-20" />
        </div>
      }
    >
      <DomainViewPageInner />
    </Suspense>
  );
}
