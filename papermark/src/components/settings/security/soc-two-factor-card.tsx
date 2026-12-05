"use client";

import { ShieldCheckIcon } from "lucide-react";

import { usePlanFlags } from "@/lib/hooks/use-plan-flags";

import { UpgradePlanModal } from "@/components/features/upgrade-plan-modal";
import { Button } from "@/components/ui/button";
import { useState } from "react";

/**
 * The SOC 2 / 2FA static card of upstream `pages/settings/security.tsx` (pin
 * `ed19717`) — the static enterprise-certification state with the
 * Datarooms-Plus upgrade gate. The trigger-wrapper `UpgradePlanModal` folds
 * to the clone's controlled-only modal (pitfall-114).
 */
export function SocTwoFactorCard() {
  const { isDataroomsPlus } = usePlanFlags();
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  return (
    <div className="rounded-lg border border-muted p-6 sm:p-10">
      <div className="flex items-start space-x-3">
        <ShieldCheckIcon className="mt-0.5 h-5 w-5 text-muted-foreground" />
        <div className="space-y-1">
          <h2 className="text-xl font-medium">SOC 2 Type II Certification</h2>
          <p className="text-sm text-muted-foreground">
            SOC 2 Type II certification ensures that your data is handled with
            the highest security standards. Available on the Data Rooms Plus
            plan and above.
          </p>
          {isDataroomsPlus ? (
            <p className="mt-2 text-sm text-muted-foreground">
              Your team is SOC 2 Type II certified. Contact support for
              certification documents.
            </p>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              <span
                onClick={() => setUpgradeOpen(true)}
                className="cursor-pointer font-medium underline"
              >
                Upgrade to Data Rooms Plus
              </span>{" "}
              to get SOC 2 Type II certification for your team.
            </p>
          )}
        </div>
      </div>

      {upgradeOpen ? (
        <UpgradePlanModal
          clickedPlan="datarooms-plus"
          trigger="soc2_upgrade"
          open={upgradeOpen}
          setOpen={setUpgradeOpen}
        />
      ) : null}
    </div>
  );
}
