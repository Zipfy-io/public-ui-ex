"use client";

import { useCallback, useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { Trash2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { trackMockEvent } from "@/mocks/api/event-sink";
import { Button } from "@/components/ui/button";
import { CardDescription, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";

import { useDataroomsStore } from "@/mocks/stores/datarooms-store";

/**
 * 1:1 port of upstream `components/datarooms/settings/delete-dataroom/delete-dataroom-modal.tsx`
 * (pin `ed19717`): the type-to-confirm deletion dialog. The DELETE fetch
 * severs to the datarooms-store `deleteDataroom` soft delete and the
 * `useAnalytics().capture` bridge routes through the mock event sink.
 */

function DeleteDataroomModal({
  dataroomId,
  dataroomName,
  showDeleteDataroomModal,
  setShowDeleteDataroomModal,
}: {
  dataroomId: string;
  dataroomName: string;
  showDeleteDataroomModal: boolean;
  setShowDeleteDataroomModal: Dispatch<SetStateAction<boolean>>;
}) {
  const router = useRouter();

  const [deleting, setDeleting] = useState(false);

  async function deleteDataroom() {
    setDeleting(true);
    try {
      const ok = await useDataroomsStore.getState().deleteDataroom(dataroomId);
      if (!ok) {
        throw new Error("Dataroom not found");
      }
      void trackMockEvent("Dataroom Deleted", {
        dataroomName: dataroomName,
        dataroomId: dataroomId,
      });
      toast.success("Dataroom deleted successfully!");
      router.push("/datarooms");
    } catch (message) {
      toast.error(
        typeof message === "string" ? message : "Could not delete dataroom.",
      );
      setDeleting(false);
      throw message;
    }
  }

  return (
    <Modal
      showModal={showDeleteDataroomModal}
      setShowModal={setShowDeleteDataroomModal}
    >
      <div className="flex flex-col items-center justify-center space-y-3 border-b border-border bg-white px-4 py-4 pt-8 dark:border-gray-900 dark:bg-gray-900 sm:px-8">
        <CardTitle>Delete Dataroom</CardTitle>
        <CardDescription className="text-md font-semibold text-foreground">
          {dataroomName}
        </CardDescription>
        <CardDescription>
          Warning: This will permanently delete your dataroom and all associated
          links and their respective views.
        </CardDescription>
      </div>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          toast.promise(deleteDataroom(), {
            loading: "Deleting dataroom...",
            success: "Dataroom deleted successfully!",
            error: (err) => err,
          });
        }}
        className="flex flex-col space-y-6 bg-muted px-4 py-8 text-left dark:bg-gray-900 sm:px-8"
      >
        <div>
          <label
            htmlFor="verification"
            className="block text-sm text-muted-foreground"
          >
            To verify, type{" "}
            <span className="font-semibold text-foreground">
              confirm delete dataroom
            </span>{" "}
            below
          </label>
          <div className="relative mt-1 rounded-md shadow-sm">
            <Input
              type="text"
              name="verification"
              id="verification"
              pattern="confirm delete dataroom"
              required
              autoComplete="off"
              className="bg-white dark:border-gray-500 dark:bg-gray-800 focus:dark:bg-transparent"
            />
          </div>
        </div>

        <Button variant="destructive" loading={deleting}>
          Confirm delete dataroom
        </Button>
      </form>
    </Modal>
  );
}

export function useDeleteDataroomModal({
  dataroomId,
  dataroomName,
}: {
  dataroomId: string;
  dataroomName: string;
}) {
  const [showDeleteDataroomModal, setShowDeleteDataroomModal] = useState(false);

  const DeleteDataroomModalCallback = useCallback(() => {
    return (
      <DeleteDataroomModal
        dataroomId={dataroomId}
        dataroomName={dataroomName}
        showDeleteDataroomModal={showDeleteDataroomModal}
        setShowDeleteDataroomModal={setShowDeleteDataroomModal}
      />
    );
  }, [dataroomId, dataroomName, showDeleteDataroomModal, setShowDeleteDataroomModal]);

  return useMemo(
    () => ({
      setShowDeleteDataroomModal,
      DeleteDataroomModal: DeleteDataroomModalCallback,
    }),
    [setShowDeleteDataroomModal, DeleteDataroomModalCallback],
  );
}
