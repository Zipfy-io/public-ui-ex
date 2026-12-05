"use client";

/**
 * Fold of upstream `components/folders/edit-folder-modal.tsx` (pin
 * `ed19717`) — the folder rename (+ icon/color in the full upstream editor;
 * the icon/color pickers bind the workspace folder-constants palette). The
 * dataroom branch commits datarooms-store `renameDataroomFolder`, the
 * workspace branch documents-store `renameFolder`.
 */

import { useEffect, useState } from "react";

import { toast } from "sonner";

import {
  FOLDER_COLORS,
  FOLDER_ICONS,
  getFolderColorClasses,
  getFolderIcon,
} from "@/lib/folder-constants";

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
import { cn } from "@/lib/utils";
import { useMockDocuments } from "@/mocks/hooks/use-mock-documents";
import { useMockDatarooms } from "@/mocks/hooks/use-mock-datarooms";

interface EditFolderModalProps {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  folderId: string;
  name: string;
  icon?: string | null;
  color?: string | null;
  isDataroom?: boolean;
  dataroomId?: string;
}

export function EditFolderModal({
  open,
  setOpen,
  folderId,
  name,
  icon,
  color,
  isDataroom,
  dataroomId,
}: EditFolderModalProps) {
  const { renameFolder } = useMockDocuments();
  const { renameDataroomFolder } = useMockDatarooms();
  const [folderName, setFolderName] = useState<string>(name);
  const [selectedIcon, setSelectedIcon] = useState<string | null>(icon ?? null);
  const [selectedColor, setSelectedColor] = useState<string | null>(color ?? null);
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    setFolderName(name);
    setSelectedIcon(icon ?? null);
    setSelectedColor(color ?? null);
  }, [name, icon, color]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (!folderName.trim()) {
      toast.error("Folder name cannot be empty.");
      return;
    }
    setLoading(true);
    if (isDataroom && dataroomId) {
      await renameDataroomFolder(folderId, folderName.trim());
    } else {
      await renameFolder(folderId, folderName.trim());
    }
    setLoading(false);
    setOpen(false);
    toast.success("Folder updated.");
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader className="text-start">
          <DialogTitle>Edit folder</DialogTitle>
          <DialogDescription>Update the folder name, icon and color.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="grid gap-3 py-2">
            <div className="grid gap-2">
              <Label htmlFor="edit-folder-name">
                Folder Name<span className="text-red-500">*</span>
              </Label>
              <Input
                id="edit-folder-name"
                value={folderName}
                onChange={(event) => setFolderName(event.target.value)}
                placeholder="Folder name"
              />
            </div>
            <div className="grid gap-2">
              <Label>Icon</Label>
              <div className="flex flex-wrap gap-1">
                {FOLDER_ICONS.map((entry) => {
                  const IconComponent = getFolderIcon(entry.id);
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => setSelectedIcon(entry.id)}
                      className={cn(
                        "rounded-md border p-1.5",
                        selectedIcon === entry.id && "ring-2 ring-gray-900 dark:ring-gray-100",
                      )}
                    >
                      <IconComponent className="h-4 w-4" strokeWidth={1} />
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="grid gap-2">
              <Label>Color</Label>
              <div className="flex flex-wrap gap-1">
                {FOLDER_COLORS.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => setSelectedColor(entry.id)}
                    className={cn(
                      "rounded-md border p-1.5",
                      selectedColor === entry.id && "ring-2 ring-gray-900 dark:ring-gray-100",
                    )}
                  >
                    <span className={cn("block h-4 w-4 rounded", entry.bg)} />
                  </button>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" loading={loading} disabled={loading || !folderName.trim()}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
