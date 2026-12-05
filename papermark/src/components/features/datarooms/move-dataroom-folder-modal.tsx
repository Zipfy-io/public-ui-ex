"use client";

/**
 * 1:1 port of upstream `components/datarooms/move-dataroom-folder-modal.tsx`
 * (pin `ed19717`). The move fetches sever to the lib move helpers
 * (`moveDataroomDocumentToFolder` / `moveDataroomFolderToFolder`) over the
 * datarooms store; the selection tree, guards and dialog chrome are
 * verbatim with typed form handling (the upstream untyped event fold).
 */

import { useRouter, useSearchParams } from "next/navigation";

import { useState } from "react";

import { toast } from "sonner";

import { moveDataroomDocumentToFolder } from "@/lib/documents/move-dataroom-documents";
import { moveDataroomFolderToFolder } from "@/lib/documents/move-dataroom-folders";

import { SidebarFolderTreeSelection } from "@/components/features/datarooms/folders";
import { TSelectedFolder } from "@/components/features/documents/move-folder-modal";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTeamContext } from "@/mocks/providers/team-provider";

export function MoveToDataroomFolderModal({
  open,
  setOpen,
  dataroomId,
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
  dataroomId: string;
  setSelectedDocuments?: React.Dispatch<React.SetStateAction<string[]>>;
  documentIds?: string[];
  itemName?: string;
  folderParentId?: string;
  setSelectedFoldersId?: React.Dispatch<React.SetStateAction<string[]>>;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [selectedFolder, setSelectedFolder] = useState<TSelectedFolder>(null);
  const [loading, setLoading] = useState<boolean>(false);

  const teamInfo = useTeamContext();
  const teamId = teamInfo.currentTeam?.id;

  const nameParam = searchParams.get("name") ?? "";
  const currentPath = nameParam ? nameParam.split("/").filter(Boolean).join("/") : "";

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
      await moveDataroomDocumentToFolder({
        documentIds,
        folderId: selectedFolder.id,
        folderPathName: currentPath ? currentPath.split("/") : undefined,
        dataroomId,
        teamId,
        folderIds,
      });
    }
    if (folderIds && folderIds.length > 0) {
      await moveDataroomFolderToFolder({
        folderIds: folderIds,
        folderPathName: currentPath ? currentPath.split("/") : undefined,
        teamId,
        selectedFolder: selectedFolder.id,
        dataroomId: dataroomId,
        selectedFolderPath: selectedFolder.path ?? "/",
      });
    }

    setLoading(false);
    setOpen(false); // Close the modal
    setSelectedDocuments?.([]); // Clear the selected documents
    setSelectedFoldersId?.([]); // Clear the selected folders
    void router;
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader className="text-start">
          <DialogTitle>
            Move{" "}
            <span className="font-bold">
              {itemName ??
                `${(documentIds?.length ?? 0) + (folderIds?.length ?? 0)} items`}
            </span>
          </DialogTitle>
          <DialogDescription>Move your item to a folder.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="mb-2 max-h-[75vh] overflow-x-hidden overflow-y-scroll">
            <SidebarFolderTreeSelection
              dataroomId={dataroomId}
              selectedFolder={selectedFolder}
              setSelectedFolder={setSelectedFolder}
              disableId={folderIds}
            />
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
                  <span className="max-w-[200px] truncate font-medium">
                    {selectedFolder.name}
                  </span>
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
