"use client";

/**
 * Port of upstream `components/navigation-menu.tsx` (pin `ed19717`) — the
 * legacy sticky tab-nav (`NavMenu`) with the pages-router pathname probes
 * and the limited-plan Crown rows. Folds: `router.pathname` probes port to
 * `usePathname()` (the `/datarooms/[id]` template equality folds to a
 * real-pathname regex — active only on the detail root, pitfall-128
 * special-cases verbatim); the ee `PlanEnum` folds to the clone `BasePlan`
 * union; and the trigger-wrapper `UpgradePlanModal` (`highlightItem` prop
 * dropped — absent from the controlled-only clone API, pitfall-114) folds
 * to a per-item controlled instance with local open state. At the pin the
 * settings family renders `SettingsNav` (the documented `?section=` fold),
 * so this stays a 1:1 legacy seam like the SHELL-004 root trio.
 */

import Link from "next/link";
import { usePathname } from "next/navigation";

import * as React from "react";

import { useState } from "react";

import { CrownIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import type { BasePlan } from "@/lib/types";

import { Separator } from "@/components/ui/separator";

import { UpgradePlanModal } from "@/components/features/upgrade-plan-modal";

type Props = {
  navigation: {
    label: string;
    href: string;
    segment: string | null;
    tag?: string;
    disabled?: boolean;
    limited?: boolean;
    clickedPlan?: BasePlan;
    highlightItem?: string[];
  }[];
  className?: string;
};

export const NavMenu: React.FC<React.PropsWithChildren<Props>> = ({
  navigation,
  className,
}) => {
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
  const pathname = usePathname();
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  // active is true if the segment included in the pathname, but not if it's the root pathname. unless the segment is the root pathname.
  let active =
    pathname.includes(segment as string) &&
    segment !== "/datarooms/[id]";

  // Upstream probes the template pathname equality (`router.pathname ===
  // "/datarooms/[id]"`); on real pathnames that folds to the detail-root
  // match (one id segment, no sub-path).
  if (segment === "/datarooms/[id]") {
    active = /^\/datarooms\/[^/]+$/.test(pathname);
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

  void highlightItem; // the clone upgrade modal has no highlight surface (documentation parity)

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
        <>
          <button
            type="button"
            onClick={() => setUpgradeOpen(true)}
            className="text-content-subtle hover:bg-background-subtle -mx-3 flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted hover:text-primary"
          >
            {label}
            <CrownIcon className="h-4 w-4 text-muted-foreground" />
          </button>
          <UpgradePlanModal
            open={upgradeOpen}
            setOpen={setUpgradeOpen}
            clickedPlan={clickedPlan ?? "datarooms-plus"}
            trigger={label}
          />
        </>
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
