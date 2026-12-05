"use client";

/**
 * @file src/mocks/hooks/use-notification-preferences.ts
 * @description Fold of upstream `lib/swr/use-notification-preferences.ts`
 * plus the severed `getServerSideProps` resolution of
 * `pages/notification-preferences.tsx` (pin `ed19717`). The unsubscribe
 * token resolves through the M2 `verifyUnsubscribeToken` mock codec, the
 * prisma viewer/dataroom lookups sever to the settings-store
 * `viewerDataroomPreferences` slice + the datarooms store, and the
 * `/api/notification-preferences/dataroom` POST severs to the
 * `updateViewerDataroomPreference` action.
 */
import { useCallback, useEffect, useState } from "react";

import { verifyUnsubscribeToken } from "@/lib/utils/unsubscribe";
import type { ViewerNotificationFrequency } from "@/lib/notifications-schemas";
import { simulateAsync } from "@/mocks/simulate-async";
import { getDataroom, useDataroomsStore } from "@/mocks/stores/datarooms-store";
import { useSettingsStore } from "@/mocks/stores/settings-store";

export type FrequencyOption = "instant" | "daily" | "weekly" | "disabled";

export interface ViewerPreferenceData {
  dataroomName: string;
  currentFrequency: FrequencyOption;
}

export interface UseViewerNotificationPreferencesResult {
  error: string | null;
  /** The validated token payload dataroom id, when the token resolves. */
  dataroomId: string | null;
  data: ViewerPreferenceData | null;
  isLoading: boolean;
  savePreference: (frequency: FrequencyOption) => Promise<void>;
}

/**
 * Resolve the unsubscribe-token surface: token → viewer prefs → current
 * frequency (the `getServerSideProps` ladder — required token, valid
 * signature, unexpired, viewer known — with the same error copy).
 */
export function useViewerNotificationPreferences(
  token: string | undefined,
): UseViewerNotificationPreferencesResult {
  const preferences = useSettingsStore(
    (state) => state.viewerDataroomPreferences,
  );
  const dataroomCount = useDataroomsStore((state) => state.datarooms.length);
  void dataroomCount;
  const [error, setError] = useState<string | null>(null);
  const [dataroomId, setDataroomId] = useState<string | null>(null);
  const [data, setData] = useState<ViewerPreferenceData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    const resolve = async () => {
      if (!token) {
        return { error: "Token is required" as string, dataroomId: null, data: null };
      }
      const payload = verifyUnsubscribeToken(token);
      if (!payload || !payload.dataroomId) {
        return { error: "Invalid or expired token" as string, dataroomId: null, data: null };
      }
      if (payload.exp && payload.exp < Date.now() / 1000) {
        return { error: "Token expired" as string, dataroomId: payload.dataroomId, data: null };
      }

      await simulateAsync(true);
      if (!active) return { error: null, dataroomId: null, data: null };

      const prefs = useSettingsStore.getState().viewerDataroomPreferences[
        payload.dataroomId
      ];
      if (!prefs) {
        return { error: "Viewer not found" as string, dataroomId: payload.dataroomId, data: null };
      }

      const dataroom = getDataroom(payload.dataroomId);
      const currentFrequency: FrequencyOption =
        prefs.enabled === false ? "disabled" : prefs.frequency ?? "instant";

      return {
        error: null,
        dataroomId: payload.dataroomId,
        data: {
          dataroomName: dataroom?.name ?? "Unknown Dataroom",
          currentFrequency,
        },
      };
    };

    resolve().then((resolved) => {
      if (!active) return;
      setError(resolved.error);
      setDataroomId(resolved.dataroomId);
      setData(resolved.data);
      setIsLoading(false);
    });

    return () => {
      active = false;
    };
    // Re-resolve when the store slice or token changes.
  }, [token, preferences]);

  const savePreference = useCallback(
    async (frequency: FrequencyOption) => {
      if (!dataroomId) return;
      const updateViewerDataroomPreference = useSettingsStore.getState()
        .updateViewerDataroomPreference;
      await updateViewerDataroomPreference(
        dataroomId,
        {
          enabled: frequency !== "disabled",
          frequency: (frequency === "disabled" ? "instant" : frequency) as ViewerNotificationFrequency,
        },
        dataroomId ? preferences[dataroomId]?.viewerId : undefined,
      );
    },
    [dataroomId, preferences],
  );

  return { error, dataroomId, data, isLoading, savePreference };
}
