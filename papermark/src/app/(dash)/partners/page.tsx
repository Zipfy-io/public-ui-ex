"use client";

import { useState } from "react";

import { CopyIcon, DollarSignIcon, MailIcon, UsersIcon } from "lucide-react";

import { UpgradePlanModal } from "@/components/features/upgrade-plan-modal";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useCopyToClipboard } from "@/lib/hooks/use-copy-to-clipboard";
import {
  APP_DOMAIN,
  IS_REFERRALS_ENABLED,
  PARTNER_COMMISSION_RATE,
} from "@/lib/constants";
import { useCurrentUser, useInvitations } from "@/mocks/hooks/use-mock-session";
import { useInvoices, usePlan } from "@/mocks/hooks/use-mock-billing";

/**
 * PAGE-1503 (pin `ed19717`): upstream `pages/partners.tsx` re-exports
 * `ee/features/partners/pages/partner-program`, which is absent from the
 * checkout — the page is rebuilt mock-backed per blueprint deviation #6 and
 * folded into the App Router `(dash)` group. The referral link + stats derive
 * deterministically from the session store (current user code, invitations
 * sent) and the billing store (converted referrals, billed volume, estimated
 * commission at `PARTNER_COMMISSION_RATE`); the severed
 * `isReferralsEnabled` gate comes from `src/lib/constants.ts`.
 */

export default function PartnersPage() {
  const user = useCurrentUser();
  const invitations = useInvitations();
  const { invoices } = useInvoices();
  const { plan, trialInfo, inTrial } = usePlan();
  const [isUpgradeOpen, setIsUpgradeOpen] = useState<boolean>(false);
  const [copied, copyToClipboard] = useCopyToClipboard();

  const referralCode = user.id.replace(/[^a-zA-Z0-9]/g, "").slice(0, 8).toLowerCase();
  const referralLink = `${APP_DOMAIN}/?ref=${referralCode}`;

  const billedVolumeCents = invoices.reduce((sum, invoice) => sum + invoice.amount, 0);
  const estimatedEarningsCents = Math.round(billedVolumeCents * PARTNER_COMMISSION_RATE);
  const formattedEarnings = `$${(estimatedEarningsCents / 100).toFixed(2)}`;

  const isFree = plan.plan === "free";
  const isTrial = inTrial && trialInfo.daysRemaining > 0;

  const handleCopy = () => {
    void copyToClipboard(referralLink, {
      onSuccess: () => {},
    });
  };

  return (
    <main className="p-4 pb-0 sm:m-4 sm:py-4">
      <section className="mb-4 flex flex-col justify-between md:mb-8 lg:mb-12">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Partner program
          </h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Share Papermark with your network and earn{" "}
            {Math.round(PARTNER_COMMISSION_RATE * 100)}% recurring commission
            on every subscription your referrals pay for.
          </p>
        </div>
      </section>

      {!IS_REFERRALS_ENABLED ? (
        <Card>
          <CardHeader>
            <CardTitle>Referrals are not enabled</CardTitle>
            <CardDescription>
              The partner program is not enabled for this workspace yet. Check
              back soon.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:m-4 sm:grid-cols-3 sm:py-4">
          <Card className="sm:col-span-3">
            <CardHeader>
              <CardTitle>Your referral link</CardTitle>
              <CardDescription>
                Anyone signing up through this link is attributed to your
                partner account.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
                <code className="flex-1 truncate rounded-md border bg-gray-50 px-3 py-2 text-sm text-muted-foreground dark:bg-gray-900">
                  {referralLink}
                </code>
                <Button
                  variant="outline"
                  onClick={handleCopy}
                  className="whitespace-nowrap"
                >
                  <CopyIcon className="mr-2 h-4 w-4" />
                  {copied ? "Copied!" : "Copy link"}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-x-2 text-base">
                <MailIcon className="h-4 w-4 text-muted-foreground" />
                Invitations sent
              </CardTitle>
              <CardDescription>Workspace invites you issued</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold tracking-tight">
                {invitations.length}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-x-2 text-base">
                <UsersIcon className="h-4 w-4 text-muted-foreground" />
                Converted referrals
              </CardTitle>
              <CardDescription>Paid subscriptions attributed to you</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold tracking-tight">
                {invoices.length}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-x-2 text-base">
                <DollarSignIcon className="h-4 w-4 text-muted-foreground" />
                Estimated earnings
              </CardTitle>
              <CardDescription>
                {Math.round(PARTNER_COMMISSION_RATE * 100)}% of billed volume
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold tracking-tight">
                {formattedEarnings}
              </p>
            </CardContent>
          </Card>

          <Card className="sm:col-span-3">
            <CardHeader>
              <CardTitle>Start earning</CardTitle>
              <CardDescription>
                Commission accrues on every paid invoice from a referred
                workspace — share your link with teams evaluating Papermark.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-x-2">
              {isFree && !isTrial ? (
                <Button onClick={() => setIsUpgradeOpen(true)}>
                  Upgrade to unlock payouts
                </Button>
              ) : (
                <Button variant="outline" onClick={handleCopy}>
                  <CopyIcon className="mr-2 h-4 w-4" />
                  Share your referral link
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <UpgradePlanModal
        open={isUpgradeOpen}
        setOpen={setIsUpgradeOpen}
        trigger="partners"
      />
    </main>
  );
}
