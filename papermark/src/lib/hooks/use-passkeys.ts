"use client";

/**
 * @file src/lib/hooks/use-passkeys.ts
 * @description Fold of upstream `lib/swr/use-passkeys.ts` (pin `ed19717`).
 * The SWR `/api/passkeys` fetch severs to the session-store passkeys state:
 * the workspace flag `passkeysEnabled` is false in the mock domain (the
 * `@github/webauthn-json` surface is outside the clone dependency set), so
 * the list resolves empty and `mutate` is a re-read of the store slice.
 */
import { useCallback, useEffect, useState } from "react";

import { simulateAsync } from "@/mocks/simulate-async";
import { useSessionStore } from "@/mocks/stores/session-store";

/** Structural passkey row (upstream API shape — mock list stays empty). */
export interface Passkey {
  id: string;
  name: string | null;
  created_at: string;
  last_used_at: string | null;
  transports: string[];
}

export function usePasskeys() {
  const passkeysEnabled = useSessionStore((state) => state.passkeysEnabled);
  const [passkeys, setPasskeys] = useState<Passkey[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    // The severed passkey listing resolves empty after one latency tick.
    simulateAsync(true).then(() => {
      if (active) {
        setPasskeys([]);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const mutate = useCallback(async () => {
    // Re-read of the (empty) store slice.
    setPasskeys([]);
  }, []);

  return { passkeys, loading, passkeysEnabled, mutate };
}
