"use client";

import { Dispatch, SetStateAction, useState } from "react";

import { CheckIcon, Sparkles, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Cookies from "js-cookie";

import {
  PLANS,
  getPlanFeatures,
  type PlanDisplayName,
} from "@/lib/billing-plans";
import { usePlanFlags } from "@/lib/hooks/use-plan-flags";
import { cn } from "@/lib/utils";

import { UpgradePlanModalWithDiscount } from "@/components/billing/upgrade-plan-modal-with-discount";
import { Button } from "@/components/ui/button";

/**
 * 1:1 port of upstream `components/billing/yearly-upgrade-banner.tsx` (pin
 * `ed19717`). The trigger-wrapper `UpgradePlanModal` folds to the clone's
 * controlled-only `UpgradePlanModalWithDiscount` (pitfall-114), and the
 * `/settings/billing/upgrade` compare-plans link folds to opening the same
 * modal (the clone's single upgrade surface — the standalone upgrade page is
 * out of the PAGE-1101..1115 section scope).
 */
export default function YearlyUpgradeBanner({
  setShowBanner,
}: {
  setShowBanner: Dispatch<SetStateAction<boolean | null>>;
}) {
  const { planId } = usePlanFlags();
  const [modalOpen, setModalOpen] = useState(false);
  const [modalPlan, setModalPlan] = useState<PlanDisplayName>("Business");

  const handleHideBanner = () => {
    setShowBanner(false);
    Cookies.set("hideYearlyUpgradeBanner", "yearly-upgrade-banner", {
      expires: 7,
    });
  };

  // Get next higher plan
  const getNextPlan = (): PlanDisplayName | null => {
    if (planId === "pro") return "Business";
    if (planId === "business") return "Data Rooms";
    if (planId === "datarooms") return "Data Rooms Plus";
    if (planId === "datarooms-plus") return "Data Rooms Premium";
    return null;
  };

  const nextPlan = getNextPlan();

  if (!nextPlan) return null; // Don't show banner if no next plan

  return (
    <AnimatePresence>
      <motion.aside
        initial={{ x: 400, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: 400, opacity: 0 }}
        transition={{ type: "spring", damping: 25, stiffness: 200 }}
        className={cn(
          "fixed right-0 top-1/2 z-50 w-80 -translate-y-1/2 rounded-l-lg border-b border-l border-t border-gray-200 bg-white p-6 shadow-xl dark:border-gray-800 dark:bg-gray-900",
        )}
      >
        <button
          type="button"
          onClick={handleHideBanner}
          className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
        >
          <X className="h-4 w-4" />
          <span className="sr-only">Close</span>
        </button>

        <div className="mb-4 flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-[#fb7a00]" />
          <span className="text-lg font-bold text-black dark:text-white">
            UPGRADE YOUR PLAN
          </span>
        </div>

        <div className="mb-2">
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Save up to 35% with yearly plans
          </p>
        </div>

        {/* Next Plan Card - Orange */}
        {(() => {
          const planData = PLANS.find((p) => p.name === nextPlan);
          if (!planData) return null;

          const yearlyPrice = planData.price.yearly.amount;
          const monthlyPrice = planData.price.monthly.amount;
          const monthlyForYear = monthlyPrice * 12;
          const yearlyForYear = yearlyPrice * 12;
          const savings = monthlyForYear - yearlyForYear;
          const planFeatures = getPlanFeatures(nextPlan, {
            period: "yearly",
            maxFeatures: 4,
          });

          return (
            <div className="rounded-lg border-2 border-[#fb7a00] bg-orange-50 p-3 dark:bg-orange-900/20">
              <div className="mb-1 flex items-center justify-between">
                <span className="text-xs font-bold text-[#fb7a00]">
                  RECOMMENDED
                </span>
                {savings > 0 && (
                  <span className="text-xs font-medium text-[#fb7a00]">
                    Save €{savings}/year
                  </span>
                )}
              </div>
              <p className="mb-1 text-sm font-semibold text-gray-900 dark:text-white">
                {nextPlan} plan
              </p>
              <div className="mb-3 flex items-baseline gap-2">
                <span className="text-2xl font-semibold text-gray-900 dark:text-white">
                  €{yearlyPrice}
                </span>
                <span className="text-xs text-gray-600 dark:text-gray-400">
                  /mo, billed annually
                </span>
              </div>

              {/* Features */}
              <ul className="mb-3 space-y-1.5 text-xs text-gray-700 dark:text-gray-300">
                {planFeatures.features.slice(0, 4).map((feature, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <CheckIcon className="h-3.5 w-3.5 flex-shrink-0 text-[#fb7a00]" />
                    <span className="leading-tight">{feature.text}</span>
                  </li>
                ))}
              </ul>

              <Button
                type="button"
                size="sm"
                className="w-full bg-[#fb7a00] py-3 leading-tight text-white hover:bg-[#fb7a00]/90"
                onClick={() => {
                  setModalPlan(nextPlan);
                  setModalOpen(true);
                }}
              >
                Upgrade to {nextPlan} Yearly
              </Button>
            </div>
          );
        })()}

        <p
          onClick={() => {
            setModalPlan(nextPlan);
            setModalOpen(true);
          }}
          className="mt-4 cursor-pointer text-center text-xs text-gray-500 underline hover:text-gray-600 dark:text-gray-400 dark:hover:text-gray-300"
        >
          Compare all plans
        </p>

        {modalOpen ? (
          <UpgradePlanModalWithDiscount
            clickedPlan={modalPlan}
            trigger="yearly_upgrade_banner"
            open={modalOpen}
            setOpen={setModalOpen}
          />
        ) : null}
      </motion.aside>
    </AnimatePresence>
  );
}
