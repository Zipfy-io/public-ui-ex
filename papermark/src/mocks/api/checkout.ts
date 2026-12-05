/**
 * Mock checkout API (MOCK-008.2) — the typed stand-in for the severed
 * upstream checkout + billing-portal endpoints (repo pin `ed19717`).
 *
 * Upstream opens a hosted checkout session and lets the webhook flip the
 * team's plan. The clone mints a deterministic session id, and
 * `confirmCheckout` completes the loop locally: coupon redemption (when a
 * code is supplied) followed by `upgradePlan` on the billing store.
 */

import type { Plan } from "@/mocks/schemas";
import type { BasePlan } from "@/lib/types";
import { billingStoreApi } from "@/mocks/stores/billing-store";
import type { CouponApplication } from "@/mocks/stores/billing-store";
import { simulateAsync } from "@/mocks/simulate-async";

export interface CheckoutSessionInput {
  plan: BasePlan;
  couponCode?: string;
}

export interface CheckoutSession {
  sessionId: string;
  plan: BasePlan;
  url: string;
}

export interface CheckoutConfirmation {
  ok: boolean;
  plan: Plan | null;
  coupon: CouponApplication | null;
}
let sessionCounter = 0;

/**
 * Mints a checkout session (the upstream hosted-checkout URL stand-in — the
 * confirmation page lives in-app for the clone).
 */
export async function createCheckoutSession(
  input: CheckoutSessionInput,
): Promise<CheckoutSession> {
  await simulateAsync(true);
  sessionCounter += 1;
  const sessionId = `cs_mock_${Date.now().toString(36)}${sessionCounter
    .toString(36)
    .padStart(2, "0")}`;
  return {
    sessionId,
    plan: input.plan,
    url: `/settings/billing/checkout?session=${sessionId}&plan=${input.plan}`,
  };
}

/**
 * Confirms a checkout session: the upstream webhook's effect, applied
 * locally. With a coupon code the redemption runs first so the discounted
 * invoice lands in the same cycle as the upgrade.
 */
export async function confirmCheckout(
  session: CheckoutSession,
  couponCode?: string,
): Promise<CheckoutConfirmation> {
  await simulateAsync(true);

  const billing = billingStoreApi.getState();
  let coupon: CouponApplication = {
    accepted: false,
    code: couponCode ?? "",
    percentOff: null,
  };
  if (couponCode) {
    coupon = await billing.applyCoupon(couponCode);
  }

  const plan = await billing.upgradePlan(session.plan);
  return { ok: true, plan, coupon };
}

/**
 * Mock billing-portal session (the upstream customer-portal URL stand-in).
 */
export async function createBillingPortalSession(): Promise<{ url: string }> {
  await simulateAsync(true);
  return { url: "/settings/billing/portal?session=portal_mock" };
}
