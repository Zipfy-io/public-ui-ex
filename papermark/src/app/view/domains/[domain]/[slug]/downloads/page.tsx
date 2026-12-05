"use client";

/**
 * @file src/app/view/domains/[domain]/[slug]/downloads/page.tsx
 * @description Custom-domain downloads mirror (1:1 port of upstream
 * `pages/view/domains/[domain]/[slug]/downloads.tsx`, pin `ed19717`) —
 * renders the `DownloadsPanel` over the domain-resolved link.
 */
import { useParams } from "next/navigation";
import { Suspense } from "react";

import { Loader2 } from "lucide-react";

import { DownloadsPanel } from "@/components/features/view/dataroom/downloads-panel";
import { ViewerI18nProvider } from "@/components/features/view/viewer-i18n-provider";
import { DEFAULT_LOCALE } from "@/lib/viewer-i18n";

function DomainViewDownloadsPageInner() {
  const params = useParams<{ domain: string; slug: string }>();
  const slug = params?.slug ?? undefined;

  if (!slug) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return <DownloadsPanel linkId={slug} />;
}

export default function DomainViewDownloadsPage() {
  return (
    <ViewerI18nProvider locale={DEFAULT_LOCALE} resources={{}}>
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        }
      >
        <DomainViewDownloadsPageInner />
      </Suspense>
    </ViewerI18nProvider>
  );
}
