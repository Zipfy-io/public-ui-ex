"use client";

/**
 * @file src/app/view/[linkId]/downloads/page.tsx
 * @description /view/[linkId]/downloads panel route (1:1 port of upstream
 * `pages/view/[linkId]/downloads.tsx`, pin `ed19717`). `getServerSideProps`
 * folds to the route param (the severed dataroom-brand locale lookup keeps
 * the English default), rendering the `DownloadsPanel` over the link id.
 */
import { useParams } from "next/navigation";
import { Suspense } from "react";

import { Loader2 } from "lucide-react";

import { DownloadsPanel } from "@/components/features/view/dataroom/downloads-panel";
import { ViewerI18nProvider } from "@/components/features/view/viewer-i18n-provider";
import { DEFAULT_LOCALE } from "@/lib/viewer-i18n";

function ViewDownloadsPageInner() {
  const params = useParams<{ linkId: string }>();
  const linkId = params?.linkId ?? undefined;

  if (!linkId) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return <DownloadsPanel linkId={linkId} />;
}

export default function ViewDownloadsPage() {
  return (
    <ViewerI18nProvider locale={DEFAULT_LOCALE} resources={{}}>
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        }
      >
        <ViewDownloadsPageInner />
      </Suspense>
    </ViewerI18nProvider>
  );
}
