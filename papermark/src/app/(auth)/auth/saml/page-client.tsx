"use client";

/**
 * @file src/app/(auth)/auth/saml/page-client.tsx
 * @description 1:1 port of upstream `app/(auth)/auth/saml/page-client.tsx`
 * (pin `ed19717`). The IdP-initiated SSO flow: the IdP app tile redirects
 * here with a `code`, which the `saml-idp` CredentialsProvider exchanges.
 * The `signIn("saml-idp")` exchange severs to the `mockSignIn("saml")` mock
 * identity-provider resolution (the SSOLogin ZIP-4290 precedent — Jackson
 * verify resolves against the seeded workspace and the session flips through
 * the seam), landing on the dashboard on success and the verbatim error card
 * otherwise (missing `?code=` is the reachable error branch). The
 * `useSearchParams` read rides the house `Suspense` boundary (login-screen
 * norm); the search-param content stays in the inner component.
 */
import { useRouter, useSearchParams } from "next/navigation";

import { Suspense, useEffect, useState } from "react";

import { mockSignIn } from "@/mocks/api/mock-signin";

function SAMLCallbackInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [status, setStatus] = useState<"loading" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState<string>("");

  useEffect(() => {
    const code = searchParams?.get("code");
    if (code) {
      mockSignIn("saml", {
        callbackUrl: "/dashboard",
      }).then((result) => {
        if (result?.ok) {
          router.push(result.callbackUrl ?? "/dashboard");
        } else {
          setStatus("error");
          setErrorMessage(
            result?.error || "SSO authentication failed. Please try again.",
          );
        }
      });
    } else {
      setStatus("error");
      setErrorMessage(
        "No authorization code received from your identity provider.",
      );
    }
  }, [searchParams, router]);

  if (status === "error") {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="mx-auto max-w-md text-center">
          <h2 className="text-xl font-semibold text-gray-900">
            SSO Login Failed
          </h2>
          <p className="mt-2 text-sm text-gray-600">{errorMessage}</p>
          <button
            onClick={() => router.push("/login")}
            className="mt-4 rounded-md bg-gray-900 px-4 py-2 text-sm text-white hover:bg-gray-800"
          >
            Return to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="mx-auto max-w-md text-center">
        <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-gray-300 border-t-gray-900" />
        <p className="text-sm text-gray-600">Completing SSO login...</p>
      </div>
    </div>
  );
}

export default function SAMLCallbackClient() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <p className="text-sm text-muted-foreground">Loading...</p>
        </div>
      }
    >
      <SAMLCallbackInner />
    </Suspense>
  );
}
