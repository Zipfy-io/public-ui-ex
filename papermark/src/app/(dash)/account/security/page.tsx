"use client";

/**
 * @file src/app/(dash)/account/security/page.tsx
 * @description /account/security tab (1:1 port of upstream
 * `pages/account/security.tsx`, pin `ed19717`, folded into the `(dash)`
 * group — passkeys-disabled variant per the PAGE-1202 contract). The
 * `@github/webauthn-json` `create()` ceremony severs: the register button
 * gates on the session-store `passkeysEnabled` flag (false in the mock
 * domain) and the severed handler toasts; the passkey list renders the
 * verbatim empty state and the `AlertDialog` remove flow stays real but
 * unreachable while the list is empty (branch precedent).
 */
import { useState } from "react";

import { Trash2 } from "lucide-react";
import { toast } from "sonner";

import { usePasskeys } from "@/lib/hooks/use-passkeys";
import { simulateAsync } from "@/mocks/simulate-async";

import { AccountHeader } from "@/components/features/account/account-header";
import Passkey from "@/components/shared/icons/passkey";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import LoadingSpinner from "@/components/ui/loading-spinner";

function AccountSecurityPageInner() {
  const [isLoading, setIsLoading] = useState(false);
  const { passkeys, loading: isLoadingPasskeys, passkeysEnabled, mutate } = usePasskeys();

  async function registerPasskey() {
    setIsLoading(true);
    // The severed WebAuthn registration ceremony — passkeys are disabled
    // for the workspace in the mock domain, so the flow resolves to the
    // disabled toast (the upstream start/finish handshake folds out).
    await simulateAsync(true);
    toast.error("Passkeys are not enabled for this workspace.");
    mutate();
    setIsLoading(false);
  }

  async function removePasskey(credentialId: string) {
    try {
      // The severed `/api/account/passkeys` DELETE resolves after a latency
      // tick; the list stays empty in the mock domain.
      await simulateAsync(true);
      void credentialId;
      toast.success("Passkey removed successfully!");
      mutate();
    } catch {
      toast.error("Failed to remove passkey");
    }
  }

  function formatDate(dateString: string) {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  return (
    <main className="relative mx-2 mb-10 mt-4 space-y-8 overflow-hidden px-1 sm:mx-3 md:mx-5 md:mt-5 lg:mx-7 lg:mt-8 xl:mx-10">
      <AccountHeader />
      <div className="space-y-6">
        {/* Register Passkey Section */}
        <div className="rounded-lg border border-muted p-10">
          <div className="space-y-6">
            <div className="space-y-3">
              <h2 className="text-xl font-medium">Register a passkey</h2>
              <p className="mt-3 text-sm text-muted-foreground">
                Never use a password or oauth again. Register a passkey to
                make logging in easy.
              </p>
            </div>
            <Button
              onClick={() => registerPasskey()}
              className="flex items-center justify-center space-x-2"
              disabled={isLoading || !passkeysEnabled}
            >
              <Passkey className="h-4 w-4" />
              <span>Register a new passkey</span>
            </Button>
          </div>
        </div>

        {/* Existing Passkeys Section */}
        <div className="rounded-lg border border-muted p-10">
          <div className="space-y-6">
            <div className="space-y-3">
              <h2 className="text-xl font-medium">Your passkeys</h2>
              <p className="mt-3 text-sm text-muted-foreground">
                Manage your registered passkeys. You can remove passkeys you
                no longer use.
              </p>
            </div>

            {isLoadingPasskeys ? (
              <div className="flex items-center justify-center py-8">
                <LoadingSpinner className="h-5 w-5 text-muted-foreground" />
              </div>
            ) : passkeys.length === 0 ? (
              <div className="flex items-center justify-center py-8">
                <div className="text-sm text-muted-foreground">
                  No passkeys registered yet.
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {passkeys.map((passkey) => (
                  <div
                    key={passkey.id}
                    className="flex items-center justify-between rounded-lg border p-4"
                  >
                    <div className="flex items-center space-x-4">
                      <Passkey className="h-5 w-5 text-muted-foreground" />
                      <div className="space-y-1">
                        <div className="text-sm font-medium">
                          {passkey.name || "Unnamed Passkey"}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          Created: {formatDate(passkey.created_at)}
                          {passkey.last_used_at && (
                            <span className="ml-4">
                              Last used: {formatDate(passkey.last_used_at)}
                            </span>
                          )}
                        </div>
                        {passkey.transports &&
                          passkey.transports.length > 0 && (
                            <div className="text-xs text-muted-foreground">
                              Transports: {passkey.transports.join(", ")}
                            </div>
                          )}
                      </div>
                    </div>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Remove passkey</AlertDialogTitle>
                          <AlertDialogDescription>
                            Are you sure you want to remove this passkey? This
                            action cannot be undone. You will need to register
                            a new passkey to continue using passwordless
                            authentication.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => removePasskey(passkey.id)}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          >
                            Remove
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

export default function AccountSecurityPage() {
  return <AccountSecurityPageInner />;
}
