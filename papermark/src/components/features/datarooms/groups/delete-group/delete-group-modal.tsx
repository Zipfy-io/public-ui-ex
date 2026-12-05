"use client";

import { useRouter } from "next/navigation";

import {
  Dispatch,
  SetStateAction,
  useCallback,
  useMemo,
  useState,
} from "react";

import { toast } from "sonner";

import { trackMockEvent } from "@/mocks/api/event-sink";
import { useDataroomsStore } from "@/mocks/stores/datarooms-store";

import { Button } from "@/components/ui/button";
import { CardDescription, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";

/**
 * 1:1 port of upstream
 * `components/datarooms/groups/delete-group/delete-group-modal.tsx`
 * (pin `ed19717`). The DELETE fetch severs to the datarooms-store
 * `deleteGroup` action (~300ms, cascades the permission rows + access
 * columns); the SWR `mutate` ladder drops for the reactive slice and the
 * analytics capture routes through the event-sink hub. The
 * "confirm delete group" verification ladder stays verbatim.
 */
function DeleteGroupModal({
  dataroomId,
  groupName,
  groupId,
  showDeleteGroupModal,
  setShowDeleteGroupModal,
}: {
  dataroomId: string;
  groupName: string;
  groupId: string;
  showDeleteGroupModal: boolean;
  setShowDeleteGroupModal: Dispatch<SetStateAction<boolean>>;
}) {
  const router = useRouter();
  const deleteGroup = useDataroomsStore((state) => state.deleteGroup);

  const [deleting, setDeleting] = useState(false);

  async function deleteGroupAction() {
    return new Promise((resolve, reject) => {
      setDeleting(true);

      deleteGroup(groupId)
        .then(async (deleted) => {
          if (deleted) {
            void trackMockEvent("Group Deleted", {
              dataroomId: dataroomId,
              groupName: groupName,
              groupId: groupId,
            });
            router.push(`/datarooms/${dataroomId}/groups`);
            resolve(null);
          } else {
            setDeleting(false);
            reject("Failed to delete group. Please try again.");
          }
        })
        .catch((error: unknown) => {
          setDeleting(false);
          reject(error);
        });
    });
  }

  return (
    <Modal
      showModal={showDeleteGroupModal}
      setShowModal={setShowDeleteGroupModal}
    >
      <div className="flex flex-col items-center justify-center space-y-3 border-b border-border bg-white px-4 py-4 pt-8 dark:border-gray-900 dark:bg-gray-900 sm:px-8">
        <CardTitle>Delete Data Room Group</CardTitle>
        <CardDescription className="text-md font-semibold text-foreground">
          {groupName}
        </CardDescription>
        <CardDescription>
          Warning: This will permanently delete your dataroom group, all
          associated links and their respective views.
        </CardDescription>
      </div>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          toast.promise(deleteGroupAction(), {
            loading: "Deleting group...",
            success: "Group deleted successfully!",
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
              confirm delete group
            </span>{" "}
            below
          </label>
          <div className="relative mt-1 rounded-md shadow-sm">
            <Input
              type="text"
              name="verification"
              id="verification"
              pattern="confirm delete group"
              required
              autoComplete="off"
              className="bg-white dark:border-gray-500 dark:bg-gray-800 focus:dark:bg-transparent"
            />
          </div>
        </div>

        <Button variant="destructive" loading={deleting}>
          Confirm delete group
        </Button>
      </form>
    </Modal>
  );
}

export function useDeleteGroupModal({
  dataroomId,
  groupId,
  groupName,
}: {
  dataroomId: string;
  groupId: string;
  groupName: string;
}) {
  const [showDeleteGroupModal, setShowDeleteGroupModal] = useState(false);

  const DeleteGroupModalCallback = useCallback(() => {
    return (
      <DeleteGroupModal
        dataroomId={dataroomId}
        groupId={groupId}
        groupName={groupName}
        showDeleteGroupModal={showDeleteGroupModal}
        setShowDeleteGroupModal={setShowDeleteGroupModal}
      />
    );
  }, [showDeleteGroupModal, setShowDeleteGroupModal, dataroomId, groupId, groupName]);

  return useMemo(
    () => ({
      setShowDeleteGroupModal,
      DeleteGroupModal: DeleteGroupModalCallback,
    }),
    [setShowDeleteGroupModal, DeleteGroupModalCallback],
  );
}
