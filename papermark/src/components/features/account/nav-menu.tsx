"use client";

/**
 * @file src/components/features/account/nav-menu.tsx
 * @description 1:1 port of upstream `components/navigation-menu.tsx` (pin
 * `ed19717`) with the account-family folds: `next/router` folds to the App
 * Router `usePathname`, the ee/stripe `PlanEnum` narrows to the clone plan
 * union, and the `limited` upgrade branch renders the crown glyph without
 * the trigger-wrapper modal (the clone `UpgradePlanModal` is controlled-only
 * — pitfall-114). The `/datarooms/[id]` and permissions special cases stay
 * verbatim for parity.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";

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

export const NavMenu: React.FC<Props> = ({ navigation, className }) => {
  return (
    <nav
      className={cn("sticky top-0 z-10 bg-background dark:bg-gray-900 md:top-0", className)}
    >
      <div className="flex w-full items-center overflow-x-auto px-1 sm:px-4 sm:pl-1">
        <ul className="flex flex-row gap-4">
          {navigation.map(
            ({ label, href, segment, tag, disabled, limited, clickedPlan, highlightItem }) => (
              <NavItem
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

const NavItem: React.FC<Props["navigation"][0]> = ({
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
  // active is true if the segment included in the pathname, but not if it's the root pathname. unless the segment is the root pathname.
  let active =
    pathname.includes(segment as string) &&
    segment !== "/datarooms/[id]";

  if (segment === "/datarooms/[id]") {
    active = pathname === "/datarooms/[id]";
  }

  // Special case for permissions - also active when pathname includes "groups"
  // but NOT when it's within settings (like settings/file-permissions)
  if (segment === "permissions") {
    active =
      (pathname.includes("permissions") &&
        !pathname.includes("settings")) ||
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
        // wrapper folds to the crown glyph (the account family never sets
        // `limited`; the branch stays for surface parity).
        <div className="text-content-subtle hover:bg-background-subtle -mx-3 flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted hover:text-primary">
          {label}
          <CrownIcon className="h-4 w-4 text-muted-foreground" />
        </div>
      ) : (
        <Link
          href={href}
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
