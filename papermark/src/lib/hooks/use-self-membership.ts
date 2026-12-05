"use client";

/**
 * Severed port of upstream `lib/hooks/use-self-membership.ts` (pin
 * `ed19717`). The `useSession` + `useGetTeam` SWR pair severs to the session
 * store: the role reads from the active team's `TeamMember` row for the
 * current user, `allowedDataroomIds` stays `[]` (the `Team.userDatarooms`
 * assignment join is not modeled in the mock domain — dataroom-scoped
 * members simply resolve `isDataroomMember: true` with no per-room
 * assignment list).
 */

import { useMemo } from "react";

import { useSessionStore } from "@/mocks/stores/session-store";

export interface SelfMembership {
  role: string | null;
  isDataroomMember: boolean;
  allowedDataroomIds: string[];
  loading: boolean;
}

/**
 * Returns the current user's membership scope within the active team:
 * their role, whether they are a dataroom-scoped member, and the dataroom
 * ids they are assigned to. Mirrors `useIsAdmin()` and reuses the store's
 * team-member rows.
 */
export function useSelfMembership(): SelfMembership {
  const currentTeamId = useSessionStore((state) => state.currentTeamId);
  const teamMembers = useSessionStore((state) => state.teamMembers);
  const currentUser = useSessionStore((state) => state.currentUser);

  return useMemo(() => {
    const membership = teamMembers.find(
      (member) => member.teamId === currentTeamId && member.userId === currentUser?.id,
    );
    const role = membership?.role ?? null;
    const isDataroomMember = role === "DATAROOM_MEMBER";

    return {
      role,
      isDataroomMember,
      allowedDataroomIds: [],
      loading: false,
    };
  }, [currentTeamId, teamMembers, currentUser?.id]);
}
