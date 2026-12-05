"use client";

/**
 * Fold of upstream `components/documents/actions/delete-folder-modal.tsx`
 * (`useDeleteFolderModal`, pin `ed19717`). The SWR `mutate` chains sever to
 * the store actions: the dataroom branch commits datarooms-store
 * `deleteDataroomFolder`, the workspace branch documents-store `deleteFolder`.
 * The two-step "Really delete?" hook state, toast ladder and returned
 * `{setDeleteModalOpen, setFolderToDelete, DeleteFolderModal}` shape are
 * verbatim.
 */

import { useCallback, useMemo, useState } from "react";

import { toast } from "sonner";

import { useMockDocuments } from "@/mocks/hooks/use-mock-documents";
import { useMockDatarooms } from "@/mocks/hooks/use-mock-datarooms";
import type { DataroomFolderWithCount } from "@/mocks/hooks/use-mock-dataroom-items";
import type { FolderWithCount } from "@/mocks/schemas";

import { DeleteFolderModal } from "../delete-folder-modal";

export function useDeleteFolderModal(
  _teamInfo: unknown,
  isDataroom?: boolean,
  dataroomId?: string,
) {
  const [deleteModalOpen, setDeleteModalOpen] = useState<boolean>(false);
  const [folderToDelete, setFolderToDelete] = useState<
    FolderWithCount | DataroomFolderWithCount | null
  >(null);
  const { deleteFolder } = useMockDocuments();
  const { deleteDataroomFolder } = useMockDatarooms();

  const DeleteFolderModalCallback = useCallback(() => {
    if (!deleteModalOpen || !folderToDelete) return null;

    const handleDeleteFolder = async (folderId: string) => {
      toast.promise(
        (async () => {
          if (isDataroom && dataroomId) {
            const ok = await deleteDataroomFolder(folderId);
            if (!ok) {
              throw new Error("Failed to remove folder");
            }
            return ok;
          }
          await deleteFolder(folderId);
          return true;
        })(),
        {
          loading: isDataroom ? "Removing folder..." : "Deleting folder...",
          success: () =>
            isDataroom
              ? "Folder removed successfully."
              : `Folder deleted successfully with ${folderToDelete?._count.documents} documents and ${folderToDelete?._count.childFolders} folders`,
          error: (err: Error) =>
            err.message ||
            (isDataroom
              ? "Failed to remove folder."
              : "Failed to delete folder. Move documents first."),
        },
      );
    };

    return (
      <DeleteFolderModal
        folderId={folderToDelete.id}
        open={deleteModalOpen}
        setOpen={setDeleteModalOpen}
        folderName={folderToDelete.name}
        documents={folderToDelete._count.documents}
        childFolders={folderToDelete._count.childFolders}
        isDataroom={isDataroom}
        handleButtonClick={(event, folderId) => {
          event.stopPropagation();
          event.preventDefault();
          setDeleteModalOpen(false);
          void handleDeleteFolder(folderId);
        }}
      />
    );
  }, [deleteModalOpen, folderToDelete, isDataroom, dataroomId, deleteDataroomFolder, deleteFolder]);

  return useMemo(
    () => ({
      setDeleteModalOpen,
      setFolderToDelete,
      DeleteFolderModal: DeleteFolderModalCallback,
    }),
    [DeleteFolderModalCallback],
  );
}
