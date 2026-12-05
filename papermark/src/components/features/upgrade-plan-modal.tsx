"use client";

import { useState } from "react";

import { CrownIcon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  PLAN_NAME_MAP,
  SUGGESTED_UPGRADE_PLAN,
  useBillingStore,
  billingStoreApi,
} from "@/mocks/stores/billing-store";
import type { BasePlan } from "@/mocks/schemas";

/**
 * Sever note (pin `ed19717`): upstream `components/billing/upgrade-plan-modal`
 * posts to the checkout API with an ee plan enum. The clone renders the same
 * dialog chrome and commits the upgrade through the billing store's
 * `upgradePlan` mock (closes trial + appends the paid invoice), with the
 * suggested plan derived from the store's own mapping tables.
 */

interface UpgradePlanModalProps {
  open: boolean;
  setOpen: (open: boolean) => void;
  /** Plan the gated feature points at; the store clamps to a sellable plan. */
  clickedPlan?: BasePlan;
  /** Upstream analytics trigger id (kept for documentation parity). */
  trigger?: string;
}

export function UpgradePlanModal({
  open,
  setOpen,
  clickedPlan = "pro",
  trigger,
}: UpgradePlanModalProps) {
  const plan = useBillingStore();
  const suggested = SUGGESTED_UPGRADE_PLAN[clickedPlan] ?? "business";
  void plan;
  void trigger;
  const [upgrading, setUpgrading] = useState(false);

  const handleUpgrade = async () => {
    setUpgrading(true);
    try {
      await billingStoreApi.getState().upgradePlan(suggested);
      toast.success(`You are now on the ${PLAN_NAME_MAP[suggested]} plan.`);
      setOpen(false);
    } catch {
      toast.error("Failed to upgrade the plan. Please try again.");
    } finally {
      setUpgrading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CrownIcon className="h-5 w-5 text-amber-500" />
            Upgrade to {PLAN_NAME_MAP[suggested]}
          </DialogTitle>
          <DialogDescription>
            This feature is limited on your current plan. Upgrade to unlock
            higher limits and advanced controls.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Maybe later
          </Button>
          <Button onClick={() => void handleUpgrade()} disabled={upgrading}>
            {upgrading ? "Upgrading..." : `Upgrade to ${PLAN_NAME_MAP[suggested]}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
