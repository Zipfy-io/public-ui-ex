"use client";

import { useState, type ReactNode } from "react";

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

/**
 * Upstream `components/datarooms/dataroom-trial-modal.tsx` (pin `ed19717`)
 * folded: the upstream modal starts a 7-day dataroom trial through a billing
 * API call. The clone keeps the verbatim dialog chrome and confirm flow, and
 * the trial activation is a mock acknowledgment (the billing store has no
 * trial-start action — the seeded workspace is already on the Pro trial, so
 * this branch only renders for non-trial plans).
 */

interface DataroomTrialModalProps {
  children: ReactNode;
}

export function DataroomTrialModal({ children }: DataroomTrialModalProps) {
  const [open, setOpen] = useState(false);
  const [activating, setActivating] = useState(false);

  const handleStartTrial = async () => {
    setActivating(true);
    // Mock activation: the seeded workspace resolves its trial state from the
    // billing store, so there is no server trial to start.
    await new Promise((resolve) => setTimeout(resolve, 300));
    setActivating(false);
    setOpen(false);
    toast.success("Dataroom trial activated for 7 days.");
  };

  return (
    <>
      <span onClick={() => setOpen(true)}>{children}</span>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Start Data Room Trial</DialogTitle>
            <DialogDescription>
              Start your 7-day free trial to create datarooms, invite guests
              and track engagement. No credit card required.
            </DialogDescription>
          </DialogHeader>
          <ul className="list-disc space-y-1.5 rounded-lg border p-4 text-sm text-muted-foreground">
            <li>Unlimited dataroom documents and folders</li>
            <li>Permission groups and guest users</li>
            <li>Dataroom-level analytics</li>
          </ul>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Maybe later
            </Button>
            <Button onClick={() => void handleStartTrial()} disabled={activating}>
              {activating ? "Starting trial..." : "Start 7-day trial"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
