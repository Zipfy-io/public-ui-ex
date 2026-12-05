/**
 * @file src/mocks/hooks/use-mock-session.ts
 * @description Typed React hook layer over `@/mocks/stores/session-store`
 * (ZIP-3538 / MOCK-002.1, parent ZIP-3531 / MOCK-002).
 *
 * Replaces the upstream client-side data hooks the UI consumes:
 * - `teams-context`#useTeam → `useMockSession()` / `useCurrentTeam()`
 * - `use-teams`#useTeams → `useMockSession().teams`
 * - `use-team`#useGetTeam (TeamDetail.users) → `useTeamMembers()`
 * - `use-invitations`#useInvitations → `useInvitations()`
 * - auth-session user → `useCurrentUser()`
 *
 * All selectors return stable references: entity selectors read the store
 * object directly, array selectors are wrapped in `useShallow` so components
 * only re-render when membership actually changes.
 */

import { useShallow } from "zustand/react/shallow";

import type { Invitation, Team, TeamMember, TeamRole, User } from "@/mocks/schemas";
import {
  CurrentUserPatch,
  TeamSettingsPatch,
  useSessionStore,
} from "@/mocks/stores/session-store";

/** State + actions bundle returned by `useMockSession()`. */
export interface UseMockSessionReturn {
  currentUser: User;
  currentTeam: Team | null;
  currentTeamId: string;
  teams: Team[];
  teamMembers: TeamMember[];
  invitations: Invitation[];
  isLoading: boolean;
  isSwitchingTeam: boolean;
  isMutatingMembers: boolean;
  isUpdatingTeam: boolean;
  isUpdatingUser: boolean;
  switchTeam: (teamId: string) => Promise<void>;
  inviteMember: (email: string, role: TeamRole) => Promise<Invitation | null>;
  updateMemberRole: (memberId: string, role: TeamRole) => Promise<void>;
  removeMember: (memberId: string) => Promise<void>;
  revokeInvitation: (id: string) => Promise<void>;
  updateTeam: (settings: TeamSettingsPatch) => Promise<void>;
  setCurrentUser: (partial: CurrentUserPatch) => Promise<void>;
}

/**
 * Full session bundle (upstream `useTeam()` + `useGetTeam()` +
 * `useInvitations()` merged). Narrow hooks below are preferred when a
 * component only needs one slice.
 */
export function useMockSession(): UseMockSessionReturn {
  const currentUser = useSessionStore((state) => state.currentUser);
  const currentTeamId = useSessionStore((state) => state.currentTeamId);
  const teams = useSessionStore((state) => state.teams);
  const teamMembers = useSessionStore((state) => state.teamMembers);
  const invitations = useSessionStore((state) => state.invitations);
  const isLoading = useSessionStore((state) => state.isLoading);
  const isSwitchingTeam = useSessionStore((state) => state.isSwitchingTeam);
  const isMutatingMembers = useSessionStore((state) => state.isMutatingMembers);
  const isUpdatingTeam = useSessionStore((state) => state.isUpdatingTeam);
  const isUpdatingUser = useSessionStore((state) => state.isUpdatingUser);
  const switchTeam = useSessionStore((state) => state.switchTeam);
  const inviteMember = useSessionStore((state) => state.inviteMember);
  const updateMemberRole = useSessionStore((state) => state.updateMemberRole);
  const removeMember = useSessionStore((state) => state.removeMember);
  const revokeInvitation = useSessionStore((state) => state.revokeInvitation);
  const updateTeam = useSessionStore((state) => state.updateTeam);
  const setCurrentUser = useSessionStore((state) => state.setCurrentUser);

  const currentTeam =
    teams.find((team) => team.id === currentTeamId) ?? null;

  return {
    currentUser,
    currentTeam,
    currentTeamId,
    teams,
    teamMembers,
    invitations,
    isLoading,
    isSwitchingTeam,
    isMutatingMembers,
    isUpdatingTeam,
    isUpdatingUser,
    switchTeam,
    inviteMember,
    updateMemberRole,
    removeMember,
    revokeInvitation,
    updateTeam,
    setCurrentUser,
  };
}

/** The active team (upstream `useTeam().currentTeam`) — `null` when unset. */
export function useCurrentTeam(): Team | null {
  return useSessionStore((state) =>
    state.teams.find((team) => team.id === state.currentTeamId) ?? null,
  );
}

/** Members of the active team (upstream `useGetTeam().team.users`). */
export function useTeamMembers(): TeamMember[] {
  return useSessionStore(
    useShallow((state) =>
      state.teamMembers.filter(
        (member) => member.teamId === state.currentTeamId,
      ),
    ),
  );
}

/** Invitations for the active team (upstream `useInvitations().invitations`). */
export function useInvitations(): Invitation[] {
  return useSessionStore(
    useShallow((state) =>
      state.invitations.filter(
        (invitation) => invitation.teamId === state.currentTeamId,
      ),
    ),
  );
}

/** The signed-in mock user (upstream `useSession().data.user`). */
export function useCurrentUser(): User {
  return useSessionStore((state) => state.currentUser);
}
