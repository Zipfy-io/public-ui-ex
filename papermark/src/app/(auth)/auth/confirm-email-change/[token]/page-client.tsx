"use client";

/**
 * @file src/app/(auth)/auth/confirm-email-change/[token]/page-client.tsx
 * @description 1:1 port of upstream `app/(auth)/auth/confirm-email-change/[token]/page-client.tsx`
 * (pin `ed19717`). The `next-auth` `useSession` fold follows the
 * PAGE-1201 account-tab norm: the session store carries `currentUser` (the
 * server page already flipped the email before this client mounts) and
 * `update()` folds to the `setCurrentUser({})` no-op refresh; the
 * `status` parity constant uses the pitfall-119 widened union.
 */
import { useRouter } from "next/navigation";

import { useEffect, useRef } from "react";

import { toast } from "sonner";

import { useSessionStore } from "@/mocks/stores/session-store";

import LoadingSpinner from "@/components/ui/loading-spinner";

export default function ConfirmEmailChangePageClient() {
  const router = useRouter();
  const currentUser = useSessionStore((s) => s.currentUser);
  const setCurrentUser = useSessionStore((s) => s.setCurrentUser);
  const status = "authenticated" as "authenticated" | "unauthenticated" | "loading";
  const hasUpdatedSession = useRef(false);

  useEffect(() => {
    if (status !== "authenticated" || hasUpdatedSession.current) {
      return;
    }

    async function updateSession() {
      hasUpdatedSession.current = true;
      // The severed next-auth session refresh — the mock no-op patch keeps
      // the store write shape (the server page already applied the flip).
      void currentUser;
      await setCurrentUser({});
      toast.success("Email update successful!");
      router.replace("/account/general");
    }

    updateSession();
  }, [status, setCurrentUser, currentUser, router]);

  return (
    <div className="flex h-screen w-full items-center justify-center">
      <LoadingSpinner className="h-20 w-20 text-foreground" />
    </div>
  );
}
