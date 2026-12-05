import { Metadata } from "next";
import { redirect } from "next/navigation";

import NotFound from "@/app/not-found";

import { useSessionStore } from "@/mocks/stores/session-store";

import ConfirmEmailChangePageClient from "./page-client";

/**
 * @file src/app/(auth)/auth/confirm-email-change/[token]/page.tsx
 * @description 1:1 port of upstream `app/(auth)/auth/confirm-email-change/[token]/page.tsx`
 * (pin `ed19717`). The backend seams sever mock-side: the prisma
 * `verificationToken` lookup + `hashToken` fold to a module-local
 * deterministic token registry (the known demo token maps to the seeded
 * `usr_alex` session user), the `@/lib/redis` request store folds to a
 * module-local map seeded with one `email-change-request` entry, the
 * `prisma.user.update` folds to the session-store `setCurrentUser` flip, the
 * `@/lib/resend` unsubscribe/subscribe/sendEmail calls sever (no email
 * transport in the clone), and the `@vercel/functions` `waitUntil` folds to a
 * voided promise chain. The `next-auth` `getServerSession` (the empty
 * `utils.ts` sibling) folds to the session-store read. The react-email
 * `EmailUpdated` banner copies as the static JSX notice rendered in the
 * page's existing `gap-6` column beside the client (the email itself cannot
 * render without a transport).
 */

/** Deterministic mock verification-token registry (the prisma
 * `verificationToken` + `hashToken` fold — keyed on the raw token string). */
const MOCK_EMAIL_CHANGE_TOKENS: Record<
  string,
  { identifier: string; expires: Date }
> = {
  "demo-email-change": {
    identifier: "usr_alex",
    expires: new Date(Date.now() + 86_400_000),
  },
};

/** The severed `email-change-request:user:<id>` redis store (one seeded
 * pending request for the demo user). */
const MOCK_EMAIL_CHANGE_REQUESTS = new Map<
  string,
  { email: string; newEmail: string }
>([
  ["email-change-request:user:usr_alex", { email: "alex@acme.com", newEmail: "alex.rivera@newacme.io" }],
]);

export const runtime = "nodejs";

const data = {
  description: "Confirm email change",
  title: "Confirm email change | Papermark",
  url: "/auth/confirm-email-change",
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

interface PageProps {
  params: Promise<{ token: string }>;
}

export default async function ConfirmEmailChangePage(props: PageProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-6 text-center">
      <VerifyEmailChange {...props} />
    </div>
  );
}

/** The static JSX copy of the severed react-email `EmailUpdated` banner
 * (upstream `components/emails/email-updated.tsx`) — rendered beside the
 * confirmation client since the email transport is severed. */
function EmailUpdatedNotice({
  oldEmail,
  newEmail,
}: {
  oldEmail: string;
  newEmail: string;
}) {
  return (
    <div className="mx-4 w-full max-w-md rounded-lg border border-border bg-card p-6 text-left sm:mx-0">
      <p className="text-center text-xl font-semibold text-foreground">
        Your email address has been changed
      </p>
      <p className="mt-4 text-sm leading-6 text-muted-foreground">
        The email address for your Papermark account has been changed from{" "}
        <strong className="text-foreground">{oldEmail}</strong> to{" "}
        <strong className="text-foreground">{newEmail}</strong>.
      </p>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        If you did not make this change, please contact our support team or{" "}
        <a
          href="https://app.papermark.com/account/general"
          className="underline"
        >
          update your email address
        </a>
        .
      </p>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        This message is being sent to your old email address only.
      </p>
    </div>
  );
}

const VerifyEmailChange = async ({ params }: PageProps) => {
  const { token } = await params;
  const tokenFound = MOCK_EMAIL_CHANGE_TOKENS[token];

  if (!tokenFound || tokenFound.expires < new Date()) return <NotFound />;

  // The severed next-auth getServerSession (utils.ts) — the mock session is
  // the session-store demo user.
  const session = useSessionStore.getState().currentUser;

  if (!session) {
    redirect(`/login?next=/auth/confirm-email-change/${token}`);
  }

  const currentUserId = session.id;
  const tokenUserId = tokenFound.identifier;

  if (tokenUserId !== currentUserId) return <NotFound />;

  const changeRequest = MOCK_EMAIL_CHANGE_REQUESTS.get(
    `email-change-request:user:${tokenUserId}`,
  );

  if (!changeRequest) return <NotFound />;

  // The severed @/lib/resend unsubscribe/subscribe calls — no email
  // transport in the clone.
  const { setCurrentUser } = useSessionStore.getState();
  await setCurrentUser({ email: changeRequest.newEmail });

  // The severed @vercel/functions waitUntil: token + request cleanup.
  delete MOCK_EMAIL_CHANGE_TOKENS[token];
  MOCK_EMAIL_CHANGE_REQUESTS.delete(
    `email-change-request:user:${tokenUserId}`,
  );

  return (
    <>
      <EmailUpdatedNotice
        oldEmail={changeRequest.email}
        newEmail={changeRequest.newEmail}
      />
      <ConfirmEmailChangePageClient />
    </>
  );
};
