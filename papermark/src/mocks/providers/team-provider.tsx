"use client";

/**
 * Mock team context (MOCK-009.1) — the stand-in for the severed upstream
 * `context/team-context` (repo pin `ed19717`).
 *
 * The provider binds the current team from the session store (MOCK-002) and
 * exposes `switchTeam` through the same latency-simulated action, so the
 * team switcher behaves like the upstream context while all data stays local.
 */

import { createContext, useContext, useMemo, type ReactNode } from "react";

import type { Team } from "@/mocks/schemas";
import { useSessionStore } from "@/mocks/stores/session-store";

export interface MockTeamContextValue {
  currentTeam: Team | null;
  teams: Team[];
  isSwitching: boolean;
  switchTeam: (teamId: string) => Promise<void>;
}

const MockTeamContext = createContext<MockTeamContextValue | null>(null);

export interface MockTeamProviderProps {
  children: ReactNode;
}

/**
 * Mounts the mock team context so any client component can read the active
 * team and drive the switcher via `useTeamContext()`.
 */
export function MockTeamProvider({ children }: MockTeamProviderProps) {
  const currentTeamId = useSessionStore((state) => state.currentTeamId);
  const teams = useSessionStore((state) => state.teams);
  const isSwitching = useSessionStore((state) => state.isSwitchingTeam);
  const switchTeam = useSessionStore((state) => state.switchTeam);

  const value = useMemo<MockTeamContextValue>(() => {
    const currentTeam = teams.find((team) => team.id === currentTeamId) ?? null;
    return { currentTeam, teams, isSwitching, switchTeam };
  }, [currentTeamId, teams, isSwitching, switchTeam]);

  return <MockTeamContext.Provider value={value}>{children}</MockTeamContext.Provider>;
}

/**
 * Returns the mock team context (current team, team list, switch action).
 * Throws when rendered outside a `<MockTeamProvider>`.
 */
export function useTeamContext(): MockTeamContextValue {
  const context = useContext(MockTeamContext);
  if (context === null) {
    throw new Error(
      "useTeamContext must be used within a <MockTeamProvider>",
    );
  }
  return context;
}
