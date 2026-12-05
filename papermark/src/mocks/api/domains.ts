/**
 * Mock domains API (MOCK-008.2) — the typed stand-in for the severed upstream
 * `domains/verify` endpoint (repo pin `ed19717`).
 *
 * Upstream runs DNS checks server-side through staged verification states.
 * The clone walks the same staged status transitions deterministically
 * (Pending Verification → Valid Configuration) and commits the verified
 * state through the settings store when the sequence completes.
 */

import type { DomainVerificationStatusProps } from "@/lib/types";
import { useSettingsStore } from "@/mocks/stores/settings-store";
import { simulateAsync } from "@/mocks/simulate-async";

/** Staged transitions surfaced while the (mock) DNS check resolves. */
export const DOMAIN_VERIFICATION_STAGES: DomainVerificationStatusProps[] = [
  "Pending Verification",
  "Valid Configuration",
];

export interface DomainVerificationStageUpdate {
  domainId: string;
  status: DomainVerificationStatusProps;
  checkedAt: string;
}

/**
 * Runs the staged verification flow for a domain id: emits each stage update,
 * then flips the domain to verified in the settings store. Unknown ids reject
 * after the latency window (mirroring the upstream 404).
 */
export async function verifyDomainWithStages(
  domainId: string,
  onStage?: (update: DomainVerificationStageUpdate) => void,
): Promise<{ ok: boolean; finalStatus: DomainVerificationStatusProps }> {
  for (const status of DOMAIN_VERIFICATION_STAGES) {
    await simulateAsync(true);
    onStage?.({ domainId, status, checkedAt: new Date().toISOString() });
  }

  const verified = await useSettingsStore.getState().verifyDomain(domainId);
  return {
    ok: verified !== null,
    finalStatus: verified ? "Valid Configuration" : "Domain Not Found",
  };
}
