"use client";

/**
 * Upstream-parity plan flags — the clone fold of the severed swr
 * `usePlan({withDiscount})` surface (pin `ed19717`): every boolean the
 * settings/billing family branches on, derived from the billing store's
 * `Plan`/`TrialInfo` slices (MOCK-006). The datarooms page computed these
 * inline; the settings family shares one source here.
 */

import { usePlan } from "@/mocks/hooks/use-mock-billing";
import type { BasePlan, Plan } from "@/mocks/schemas";

export interface PlanFlags {
  plan: Plan;
  planId: BasePlan;
  isFree: boolean;
  isStarter: boolean;
  isPro: boolean;
  isBusiness: boolean;
  isDatarooms: boolean;
  isDataroomsPlus: boolean;
  isDataroomsPremium: boolean;
  isDataroomsUnlimited: boolean;
  isTrial: boolean;
  isCustomer: boolean;
  isPaused: boolean;
  isCancelled: boolean;
  /** Upstream `isOldAccount` — account-age Stripe flag severed to false. */
  isOldAccount: boolean;
  startsAt: string | null;
  endsAt: string | null;
  pauseStartsAt: string | null;
  discount: Plan["discount"];
}

export function usePlanFlags(): PlanFlags {
  const { plan, trialInfo, inTrial } = usePlan();

  const isFree = plan.plan === "free";
  const isStarter = plan.plan === "starter";
  const isPro = plan.plan === "pro";
  const isBusiness = plan.plan === "business";
  const isDatarooms = plan.plan === "datarooms";
  const isDataroomsPlus = plan.plan === "datarooms-plus";
  const isDataroomsPremium = plan.plan === "datarooms-premium";
  const isDataroomsUnlimited = plan.plan === "datarooms-unlimited";

  return {
    plan,
    planId: plan.plan,
    isFree,
    isStarter,
    isPro,
    isBusiness,
    isDatarooms,
    isDataroomsPlus,
    isDataroomsPremium,
    isDataroomsUnlimited,
    isTrial: trialInfo.isTrial && inTrial,
    isCustomer: plan.isCustomer,
    isPaused: plan.isPaused,
    isCancelled: plan.cancelledAt !== null,
    isOldAccount: false,
    startsAt: plan.startsAt,
    endsAt: plan.endsAt,
    pauseStartsAt: plan.pauseStartsAt,
    discount: plan.discount,
  };
}
