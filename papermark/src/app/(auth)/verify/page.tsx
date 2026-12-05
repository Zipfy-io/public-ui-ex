import type { Metadata } from "next";

import VerifyClient from "./page-client";

/**
 * @file src/app/(auth)/verify/page.tsx
 * @description 1:1 port of the upstream verification screen (pin `ed19717`).
 * Upstream `app/(auth)/verify/page.tsx` is a legacy server `redirect()` to
 * `/auth/email`, whose page renders the inline verification-code client —
 * per the PAGE-1303 contract that inline verification UI folds INTO `/verify`
 * (the severed `/auth/email` route is out of clone scope), so this page keeps
 * the verbatim `/auth/email` metadata block with the url re-pointed at the
 * clone destination and mounts the same client tree.
 */

const data = {
  description: "Verify your login to Papermark",
  title: "Verify Login | Papermark",
  url: "/verify",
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

export default async function VerifyPage() {
  return <VerifyClient />;
}
