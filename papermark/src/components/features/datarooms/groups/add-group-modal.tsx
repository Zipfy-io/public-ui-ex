"use client";

import { useState } from "react";

import { toast } from "sonner";
import { z } from "zod";

import { trackMockEvent } from "@/mocks/api/event-sink";
import { useDataroomsStore } from "@/mocks/stores/datarooms-store";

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

/**
 * 1:1 port of upstream `components/datarooms/groups/add-group-modal.tsx`
 * (pin `ed19717`). The POST sever routes through the datarooms-store
 * `createGroup` action (~300ms) and the analytics capture goes to the
 * event-sink hub; the zod validation ladder and the toast wording stay
 * verbatim. The `mutate` calls drop — the store slice is reactive.
 */
export function AddGroupModal({
  open,
  setOpen,
  onAddition,
  dataroomId,
  children,
}: {
  open?: boolean;
  setOpen?: React.Dispatch<React.SetStateAction<boolean>>;
  onAddition?: (folderName: string) => void;
  dataroomId?: string;
  children?: React.ReactNode;
}) {
  const [groupName, setGroupName] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);

  const createGroup = useDataroomsStore((state) => state.createGroup);

  const addGroupSchema = z.object({
    name: z.string().min(3, {
      message: "Please provide a group name with at least 3 characters.",
    }),
  });

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!dataroomId) return;

    const validation = addGroupSchema.safeParse({ name: groupName });
    if (!validation.success) {
      return toast.error(validation.error.errors[0]?.message);
    }

    setLoading(true);

    try {
      const group = await createGroup(dataroomId, groupName.trim());

      if (!group) {
        toast.error("Error adding group. Please try again.");
        return;
      }

      void trackMockEvent("Group Added", { groupName: groupName, dataroomId });
      toast.success("Group added successfully! 🎉");
      onAddition?.(groupName);
    } catch (error) {
      toast.error("Error adding group. Please try again.");
      return;
    } finally {
      setLoading(false);
      setOpen?.(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader className="text-start">
          <DialogTitle>Add Group</DialogTitle>
          <DialogDescription>You can easily add a group.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <Label htmlFor="group-name" className="opacity-80">
            Group Name
          </Label>
          <Input
            id="group-name"
            placeholder="Management Team"
            className="mb-4 mt-1 w-full"
            onChange={(e) => setGroupName(e.target.value)}
          />
          <DialogFooter>
            <Button type="submit" className="h-9 w-full">
              Add new group
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
