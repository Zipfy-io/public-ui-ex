"use client";

import { useState } from "react";

import { useRouter } from "next/navigation";

import { MoreVertical, SquareXIcon } from "lucide-react";
import { toast } from "sonner";

import { PLAN_DISPLAY_NAME, type PlanDisplayName } from "@/lib/billing-plans";
import { usePlanFlags } from "@/lib/hooks/use-plan-flags";
import { createBillingPortalSession } from "@/mocks/api/checkout";
import { simulateAsync } from "@/mocks/simulate-async";

import { UpgradePlanModalWithDiscount } from "@/components/billing/upgrade-plan-modal-with-discount";
import Stripe from "@/components/shared/icons/stripe";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { UpgradeButton } from "@/components/ui/upgrade-button";

/**
 * 1:1 port of upstream `components/billing/upgrade-plan-container.tsx` (pin
 * `ed19717`). The Stripe billing-manage POSTs sever to the mock checkout
 * engine: `createBillingPortalSession` for the portal/cancellation items and
 * the mock checkout for plan changes; the ee `CancellationModal` (absent from
 * the checkout) folds into the portal item, and `/settings/billing/upgrade`
 * / `/settings/billing/invoices` fold to the `?section=` contract.
 */
export default function UpgradePlanContainer() {
  const router = useRouter();
  const [loading, setLoading] = useState<boolean>(false);
  const [unpauseLoading, setUnpauseLoading] = useState<boolean>(false);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState<boolean>(false);
  const {
    plan,
    planId,
    isFree,
    isDataroomsPlus,
    isDataroomsPremium,
    isDataroomsUnlimited,
    isPaused,
    isCancelled,
    startsAt,
    endsAt,
    pauseStartsAt,
    discount,
  } = usePlanFlags();

  const goToUpgrade = () => setUpgradeModalOpen(true);
  const goToInvoices = () => router.push("/settings?section=invoices");

  const manageSubscription = async ({
    type,
  }: {
    type:
      | "manage"
      | "invoices"
      | "subscription_update"
      | "payment_method_update"
      | "cancellation";
  }) => {
    setLoading(true);
    const toastId = toast.loading("Redirecting to Stripe...");

    try {
      const { url } = await createBillingPortalSession();
      toast.success(`Opening billing portal (${type})...`, { id: toastId });
      router.push("/settings?section=billing");
      void url;
    } catch (err) {
      toast.error("Failed to open Stripe. Please try again.", {
        id: toastId,
      });
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const handleUnpauseSubscription = async () => {
    setUnpauseLoading(true);

    try {
      // The seeded plan is never paused — the unpause endpoint severs to the
      // simulated store refresh (reachable only after a portal pause, which
      // the mock domain does not persist).
      await simulateAsync(true);
      toast.success("Subscription unpaused successfully!");
    } catch (error) {
      console.error(error);
    } finally {
      setUnpauseLoading(false);
    }
  };

  const handleReactivateSubscription = async () => {
    setUnpauseLoading(true);

    try {
      // The seeded plan is never cancelled — same sever as the unpause branch.
      await simulateAsync(true);
      toast.success("Subscription reactivated successfully!");
    } catch (error) {
      console.error(error);
    } finally {
      setUnpauseLoading(false);
    }
  };

  const isBillingCycleCurrent = () => {
    if (!startsAt || !endsAt) return false;
    const currentDate = new Date();
    return currentDate >= new Date(startsAt) && currentDate <= new Date(endsAt);
  };

  const getDiscountText = () => {
    if (!discount) return null;

    let discountText = "";
    if (discount.percentOff) {
      discountText = `${discount.percentOff}% off`;
    } else if (discount.amountOff) {
      discountText = `$${(discount.amountOff / 100).toFixed(2)} off`;
    }

    return discountText;
  };

  const planTitle = isDataroomsUnlimited
    ? "Unlimited"
    : isDataroomsPremium
      ? "Premium"
      : isDataroomsPlus
        ? "Datarooms+"
        : (PLAN_DISPLAY_NAME[planId] ??
          plan.plan.charAt(0).toUpperCase() + plan.plan.slice(1));

  const BillingPortalItem = () => (
    <DropdownMenuItem
      onClick={() => manageSubscription({ type: "manage" })}
      disabled={loading}
    >
      <Stripe className="h-4 w-4 rounded-[3px]" />
      Open billing portal
    </DropdownMenuItem>
  );

  const ButtonList = () => {
    if (isFree) {
      return (
        <UpgradeButton
          text=""
          customText="Upgrade"
          onClick={goToUpgrade}
        />
      );
    }

    if (isCancelled) {
      return (
        <>
          <Button onClick={handleReactivateSubscription} loading={unpauseLoading}>
            Reactivate subscription
          </Button>
          <Button variant="outline" onClick={goToInvoices}>
            View invoices
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="h-9 w-9 p-0">
                <MoreVertical className="h-4 w-4" />
                <span className="sr-only">More options</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <BillingPortalItem />
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      );
    }

    if (isPaused) {
      return (
        <>
          <Button onClick={handleUnpauseSubscription} loading={unpauseLoading}>
            Unpause subscription
          </Button>
          <Button variant="outline" onClick={goToInvoices}>
            View invoices
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="h-9 w-9 p-0">
                <MoreVertical className="h-4 w-4" />
                <span className="sr-only">More options</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <BillingPortalItem />
              <DropdownMenuItem
                onClick={() => manageSubscription({ type: "cancellation" })}
                disabled={loading}
              >
                <SquareXIcon className="h-4 w-4" />
                Cancel subscription
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      );
    }

    return (
      <>
        <Button onClick={goToUpgrade}>Manage plan</Button>
        <Button variant="outline" onClick={goToInvoices}>
          View invoices
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-9 w-9 p-0">
              <MoreVertical className="h-4 w-4" />
              <span className="sr-only">More options</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <BillingPortalItem />
            <DropdownMenuItem onClick={() => manageSubscription({ type: "cancellation" })}>
              <SquareXIcon className="h-4 w-4" />
              Cancel subscription
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </>
    );
  };

  return (
    <>
      <div className="rounded-lg border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
        <div className="flex flex-col items-start justify-between gap-3 p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">
              {planTitle} Plan
            </h2>
            {!isCancelled && startsAt && endsAt && isBillingCycleCurrent() && (
              <p className="text-sm text-gray-500 dark:text-gray-400">
                <span className="font-medium text-foreground">
                  Current billing cycle:{" "}
                </span>
                {new Date(startsAt).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
                {" - "}
                {new Date(endsAt).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </p>
            )}
            {isPaused && pauseStartsAt && (
              <p className="text-sm text-gray-500 dark:text-gray-400">
                <span className="font-medium text-foreground">
                  Subscription{" "}
                  {new Date(pauseStartsAt) > new Date()
                    ? "will pause on"
                    : "paused on"}
                  :{" "}
                </span>
                {new Date(pauseStartsAt).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </p>
            )}
            {isCancelled && endsAt && (
              <p className="text-sm text-gray-500 dark:text-gray-400">
                <span className="font-medium text-foreground">
                  Subscription cancels on:{" "}
                </span>
                {new Date(endsAt).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </p>
            )}
            {discount && getDiscountText() && (
              <div className="inline-flex items-center rounded-md bg-green-50 px-2 py-1 text-xs font-medium text-green-700 ring-1 ring-inset ring-green-600/20 dark:bg-green-400/10 dark:text-green-400 dark:ring-green-400/30">
                🎉 {getDiscountText()} applied
              </div>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {ButtonList()}
          </div>
        </div>
      </div>

      {upgradeModalOpen ? (
        <UpgradePlanModalWithDiscount
          clickedPlan={planId as PlanDisplayName}
          trigger="upgrade_plan_container"
          open={upgradeModalOpen}
          setOpen={setUpgradeModalOpen}
        />
      ) : null}
    </>
  );
}
