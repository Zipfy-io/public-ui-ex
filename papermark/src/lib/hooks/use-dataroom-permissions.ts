"use client";

/**
 * Severed port of upstream `lib/hooks/use-dataroom-permissions.ts`
 * (repo pin `ed19717`). The
 * `POST /api/teams/:teamId/datarooms/:dataroomId/apply-permissions` fetch
 * severs to a latency-simulated resolution — the default permission
 * strategies live on the dataroom settings slice, and per-upload group
 * configuration surfaces through the SetUnifiedPermissionsModal instead.
 * The hook keeps the upstream call-shape (`applyPermissions` returning
 * `{success, error?}` and routing failures through `onError`).
 */

import { simulateAsync } from "@/mocks/simulate-async";

export type PermissionStrategy =
  | "INHERIT_FROM_PARENT"
  | "ASK_EVERY_TIME"
  | "HIDDEN_BY_DEFAULT";

interface UseDataroomPermissionsResult {
  applyPermissions: (
    dataroomId: string,
    documentIds: string[],
    strategies:
      | PermissionStrategy
      | {
          groupStrategy?: PermissionStrategy;
          linkStrategy?: PermissionStrategy;
        },
    folderPath?: string,
    onError?: (message: string) => void,
  ) => Promise<{ success: boolean; error?: string }>;
}

export const useDataroomPermissions = (): UseDataroomPermissionsResult => {
  const applyPermissions: UseDataroomPermissionsResult["applyPermissions"] = async (
    dataroomId,
    documentIds,
    strategies,
    folderPath,
    onError,
  ) => {
    if (!dataroomId) {
      onError?.("Dataroom ID not available");
      return { success: false, error: "Dataroom ID not available" };
    }
    if (!documentIds || documentIds.length === 0) {
      onError?.("No document IDs provided");
      return { success: false, error: "No document IDs provided" };
    }
    void strategies;
    void folderPath;
    await simulateAsync(true);
    return { success: true };
  };

  return { applyPermissions };
};
