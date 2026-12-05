"use client";

import {
  Dispatch,
  SetStateAction,
  useCallback,
  useMemo,
  useState,
} from "react";

import { toast } from "sonner";

import { useSettingsStore } from "@/mocks/stores/settings-store";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface DeleteTokenModalProps {
  showModal: boolean;
  setShowModal: Dispatch<SetStateAction<boolean>>;
  token: { id: string; name: string };
  onDeleted?: () => void;
}

/**
 * 1:1 port of upstream `components/tokens/delete-token-modal.tsx` (pin
 * `ed19717`). The DELETE fetch severs to the settings store `deleteToken`.
 */
function DeleteTokenModal({
  showModal,
  setShowModal,
  token,
  onDeleted,
}: DeleteTokenModalProps) {
  const deleteToken = useSettingsStore((s) => s.deleteToken);
  const [confirm, setConfirm] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const expected = token.name;
  const canDelete = confirm.trim() === expected && !isLoading;

  const handleDelete = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canDelete) return;
    try {
      setIsLoading(true);
      const removed = await deleteToken(token.id);
      if (!removed) {
        throw new Error("Token not found");
      }
      toast.success("API key revoked");
      setShowModal(false);
      onDeleted?.();
    } catch (error) {
      console.error(error);
      toast.error((error as Error).message || "Failed to revoke API key");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog
      open={showModal}
      onOpenChange={(open) => {
        setShowModal(open);
        if (!open) setConfirm("");
      }}
    >
      <DialogContent className="bg-white text-gray-900 dark:bg-gray-900 dark:text-gray-100 sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Revoke API key</DialogTitle>
          <DialogDescription>
            This will permanently revoke the API key{" "}
            <span className="font-semibold text-foreground">{token.name}</span>.
            Any apps or automations using it will stop working immediately. This
            action cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleDelete} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="token-delete-confirm">
              Type <span className="font-semibold">{expected}</span> to confirm
            </Label>
            <Input
              id="token-delete-confirm"
              autoFocus
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder={expected}
              className="bg-white text-gray-900 dark:bg-white"
            />
          </div>
          <Button
            type="submit"
            variant="destructive"
            disabled={!canDelete}
            loading={isLoading}
            className="w-full"
          >
            {isLoading ? "Revoking..." : "Revoke API key"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function useDeleteTokenModal({
  token,
  onDeleted,
}: {
  token: { id: string; name: string } | null;
  onDeleted?: () => void;
}) {
  const [showDeleteTokenModal, setShowDeleteTokenModal] = useState(false);

  const DeleteTokenModalCallback = useCallback(
    () => (
      <DeleteTokenModal
        showModal={showDeleteTokenModal}
        setShowModal={setShowDeleteTokenModal}
        token={token ?? { id: "", name: "" }}
        onDeleted={onDeleted}
      />
    ),
    [showDeleteTokenModal, token, onDeleted],
  );

  return useMemo(
    () => ({
      showDeleteTokenModal,
      setShowDeleteTokenModal,
      DeleteTokenModal: DeleteTokenModalCallback,
    }),
    [showDeleteTokenModal, DeleteTokenModalCallback],
  );
}
