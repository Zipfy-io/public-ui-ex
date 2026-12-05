import type { Metadata } from "next";

import LoginClient from "./page-client";

/**
 * @file src/app/(auth)/login/page.tsx
 * @description 1:1 port of upstream `app/(auth)/login/page.tsx` (pin
 * `ed19717`) — the login screen shell with the verbatim metadata block. The
 * `GTMComponent` (tag-manager bridge) severs per the welcome-run norm.
 */

const data = {
  description: "Login to Papermark",
  title: "Login | Papermark",
  url: "/login",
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

export default function LoginPage() {
  return <LoginClient />;
}
