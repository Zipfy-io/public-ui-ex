"use client";

/**
 * Settings navigation — the `?section=` query-param fold of the upstream
 * `components/navigation-menu.tsx` NavMenu (pin `ed19717`). Upstream matched
 * the active tab on `router.pathname` (`/settings/<segment>`); the clone
 * hosts every section on the single `/settings` route, so activation matches
 * the `section` search param instead. The `/datarooms/[id]`, permissions and
 * analytics special cases stay verbatim for surface parity (they never fire
 * on `/settings`).
 */

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

import * as React from "react";

import { CrownIcon } from "lucide-react";

import { cn } from "@/lib/utils";

import { Separator } from "@/components/ui/separator";

type Props = {
  navigation: {
    label: string;
    href: string;
    segment: string | null;
    tag?: string;
    disabled?: boolean;
    limited?: boolean;
    clickedPlan?: string;
    highlightItem?: string[];
  }[];
  className?: string;
};

export const SettingsNav: React.FC<Props> = ({ navigation, className }) => {
  return (
    <nav
      className={cn(
        "sticky top-0 z-10 bg-background dark:bg-gray-900 md:top-0",
        className,
      )}
    >
      <div className="flex w-full items-center overflow-x-auto px-1 sm:px-4 sm:pl-1">
        <ul className="flex flex-row gap-4">
          {navigation.map(
            ({
              label,
              href,
              segment,
              tag,
              disabled,
              limited,
              clickedPlan,
              highlightItem,
            }) => (
              <SettingsNavItem
                key={label}
                label={label}
                href={href}
                segment={segment}
                tag={tag}
                disabled={disabled}
                limited={limited}
                clickedPlan={clickedPlan}
                highlightItem={highlightItem}
              />
            ),
          )}
        </ul>
      </div>
      <Separator />
    </nav>
  );
};

const SettingsNavItem: React.FC<Props["navigation"][0]> = ({
  label,
  href,
  segment,
  tag,
  disabled,
  limited,
  clickedPlan,
  highlightItem,
}) => {
  void clickedPlan;
  void highlightItem;
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const section = searchParams.get("section") ?? "general";
  // active is true if the section param matches the segment (the upstream
  // pathname-contains check folds to the query-param equality on the single
  // `/settings` route).
  let active = segment !== null && section === segment;

  if (segment === "/datarooms/[id]") {
    active = pathname === "/datarooms/[id]";
  }

  // Special case for permissions - also active when pathname includes "groups"
  // but NOT when it's within settings (like settings/file-permissions)
  if (segment === "permissions") {
    active =
      (pathname.includes("permissions") && !pathname.includes("settings")) ||
      pathname.includes("groups");
  }

  if (segment === "analytics" && pathname.includes("groups")) {
    active = false;
  }

  return (
    <li
      key={label}
      className={cn(
        "flex shrink-0 list-none border-b-2 border-transparent p-2",
        {
          "border-primary": active,
          hidden: disabled,
        },
      )}
    >
      {limited ? (
        // The clone `UpgradePlanModal` is controlled-only, so the trigger
        // wrapper folds to the crown glyph (pitfall-114).
        <div className="text-content-subtle hover:bg-background-subtle -mx-3 flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted hover:text-primary">
          {label}
          <CrownIcon className="h-4 w-4 text-muted-foreground" />
        </div>
      ) : (
        <Link
          href={href}
          scroll={false}
          className={cn(
            "text-content-subtle hover:bg-background-subtle -mx-3 flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted hover:text-primary",
            {
              "text-primary": active,
            },
          )}
        >
          {label}
          {tag ? (
            <div className="text-content-subtle rounded border bg-background px-1 py-0.5 font-mono text-xs">
              {tag}
            </div>
          ) : null}
        </Link>
      )}
    </li>
  );
};
