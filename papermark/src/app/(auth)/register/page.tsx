import type { Metadata } from "next";

import RegisterClient from "./page-client";

/**
 * @file src/app/(auth)/register/page.tsx
 * @description 1:1 port of upstream `app/(auth)/register/page.tsx` (pin
 * `ed19717`) — the registration screen shell with the verbatim metadata
 * block. The clone has no tag-manager bridge, so the upstream `GTMComponent`
 * mount severs (welcome-run norm).
 */

const data = {
  description: "Signup to Papermark",
  title: "Sign up | Papermark",
  url: "/register",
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

export default function RegisterPage() {
  return <RegisterClient />;
}
