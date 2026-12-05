"use client";

/**
 * @file src/app/(auth)/register/page-client.tsx
 * @description 1:1 port of upstream `app/(auth)/register/page-client.tsx`
 * (pin `ed19717`). The `next-auth` `signIn()` calls sever to the `mockSignIn`
 * seam (MOCK-010): the email flow keeps the pending-verification sessionStorage
 * handoff inside the seam and (per blueprint deviation #3) every submit routes
 * to the callback target — the severed `/auth/email` verification page folds
 * to a direct dashboard redirect, the OAuth providers resolve the mock
 * acknowledgment and follow the `?next=` target. Upstream's `next/image`
 * import of the public SVG folds to the sibling login screen's unoptimized
 * `<img>` (images.unoptimized, ENV-001.1); upstream's `useParams` `next`
 * destructure (a no-op on a query param in the App Router) folds to the
 * sibling login screen's `useSearchParams` read so the callback target
 * actually resolves.
 */
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { Suspense, useState } from "react";

import { toast } from "sonner";
import { z } from "zod";

import { mockSignIn } from "@/mocks/api/mock-signin";
import { cn } from "@/lib/utils";

import LinkedIn from "@/components/shared/icons/linkedin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function RegisterClientInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams?.get("next") ?? undefined;

  const authMethods = ["email", "google", "linkedin"] as const;
  type AuthMethod = (typeof authMethods)[number];
  const [clickedMethod, setClickedMethod] = useState<AuthMethod | undefined>(
    undefined,
  );
  const [email, setEmail] = useState<string>("");

  const emailSchema = z
    .string()
    .trim()
    .toLowerCase()
    .min(3, { message: "Please enter a valid email." })
    .email({ message: "Please enter a valid email." });

  const emailValidation = emailSchema.safeParse(email);

  return (
    <div className="flex h-screen w-full justify-center">
      <div
        className="absolute inset-x-0 top-10 -z-10 flex transform-gpu justify-center overflow-hidden blur-3xl"
        aria-hidden="true"
      >
        <div
          className="aspect-[1108/632] w-[69.25rem] flex-none bg-gradient-to-r from-[#80caff] to-[#4f46e5] opacity-20"
          style={{
            clipPath:
              "polygon(73.6% 51.7%, 91.7% 11.8%, 100% 46.4%, 97.4% 82.2%, 92.5% 84.9%, 75.7% 64%, 55.3% 47.5%, 46.5% 49.4%, 45% 62.9%, 50.3% 87.2%, 21.3% 64.1%, 0.1% 100%, 5.4% 51.1%, 21.4% 63.9%, 58.9% 0.2%, 73.6% 51.7%)",
          }}
        />
      </div>
      <div className="z-10 mx-5 mt-[calc(20vh)] h-fit w-full max-w-md overflow-hidden rounded-sm border border-border bg-gray-50 dark:bg-gray-900 sm:mx-0 sm:shadow-xl">
        <div className="flex flex-col items-center justify-center space-y-3 px-4 py-6 pt-8 text-center sm:px-16">
          <Link href="https://www.papermark.com" target="_blank">
            <img
              src="/_static/papermark-logo.svg"
              width={119}
              height={32}
              alt="Papermark Logo"
            />
          </Link>
          <h3 className="text-2xl font-medium text-foreground">
            Start sharing documents
          </h3>
        </div>
        <form
          className="flex flex-col gap-4 p-4 pt-8 sm:px-16"
          onSubmit={(e) => {
            e.preventDefault();
            if (!emailValidation.success) {
              toast.error(emailValidation.error.errors[0].message);
              return;
            }

            setClickedMethod("email");
            mockSignIn("credentials", {
              email: emailValidation.data,
              callbackUrl: next && next.length > 0 ? next : undefined,
            }).then((res) => {
              setClickedMethod(undefined);
              if (res?.ok && !res?.error) {
                setEmail("");
                toast.success("Email sent - check your inbox!");
                router.push(res.callbackUrl ?? "/dashboard");
              } else {
                toast.error("Error sending email - try again?");
              }
            });
          }}
        >
          <Input
            className={cn(
              "border-4",
              email.length > 0 && !emailValidation.success
                ? "ring-red-500"
                : undefined,
            )}
            placeholder="jsmith@company.co"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={clickedMethod === "email"}
          />
          <Button
            type="submit"
            loading={clickedMethod === "email"}
            disabled={!emailValidation.success || !!clickedMethod}
          >
            Continue with Email
          </Button>
        </form>
        <p className="text-center">or</p>
        <div className="flex flex-col space-y-2 px-4 py-8 sm:px-16">
          <Button
            onClick={() => {
              setClickedMethod("google");
              mockSignIn("google", {
                callbackUrl: next && next.length > 0 ? next : undefined,
              }).then((res) => {
                setClickedMethod(undefined);
                if (res?.ok && res.callbackUrl) {
                  router.push(res.callbackUrl);
                }
              });
            }}
            loading={clickedMethod === "google"}
            disabled={clickedMethod && clickedMethod !== "google"}
            className="flex items-center justify-center space-x-2"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 488 512"
              fill="currentColor"
              className="h-4 w-4"
            >
              <path d="M488 261.8C488 403.3 391.1 504 248 504 110.8 504 0 393.2 0 256S110.8 8 248 8c66.8 0 123 24.5 166.3 64.9l-67.5 64.9C258.5 52.6 94.3 116.6 94.3 256c0 86.5 69.1 156.6 153.7 156.6 98.2 0 135-70.4 140.8-106.9H248v-85.3h236.1c2.3 12.7 3.9 24.9 3.9 41.4z" />
            </svg>
            <span>Continue with Google</span>
          </Button>
          <Button
            onClick={() => {
              setClickedMethod("linkedin");
              mockSignIn("linkedin", {
                callbackUrl: next && next.length > 0 ? next : undefined,
              }).then((res) => {
                setClickedMethod(undefined);
                if (res?.ok && res.callbackUrl) {
                  router.push(res.callbackUrl);
                }
              });
            }}
            loading={clickedMethod === "linkedin"}
            disabled={clickedMethod && clickedMethod !== "linkedin"}
            className="flex items-center justify-center space-x-2"
          >
            <LinkedIn />
            <span>Continue with LinkedIn</span>
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function Register() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen w-full items-center justify-center bg-white">
          <p className="text-sm text-muted-foreground">Loading...</p>
        </div>
      }
    >
      <RegisterClientInner />
    </Suspense>
  );
}
