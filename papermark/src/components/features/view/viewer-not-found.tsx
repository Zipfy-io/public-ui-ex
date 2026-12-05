/**
 * @file src/components/features/view/viewer-not-found.tsx
 * @description 1:1 port of upstream `components/view/viewer-not-found.tsx`
 * (pin `ed19717`). The upstream `@/pages/404` import folds to a module-local
 * render of the same NotFound DOM (eyebrow/title/message/home-label props
 * verbatim); `react-i18next` folds to the clone's `useViewerTranslation`.
 */
"use client";

import Link from "next/link";

import { useViewerTranslation } from "@/lib/viewer-i18n";

/**
 * Why a visitor is being shown the not-found screen instead of the link.
 *
 * Each reason maps to `viewer.notFound.reasons.<reason>` in the locale files;
 * the value here is the English fallback.
 */
const REASONS = {
  expired: "Sorry, the link you're looking for is expired.",
  archived: "Sorry, the link you're looking for is archived.",
  dataroomClosed: "This data room has been closed and is no longer available.",
  loadErrorRefresh:
    "Sorry, we had trouble loading this link. Please try refreshing.",
  loadErrorRetry:
    "Sorry, we had trouble loading this link. Please try again in a moment.",
  embedOnly: "This page can only be accessed when embedded in another website.",
} as const;

export type ViewerNotFoundReason = keyof typeof REASONS;

export function ViewerNotFound({ reason }: { reason: ViewerNotFoundReason }) {
  const { t } = useViewerTranslation("viewer");

  return (
    <div className="flex min-h-screen flex-col pb-12 pt-16">
      <main className="mx-auto flex w-full max-w-7xl flex-grow flex-col justify-center px-4 sm:px-6 lg:px-8">
        <div className="py-16">
          <div className="text-center">
            <p className="text-sm font-semibold uppercase tracking-wide text-indigo-600">
              {t("notFound.eyebrow", "404 error")}
            </p>
            <h1 className="mt-2 text-4xl font-extrabold tracking-tight text-slate-950 dark:text-gray-100 sm:text-5xl">
              {t("notFound.title", "Page not found.")}
            </h1>
            <p className="mt-2 text-base text-gray-600">
              {t(`notFound.reasons.${reason}`, REASONS[reason])}
            </p>
            <div className="mt-6">
              <Link
                href="/"
                className="text-base font-medium text-indigo-600 hover:text-indigo-500"
              >
                {t("notFound.goHome", "Go back home")}{" "}
                <span aria-hidden="true"> &rarr;</span>
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
