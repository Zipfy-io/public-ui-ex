"use client";

import { useEffect, useState } from "react";

import { useRouter } from "next/navigation";

import { Shield } from "lucide-react";

import { useFeatureFlags } from "@/lib/hooks/use-feature-flags";
import { useIsAdmin } from "@/lib/hooks/use-is-admin";
import { usePlanFlags } from "@/lib/hooks/use-plan-flags";
import { useSettingsStore } from "@/mocks/stores/settings-store";

import { SettingsHeader } from "@/components/settings/settings-header";
import { SamlCard } from "@/components/settings/security/saml-card";
import { ScimCard } from "@/components/settings/security/scim-card";
import { SocTwoFactorCard } from "@/components/settings/security/soc-two-factor-card";

/**
 * 1:1 port of upstream `pages/settings/security.tsx` (pin `ed19717`) as the
 * `?section=security` section body. The ee SSO modals fold to the in-house
 * SAML/SCIM cards bound to the settings-store `saml` slice (the wiring
 * pass), the feature-flag/admin gates read the mock hooks, and the
 * SSO_ELIGIBLE_PLANS ladder stays verbatim over the seeded plan (the clone
 * seed is Pro-trial, so the disabled card renders).
 */
const SSO_ELIGIBLE_PLANS = [
  "datarooms-premium",
  "datarooms-premium+old",
  "datarooms-unlimited",
  "datarooms-unlimited+old",
];

export function SecuritySection() {
  const router = useRouter();
  const saml = useSettingsStore((s) => s.saml);
  const { features } = useFeatureFlags();
  const { isAdmin, loading: isAdminLoading } = useIsAdmin();
  const { planId } = usePlanFlags();

  // The team plan string rides the session-store team (the seeded plan is
  // the raw upstream string; the +old suffixes stay in the eligibility list).
  const teamPlan = planId;

  // Redirect non-admin users to general settings
  useEffect(() => {
    if (!isAdminLoading && !isAdmin) {
      router.replace("/settings?section=general");
    }
  }, [isAdmin, isAdminLoading, router]);

  // Show nothing while checking admin status
  if (isAdminLoading || !isAdmin) {
    return <div />;
  }

  const isSSOFeatureEnabled = features?.sso ?? false;
  const isPlanEligible = teamPlan
    ? SSO_ELIGIBLE_PLANS.includes(teamPlan)
    : false;
  const canAccessSSO = Boolean(isSSOFeatureEnabled) && isPlanEligible;

  return (
    <main className="relative mx-2 mb-10 mt-4 space-y-8 overflow-hidden px-1 sm:mx-3 md:mx-5 md:mt-5 lg:mx-7 lg:mt-8 xl:mx-10">
      <SettingsHeader />

      {!canAccessSSO ? (
        <div className="rounded-lg border border-muted p-6 sm:p-10">
          <div className="flex items-start space-x-3">
            <Shield className="mt-0.5 h-5 w-5 text-muted-foreground" />
            <div className="space-y-1">
              <h2 className="text-xl font-medium">
                SAML SSO &amp; SCIM Directory Sync
              </h2>
              <p className="text-sm text-muted-foreground">
                Enterprise security features including SAML Single Sign-On and
                SCIM directory sync are available as an add-on on the Datarooms
                Premium or Unlimited plan.
              </p>
              {!isPlanEligible && (
                <p className="mt-2 text-sm text-muted-foreground">
                  Upgrade to Datarooms Premium or Unlimited to add SSO for your
                  team (the upgrade nudge rides the billing section).
                </p>
              )}
              {isPlanEligible && !isSSOFeatureEnabled && (
                <p className="mt-2 text-sm text-muted-foreground">
                  SSO is not yet enabled for your team. Please contact support
                  to enable it.
                </p>
              )}
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* SAML SSO Section */}
          <div className="rounded-lg border border-muted p-6 sm:p-10">
            <div className="flex items-start space-x-3">
              <Shield className="mt-0.5 h-5 w-5 text-muted-foreground" />
              <div className="space-y-1">
                <h2 className="text-xl font-medium">
                  SAML Single Sign-On (SSO)
                </h2>
                <p className="text-sm text-muted-foreground">
                  Allow team members to sign in using your organization&apos;s
                  Identity Provider (IdP) such as Microsoft Entra ID, Okta, or
                  Google Workspace.
                </p>
              </div>
            </div>

            <div className="mt-6">
              <SamlCard saml={saml} />
            </div>
          </div>

          {/* Directory Sync Section */}
          <div className="rounded-lg border border-muted p-6 sm:p-10">
            <ScimCard saml={saml} />
          </div>
        </>
      )}

      {/* SOC 2 Section */}
      <SocTwoFactorCard />
    </main>
  );
}
