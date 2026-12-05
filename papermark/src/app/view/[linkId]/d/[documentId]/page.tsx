"use client";

/**
 * @file src/app/view/[linkId]/d/[documentId]/page.tsx
 * @description /view/[linkId]/d/[documentId] dataroom document detail (1:1
 * port of upstream `pages/view/[linkId]/d/[documentId].tsx`, pin `ed19717`).
 * `getStaticProps` folds to the `useViewerLinkDataByDocument(linkId,
 * documentId)` client hydration, `useSession` to the anonymous viewer
 * parity fold, and the severed Notion server fetch keeps `recordMap` null.
 */
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import Cookies from "js-cookie";

import {
  useViewerLinkDataByDocument,
  type ViewerExperienceBrand,
} from "@/mocks/viewer-data";
import { useUrlPasscode } from "@/lib/hooks/use-url-passcode";
import { asSupportedLocale } from "@/lib/viewer-i18n";

import LoadingSpinner from "@/components/ui/loading-spinner";
import CustomMetaTag from "@/components/features/view/custom-metatag";
import DataroomDocumentView from "@/components/features/view/dataroom/dataroom-document-view";
import { ViewerI18nProvider } from "@/components/features/view/viewer-i18n-provider";
import { ViewerNotFound } from "@/components/features/view/viewer-not-found";

/** Mock feature-flag sever: text selection defaults on; chrome flags off. */
const TEXT_SELECTION_ENABLED = true;
const LOGO_ON_ACCESS_FORM_ENABLED = false;
const HIDE_FOOTER_ON_ACCESS_FORM_ENABLED = false;

function DataroomDocumentViewPageInner() {
  const params = useParams<{ linkId: string; documentId: string }>();
  const linkId = params?.linkId ?? "";
  const documentId = params?.documentId ?? "";
  const searchParams = useSearchParams();
  const { link: result, isLoading } = useViewerLinkDataByDocument(
    linkId,
    documentId,
  );
  const [storedToken, setStoredToken] = useState<string | undefined>(undefined);
  const [storedEmail, setStoredEmail] = useState<string | undefined>(undefined);
  const urlPasscode = useUrlPasscode();

  useEffect(() => {
    // Retrieve token from cookie on component mount
    const cookieToken = Cookies.get(`pm_drs_flag_${linkId}`);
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

  if (!result || result.status === "notFound") {
    // The upstream `notFound: true` getStaticProps return folds to the
    // viewer not-found surface (client routes can't flip the server 404).
    return <ViewerNotFound reason="loadErrorRetry" />;
  }

  if (result.status === "frozen") {
    return <ViewerNotFound reason="dataroomClosed" />;
  }

  const { link, brand }: { link: typeof result.link; brand: ViewerExperienceBrand | null } =
    result;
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

  const {
    expiresAt,
    emailProtected,
    password: linkPassword,
    enableAgreement,
    isArchived,
  } = link;

  // Check if the link is expired
  if (expiresAt && new Date(expiresAt) < new Date()) {
    return <ViewerNotFound reason="expired" />;
  }

  // Check if the link is archived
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
            ? (link.metaTitle ??
              `${link.dataroomDocument?.document?.name} | Powered by Papermark`)
            : `${link.dataroomDocument?.document?.name} | Powered by Papermark`
        }
        description={link.enableCustomMetatag ? (link.metaDescription ?? null) : null}
        imageUrl={link.enableCustomMetatag ? (link.metaImage ?? null) : null}
        url={`https://www.papermark.com/view/${linkId}`}
      />
      <DataroomDocumentView
        link={link}
        userEmail={verifiedEmail ?? storedEmail ?? undefined}
        userId={undefined}
        isProtected={!!(emailProtected || linkPassword || enableAgreement)}
        notionData={{
          rootNotionPageId: null,
          recordMap: null,
          theme: null,
        }}
        brand={brand}
        useAdvancedExcelViewer={false}
        previewToken={previewToken}
        disableEditEmail={!!disableEditEmail}
        urlPasscode={urlPasscode}
        disableEditPassword={disableEditPassword}
        hideFooterOnAccessForm={HIDE_FOOTER_ON_ACCESS_FORM_ENABLED}
        logoOnAccessForm={LOGO_ON_ACCESS_FORM_ENABLED}
        token={storedToken}
        verifiedEmail={verifiedEmail}
        preview={!!preview}
        textSelectionEnabled={TEXT_SELECTION_ENABLED}
      />
    </ViewerI18nProvider>
  );
}

export default function DataroomDocumentViewPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center bg-black">
          <LoadingSpinner className="h-20 w-20" />
        </div>
      }
    >
      <DataroomDocumentViewPageInner />
    </Suspense>
  );
}
