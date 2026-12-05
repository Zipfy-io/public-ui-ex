"use client";

import Link from "next/link";

import { useState } from "react";

import { useSessionStore } from "@/mocks/stores/session-store";

import { Button } from "@/components/ui/button";

/**
 * @file src/app/(auth)/verify/invitation/AcceptInvitationButton.tsx
 * @description 1:1 port of upstream `app/(auth)/verify/invitation/AcceptInvitationButton.tsx`
 * (pin `ed19717`). Upstream completed the acceptance server-side at the
 * verification url; the clone wires the severed acceptance into this click —
 * the `session-store acceptInvite` mock consumes the invitation row and joins
 * the team while the verbatim `Link` navigates.
 */

interface AcceptInvitationButtonProps {
  verificationUrl: string;
  /** The invited email — feeds the severed `acceptInvite` mock flip. */
  email?: string;
}

export default function AcceptInvitationButton({
  verificationUrl,
  email,
}: AcceptInvitationButtonProps) {
  const [isLoading, setIsLoading] = useState(false);

  const handleAccept = () => {
    setIsLoading(true);
    if (email) {
      void useSessionStore.getState().acceptInvite(email);
    }
  };

  return (
    <Link href={verificationUrl}>
      <Button
        className="focus:shadow-outline w-full transform rounded-lg bg-gray-800 px-4 py-3 text-white transition-colors duration-300 ease-in-out hover:bg-gray-900 focus:outline-none"
        onClick={handleAccept}
        loading={isLoading}
      >
        Accept Invitation
      </Button>
    </Link>
  );
}
