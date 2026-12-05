"use client";

/**
 * Fold of upstream `components/folders/add-folder-modal.tsx` (pin
 * `ed19717`) — the create-folder dialog. The dataroom branch commits
 * datarooms-store `createDataroomFolder`, the workspace branch
 * documents-store `createFolder` (root-level; nesting lands via move).
 */

import { useState } from "react";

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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useMockDocuments } from "@/mocks/hooks/use-mock-documents";
import { useMockDatarooms } from "@/mocks/hooks/use-mock-datarooms";

interface AddFolderModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isDataroom?: boolean;
  dataroomId?: string;
  parentId?: string | null;
}

export function AddFolderModal({
  open,
  onOpenChange,
  isDataroom,
  dataroomId,
  parentId,
}: AddFolderModalProps) {
  const { createFolder } = useMockDocuments();
  const { createDataroomFolder } = useMockDatarooms();
  const [folderName, setFolderName] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (!folderName.trim()) {
      toast.error("Folder name cannot be empty.");
      return;
    }
    setLoading(true);
    if (isDataroom && dataroomId) {
      await createDataroomFolder(dataroomId, folderName.trim(), parentId ?? null);
    } else {
      await createFolder(folderName.trim(), parentId ?? null);
    }
    setLoading(false);
    setFolderName("");
    onOpenChange(false);
    toast.success("Folder created.");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader className="text-start">
          <DialogTitle>Create a new folder</DialogTitle>
          <DialogDescription>
            {isDataroom
              ? "Create a folder inside this data room."
              : "Folders let you organize your documents."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="grid gap-2 py-2">
            <Label htmlFor="add-folder-name">
              Folder Name<span className="text-red-500">*</span>
            </Label>
            <Input
              id="add-folder-name"
              value={folderName}
              onChange={(event) => setFolderName(event.target.value)}
              placeholder="Folder name"
            />
          </div>
          <DialogFooter>
            <Button type="submit" loading={loading} disabled={loading || !folderName.trim()}>
              Create folder
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
