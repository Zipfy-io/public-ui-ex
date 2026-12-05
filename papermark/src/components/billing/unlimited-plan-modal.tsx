"use client";

import Link from "next/link";

import { useState } from "react";
import React from "react";

import { CheckIcon } from "lucide-react";
import { toast } from "sonner";

import { PLANS, getPlanFeatures } from "@/lib/billing-plans";
import { createCheckoutSession, confirmCheckout } from "@/mocks/api/checkout";

import {
  type Currency,
  PeriodToggle,
  PlanPrice,
} from "@/components/billing/plan-price";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

/**
 * 1:1 port of upstream `components/billing/unlimited-plan-modal.tsx` (pin
 * `ed19717`). The geo/subscription currency resolution severs to USD; the
 * Stripe checkout POSTs fold to the mock checkout engine.
 */
export function UnlimitedPlanModal({
  children,
  period: externalPeriod,
  currency: externalCurrency,
  open: controlledOpen,
  setOpen: controlledSetOpen,
}: {
  children?: React.ReactNode;
  period?: "monthly" | "yearly";
  currency?: Currency;
  open?: boolean;
  setOpen?: React.Dispatch<React.SetStateAction<boolean>>;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [internalPeriod, setInternalPeriod] = useState<"yearly" | "monthly">(
    externalPeriod ?? "yearly",
  );
  const [loading, setLoading] = useState(false);

  const open = controlledOpen ?? internalOpen;
  const setOpen = controlledSetOpen ?? setInternalOpen;
  const period = internalPeriod;
  const currency: Currency = externalCurrency ?? "usd";

  const unlimitedPlan = PLANS.find(
    (p) => p.name === "Data Rooms Unlimited",
  )!;
  const planFeatures = getPlanFeatures("Data Rooms Unlimited", {
    period,
  });

  const handleUpgrade = () => {
    setLoading(true);
    createCheckoutSession({ plan: "datarooms-unlimited" })
      .then((session) => confirmCheckout(session))
      .then(() => {
        toast.success("Upgraded to Data Rooms Unlimited");
        setOpen(false);
      })
      .catch((err) => {
        alert(err);
      })
      .finally(() => {
        setLoading(false);
      });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {children ? <DialogTrigger asChild>{children}</DialogTrigger> : null}
      <DialogContent
        className="max-h-[90vh] min-h-fit overflow-y-auto bg-gray-50 text-foreground dark:bg-gray-900"
        style={{ width: "90vw", maxWidth: "520px" }}
      >
        <div className="flex flex-col gap-4 p-4 pt-12 sm:p-0">
        <DialogTitle className="sr-only">Data Rooms Unlimited</DialogTitle>

        <div className="flex items-center justify-center gap-2">
          <PeriodToggle value={period} onChange={setInternalPeriod} />
          <span className="text-sm text-[#fb7a00]">(Save up to 35%)</span>
        </div>

        <div className="rounded-xl p-4">
          <div className="relative flex flex-col rounded-lg border border-gray-900 bg-white p-6 shadow-sm dark:border-gray-200 dark:bg-gray-900">
            <span className="absolute -top-3 right-4 rounded bg-gray-900 px-2 py-1 text-xs text-white dark:bg-gray-200 dark:text-gray-900">
              Unlimited
            </span>

            <div className="mb-4 border-b border-gray-200 pb-2 dark:border-gray-700">
              <h3 className="text-xl font-medium text-gray-900 dark:text-white">
                Data Rooms Unlimited
              </h3>
            </div>

            <PlanPrice
              amount={unlimitedPlan.price[period].amount}
              period={period}
              currency={currency}
            />

            <p className="mt-4 text-sm text-gray-600 dark:text-white">
              {planFeatures.featureIntro}
            </p>

            <ul className="mb-6 mt-2 space-y-2 text-sm leading-6 text-gray-600 dark:text-gray-300">
              {planFeatures.features.map((feature, i) => (
                <li key={i} className="flex items-center gap-x-3">
                  <CheckIcon className="h-5 w-5 flex-shrink-0 text-[#fb7a00]" />
                  <span>{feature.text}</span>
                </li>
              ))}
            </ul>

            <div className="mt-auto">
              <Button
                className="w-full bg-gray-800 py-2 text-sm text-white hover:bg-gray-900 hover:text-white dark:bg-gray-100 dark:text-gray-900 dark:hover:bg-gray-200"
                loading={loading}
                onClick={handleUpgrade}
              >
                {loading
                  ? "Redirecting to Stripe..."
                  : `Upgrade to Unlimited ${period.charAt(0).toUpperCase()}${period.slice(1)}`}
              </Button>
            </div>
          </div>
        </div>

        <div className="-mt-2 text-center text-sm text-muted-foreground">
          <p>The only data room plan on the market with no limits!</p>
          <Link
            href="https://cal.com/marcseitz/papermark"
            target="_blank"
            className="underline underline-offset-4 hover:text-foreground"
          >
            Book a demo to learn more
          </Link>
        </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
