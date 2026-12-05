"use client";

/**
 * Severed port of upstream `lib/documents/move-dataroom-folders.ts`
 * (repo pin `ed19717`). The `PATCH .../folders/move` fetch severs to the
 * datarooms-store `moveDataroomFoldersToFolder` action (cycle-safe); the
 * `selectedFolderPath` argument rides the store's target-path derivation.
 */

import { toast } from "sonner";

import { useDataroomsStore } from "@/mocks/stores/datarooms-store";

export const moveDataroomFolderToFolder = async ({
  folderIds,
  folderPathName,
  teamId,
  selectedFolder,
  dataroomId,
  selectedFolderPath,
}: {
  folderIds: string[];
  folderPathName: string[] | undefined;
  teamId?: string;
  selectedFolder: string;
  dataroomId: string;
  selectedFolderPath: string;
}) => {
  if (!teamId) {
    toast.error("Team is required to move folders");
    return;
  }
  void folderPathName;
  void selectedFolderPath;

  const moved = await useDataroomsStore
    .getState()
    .moveDataroomFoldersToFolder(dataroomId, folderIds, selectedFolder);
  if (moved > 0) {
    toast.success(`${moved} folder${moved > 1 ? "s" : ""} moved successfully`);
  }
};
