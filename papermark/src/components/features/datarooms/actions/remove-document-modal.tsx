"use client";

/**
 * Fold of upstream `components/datarooms/actions/remove-document-modal.tsx`
 * (`useRemoveDataroomItemsModal`, pin `ed19717`). The bulk remove fetch
 * severs to datarooms-store `removeDocumentFromDataroom` per id and the
 * bulk folder detach via `deleteDataroomFolder` (the upstream folder remove
 * endpoint semantics: documents survive in the workspace). The confirm
 * modal, selection-reset contract and toast ladder are verbatim.
 */

import { useCallback, useMemo, useState } from "react";

import { ArchiveXIcon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useMockDatarooms } from "@/mocks/hooks/use-mock-datarooms";

export function useRemoveDataroomItemsModal({
  documentIds,
  setSelectedDocuments,
  dataroomId,
  folderIds,
  setSelectedFolders,
}: {
  documentIds: string[];
  setSelectedDocuments: React.Dispatch<React.SetStateAction<string[]>>;
  dataroomId: string;
  folderIds: string[];
  setSelectedFolders: React.Dispatch<React.SetStateAction<string[]>>;
}) {
  const [showRemoveDataroomItemModal, setShowRemoveDataroomItemModal] =
    useState<boolean>(false);
  const { removeDocumentFromDataroom, deleteDataroomFolder } = useMockDatarooms();

  const handleRemove = useCallback(async () => {
    const total = documentIds.length + folderIds.length;
    toast.promise(
      (async () => {
        for (const documentId of documentIds) {
          const ok = await removeDocumentFromDataroom(dataroomId, documentId);
          if (!ok) throw new Error("Failed to remove documents");
        }
        for (const folderId of folderIds) {
          const ok = await deleteDataroomFolder(folderId);
          if (!ok) throw new Error("Failed to remove folders");
        }
        return total;
      })(),
      {
        loading: `Removing ${total} item${total > 1 ? "s" : ""}...`,
        success: () =>
          `${total} item${total > 1 ? "s" : ""} removed successfully.`,
        error: (err: Error) => err.message || "Failed to remove items. Try again.",
      },
    );
    setSelectedDocuments([]);
    setSelectedFolders([]);
    setShowRemoveDataroomItemModal(false);
  }, [documentIds, folderIds, dataroomId, removeDocumentFromDataroom, deleteDataroomFolder, setSelectedDocuments, setSelectedFolders]);

  const RemoveDataroomItemModal = useCallback(() => {
    if (!showRemoveDataroomItemModal) return null;
    return (
      <Modal showModal={showRemoveDataroomItemModal} setShowModal={setShowRemoveDataroomItemModal}>
        <div className="flex flex-col items-center justify-center space-y-3 border-b border-border bg-white px-4 py-4 pt-8 dark:border-gray-900 dark:bg-gray-900 sm:px-16">
          <ArchiveXIcon className="h-6 w-6 text-destructive" />
          <h2 className="text-lg font-semibold text-foreground">
            Remove {documentIds.length + folderIds.length} item
            {documentIds.length + folderIds.length > 1 ? "s" : ""} from the data room?
          </h2>
          <p className="text-sm text-muted-foreground">
            The documents will stay in your workspace. Folders and their contents will be removed
            from this data room.
          </p>
        </div>
        <div className="flex flex-col space-y-6 bg-muted px-4 py-8 text-left dark:bg-gray-900 sm:px-16">
          <Button
            variant="destructive"
            onClick={(event) => {
              event.stopPropagation();
              event.preventDefault();
              void handleRemove();
            }}
          >
            Remove from data room
          </Button>
          <Button
            variant="outline"
            onClick={(event) => {
              event.stopPropagation();
              event.preventDefault();
              setShowRemoveDataroomItemModal(false);
            }}
          >
            Cancel
          </Button>
        </div>
      </Modal>
    );
  }, [showRemoveDataroomItemModal, documentIds.length, folderIds.length, handleRemove]);

  return useMemo(
    () => ({
      setShowRemoveDataroomItemModal,
      RemoveDataroomItemModal,
    }),
    [RemoveDataroomItemModal],
  );
}
