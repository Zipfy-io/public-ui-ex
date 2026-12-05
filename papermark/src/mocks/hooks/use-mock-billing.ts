/**
 * Papermark UI Clone — Mock Data Layer: billing hooks (MOCK-006.1).
 *
 * Replaces the severed upstream billing data hooks
 * (`lib/[folded-segment]/use-billing.ts` / `use-plan.ts` / `use-invoices.ts`)
 * with typed read hooks over the `@/mocks/stores/billing-store` Zustand store.
 * State resolves synchronously from the seed (the store keeps no fetch flags);
 * mutations (`upgradePlan` / `applyCoupon` / `cancelTrial` / `refreshInvoices`)
 * run the store's ~300ms `simulateAsync` actions. Hooks destructure the
 * store's field-stable state object so every subscription returns a cached
 * snapshot (zustand v5 `useSyncExternalStore` contract).
 */

import type { Invoice, Plan, TrialInfo, UsageLimits } from "@/mocks/schemas";
import {
  PLAN_NAME_MAP,
  SUGGESTED_UPGRADE_PLAN,
  useBillingStore,
} from "@/mocks/stores/billing-store";
import type { BillingStoreState, UpgradeButtonState } from "@/mocks/stores/billing-store";

/* ------------------------------------------------------------------ */
/* Master hook                                                         */
/* ------------------------------------------------------------------ */

export interface UseMockBillingResult extends BillingStoreState {}

/**
 * Full billing store access: plan/trial/invoice/usage state and every
 * mutation callback.
 */
export function useMockBilling(): UseMockBillingResult {
  return useBillingStore();
}

/* ------------------------------------------------------------------ */
/* Plan + trial (upstream `use-plan`)                                  */
/* ------------------------------------------------------------------ */

export interface UsePlanResult {
  plan: Plan;
  trialInfo: TrialInfo;
  inTrial: boolean;
}

/** The team's current plan, its trial snapshot and the live trial flag. */
export function usePlan(): UsePlanResult {
  const { plan, trialInfo } = useBillingStore();
  const inTrial = trialInfo.isTrial && trialInfo.daysRemaining > 0;
  return { plan, trialInfo, inTrial };
}

/* ------------------------------------------------------------------ */
/* Invoices (upstream `use-invoices`)                                  */
/* ------------------------------------------------------------------ */

export interface UseInvoicesResult {
  invoices: Invoice[];
}

/** Invoice history, newest first (discounts already applied by the store). */
export function useInvoices(): UseInvoicesResult {
  const { invoices } = useBillingStore();
  return { invoices };
}

/* ------------------------------------------------------------------ */
/* Usage limits                                                        */
/* ------------------------------------------------------------------ */

export interface UseUsageLimitsResult {
  usageLimits: UsageLimits;
}

/** Current-period usage counters against the plan's allowance. */
export function useUsageLimits(): UseUsageLimitsResult {
  const { usageLimits } = useBillingStore();
  return { usageLimits };
}

/* ------------------------------------------------------------------ */
/* Upgrade button state (upstream `use-billing` CTA derivation)        */
/* ------------------------------------------------------------------ */

export interface UseUpgradeButtonStateResult {
  upgradeButtonState: UpgradeButtonState;
}

/**
 * The billing-page CTA state (label + suggested plan), derived from the plan
 * and trial slices with the store's own mapping tables.
 */
export function useUpgradeButtonState(): UseUpgradeButtonStateResult {
  const { plan, trialInfo } = useBillingStore();

  const upgradeButtonState: UpgradeButtonState = {
    showUpgrade: SUGGESTED_UPGRADE_PLAN[plan.plan] !== null,
    currentPlanName: PLAN_NAME_MAP[plan.plan],
    isTrial: trialInfo.isTrial,
    trialDaysRemaining: trialInfo.daysRemaining,
    isCancelled: plan.cancelledAt !== null,
    isPaused: plan.isPaused,
    suggestedPlan: SUGGESTED_UPGRADE_PLAN[plan.plan],
    percentOff: plan.discount?.percentOff ?? null,
  };

  return { upgradeButtonState };
}
