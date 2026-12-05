import { Metadata } from "next";

import EmailVerificationClient from "./page-client";

/**
 * @file src/app/(auth)/auth/email/[[...params]]/page.tsx
 * @description 1:1 port of upstream `app/(auth)/auth/email/[[...params]]/page.tsx`
 * (pin `ed19717`) — the magic-link verification screen shell with the
 * verbatim metadata block. Upstream's trailing-slug catch-all stays (the
 * email provider's deep links carry the token in extra path segments); the
 * `utils.ts` sibling is empty upstream and does not port. Upstream
 * `/verify` legacy-redirects here — the clone renders the same screen at
 * both contract destinations (PAGE-1303 fold).
 */

const data = {
  description: "Verify your login to Papermark",
  title: "Verify Login | Papermark",
  url: "/auth/email",
};

export const metadata: Metadata = {
  metadataBase: new URL("https://www.papermark.com"),
  title: data.title,
  description: data.description,
  openGraph: {
    title: data.title,
    description: data.description,
    url: data.url,
    siteName: "Papermark",
    images: [
      {
        url: "/_static/meta-image.png",
        width: 800,
        height: 600,
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: data.title,
    description: data.description,
    creator: "@papermarkio",
    images: ["/_static/meta-image.png"],
  },
};

export default async function EmailVerificationPage() {
  return <EmailVerificationClient />;
}
