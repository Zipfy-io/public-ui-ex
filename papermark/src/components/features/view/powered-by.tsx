/**
 * @file src/components/features/view/powered-by.tsx
 * @description 1:1 port of upstream `components/view/powered-by.tsx`
 * (pin `ed19717`); `react-i18next` folds to the clone's `useViewerTranslation`.
 */
"use client";

import { createPortal } from "react-dom";

import { useViewerTranslation } from "@/lib/viewer-i18n";

export const PoweredBy = ({ linkId }: { linkId: string }) => {
  const { t } = useViewerTranslation("viewer");
  return createPortal(
    <div className="absolute bottom-0 right-0 z-[100] w-fit">
      <div className="p-6">
        <div className="pointer-events-auto relative z-20 flex min-h-8 w-auto items-center justify-end whitespace-nowrap rounded-md bg-black text-white ring-1 ring-white/40 hover:ring-white/90">
          <a
            href={`https://www.papermark.com?utm_campaign=poweredby&utm_medium=poweredby&utm_source=papermark-${linkId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-sm text-sm"
            style={{ paddingInlineStart: "12px", paddingInlineEnd: "12px" }}
          >
            {t("poweredBy.shareDocsVia", "Share docs via")}{" "}
            <span className="font-semibold tracking-tighter">Papermark</span>
          </a>
        </div>
      </div>
    </div>,
    document.body,
  );
};
