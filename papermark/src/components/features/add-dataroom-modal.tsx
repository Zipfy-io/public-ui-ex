"use client";

import { useRouter } from "next/navigation";

import { useState, type ReactNode } from "react";

import { LoaderCircle } from "lucide-react";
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
import { PLAN_NAME_MAP, useBillingStore } from "@/mocks/stores/billing-store";
import { useDataroomsStore } from "@/mocks/stores/datarooms-store";

/**
 * Upstream `components/datarooms/add-dataroom-modal.tsx` (pin `ed19717`)
 * folded: the upstream 870-line flow carries the welcome/onboarding variants
 * and a notion-import path — the clone keeps the trigger-wrapper API
 * (`children` = open trigger) and the core create form (name + description +
 * external id) committing through the datarooms store's `createDataroom`,
 * then navigating into the new dataroom's documents tab.
 */

interface AddDataroomModalProps {
  children: ReactNode;
}

export function AddDataroomModal({ children }: AddDataroomModalProps) {
  const router = useRouter();
  const { plan } = useBillingStore();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [externalId, setExternalId] = useState("");
  const [creating, setCreating] = useState(false);

  const handleCreate = async () => {
    if (!name.trim()) {
      toast.error("Please give your dataroom a name.");
      return;
    }
    setCreating(true);
    try {
      const dataroom = await useDataroomsStore.getState().createDataroom({
        name: name.trim(),
        description: description.trim() || null,
        externalId: externalId.trim() || null,
      });
      toast.success("Dataroom created");
      setOpen(false);
      setName("");
      setDescription("");
      setExternalId("");
      router.push(`/datarooms/${dataroom.id}/documents`);
    } catch {
      toast.error("Failed to create the dataroom. Please try again.");
    } finally {
      setCreating(false);
    }
  };

  return (
    <>
      <span onClick={() => setOpen(true)}>{children}</span>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Dataroom</DialogTitle>
            <DialogDescription>
              Add a new dataroom to manage documents and visitors securely.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="dataroom-name">Dataroom name</Label>
              <Input
                id="dataroom-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Q4 Board Meeting"
                autoFocus
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="dataroom-description">
                Description (optional)
              </Label>
              <Input
                id="dataroom-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Documents for the Q4 board meeting"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="dataroom-external-id">
                External ID (optional)
              </Label>
              <Input
                id="dataroom-external-id"
                value={externalId}
                onChange={(event) => setExternalId(event.target.value)}
                placeholder="your-internal-identifier"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Current plan: {PLAN_NAME_MAP[plan.plan]}
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void handleCreate()} disabled={creating}>
              {creating && (
                <LoaderCircle className="mr-2 size-4 animate-spin" />
              )}
              {creating ? "Creating dataroom..." : "Create Dataroom"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
