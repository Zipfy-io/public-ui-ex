import { Metadata } from "next";
import Link from "next/link";

import NotFound from "@/app/not-found";
import { format } from "date-fns";
import { ClockIcon, MailIcon } from "lucide-react";

import { useSessionStore } from "@/mocks/stores/session-store";

import AcceptInvitationButton from "./AcceptInvitationButton";
import InvitationStatusContent from "./InvitationStatusContent";
import CleanUrlOnExpire from "./status/ClientRedirect";

/**
 * @file src/app/(auth)/verify/invitation/page.tsx
 * @description 1:1 port of upstream `app/(auth)/verify/invitation/page.tsx`
 * (pin `ed19717`). The backend seams sever mock-side: `verifyJWT` (jsonwebtoken)
 * folds to the module-local `verifyMockInviteJWT` deterministic decoder (the
 * known demo token or `mock.<base64url-json>` payloads), and the
 * `prisma.invitation.findUnique` revocation lookup folds to a session-store
 * invitations read keyed on the payload email (the M2 `Invitation` schema
 * carries no token column, so the email is the deterministic join key — a
 * missing row reads as revoked, matching the upstream `!invitation` branch).
 * Upstream `@/pages/404` imports the clone's PAGE-1505 global not-found
 * boundary.
 */

interface MockInvitePayload {
  verification_url: string;
  teamId: string;
  token: string;
  email: string;
  expiresAt?: string;
}

/** The known demo invitation token — decodes to the seeded
 * `devon@contract-partners.com` invite (not expired, not revoked). */
const MOCK_DEMO_INVITE_TOKEN = "demo-invitation";

function decodeBase64UrlJson(raw: string): MockInvitePayload | null {
  try {
    const normalized = raw.replace(/-/g, "+").replace(/_/g, "/");
    const json = atob(normalized + "=".repeat((4 - (normalized.length % 4)) % 4));
    const parsed: unknown = JSON.parse(json);
    if (typeof parsed !== "object" || parsed === null) return null;
    const candidate = parsed as Partial<MockInvitePayload>;
    if (
      typeof candidate.verification_url !== "string" ||
      typeof candidate.teamId !== "string" ||
      typeof candidate.token !== "string" ||
      typeof candidate.email !== "string"
    ) {
      return null;
    }
    return {
      verification_url: candidate.verification_url,
      teamId: candidate.teamId,
      token: candidate.token,
      email: candidate.email,
      expiresAt:
        typeof candidate.expiresAt === "string" ? candidate.expiresAt : undefined,
    };
  } catch {
    return null;
  }
}

/** The severed `verifyJWT` mock: accepts the known demo token (mapped to the
 * seeded invitation payload) or `mock.<base64url-json>` payloads; anything
 * else fails verification like an invalid signature. */
function verifyMockInviteJWT(jwtToken: string): MockInvitePayload | null {
  if (jwtToken === MOCK_DEMO_INVITE_TOKEN) {
    return {
      verification_url: "/register",
      teamId: "team_acme",
      token: "inv_001",
      email: "devon@contract-partners.com",
      expiresAt: new Date(Date.now() + 14 * 86_400_000).toISOString(),
    };
  }
  if (jwtToken.startsWith("mock.")) {
    return decodeBase64UrlJson(jwtToken.slice("mock.".length));
  }
  return null;
}

const data = {
  description: "Accept your team invitation on Papermark",
  title: "Accept Invitation | Papermark",
  url: "/verify/invitation",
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

export default async function VerifyInvitationPage({
  searchParams,
}: {
  searchParams: Promise<{
    token?: string;
  }>;
}) {
  const { token: jwtToken } = await searchParams;

  if (!jwtToken) {
    return <NotFound />;
  }

  // verify JWT token
  const payload = verifyMockInviteJWT(jwtToken);

  if (!payload) {
    return <NotFound />;
  }

  const { verification_url, teamId, token, email, expiresAt } = payload;

  // Validate required parameters
  if (!verification_url || !teamId || !token || !email) {
    return <NotFound />;
  }
  const isExpired = expiresAt ? new Date() > new Date(expiresAt) : false;
  let isRevoked = false;
  if (!isExpired) {
    try {
      // The severed prisma.invitation.findUnique({ where: { token } }) — the
      // mock invitation schema keys on email (no token column), so the
      // payload email is the deterministic join key.
      const invitation = useSessionStore
        .getState()
        .invitations.some((candidate) => candidate.email === email);
      isRevoked = !invitation;
    } catch (error) {
      console.error("Error checking invitation status:", error);
    }
  }
  return (
    <>
      <CleanUrlOnExpire shouldClean={isExpired || isRevoked} />
      <div className="flex h-screen w-full flex-wrap">
        {/* Left part */}
        <div className="flex h-full w-full items-center justify-center bg-white md:w-1/2 lg:w-2/5">
          <div
            className="absolute inset-x-0 top-10 -z-10 flex transform-gpu justify-center overflow-hidden blur-3xl"
            aria-hidden="true"
          ></div>
          <div className="z-10 mx-auto h-fit w-full max-w-md overflow-hidden rounded-lg">
            <div className="flex flex-col items-center justify-center space-y-3 px-4 py-6 pt-8 text-center sm:px-16">
              <Link href="/">
                <span className="text-balance text-2xl font-semibold text-gray-800">
                  Welcome to Papermark
                </span>
              </Link>
              {!isExpired && !isRevoked && (
                <>
                  <h3 className="text-balance py-1 text-sm font-normal text-gray-800">
                    You&apos;ve been invited to join a team on Papermark
                  </h3>
                  <div className="mt-2 flex w-auto items-center justify-center gap-2 rounded-full bg-gray-50 px-5 py-2.5 text-sm text-gray-600 shadow-sm">
                    <MailIcon className="h-4 w-4 text-gray-400" />
                    {email}
                  </div>
                </>
              )}
            </div>

            {isRevoked || isExpired ? (
              <div className="px-4 py-6 sm:px-16">
                <InvitationStatusContent status={"expired"} />
              </div>
            ) : (
              <>
                <div className="flex flex-col gap-4 px-4 pt-8 sm:px-16">
                  <div className="relative">
                    <AcceptInvitationButton
                      verificationUrl={verification_url}
                      email={email}
                    />
                  </div>
                  {expiresAt ? (
                    <div className="text-center text-sm text-gray-500">
                      <p className="flex items-center justify-center gap-1.5 rounded-md bg-amber-50 px-3 py-2 text-amber-700">
                        <ClockIcon className="h-4 w-4 text-amber-500" />
                        <span>
                          Expires on{" "}
                          <span className="font-medium">
                            {format(new Date(expiresAt), "MMM d, yyyy")}
                          </span>{" "}
                          at{" "}
                          <span className="font-medium">
                            {format(new Date(expiresAt), "h:mm a")}
                          </span>
                        </span>
                      </p>
                    </div>
                  ) : null}
                </div>
                <p className="mt-10 w-full max-w-md px-4 text-xs text-muted-foreground sm:px-16">
                  By accepting this invitation, you acknowledge that you have
                  read and agree to Papermark&apos;s{" "}
                  <a
                    href="https://www.papermark.com/terms"
                    target="_blank"
                    className="underline hover:text-gray-900"
                  >
                    Terms of Service
                  </a>{" "}
                  and{" "}
                  <a
                    href="https://www.papermark.com/privacy"
                    target="_blank"
                    className="underline hover:text-gray-900"
                  >
                    Privacy Policy
                  </a>
                  .
                </p>
              </>
            )}
          </div>
        </div>
        {/* Right part */}
        <div className="hidden h-full w-full justify-center bg-gray-800 md:flex md:w-1/2 lg:w-3/5">
          <div className="flex w-full max-w-5xl px-4 py-20 md:px-8">
            <div
              className="mx-auto flex w-full max-w-5xl justify-center rounded-3xl bg-gray-800 px-4 py-20 md:px-8"
              id="features"
            >
              <div className="flex flex-col items-center justify-center">
                {/* Image container */}
                <div className="mb-4 h-64 w-64">
                  <img
                    className="h-full w-full rounded-2xl object-cover shadow-2xl"
                    src="/_static/testimonials/jaski.jpeg"
                    alt="Jaski"
                  />
                </div>
                {/* Text content */}
                <div className="max-w-xl text-center">
                  <blockquote className="text-l text-balance leading-8 text-gray-100 sm:text-xl sm:leading-9">
                    <p>
                      True builders listen to their users and build what they
                      need. Thanks Papermark team for solving a big pain point.
                      DocSend monopoly will end soon!
                    </p>
                  </blockquote>
                  <figcaption className="mt-4">
                    <div className="text-balance font-semibold text-white">
                      Jaski
                    </div>
                    <div className="text-balance text-gray-400">
                      Founder, Townhall Network
                    </div>
                  </figcaption>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
