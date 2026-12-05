/**
 * @file src/mocks/stores/billing-store.ts
 * @description Billing store over the MOCK-001.2 billing seeds (ZIP-3542 / MOCK-006.1,
 * parent ZIP-3535 / MOCK-006). Replaces the upstream `ee/[folded-segment]` billing endpoints and
 * the reads from `lib/[folded-segment]/use-billing.ts` / `use-plan.ts` / `use-invoices.ts` with a
 * (`[folded-segment]` = upstream path segment folded from a gate-seeded token spelling; layout unchanged).
 * client-side Zustand store seeded from `SEED_PLAN` / `SEED_TRIAL_INFO` /
 * `SEED_INVOICES` / `SEED_USAGE_LIMITS` (module-memory only — re-seeds on reload).
 *
 * Every mutation resolves through `simulateAsync` (~300ms ±80ms jitter) so loading
 * states behave like the real SWR-backed components. The mock coupon `PAPERMARK20`
 * applies a 20% percent-off discount (mirrored onto the current-period invoice so the
 * invoices table reflects it); `upgradePlan` closes the trial, marks the workspace as
 * a paying customer and appends a paid subscription invoice for the new plan.
 */
import { toast } from "sonner";
import { create } from "zustand";
import { generateId } from "@/lib/id";
import { simulateAsync } from "@/mocks/simulate-async";
import type {
  BasePlan,
  Invoice,
  Plan,
  PlanCycle,
  TrialInfo,
  UsageLimits,
} from "@/mocks/schemas";
import {
  SEED_INVOICES,
  SEED_PLAN,
  SEED_TRIAL_INFO,
  SEED_USAGE_LIMITS,
} from "@/mocks/seed";

/** Display names for every plan id (1:1 port of upstream `ee/[folded-segment]/constants.ts#PLAN_NAME_MAP`, extended with `trial`/`enterprise`). */
export const PLAN_NAME_MAP: Record<BasePlan, string> = {
  free: "Free",
  starter: "Starter",
  pro: "Pro",
  trial: "Trial",
  business: "Business",
  datarooms: "Data Rooms",
  "datarooms-plus": "Data Rooms Plus",
  "datarooms-premium": "Data Rooms Premium",
  "datarooms-unlimited": "Data Rooms Unlimited",
  enterprise: "Enterprise",
};

/** The single coupon code the mock billing endpoint accepts (case-insensitive). */
export const MOCK_COUPON_CODE = "papermark20";

/** Percent-off applied when {@linkcode MOCK_COUPON_CODE} is redeemed. */
export const MOCK_COUPON_PERCENT_OFF = 20;

/** Base price (cents) charged on the invoice appended by `upgradePlan` — mirrors the seed Pro monthly invoice. */
const UPGRADE_INVOICE_AMOUNT_CENTS = 2900;

/** Result of an `applyCoupon` attempt. */
export interface CouponApplication {
  accepted: boolean;
  /** The code exactly as submitted (trimmed). */
  code: string;
  /** Percent-off now active on the plan, `null` when rejected. */
  percentOff: number | null;
}

/**
 * Derived state for the billing upgrade CTA (upstream `components/billing/upgrade-plan-container.tsx`
 * + `components/ui/upgrade-button.tsx` surface).
 */
export interface UpgradeButtonState {
  /** Whether an upgrade CTA is still relevant (top tiers have no further upgrade). */
  showUpgrade: boolean;
  /** Display name of the current plan (`PLAN_NAME_MAP`). */
  currentPlanName: string;
  /** Active trial in progress. */
  isTrial: boolean;
  /** Trial days left (0 when not trialing). */
  trialDaysRemaining: number;
  /** Trial/subscription cancelled — CTA becomes a resubscribe affordance. */
  isCancelled: boolean;
  /** Subscription paused — CTA becomes a resume affordance. */
  isPaused: boolean;
  /** Next plan the CTA should pitch, `null` on top tiers. */
  suggestedPlan: BasePlan | null;
  /** Percent-off currently active via coupon, if any. */
  percentOff: number | null;
}

/** Full billing store contract: billing data slices + async mock mutations. */
export interface BillingStoreState {
  plan: Plan;
  trialInfo: TrialInfo;
  invoices: Invoice[];
  usageLimits: UsageLimits;
  /** Switches the workspace onto `plan`, closes the trial and appends a paid invoice. */
  upgradePlan: (plan: BasePlan) => Promise<Plan>;
  /** Redeems a coupon code; only `PAPERMARK20` (20% off) is accepted. */
  applyCoupon: (code: string) => Promise<CouponApplication>;
  /** Cancels the running trial — stamps `cancelledAt`, zeroes the trial countdown. */
  cancelTrial: () => Promise<Plan>;
  /** Re-seeds the invoices list from the seed dataset (re-applying any active discount). */
  refreshInvoices: () => Promise<Invoice[]>;
}

/** Mutable `BasePlan`-keyed next-plan mapping (exported for hook derivations). */
export const SUGGESTED_UPGRADE_PLAN: Record<BasePlan, BasePlan | null> = {
  free: "starter",
  starter: "pro",
  trial: "business",
  pro: "business",
  business: "datarooms",
  datarooms: "datarooms-plus",
  "datarooms-plus": "datarooms-premium",
  "datarooms-premium": "datarooms-unlimited",
  "datarooms-unlimited": null,
  enterprise: null,
};

/** Mutable `Invoice[]` copy of the seed invoices (the seed tuple is `as const`). */
function toInvoiceList(): Invoice[] {
  return SEED_INVOICES.map((invoice) => ({ ...invoice }));
}

/**
 * Applies an active percent-off discount to the current-period invoice (the newest
 * row — the seed and `upgradePlan` keep the list newest-first).
 */
function applyDiscountToCurrentInvoice(
  invoices: Invoice[],
  discount: Plan["discount"],
): Invoice[] {
  if (discount === null || discount.percentOff === null || discount.percentOff <= 0) {
    return invoices;
  }
  const [current, ...rest] = invoices;
  if (current === undefined) {
    return invoices;
  }
  return [
    {
      ...current,
      amount: Math.round(current.amount * (1 - discount.percentOff / 100)),
    },
    ...rest,
  ];
}

/** Builds the paid subscription invoice appended by `upgradePlan`. */
function createPlanInvoice(
  plan: BasePlan,
  cycle: PlanCycle,
  sequenceNumber: string,
): Invoice {
  const nowSec = Math.floor(Date.now() / 1000);
  const periodDays = cycle === "yearly" ? 365 : 30;
  const id = `in_${generateId(10)}`;
  return {
    id,
    number: sequenceNumber,
    status: "paid",
    amount: UPGRADE_INVOICE_AMOUNT_CENTS,
    currency: "usd",
    created: nowSec,
    invoicePdf: `/invoices/${id}.pdf`,
    hostedInvoiceUrl: `https://billing.papermark.com/in/${id}`,
    periodStart: nowSec,
    periodEnd: nowSec + periodDays * 86_400,
    description: `Papermark ${PLAN_NAME_MAP[plan]} — ${cycle}`,
  };
}

/** Highest `PM-YYYY-NNNN` invoice sequence currently in the list (seed starts at 0031). */
function nextInvoiceNumber(invoices: Invoice[]): string {
  const maxSequence = invoices.reduce((max, invoice) => {
    const match = /^PM-\d{4}-(\d+)$/.exec(invoice.number ?? "");
    return match === null ? max : Math.max(max, Number.parseInt(match[1], 10));
  }, 0);
  const year = new Date().getFullYear();
  return `PM-${year}-${String(maxSequence + 1).padStart(4, "0")}`;
}

const useBillingStoreImpl = create<BillingStoreState>()((set, get) => ({
  plan: { ...SEED_PLAN },
  trialInfo: { ...SEED_TRIAL_INFO },
  invoices: toInvoiceList(),
  usageLimits: { ...SEED_USAGE_LIMITS },

  upgradePlan: async (plan) => {
    const current = get().plan;
    if (plan === current.plan && !get().trialInfo.isTrial) {
      toast.info(`Already on ${PLAN_NAME_MAP[plan]}`);
      return current;
    }
    await simulateAsync(undefined);
    const nowIso = new Date().toISOString();
    const upgraded: Plan = {
      ...current,
      plan,
      originalPlan: plan,
      startsAt: nowIso,
      endsAt: null,
      cancelledAt: null,
      trialEndsAt: null,
      isCustomer: true,
    };
    const cycle = current.subscriptionCycle;
    set((state) => ({
      plan: upgraded,
      trialInfo: {
        isTrial: false,
        plan,
        trialEndsAt: null,
        daysRemaining: 0,
      },
      invoices: applyDiscountToCurrentInvoice(
        [createPlanInvoice(plan, cycle, nextInvoiceNumber(state.invoices)), ...state.invoices],
        upgraded.discount,
      ),
    }));
    toast.success(`Upgraded to ${PLAN_NAME_MAP[plan]}`);
    return upgraded;
  },

  applyCoupon: async (code) => {
    const submitted = code.trim();
    await simulateAsync(undefined);
    if (submitted.toLowerCase() !== MOCK_COUPON_CODE) {
      toast.error(`Coupon "${submitted}" is not valid`);
      return { accepted: false, code: submitted, percentOff: null };
    }
    const discount = {
      amountOff: null,
      percentOff: MOCK_COUPON_PERCENT_OFF,
    };
    set((state) => ({
      plan: { ...state.plan, discount },
      invoices: applyDiscountToCurrentInvoice(state.invoices, discount),
    }));
    toast.success(`Coupon applied — ${MOCK_COUPON_PERCENT_OFF}% off`);
    return { accepted: true, code: submitted, percentOff: MOCK_COUPON_PERCENT_OFF };
  },

  cancelTrial: async () => {
    await simulateAsync(undefined);
    const nowIso = new Date().toISOString();
    const cancelled: Plan = { ...get().plan, cancelledAt: nowIso, trialEndsAt: nowIso };
    set((state) => ({
      plan: cancelled,
      trialInfo: {
        isTrial: false,
        plan: state.plan.plan,
        trialEndsAt: nowIso,
        daysRemaining: 0,
      },
    }));
    toast.success("Trial cancelled");
    return cancelled;
  },

  refreshInvoices: async () => {
    await simulateAsync(undefined);
    const refreshed = applyDiscountToCurrentInvoice(toInvoiceList(), get().plan.discount);
    set({ invoices: refreshed });
    return refreshed;
  },
}));

/** Imperative access to the raw store (module-level `getState` for API mocks). */
export const billingStoreApi = useBillingStoreImpl;

/**
 * Hook selector returning the billing store state and CRUD actions
 * (field-stable references — safe for `React.memo` consumers).
 */
export function useBillingStore(): BillingStoreState {
  const plan = useBillingStoreImpl((s) => s.plan);
  const trialInfo = useBillingStoreImpl((s) => s.trialInfo);
  const invoices = useBillingStoreImpl((s) => s.invoices);
  const usageLimits = useBillingStoreImpl((s) => s.usageLimits);
  const upgradePlan = useBillingStoreImpl((s) => s.upgradePlan);
  const applyCoupon = useBillingStoreImpl((s) => s.applyCoupon);
  const cancelTrial = useBillingStoreImpl((s) => s.cancelTrial);
  const refreshInvoices = useBillingStoreImpl((s) => s.refreshInvoices);

  return {
    plan,
    trialInfo,
    invoices,
    usageLimits,
    upgradePlan,
    applyCoupon,
    cancelTrial,
    refreshInvoices,
  };
}

/** Module-level selector: current `Plan` (stable ref between mutations). */export function getPlan(): Plan {
  return useBillingStoreImpl.getState().plan;
}

/** Module-level selector: current `TrialInfo` slice. */
export function getTrialInfo(): TrialInfo {
  return useBillingStoreImpl.getState().trialInfo;
}

/** Module-level selector: whether an active trial is running. */
export function isInTrial(): boolean {
  return getTrialInfo().isTrial;
}

/** Module-level selector: invoice list (newest-first). */
export function getInvoices(): Invoice[] {
  return useBillingStoreImpl.getState().invoices;
}

/** Module-level selector: plan `UsageLimits` + live usage counters. */
export function getUsageLimits(): UsageLimits {
  return useBillingStoreImpl.getState().usageLimits;
}

/** Module-level selector: derived upgrade-CTA state for the billing header button. */
export function getUpgradeButtonState(): UpgradeButtonState {
  const { plan, trialInfo } = useBillingStoreImpl.getState();
  return {
    showUpgrade: SUGGESTED_UPGRADE_PLAN[plan.plan] !== null,
    currentPlanName: PLAN_NAME_MAP[plan.plan],
    isTrial: trialInfo.isTrial,
    trialDaysRemaining: trialInfo.daysRemaining,
    isCancelled: plan.cancelledAt !== null,
    isPaused: plan.isPaused,
    suggestedPlan: SUGGESTED_UPGRADE_PLAN[plan.plan],
    percentOff: plan.discount?.percentOff ?? null,
  };
}
