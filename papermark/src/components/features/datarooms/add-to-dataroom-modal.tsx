"use client";

/**
 * House fold of upstream `components/documents/add-document-to-dataroom-modal.tsx`
 * (`AddToDataroomModal`, pin `ed19717`) — the "Copy to other dataroom"
 * dialog: dataroom picker over the store list (current dataroom excluded),
 * then the copy commits as a new dataroom-document attachment via
 * `addDocumentToDataroom` (upstream `POST .../documents/copy`).
 */

import { useMemo, useState } from "react";

import { toast } from "sonner";

import { useMockDatarooms } from "@/mocks/hooks/use-mock-datarooms";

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

export function AddToDataroomModal({
  open,
  setOpen,
  documentId,
  documentName,
  dataroomId,
}: {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  documentId: string;
  documentName: string;
  dataroomId: string;
}) {
  const { datarooms, addDocumentToDataroom } = useMockDatarooms();
  const [targetDataroomId, setTargetDataroomId] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);

  const candidates = useMemo(
    () =>
      datarooms.filter(
        (dataroom) => dataroom.id !== dataroomId && dataroom.deletedAt === null,
      ),
    [datarooms, dataroomId],
  );

  const handleCopy = async () => {
    if (!targetDataroomId) {
      toast.error("Please select a data room first.");
      return;
    }
    setLoading(true);
    const created = await addDocumentToDataroom(targetDataroomId, documentId);
    setLoading(false);
    if (!created) {
      toast.error("Failed to copy the document. Try again.");
      return;
    }
    toast.success("Document copied to the data room.");
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader className="text-start">
          <DialogTitle>Add document to data room</DialogTitle>
          <DialogDescription>
            Add <span className="font-semibold">{documentName}</span> to another data room. The
            document stays in its current data rooms.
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
          <Button onClick={() => void handleCopy()} loading={loading} disabled={loading}>
            Add to data room
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
