"use client";

/**
 * @file src/mocks/api/mock-signin.ts
 * @description The severed `next-auth` `signIn()` seam (the M6 auth surface):
 * deterministic mock sign-in that flips the session store to the signed-in
 * state and resolves the redirect target (`next` callbackUrl or the
 * dashboard). OAuth providers resolve the mock acknowledgment; the passkey
 * provider severs to the workspace-disabled state (matching the account
 * security tab).
 */
import { simulateAsync } from "@/mocks/simulate-async";
import { useSessionStore } from "@/mocks/stores/session-store";

export type MockSignInProvider =
  | "credentials"
  | "google"
  | "linkedin"
  | "passkey"
  | "saml";

export interface MockSignInResult {
  ok: boolean;
  error?: string;
  /** The resolved redirect target (null = caller decides). */
  callbackUrl: string | null;
}

/**
 * Mock sign-in: ~300ms latency, then the session store flips to the demo
 * user. Email sign-in stores the pending-verification email in sessionStorage
 * (upstream hands off to /auth/email through the same key).
 */
export async function mockSignIn(
  provider: MockSignInProvider,
  options?: { email?: string; callbackUrl?: string },
): Promise<MockSignInResult> {
  await simulateAsync(true);

  if (provider === "passkey") {
    return {
      ok: false,
      error: "Passkeys are not enabled for this workspace.",
      callbackUrl: null,
    };
  }

  if (provider === "credentials" && options?.email) {
    try {
      sessionStorage.setItem("pendingVerificationEmail", options.email);
    } catch {
      // sessionStorage not available — the verification page will show the
      // email input (upstream comment verbatim).
    }
  }

  const { setCurrentUser } = useSessionStore.getState();
  await setCurrentUser({
    email: options?.email ?? useSessionStore.getState().currentUser.email,
  });

  return {
    ok: true,
    callbackUrl: options?.callbackUrl ?? "/dashboard",
  };
}
