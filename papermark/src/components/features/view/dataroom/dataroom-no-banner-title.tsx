"use client";

/**
 * @file src/components/features/view/dataroom/dataroom-no-banner-title.tsx
 * @description 1:1 port of upstream
 * `components/view/dataroom/dataroom-no-banner-title.tsx` (pin `ed19717`).
 * Dataroom title block rendered when the brand hides the banner.
 */
import { formatDateLocalized } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useViewerTranslation } from "@/lib/viewer-i18n";

import { useViewerSurfaceTheme } from "@/components/features/view/viewer/viewer-surface-theme";

export function DataroomNoBannerTitle({
  name,
  lastUpdatedAt,
  showLastUpdated,
  className,
}: {
  name: string;
  lastUpdatedAt?: Date | string | null;
  showLastUpdated?: boolean;
  className?: string;
}) {
  const { usesLightText, palette, } = useViewerSurfaceTheme();
  const { t, locale } = useViewerTranslation("dataroom");

  return (
    <div className={cn("min-w-0", className)}>
      <div
        className={cn(
          "text-3xl",
          !usesLightText && "text-foreground",
        )}
        style={usesLightText ? { color: palette.textColor } : undefined}
      >
        {name}
      </div>
      {showLastUpdated && lastUpdatedAt ? (
        <time
          className={cn(
            "mt-0.5 block text-sm",
            !usesLightText && "text-muted-foreground",
          )}
          dateTime={new Date(lastUpdatedAt).toISOString()}
          style={
            usesLightText ? { color: palette.mutedTextColor } : undefined
          }
        >
          {t("shell.lastUpdated", "Last updated {{date}}", {
            vars: { date: formatDateLocalized(lastUpdatedAt, locale) },
          })}
        </time>
      ) : null}
    </div>
  );
}
