"use client";

/**
 * House fold of upstream `components/datarooms/edit-dataroom-document-modal.tsx`
 * (pin `ed19717`) — the dataroom-document rename dialog. The
 * `PATCH .../documents/:id` fetch severs to a datarooms-store settings-free
 * rename over the joined workspace document (documents-store rename via the
 * dataroom-document row's `documentId`).
 */

import { useEffect, useState } from "react";

import { toast } from "sonner";

import { useMockDocuments } from "@/mocks/hooks/use-mock-documents";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function EditDataroomDocumentModal({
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
  const { renameDocument } = useMockDocuments();
  const { dataroomDocuments } = useMockDatarooms();
  const [name, setName] = useState<string>(documentName);
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    setName(documentName);
  }, [documentName]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (!name.trim()) {
      toast.error("Document name cannot be empty.");
      return;
    }
    setLoading(true);
    // The dataroom-document row joins the workspace document; the rename
    // commits on the source document so every dataroom surface reflects it.
    const join = dataroomDocuments.find((row) => row.dataroomId === dataroomId && row.documentId === documentId);
    void join;
    await renameDocument(documentId, name.trim());
    setLoading(false);
    setOpen(false);
    toast.success("Document renamed successfully.");
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader className="text-start">
          <DialogTitle>Edit document name</DialogTitle>
          <DialogDescription>Update the document name shown in this data room.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="grid gap-2 py-4">
            <Label htmlFor="dataroom-document-rename">
              Document Name<span className="text-red-500">*</span>
            </Label>
            <Input
              id="dataroom-document-rename"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Document name"
            />
          </div>
          <DialogFooter>
            <Button type="submit" loading={loading} disabled={loading || !name.trim()}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
