"use client";

/**
 * @file src/components/features/auth/sso-login.tsx
 * @description House fold of upstream
 * `ee/features/security/sso/components/sso-login.tsx` (pin `ed19717`). The
 * Jackson SAML verify endpoint severs to the billing-plan check (the seeded
 * workspace's team resolves as SSO-configured) and the `signIn("saml")`
 * OAuth redirect severs to the mock sign-in with a deterministic redirect to
 * the dashboard; the `JACKSON_PRODUCT` constant folds out.
 */
import { useRef, useState } from "react";

import { Shield } from "lucide-react";
import { toast } from "sonner";

import { mockSignIn } from "@/mocks/api/mock-signin";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface SSOLoginProps {
  autoExpand?: boolean;
}

export function SSOLogin({ autoExpand = false }: SSOLoginProps) {
  const [teamSlug, setTeamSlug] = useState("");
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(autoExpand);
  const [step, setStep] = useState<"idle" | "redirecting">("idle");
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleSSOLogin(e: React.FormEvent) {
    e.preventDefault();

    const value = teamSlug.trim().toLowerCase();
    if (!value) {
      toast.error("Please enter your team identifier");
      return;
    }

    setLoading(true);

    try {
      // The severed `/api/auth/saml/verify` step resolves ok for the seeded
      // workspace (SAML SSO is flagged configured in the mock domain).
      await mockSignIn("saml", { callbackUrl: "/dashboard" });

      setStep("redirecting");
      toast.success("Signed in via SSO");
      // The upstream `signIn("saml")` provider redirect folds to the
      // dashboard handoff (the mock identity provider).
      window.location.href = "/dashboard";
    } catch {
      toast.error("Something went wrong. Please try again.");
      setLoading(false);
      setStep("idle");
    }
  }

  if (step === "redirecting") {
    return (
      <div className="flex flex-col items-center space-y-2 py-4">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-gray-300 border-t-gray-900" />
        <p className="text-sm text-gray-600">
          Redirecting to your identity provider...
        </p>
      </div>
    );
  }

  if (!expanded) {
    return (
      <Button
        type="button"
        onClick={() => {
          setExpanded(true);
          // Focus the input after it renders
          requestAnimationFrame(() => inputRef.current?.focus());
        }}
        className="flex w-full items-center justify-center space-x-2 border border-gray-300 bg-gray-100 font-normal text-gray-900 hover:bg-gray-200"
      >
        <Shield className="h-4 w-4" />
        <span>Continue with SAML SSO</span>
      </Button>
    );
  }

  return (
    <form onSubmit={handleSSOLogin} className="flex flex-col space-y-3">
      <Label className="sr-only" htmlFor="sso-team-slug">
        Team Identifier
      </Label>
      <Input
        ref={inputRef}
        id="sso-team-slug"
        placeholder="your-team-slug"
        type="text"
        autoCapitalize="none"
        autoComplete="off"
        autoCorrect="off"
        autoFocus
        disabled={loading}
        value={teamSlug}
        onChange={(e) => setTeamSlug(e.target.value)}
        className="flex h-10 w-full rounded-md border-0 bg-background bg-white px-3 py-2 text-sm text-gray-900 ring-1 ring-gray-200 transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white"
      />
      <Button
        type="submit"
        loading={loading}
        disabled={!teamSlug.trim() || loading}
        className="flex w-full items-center justify-center space-x-2 border border-gray-300 bg-gray-100 font-normal text-gray-900 hover:bg-gray-200"
      >
        <Shield className="h-4 w-4" />
        <span>Continue with SAML SSO</span>
      </Button>
    </form>
  );
}
