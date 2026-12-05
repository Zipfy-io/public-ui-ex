"use client";

import { useEffect } from "react";

import { useRouter, useSearchParams } from "next/navigation";

import { toast } from "sonner";

import { usePlanFlags } from "@/lib/hooks/use-plan-flags";
import { trackMockEvent } from "@/mocks/api/event-sink";

import UpgradePlanContainer from "@/components/billing/upgrade-plan-container";
import { SettingsHeader } from "@/components/settings/settings-header";

/**
 * 1:1 port of upstream `pages/settings/billing.tsx` (pin `ed19717`) as the
 * `?section=billing` section body. The GTM bridge (`GTMComponent` +
 * `sendGTMEvent`) folds to the event-sink hub, the AppLayout fold keeps the
 * `<main>` sibling, and the Stripe `success`/`cancel` return-query handshake
 * reads the section route's search params.
 */
export function BillingSection() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { planId } = usePlanFlags();

  useEffect(() => {
    if (searchParams.get("success")) {
      toast.success("Upgrade success!");
      trackMockEvent("User Upgraded", {
        plan: planId,
        $set: { teamPlan: planId },
      });

      // Remove the success query parameter
      router.replace("/settings?section=billing");
    }

    if (searchParams.get("cancel")) {
      trackMockEvent("Stripe Checkout Cancelled", {});

      // Remove the cancel query parameter
      router.replace("/settings?section=billing");
    }
  }, [searchParams, router, planId]);

  return (
    <main className="relative mx-2 mb-10 mt-4 space-y-8 overflow-hidden px-1 sm:mx-3 md:mx-5 md:mt-5 lg:mx-7 lg:mt-8 xl:mx-10">
      <SettingsHeader />

      <UpgradePlanContainer />
    </main>
  );
}
