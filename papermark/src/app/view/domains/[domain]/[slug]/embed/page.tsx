"use client";

/**
 * @file src/app/view/domains/[domain]/[slug]/embed/page.tsx
 * @description Custom-domain embeddable viewer mirror (1:1 port of upstream
 * `pages/view/domains/[domain]/[slug]/embed.tsx`, pin `ed19717`). Reuses the
 * domain page's data resolution, gated to iframe embeds; direct access
 * renders `embedOnly`.
 */
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { useAnalytics } from "@/lib/analytics";
import { useUrlPasscode } from "@/lib/hooks/use-url-passcode";
import {
  useViewerLinkDataByDomainSlug,
  type ViewerExperienceBrand,
} from "@/mocks/viewer-data";
import { asSupportedLocale } from "@/lib/viewer-i18n";

import LoadingSpinner from "@/components/ui/loading-spinner";
import DataroomView from "@/components/features/view/dataroom/dataroom-view";
import DocumentView from "@/components/features/view/document-view";
import { ViewerI18nProvider } from "@/components/features/view/viewer-i18n-provider";
import { ViewerNotFound } from "@/components/features/view/viewer-not-found";

function DomainEmbedPageInner() {
  const params = useParams<{ domain: string; slug: string }>();
  const domain = params?.domain ?? "";
  const slug = params?.slug ?? "";
  const searchParams = useSearchParams();
  const { linkData: result, isLoading } = useViewerLinkDataByDomainSlug(
    domain,
    slug,
  );
  const [isEmbedded, setIsEmbedded] = useState<boolean | null>(null);
  const analytics = useAnalytics();
  const urlPasscode = useUrlPasscode();

  useEffect(() => {
    // Only run when the slug is present
    if (!slug) return;

    // Check if the page is embedded in an iframe
    const isInIframe = window !== window.parent;
    setIsEmbedded(isInIframe);

    if (isInIframe) {
      document.body.classList.add("embed-view");

      // Track embed view with referrer information
      const referrer = document.referrer;
      const embedSource = referrer ? new URL(referrer).hostname : "direct";

      analytics.capture("Embedded Link Loaded", {
        domain,
        slug,
        embedSource,
        url: referrer || "unknown",
        userAgent: window.navigator.userAgent,
      });

      return () => document.body.classList.remove("embed-view");
    }
  }, [domain, slug, analytics]);

  // Show loading state while checking
  if (isEmbedded === null || isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <LoadingSpinner className="h-20 w-20" />
      </div>
    );
  }

  // Block direct access
  if (!isEmbedded) {
    return <ViewerNotFound reason="embedOnly" />;
  }

  if (!result || result.status !== "ok") {
    return <ViewerNotFound reason="loadErrorRefresh" />;
  }

  const linkData = result.linkData;
  const brand: ViewerExperienceBrand | null = linkData.brand;
  const locale = asSupportedLocale(brand?.defaultLanguage ?? "en") ?? "en";

  const {
    email: verifiedEmail,
    d: disableEditEmail,
    previewToken,
  } = {
    email: searchParams.get("email") ?? undefined,
    d: searchParams.get("d") ?? undefined,
    previewToken: searchParams.get("previewToken") ?? undefined,
  };
  const disableEditPassword = !!disableEditEmail && !!urlPasscode;
  const { linkType } = linkData;

  // Render the document view for DOCUMENT_LINK
  if (linkType === "DOCUMENT_LINK") {
    const { link } = linkData;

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
        <div className="h-screen w-full overflow-hidden">
          <DocumentView
            link={link}
            userEmail={verifiedEmail}
            userId={null}
            isProtected={!!(emailProtected || linkPassword || enableAgreement)}
            notionData={{
              rootNotionPageId: null,
              recordMap: null,
              theme: null,
            }}
            brand={brand}
            showPoweredByBanner={linkData.link.showBanner}
            showAccountCreationSlide={linkData.link.showBanner}
            useAdvancedExcelViewer={false}
            previewToken={previewToken}
            disableEditEmail={!!disableEditEmail}
            urlPasscode={urlPasscode}
            disableEditPassword={disableEditPassword}
            hideFooterOnAccessForm={false}
            verifiedEmail={verifiedEmail}
            isEmbedded
          />
        </div>
      </ViewerI18nProvider>
    );
  }

  // Render the dataroom view for DATAROOM_LINK
  const { link } = linkData;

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
      <div className="h-screen w-full overflow-hidden">
        <DataroomView
          link={link}
          userEmail={verifiedEmail}
          userId={null}
          isProtected={!!(emailProtected || linkPassword || enableAgreement)}
          brand={brand}
          previewToken={previewToken}
          disableEditEmail={!!disableEditEmail}
          urlPasscode={urlPasscode}
          disableEditPassword={disableEditPassword}
          hideFooterOnAccessForm={false}
          verifiedEmail={verifiedEmail}
          isEmbedded
        />
      </div>
    </ViewerI18nProvider>
  );
}

export default function DomainEmbedPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center">
          <LoadingSpinner className="h-20 w-20" />
        </div>
      }
    >
      <DomainEmbedPageInner />
    </Suspense>
  );
}
