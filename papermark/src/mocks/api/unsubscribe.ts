/**
 * Mock unsubscribe API (MOCK-008.2) — the typed stand-in for the severed
 * upstream unsubscribe endpoints (repo pin `ed19717`).
 *
 * The token codec itself lives in `@/lib/utils/unsubscribe` (ENV-005.1); this
 * module is the API-shaped wrapper: verify a token, and apply the resulting
 * preference change to the settings store's notification preferences.
 */

import type { NotificationType } from "@/mocks/schemas";
import { useSettingsStore } from "@/mocks/stores/settings-store";
import { verifyUnsubscribeToken } from "@/lib/utils/unsubscribe";

/** Structural mirror of the codec's token payload (ENV-005.1). */
interface UnsubscribePayload {
  viewerId: string;
  teamId: string;
  dataroomId?: string;
  exp?: number;
}

export interface UnsubscribeResolution {
  ok: boolean;
  payload: UnsubscribePayload | null;
  reason: "verified" | "invalid-token" | "expired";
}

export function resolveUnsubscribeToken(token: string): UnsubscribeResolution {
  const payload = verifyUnsubscribeToken(token);
  if (payload === null) {
    return { ok: false, payload: null, reason: "invalid-token" };
  }
  if (typeof payload.exp === "number" && payload.exp * 1000 < Date.now()) {
    return { ok: false, payload: null, reason: "expired" };
  }
  return { ok: true, payload, reason: "verified" };
}

/**
 * Applies an unsubscribe: turns every notification event the viewer can
 * receive down to `NEVER` frequency (scope is preserved), mirroring the
 * upstream one-click unsubscribe semantics for the dataroom and
 * year-in-review flows.
 */
export async function applyUnsubscribe(
  token: string,
): Promise<UnsubscribeResolution> {
  const resolution = resolveUnsubscribeToken(token);
  if (!resolution.ok || resolution.payload === null) {
    return resolution;
  }

  const store = useSettingsStore.getState();
  const { preferences } = store.notificationPreferences;
  for (const notificationType of Object.keys(preferences) as NotificationType[]) {
    await store.updateNotificationPreference(notificationType, {
      frequency: "NEVER",
      scope: preferences[notificationType]?.scope ?? "ALL",
    });
  }
  return resolution;
}
