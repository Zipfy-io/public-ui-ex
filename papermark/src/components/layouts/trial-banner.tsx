"use client";

/**
 * Port of upstream `components/layouts/trial-banner.tsx` (pin `ed19717`) —
 * the Data Room Plus trial countdown banner rendered under the shell header.
 * The plan/trial reads fold to the billing store (MOCK-006): `usePlan()`
 * serves the `TrialInfo` slice and the upgrade CTA reuses the clone's
 * controlled-only `UpgradePlanModal` (local open state drives it).
 */

import { Dispatch, SetStateAction, useEffect, useState } from "react";

import Cookies from "js-cookie";
import { CrownIcon } from "lucide-react";

import { UpgradePlanModal } from "@/components/features/upgrade-plan-modal";
import {
  Alert,
  AlertClose,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert";
import { usePlan } from "@/mocks/hooks/use-mock-billing";
import { useDatarooms } from "@/mocks/hooks/use-mock-datarooms";
import { useTeamContext } from "@/mocks/providers/team-provider";

/**
 * Verbatim upstream `daysLeft` (pin `ed19717`, `lib/utils.ts`) — complete
 * days remaining until `start + maxDays`, floored.
 */
function daysLeft(start: Date, maxDays: number): number {
  const now = new Date();
  const endPeriodDate = new Date(start);
  endPeriodDate.setDate(start.getDate() + maxDays);

  const diffInMilliseconds = endPeriodDate.getTime() - now.getTime();

  return Math.floor(diffInMilliseconds / (1000 * 60 * 60 * 24));
}

export default function TrialBanner() {
  const { trialInfo, inTrial } = usePlan();
  const isTrial = inTrial;
  const [showTrialBanner, setShowTrialBanner] = useState<boolean | null>(null);

  useEffect(() => {
    if (Cookies.get("hideTrialBanner") !== "trial-banner" && isTrial) {
      setShowTrialBanner(true);
    } else {
      setShowTrialBanner(false);
    }
  }, [isTrial]);

  if (isTrial && showTrialBanner) {
    return (
      <TrialBannerComponent
        setShowTrialBanner={setShowTrialBanner}
        trialEndsAt={trialInfo.trialEndsAt}
      />
    );
  }

  return null;
}

function TrialBannerComponent({
  setShowTrialBanner,
  trialEndsAt,
}: {
  setShowTrialBanner: Dispatch<SetStateAction<boolean | null>>;
  trialEndsAt: string | null;
}) {
  const { currentTeam } = useTeamContext();
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  const handleHideBanner = () => {
    setShowTrialBanner(false);
    Cookies.set("hideTrialBanner", "trial-banner", {
      expires: 1,
    });
  };

  const { datarooms } = useDatarooms();

  // Prefer the explicit trialEndsAt override when set (e.g. after a manual
  // trial extension); otherwise fall back to the legacy "7d from first
  // dataroom or team creation" computation.
  let trialDaysLeft = 0;
  if (trialEndsAt) {
    trialDaysLeft = daysLeft(new Date(trialEndsAt), 0);
  } else {
    trialDaysLeft = daysLeft(
      new Date(
        datarooms[0]?.createdAt ??
          currentTeam?.createdAt ??
          new Date(),
      ),
      7,
    );
  }

  const isExpired = trialDaysLeft <= 0;

  return (
    <div className="mx-2 my-2 mb-2 hidden md:block">
      <Alert
        variant="default"
        className={
          isExpired ? "border-2 border-red-500 dark:border-red-600" : ""
        }
      >
        <CrownIcon className="h-4 w-4" />
        <AlertTitle className="pr-6">
          {isExpired
            ? "Your Data Room Plus trial has expired"
            : `Data Room Plus trial: ${trialDaysLeft} days left`}
        </AlertTitle>
        <AlertDescription className="pr-6">
          {isExpired ? (
            <>
              <span
                className="cursor-pointer font-bold text-black underline underline-offset-4 hover:text-gray-700 dark:text-white dark:hover:text-gray-300"
                onClick={() => setUpgradeOpen(true)}
              >
                Upgrade to keep access
              </span>{" "}
              to unlimited data rooms, custom domains, and granular permissions
            </>
          ) : (
            <>
              You&apos;re on the{" "}
              <span className="font-bold">Data Rooms</span> trial.{" "}
              <span
                className="cursor-pointer font-bold text-orange-500 underline underline-offset-4 hover:text-orange-600"
                onClick={() => setUpgradeOpen(true)}
              >
                Upgrade
              </span>{" "}
              to keep unlimited data rooms, custom domains, and advanced access
              controls
            </>
          )}
        </AlertDescription>
        <AlertClose onClick={handleHideBanner} />
      </Alert>
      {/* Upstream wraps each CTA span in the trigger-wrapper modal; the clone
          modal is controlled-only, so one shared instance serves both spans. */}
      <UpgradePlanModal
        open={upgradeOpen}
        setOpen={setUpgradeOpen}
        clickedPlan="datarooms"
        trigger="trial_navbar"
      />
    </div>
  );
}
