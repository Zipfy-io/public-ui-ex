"use client";

/**
 * House fold of upstream `components/documents/add-folder-to-dataroom-modal.tsx`
 * (pin `ed19717`) — the "Add folder to dataroom / Copy folder to other
 * dataroom" dialog: target picker + attach. The copy severs to datarooms-store
 * `addDocumentToDataroom` per document in the folder (the upstream bulk copy
 * endpoint), keeping the dataroom-document join rows store-driven.
 */

import { useMemo, useState } from "react";

import { toast } from "sonner";

import { useMockDatarooms } from "@/mocks/hooks/use-mock-datarooms";
import { useMockDocuments } from "@/mocks/hooks/use-mock-documents";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function AddFolderToDataroomModal({
  open,
  setOpen,
  folderId,
  folderName,
  dataroomId,
}: {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  folderId: string;
  folderName: string;
  dataroomId?: string;
}) {
  const { datarooms, dataroomDocuments, addDocumentToDataroom } = useMockDatarooms();
  const { getDocumentsByFolder } = useMockDocuments();
  const [targetDataroomId, setTargetDataroomId] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);

  const candidates = useMemo(
    () =>
      datarooms.filter(
        (dataroom) => dataroom.id !== dataroomId && dataroom.deletedAt === null,
      ),
    [datarooms, dataroomId],
  );

  const folderDocuments = useMemo(() => {
    void dataroomDocuments;
    return getDocumentsByFolder(folderId).filter((doc) => doc.deletedAt === null);
  }, [getDocumentsByFolder, folderId, dataroomDocuments]);

  const handleAdd = async () => {
    if (!targetDataroomId) {
      toast.error("Please select a data room first.");
      return;
    }
    setLoading(true);
    let added = 0;
    for (const document of folderDocuments) {
      const created = await addDocumentToDataroom(targetDataroomId, document.id);
      if (created) added += 1;
    }
    setLoading(false);
    if (added === 0) {
      toast.error("Failed to add the folder. Try again.");
      return;
    }
    toast.success("Folder added to the data room.");
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader className="text-start">
          <DialogTitle>Add folder to data room</DialogTitle>
          <DialogDescription>
            Add <span className="font-semibold">{folderName}</span> and its{" "}
            {folderDocuments.length} document{folderDocuments.length === 1 ? "" : "s"} to another
            data room.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-2 py-2">
          <Select value={targetDataroomId} onValueChange={(value) => setTargetDataroomId(value)}>
            <SelectTrigger className="text-left">
              <SelectValue placeholder="Select a data room" />
            </SelectTrigger>
            <SelectContent>
              {candidates.map((dataroom) => (
                <SelectItem key={dataroom.id} value={dataroom.id}>
                  {dataroom.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <DialogFooter>
          <Button onClick={() => void handleAdd()} loading={loading} disabled={loading}>
            Add folder
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
