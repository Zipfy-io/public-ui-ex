"use client";

/**
 * Severed port of upstream `lib/documents/move-dataroom-documents.ts`
 * (repo pin `ed19717`). The optimistic SWR `mutate` dance and the
 * `PATCH /api/teams/:teamId/datarooms/:dataroomId/documents/move` fetch
 * sever to the datarooms-store `moveDataroomDocumentsToFolder` action —
 * the same signature and toast wording, store-backed.
 */

import { toast } from "sonner";

import { useDataroomsStore } from "@/mocks/stores/datarooms-store";

export const moveDataroomDocumentToFolder = async ({
  documentIds,
  folderId,
  folderPathName,
  dataroomId,
  teamId,
  folderIds,
}: {
  documentIds: string[];
  folderId: string;
  folderPathName: string[] | undefined;
  dataroomId: string;
  teamId?: string;
  folderIds: string[];
}) => {
  if (!teamId) {
    toast.error("Team is required to move documents");
    return;
  }
  void folderPathName;

  const store = useDataroomsStore.getState();
  if (documentIds.length > 0) {
    const moved = await store.moveDataroomDocumentsToFolder(dataroomId, documentIds, folderId);
    if (moved > 0) {
      toast.success(`${moved} document${moved > 1 ? "s" : ""} moved successfully`);
    }
  }
  if (folderIds.length > 0) {
    await store.moveDataroomFoldersToFolder(dataroomId, folderIds, folderId);
  }
};
