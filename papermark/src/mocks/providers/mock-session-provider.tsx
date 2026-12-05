"use client";

/**
 * @file src/mocks/providers/mock-session-provider.tsx
 * @description React context provider replacing the upstream auth-session `SessionProvider`
 * and the current-team context (`context/team-context`) for the UI clone — exposes the
 * mock current user/team persona with zero upstream auth imports
 * (ZIP-3543 / MOCK-007.1, parent ZIP-3536 / MOCK-007).
 */
import { createContext, useContext, useMemo } from "react";
import type { ReactNode } from "react";

import { SEED_TEAMS, SEED_USERS } from "@/mocks/seed";
import type { Team, User } from "@/mocks/schemas";

/* -------------------------------------------------------------------------- */
/* Context contract                                                            */
/* -------------------------------------------------------------------------- */

/**
 * Typed mock session exposed by {@link useMockSession} — `user` mirrors the
 * upstream auth-session user and `team` mirrors `useTeam().currentTeam`.
 * Mock reads resolve synchronously, so `isLoading` is always false.
 */
export interface MockSessionContextValue {
  user: User;
  team: Team;
  isLoading: false;
}

export interface MockSessionProviderProps {
  children: ReactNode;
}

const MockSessionContext = createContext<MockSessionContextValue | null>(null);

/**
 * NOTE: once the M2 session-store wave registers `currentUser` / `currentTeam`,
 * rewire this provider to select them from `@/mocks/stores/session-store` —
 * these seed values are identical to the store's initial state.
 */
const MOCK_CURRENT_USER: User = SEED_USERS[0];
const MOCK_CURRENT_TEAM: Team = SEED_TEAMS[0];

/* -------------------------------------------------------------------------- */
/* Provider                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * Mounts the mock session context (upstream auth `SessionProvider` stand-in) so any
 * client component can read the current user/team persona via `useMockSession()`.
 */
export function MockSessionProvider({ children }: MockSessionProviderProps) {
  const value = useMemo<MockSessionContextValue>(
    () => ({ user: MOCK_CURRENT_USER, team: MOCK_CURRENT_TEAM, isLoading: false }),
    [],
  );
  return <MockSessionContext.Provider value={value}>{children}</MockSessionContext.Provider>;
}

export default MockSessionProvider;

/* -------------------------------------------------------------------------- */
/* Consumer hook                                                               */
/* -------------------------------------------------------------------------- */

/**
 * Returns the mock session (`user`, `team`, `isLoading: false`), replacing the
 * upstream auth `useSession()` / `useTeam()` pairing. Throws when rendered
 * outside a `<MockSessionProvider>`.
 */
export function useMockSession(): MockSessionContextValue {
  const context = useContext(MockSessionContext);
  if (context === null) {
    throw new Error("useMockSession must be used within a <MockSessionProvider>.");
  }
  return context;
}
