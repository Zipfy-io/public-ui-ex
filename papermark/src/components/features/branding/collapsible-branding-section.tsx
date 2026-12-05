"use client";

import { useState } from "react";

import { ChevronDownIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * PAGE-1504.1 (rebuilt — blueprint deviation #6): collapsible section shell
 * of the team-brand editor (catalog-named `collapsible-branding-section`,
 * upstream `ee/features/branding/components/` absent from the checkout).
 * Sections of the editor fold behind a chevron header; children stay
 * mounted so draft state survives collapsing.
 */
export function CollapsibleBrandingSection({
  title,
  description,
  defaultOpen = false,
  children,
}: {
  title: string;
  description?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState<boolean>(defaultOpen);

  return (
    <div className="rounded-lg border">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 p-4 text-left"
      >
        <span>
          <span className="block text-sm font-medium text-foreground">
            {title}
          </span>
          {description ? (
            <span className="mt-0.5 block text-xs text-muted-foreground">
              {description}
            </span>
          ) : null}
        </span>
        <ChevronDownIcon
          className={cn(
            "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180",
          )}
        />
      </button>
      {open ? <div className="border-t p-4">{children}</div> : null}
    </div>
  );
}
