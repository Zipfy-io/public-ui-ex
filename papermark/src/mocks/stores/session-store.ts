/**
 * @file src/mocks/stores/session-store.ts
 * @description Reactive session store over the Domain-1 seeds (user, teams,
 * members, invitations) with async member/invitation/team mutations
 * (ZIP-3538 / MOCK-002.1, parent ZIP-3531 / MOCK-002).
 *
 * Upstream behavior reference (read-only, pin ed19717):
 * - `teams-context` — currentTeam / currentTeamId / setCurrentTeam
 * - `use-teams` — teams list
 * - `use-team`#useGetTeam — TeamDetail.users (members of a team)
 * - `use-invitations` — per-team Invitation rows
 *
 * Zero Backend Rule: no data-fetching, auth-session or ORM dependencies —
 * all data comes from `@/mocks/seed` and every mutation resolves through
 * `simulateAsync` (~300ms ± 80ms jitter) so loading skeletons behave like
 * real fetches.
 */

import { create } from "zustand";

import {
  Invitation,
  ISODateString,
  Team,
  TeamMember,
  TeamRole,
  User,
} from "@/mocks/schemas";
import {
  SEED_INVITATIONS,
  SEED_TEAM_MEMBERS,
  SEED_TEAMS,
  SEED_USERS,
} from "@/mocks/seed";
import { simulateAsync } from "@/mocks/simulate-async";

/** Team fields editable from the settings pages (upstream PATCH /teams/:id). */
export type TeamSettingsPatch = Partial<
  Omit<Team, "id" | "createdAt" | "deletedAt">
>;

/** Profile fields the signed-in user can edit (upstream PATCH /users/:id). */
export type CurrentUserPatch = Partial<Omit<User, "id" | "createdAt">>;

/**
 * Dataroom viewer-invitation row (upstream `DataroomInvitation` — the ee
 * dataroom-invitations domain server columns the clone models store-side;
 * the email payload/token columns are severed).
 */
export interface DataroomInvitationRow {
  id: string;
  email: string;
  dataroomId: string;
  /** Lifecycle state (`SENT` / `ACCEPTED` / `BOUNCED` / ...). */
  status: string;
  createdAt: ISODateString;
  updatedAt: ISODateString | null;
}

/** Result payload of the invitation send (upstream `{success, failed}`). */
export interface InviteDataroomViewersResult {
  success: string[];
  failed: string[];
}

/**
 * Demo viewer invitations (copy-on-boot — the `groupAccess` norm, schemas
 * stay untouched): two pending `SENT` rows on the Series B room so the
 * participants INVITED status + status filter have live rows out of the box.
 */
const PARTICIPANT_INVITATION_DEMO: DataroomInvitationRow[] = [
  {
    id: "din_01",
    email: "danielle.price@northwind.co",
    dataroomId: "dr_series_b",
    status: "SENT",
    createdAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
    updatedAt: null,
  },
  {
    id: "din_02",
    email: "marcus.webb@coldstonepartners.com",
    dataroomId: "dr_series_b",
    status: "SENT",
    createdAt: new Date(Date.now() - 5 * 86_400_000).toISOString(),
    updatedAt: null,
  },
];

/** Copy-on-boot so store mutations never mutate the shared demo array. */
const initialDataroomInvitations: Record<string, DataroomInvitationRow[]> = {
  dr_series_b: PARTICIPANT_INVITATION_DEMO.map((row) => ({ ...row })),
};

interface SessionStoreState {
  /** The signed-in mock user (upstream `useSession().data.user`). */
  currentUser: User;
  /** Active team id (upstream `useTeam().currentTeamId`). */
  currentTeamId: string;
  /** Teams the current user belongs to (upstream `useTeams().teams`). */
  teams: Team[];
  /**
   * Whether passkey auth is enabled for the workspace (upstream feature
   * flag — disabled in the mock domain: `@github/webauthn-json` is outside
   * the clone dependency set, so the security tab renders the disabled
   * state with an empty passkey list).
   */
  passkeysEnabled: boolean;
  /** Members across every seeded team (upstream `TeamDetail.users`). */
  teamMembers: TeamMember[];
  /** Outstanding invitations across every seeded team. */
  invitations: Invitation[];
  /**
   * Dataroom viewer invitations keyed by dataroom id (upstream
   * `DataroomInvitation` rows — the ee dataroom-invitations domain server
   * columns; copy-on-boot demo rows on the Series B room, PAGE-1017.2).
   */
  dataroomInvitations: Record<string, DataroomInvitationRow[]>;
  /** True while a session mutation is in flight. */
  isLoading: boolean;
  /** True only while `switchTeam` resolves. */
  isSwitchingTeam: boolean;
  /** True while member/invitation mutations (invite/role/remove/revoke) resolve. */
  isMutatingMembers: boolean;
  /** True while `updateTeam` resolves. */
  isUpdatingTeam: boolean;
  /** True while `setCurrentUser` resolves. */
  isUpdatingUser: boolean;

  /**
   * Per-user dataroom assignments for DATAROOM_MEMBERs (upstream
   * `team.userDatarooms` — the clone persists them store-side since the
   * change-role API is severed). Copy-on-boot seeded from the dataroom
   * permissions.
   */
  memberDataroomAssignments: Record<string, string[]>;

  switchTeam: (teamId: string) => Promise<void>;
  /** Returns the created invitation, or `null` when the email is already a
   *  member of / already invited to the active team. */
  inviteMember: (email: string, role: TeamRole) => Promise<Invitation | null>;
  /** Sends dataroom viewer invitations (upstream `POST .../dataroom-invitations`
   *  — the InviteViewersModal sever): appends `SENT` rows keyed by dataroom,
   *  ~300ms; emails already invited land in `failed` per the upstream payload. */
  inviteDataroomViewers: (
    dataroomId: string,
    emails: string[],
  ) => Promise<InviteDataroomViewersResult>;
  updateMemberRole: (
    memberId: string,
    role: TeamRole,
    dataroomIds?: string[],
  ) => Promise<void>;
  /** Re-issues a pending invitation (the settings resend flow): refreshes
   *  the expiry +7 days; resolves `null` when no invitation matches. */
  resendInvitation: (email: string) => Promise<Invitation | null>;
  removeMember: (memberId: string) => Promise<void>;
  revokeInvitation: (id: string) => Promise<void>;
  /** Accepts an outstanding invitation (the `/verify/invitation` accept
   *  flow): consumes the invitation row, appends the invitee as an ACTIVE
   *  team member and makes the invited team active. Returns the created
   *  member row, or `null` when no invitation matches the email. */
  acceptInvite: (email: string) => Promise<TeamMember | null>;
  updateTeam: (settings: TeamSettingsPatch) => Promise<void>;
  /** Deletes the active team (the settings DeleteTeam flow, upstream
   *  `DELETE /teams/:id`): removes the team plus its members and pending
   *  invitations, then activates the first remaining team. Resolves `false`
   *  when it is the only team left (the upstream branch signs out instead —
   *  the clone surfaces the refusal to the caller). */
  deleteCurrentTeam: () => Promise<boolean>;
  setCurrentUser: (partial: CurrentUserPatch) => Promise<void>;
}

/** Copy-on-boot so store mutations never mutate the shared seed arrays. */
const INITIAL_CURRENT_USER: User = SEED_USERS[0];
const INITIAL_TEAMS: Team[] = [...SEED_TEAMS];
const INITIAL_TEAM_MEMBERS: TeamMember[] = [...SEED_TEAM_MEMBERS];
const INITIAL_INVITATIONS: Invitation[] = [...SEED_INVITATIONS];

/** Seven-day invitation validity (upstream invitation expiry window). */
const INVITATION_TTL_MS = 7 * 86_400_000;

/** Mock-only id generator (keeps this file free of `@/lib/id` imports). */
function runtimeId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export const useSessionStore = create<SessionStoreState>()((set, get) => ({
  currentUser: INITIAL_CURRENT_USER,
  currentTeamId: INITIAL_TEAMS[0]?.id ?? "team_acme",
  teams: INITIAL_TEAMS,
  passkeysEnabled: false,
  memberDataroomAssignments: {},
  teamMembers: INITIAL_TEAM_MEMBERS,
  invitations: INITIAL_INVITATIONS,
  dataroomInvitations: initialDataroomInvitations,
  isLoading: false,
  isSwitchingTeam: false,
  isMutatingMembers: false,
  isUpdatingTeam: false,
  isUpdatingUser: false,

  switchTeam: async (teamId: string): Promise<void> => {
    const exists = get().teams.some((team) => team.id === teamId);
    if (!exists || teamId === get().currentTeamId) return;

    set({ isSwitchingTeam: true, isLoading: true });
    await simulateAsync(undefined);
    set({ currentTeamId: teamId, isSwitchingTeam: false, isLoading: false });
  },

  inviteMember: async (email: string, role: TeamRole): Promise<Invitation | null> => {
    const { currentTeamId, teamMembers, invitations, currentUser } = get();
    const normalizedEmail = email.trim().toLowerCase();
    const alreadyMember = teamMembers.some(
      (member) =>
        member.teamId === currentTeamId &&
        member.user.email.toLowerCase() === normalizedEmail,
    );
    const alreadyInvited = invitations.some(
      (invitation) =>
        invitation.teamId === currentTeamId &&
        invitation.email.toLowerCase() === normalizedEmail,
    );
    if (normalizedEmail.length === 0 || alreadyMember || alreadyInvited) {
      return null;
    }

    const invitation: Invitation = {
      id: runtimeId("inv"),
      email: normalizedEmail,
      role,
      teamId: currentTeamId,
      userId: currentUser.id,
      expiresAt: new Date(Date.now() + INVITATION_TTL_MS).toISOString(),
      createdAt: new Date().toISOString(),
    };

    set({ isMutatingMembers: true, isLoading: true });
    await simulateAsync(undefined);
    set((state) => ({
      invitations: [...state.invitations, invitation],
      isMutatingMembers: false,
      isLoading: false,
    }));
    return invitation;
  },

  inviteDataroomViewers: async (
    dataroomId: string,
    emails: string[],
  ): Promise<InviteDataroomViewersResult> => {
    await simulateAsync(undefined);
    const existing = get().dataroomInvitations[dataroomId] ?? [];
    const seen = new Set(existing.map((row) => row.email.toLowerCase()));
    const fresh: DataroomInvitationRow[] = [];
    const failed: string[] = [];
    for (const email of emails) {
      const normalizedEmail = email.trim().toLowerCase();
      if (normalizedEmail.length === 0) continue;
      if (seen.has(normalizedEmail)) {
        failed.push(normalizedEmail);
        continue;
      }
      seen.add(normalizedEmail);
      fresh.push({
        id: runtimeId("din"),
        email: normalizedEmail,
        dataroomId,
        status: "SENT",
        createdAt: new Date().toISOString(),
        updatedAt: null,
      });
    }
    if (fresh.length > 0) {
      set((state) => ({
        dataroomInvitations: {
          ...state.dataroomInvitations,
          [dataroomId]: [...(state.dataroomInvitations[dataroomId] ?? []), ...fresh],
        },
      }));
    }
    return { success: fresh.map((row) => row.email), failed };
  },

  updateMemberRole: async (
    memberId: string,
    role: TeamRole,
    dataroomIds,
  ): Promise<void> => {
    const member = get().teamMembers.find((candidate) => candidate.id === memberId);
    if (!member || member.role === role) return;

    set({ isMutatingMembers: true, isLoading: true });
    await simulateAsync(undefined);
    set((state) => ({
      teamMembers: state.teamMembers.map((candidate) =>
        candidate.id === memberId ? { ...candidate, role } : candidate,
      ),
      // Persist the DATAROOM_MEMBER assignment set (upstream
      // `team.userDatarooms` — `userToBeChanged` + `dataroomIds` payload).
      memberDataroomAssignments:
        role === "DATAROOM_MEMBER" && dataroomIds
          ? { ...state.memberDataroomAssignments, [member.userId]: [...dataroomIds] }
          : role !== "DATAROOM_MEMBER"
            ? (() => {
                const { [member.userId]: _removed, ...rest } = state.memberDataroomAssignments;
                void _removed;
                return rest;
              })()
            : state.memberDataroomAssignments,
      isMutatingMembers: false,
      isLoading: false,
    }));
  },

  removeMember: async (memberId: string): Promise<void> => {
    const member = get().teamMembers.find((candidate) => candidate.id === memberId);
    if (!member) return;

    set({ isMutatingMembers: true, isLoading: true });
    await simulateAsync(undefined);
    set((state) => ({
      teamMembers: state.teamMembers.filter((candidate) => candidate.id !== memberId),
      isMutatingMembers: false,
      isLoading: false,
    }));
  },

  revokeInvitation: async (id: string): Promise<void> => {
    const invitation = get().invitations.find((candidate) => candidate.id === id);
    if (!invitation) return;

    set({ isMutatingMembers: true, isLoading: true });
    await simulateAsync(undefined);
    set((state) => ({
      invitations: state.invitations.filter((candidate) => candidate.id !== id),
      isMutatingMembers: false,
      isLoading: false,
    }));
  },

  resendInvitation: async (email: string): Promise<Invitation | null> => {
    const invitation = get().invitations.find(
      (candidate) => candidate.email === email,
    );
    if (!invitation) return null;

    set({ isMutatingMembers: true, isLoading: true });
    await simulateAsync(undefined);
    const refreshed: Invitation = {
      ...invitation,
      expiresAt: new Date(Date.now() + INVITATION_TTL_MS).toISOString(),
    };
    set((state) => ({
      invitations: state.invitations.map((candidate) =>
        candidate.id === refreshed.id ? refreshed : candidate,
      ),
      isMutatingMembers: false,
      isLoading: false,
    }));
    return refreshed;
  },

  acceptInvite: async (email: string): Promise<TeamMember | null> => {
    const normalizedEmail = email.trim().toLowerCase();
    const invitation = get().invitations.find(
      (candidate) => candidate.email.toLowerCase() === normalizedEmail,
    );
    if (!invitation) return null;

    set({ isMutatingMembers: true, isLoading: true });
    await simulateAsync(undefined);

    const member: TeamMember = {
      id: runtimeId("tm"),
      teamId: invitation.teamId,
      userId: runtimeId("usr"),
      role: invitation.role,
      status: "ACTIVE",
      user: {
        name: null,
        email: normalizedEmail,
        image: null,
      },
      createdAt: new Date().toISOString(),
    };

    set((state) => ({
      invitations: state.invitations.filter(
        (candidate) => candidate.id !== invitation.id,
      ),
      teamMembers: [...state.teamMembers, member],
      currentTeamId: invitation.teamId,
      isMutatingMembers: false,
      isLoading: false,
    }));
    return member;
  },

  updateTeam: async (settings: TeamSettingsPatch): Promise<void> => {
    const teamId = get().currentTeamId;

    set({ isUpdatingTeam: true, isLoading: true });
    await simulateAsync(undefined);
    set((state) => ({
      teams: state.teams.map((team) =>
        team.id === teamId ? { ...team, ...settings } : team,
      ),
      isUpdatingTeam: false,
      isLoading: false,
    }));
  },

  deleteCurrentTeam: async (): Promise<boolean> => {
    const teamId = get().currentTeamId;

    set({ isUpdatingTeam: true, isLoading: true });
    await simulateAsync(undefined);

    const remaining = get().teams.filter((team) => team.id !== teamId);
    if (remaining.length === get().teams.length) {
      set({ isUpdatingTeam: false, isLoading: false });
      return false;
    }

    set((state) => ({
      teams: state.teams.filter((team) => team.id !== teamId),
      teamMembers: state.teamMembers.filter(
        (candidate) => candidate.teamId !== teamId,
      ),
      invitations: state.invitations.filter(
        (candidate) => candidate.teamId !== teamId,
      ),
      currentTeamId: remaining[0]?.id ?? state.currentTeamId,
      isUpdatingTeam: false,
      isLoading: false,
    }));
    return true;
  },

  setCurrentUser: async (partial: CurrentUserPatch): Promise<void> => {
    set({ isUpdatingUser: true, isLoading: true });
    await simulateAsync(undefined);
    set((state) => ({
      currentUser: { ...state.currentUser, ...partial },
      isUpdatingUser: false,
      isLoading: false,
    }));
  },
}));

/* ------------------------------------------------------------------ */
/* Imperative selectors (outside React — mirrors upstream context API) */
/* ------------------------------------------------------------------ */

/** The active team (upstream `useTeam().currentTeam`), or `null` if unset. */
export function getCurrentTeam(): Team | null {
  const { teams, currentTeamId } = useSessionStore.getState();
  return teams.find((team) => team.id === currentTeamId) ?? null;
}

/** Members of the given team (upstream `TeamDetail.users`), seed order. */
export function getTeamMembers(teamId: string): TeamMember[] {
  return useSessionStore
    .getState()
    .teamMembers.filter((member) => member.teamId === teamId);
}

/** Unexpired invitations for the active team, newest first (upstream
 *  `useInvitations().invitations` — revoked rows are already removed). */
export function getPendingInvitations(): Invitation[] {
  const { invitations, currentTeamId } = useSessionStore.getState();
  const now = Date.now();
  return invitations
    .filter(
      (invitation) =>
        invitation.teamId === currentTeamId &&
        new Date(invitation.expiresAt).getTime() > now,
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
