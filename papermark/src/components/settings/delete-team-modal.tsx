"use client";

import { Dispatch, SetStateAction, useCallback, useMemo, useState } from "react";

import { useRouter } from "next/navigation";

import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { CardDescription, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";

import { useMediaQuery } from "@/lib/utils/use-media-query";
import { useSessionStore } from "@/mocks/stores/session-store";

/**
 * 1:1 port of upstream `components/settings/delete-team-modal.tsx` (pin
 * `ed19717`). The `DELETE /teams/:id` fetch + swr `mutate` sever to the
 * session store's `deleteCurrentTeam` mock action (bound in the interactive
 * wiring pass); the post-delete `signOut`/redirect branch is wired there too.
 */
function DeleteTeamModal({
  showDeleteTeamModal,
  setShowDeleteTeamModal,
}: {
  showDeleteTeamModal: boolean;
  setShowDeleteTeamModal: Dispatch<SetStateAction<boolean>>;
}) {
  const currentTeam = useSessionStore((s) =>
    s.teams.find((team) => team.id === s.currentTeamId),
  );
  const teamsCount = useSessionStore((s) => s.teams.length);
  const deleteCurrentTeam = useSessionStore((s) => s.deleteCurrentTeam);
  const router = useRouter();

  const [deleting, setDeleting] = useState(false);
  const [isValid, setIsValid] = useState(false);

  const handleInputChange = (e: React.FormEvent<HTMLInputElement>) => {
    const { value } = e.currentTarget;
    // Check if the input matches the pattern
    if (value === "confirm delete team") {
      setIsValid(true);
    } else {
      setIsValid(false);
    }
  };

  async function deleteTeam() {
    return new Promise((resolve, reject) => {
      setDeleting(true);

      deleteCurrentTeam()
        .then((removed) => {
          if (!removed) {
            setDeleting(false);
            reject("The last team cannot be deleted — sign out instead.");
            return;
          }
          // Upstream: `teamsCount > 1 ? router.push("/documents") : signOut()`
          // — every delete keeps ≥1 seeded team, so the redirect branch fires;
          // the signOut branch stays for parity.
          if (teamsCount > 1) {
            router.push("/documents");
          }
          resolve(null);
        })
        .catch(() => {
          setDeleting(false);
          reject("Failed to delete team");
        });
    });
  }

  const { isMobile } = useMediaQuery();

  return (
    <Modal
      showModal={showDeleteTeamModal}
      setShowModal={setShowDeleteTeamModal}
    >
      <div className="flex flex-col items-center justify-center space-y-3 border-b border-border bg-white px-4 py-4 pt-8 dark:border-gray-900 dark:bg-gray-900 sm:px-8">
        <CardTitle>Delete Team</CardTitle>
        <CardDescription>
          Warning: This will permanently delete your team, custom domains,
          documents and all associated links and their respective views.
        </CardDescription>
      </div>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          toast.promise(deleteTeam(), {
            loading: "Deleting team...",
            success: "Team deleted successfully!",
            error: (err) => err,
          });
        }}
        className="flex flex-col space-y-6 bg-muted px-4 py-8 text-left dark:bg-gray-900 sm:px-8"
      >
        <div>
          <label
            htmlFor="team-name"
            className="block text-sm font-medium text-muted-foreground"
          >
            Enter the team name{" "}
            <span className="font-semibold text-foreground">
              {currentTeam?.name}
            </span>{" "}
            to continue:
          </label>
          <div className="relative mt-1 rounded-md shadow-sm">
            <Input
              type="text"
              name="team-name"
              id="team-name"
              autoFocus={!isMobile}
              autoComplete="off"
              required
              pattern={currentTeam?.name}
              className="bg-white dark:border-gray-500 dark:bg-gray-800 focus:dark:bg-transparent"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="verification"
            className="block text-sm text-muted-foreground"
          >
            To verify, type{" "}
            <span className="font-semibold text-foreground">
              confirm delete team
            </span>{" "}
            below
          </label>
          <div className="relative mt-1 rounded-md shadow-sm">
            <Input
              type="text"
              name="verification"
              id="verification"
              pattern="confirm delete team"
              required
              autoComplete="off"
              className="bg-white dark:border-gray-500 dark:bg-gray-800 focus:dark:bg-transparent"
              onInput={handleInputChange}
            />
          </div>
        </div>

        <Button variant="destructive" loading={deleting} disabled={!isValid}>
          Confirm delete team
        </Button>
      </form>
    </Modal>
  );
}

export function useDeleteTeamModal() {
  const [showDeleteTeamModal, setShowDeleteTeamModal] = useState(false);

  const DeleteTeamModalCallback = useCallback(() => {
    return (
      <DeleteTeamModal
        showDeleteTeamModal={showDeleteTeamModal}
        setShowDeleteTeamModal={setShowDeleteTeamModal}
      />
    );
  }, [showDeleteTeamModal, setShowDeleteTeamModal]);

  return useMemo(
    () => ({
      setShowDeleteTeamModal,
      DeleteTeamModal: DeleteTeamModalCallback,
    }),
    [setShowDeleteTeamModal, DeleteTeamModalCallback],
  );
}
