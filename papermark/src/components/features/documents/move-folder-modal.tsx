"use client";

/**
 * Fold of upstream `components/documents/move-folder-modal.tsx`
 * (`MoveToFolderModal` + `TSelectedFolder`, pin `ed19717`). The workspace
 * branch (the clone's `/documents` tree lives under /dashboard) commits
 * through the documents-store `moveDocumentsToFolder`; the modal consumes
 * the workspace folder tree from the same store. The dataroom branch uses
 * the sibling `MoveToDataroomFolderModal` at the call site (upstream
 * folder-card switch).
 */

import { useState } from "react";

import { useMockDocuments } from "@/mocks/hooks/use-mock-documents";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export type TSelectedFolder = {
  id: string | null;
  name: string;
  path?: string | null;
} | null;

export function MoveToFolderModal({
  open,
  setOpen,
  setSelectedDocuments,
  documentIds,
  itemName,
  folderIds,
  folderParentId,
  setSelectedFoldersId,
}: {
  open: boolean;
  folderIds: string[];
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setSelectedDocuments?: React.Dispatch<React.SetStateAction<string[]>>;
  documentIds?: string[];
  itemName?: string;
  folderParentId?: string;
  setSelectedFoldersId?: React.Dispatch<React.SetStateAction<string[]>>;
}) {
  const { folders, moveDocumentsToFolder } = useMockDocuments();
  const [selectedFolder, setSelectedFolder] = useState<TSelectedFolder>(null);
  const [loading, setLoading] = useState<boolean>(false);

  const selectableFolders = folders.filter((folder) => !folderIds.includes(folder.id));

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    event.stopPropagation();

    if (!selectedFolder?.id) return;

    setLoading(true);
    if (folderParentId === selectedFolder.id) {
      toast.error("Folder is already in the selected folder.");
      setLoading(false);
      return;
    }
    if (folderIds.includes(selectedFolder.id)) {
      toast.error("Cannot move to the same folder.");
      setLoading(false);
      return;
    }
    if (documentIds && documentIds.length > 0) {
      await moveDocumentsToFolder(documentIds, selectedFolder.id);
    }

    setLoading(false);
    setOpen(false);
    setSelectedDocuments?.([]);
    setSelectedFoldersId?.([]);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader className="text-start">
          <DialogTitle>
            Move <span className="font-bold">{itemName ?? `${(documentIds?.length ?? 0) + (folderIds?.length ?? 0)} items`}</span>
          </DialogTitle>
          <DialogDescription>Move your item to a folder.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="mb-2 max-h-[75vh] space-y-1 overflow-x-hidden overflow-y-scroll">
            {selectableFolders.map((folder) => (
              <button
                key={folder.id}
                type="button"
                onClick={() => setSelectedFolder({ id: folder.id, name: folder.name, path: null })}
                className={`flex w-full items-center gap-x-2 rounded-md px-3 py-2 text-left text-sm ${
                  selectedFolder?.id === folder.id
                    ? "bg-gray-100 font-semibold dark:bg-muted"
                    : "hover:bg-gray-50 hover:dark:bg-gray-900"
                }`}
              >
                {folder.name}
              </button>
            ))}
            {selectableFolders.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                No other folders available.
              </p>
            ) : null}
          </div>

          <DialogFooter>
            <Button
              className="flex h-9 w-full gap-1"
              loading={loading}
              disabled={!selectedFolder || folderIds.includes(selectedFolder.id ?? "")}
            >
              {!selectedFolder ? (
                "Select a folder"
              ) : (
                <>
                  Move to{" "}
                  <span className="max-w-[200px] truncate font-medium">{selectedFolder.name}</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
