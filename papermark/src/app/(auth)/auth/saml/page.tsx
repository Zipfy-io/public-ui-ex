import type { Metadata } from "next";

import SAMLCallbackClient from "./page-client";

/**
 * @file src/app/(auth)/auth/saml/page.tsx
 * @description 1:1 port of upstream `app/(auth)/auth/saml/page.tsx` (pin
 * `ed19717`) — the IdP-initiated SAML callback shell with the verbatim
 * metadata block.
 */

export const metadata: Metadata = {
  title: "SSO Login | Papermark",
  description: "Completing SSO login",
};

export default function SAMLCallbackPage() {
  return <SAMLCallbackClient />;
}
