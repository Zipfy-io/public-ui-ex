"use client";

/**
 * Port of upstream `components/billing/pro-banner.tsx` (pin `ed19717`) — the
 * sidebar's Business upgrade banner (7-day cookie dismissal). The
 * trigger-wrapper upgrade modal folds to a controlled instance driven by
 * local state (pitfall-114 norm).
 */

import { Dispatch, SetStateAction, useState } from "react";

import Cookies from "js-cookie";

import { UpgradePlanModal } from "@/components/features/upgrade-plan-modal";
import X from "@/components/shared/icons/x";
import { Button } from "@/components/ui/button";

export default function ProBanner({
  setShowProBanner,
}: {
  setShowProBanner: Dispatch<SetStateAction<boolean | null>>;
}) {
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  const handleHideBanner = () => {
    setShowProBanner(false);
    Cookies.set("hideProBanner", "pro-banner", {
      expires: 7,
    });
  };

  return (
    <aside className="relative mb-2 flex w-full flex-col justify-center rounded-lg border border-gray-700 bg-background p-4 text-foreground">
      <button
        type="button"
        onClick={handleHideBanner}
        className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-accent data-[state=open]:text-muted-foreground"
      >
        <X className="h-4 w-4" />
        <span className="sr-only">Close</span>
      </button>
      <div className="flex space-x-2">
        <span className="text-sm font-bold">✨ Papermark Business ✨</span>
      </div>
      <p className="my-4 text-sm">
        Upgrade to unlock custom branding, team members, domains and data rooms.
      </p>
      <div className="flex">
        <Button type="button" className="grow" onClick={() => setUpgradeOpen(true)}>
          Upgrade
        </Button>
      </div>
      <UpgradePlanModal
        open={upgradeOpen}
        setOpen={setUpgradeOpen}
        clickedPlan="business"
        trigger="pro_banner"
      />
    </aside>
  );
}
