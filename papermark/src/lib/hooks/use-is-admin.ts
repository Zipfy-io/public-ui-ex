"use client";

/**
 * Mock `useIsAdmin` — the severed upstream `lib/hooks/use-is-admin.ts`
 * (swr `/teams/${teamId}/is-admin` read, pin `ed19717`). The clone derives
 * admin from the session store's current-user role on the active team, so the
 * security surface gates on the same ADMIN/Manager role split as upstream.
 */

import { useSessionStore } from "@/mocks/stores/session-store";

export function useIsAdmin(): { isAdmin: boolean; loading: boolean } {
  const currentUser = useSessionStore((s) => s.currentUser);
  const currentTeamId = useSessionStore((s) => s.currentTeamId);
  const teamMembers = useSessionStore((s) => s.teamMembers);

  if (!currentUser || !currentTeamId) return { isAdmin: false, loading: false };

  const membership = teamMembers.find(
    (member) =>
      member.teamId === currentTeamId && member.userId === currentUser.id,
  );

  return { isAdmin: membership?.role === "ADMIN", loading: false };
}
