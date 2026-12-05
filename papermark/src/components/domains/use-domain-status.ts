"use client";

import { useCallback, useState } from "react";

import type {
  DomainConfigResponse,
  DomainResponse,
  DomainVerificationStatusProps,
} from "@/lib/types";
import { verifyDomainWithStages } from "@/mocks/api/domains";
import { simulateAsync } from "@/mocks/simulate-async";
import { useSettingsStore } from "@/mocks/stores/settings-store";

/**
 * The swr `useDomainStatus` fold (upstream `components/domains/use-domain-status.ts`,
 * pin `ed19717`): the `/domains/:slug/verify` read resolves from the settings
 * store's seeded `verified` flag and returns deterministic Vercel-shaped
 * `domainJson`/`configJson` payloads so the DNS configuration panel renders
 * its records verbatim. `mutate` re-runs the verify stage walk (bound to the
 * settings-store `verifyDomain` mock in the wiring pass).
 */
export interface UseDomainStatusResult {
  status: DomainVerificationStatusProps | undefined;
  domainJson:
    | (DomainResponse & { error: { code: string; message: string } })
    | undefined;
  configJson: DomainConfigResponse | undefined;
  loading: boolean;
  mutate: () => Promise<void>;
}

function buildDomainJson(
  domainSlug: string,
  verified: boolean,
): DomainResponse & { error: { code: string; message: string } } {
  const [apexName, ...subparts] = domainSlug.split(".").reverse();
  const name =
    subparts.length > 0
      ? `${subparts.reverse().join(".")}.${apexName}`
      : apexName;
  return {
    name,
    apexName,
    projectId: "proj_mock",
    verified,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    verification: verified
      ? []
      : [
          {
            type: "TXT",
            domain: name,
            value: "papermark-verification=mock",
            reason: "Pending DNS propagation",
          },
        ],
    error: { code: "ok", message: "ok" },
  };
}

function buildConfigJson(): DomainConfigResponse {
  return {
    misconfigured: false,
    conflicts: [],
    recommendedCNAME: [
      { name: "cname", type: "CNAME", value: "cname.vercel-dns.com", ttl: 86400 },
    ],
    recommendedIPv4: [
      { name: "@", type: "A", value: ["76.76.21.21"], ttl: 86400 },
    ],
  };
}

export function useDomainStatus({
  domain,
  enabled = true,
}: {
  domain: string;
  enabled?: boolean;
}): UseDomainStatusResult {
  const verified = useSettingsStore((s) =>
    enabled
      ? s.domains.find((candidate) => candidate.slug === domain)?.verified
      : undefined,
  );
  const [loading, setLoading] = useState(false);
  const [stageStatus, setStageStatus] =
    useState<DomainVerificationStatusProps | null>(null);

  const mutate = useCallback(async () => {
    setLoading(true);
    const domainId = useSettingsStore
      .getState()
      .domains.find((candidate) => candidate.slug === domain)?.id;
    if (!domainId) {
      await simulateAsync(true);
      setLoading(false);
      return;
    }
    // Walk the staged verification flow (the upstream verify endpoint sever):
    // each stage update surfaces, then the store flips `verified`.
    const { finalStatus } = await verifyDomainWithStages(domainId, (update) => {
      setStageStatus(update.status);
    });
    void finalStatus;
    setStageStatus(null);
    setLoading(false);
  }, [domain]);

  const status: DomainVerificationStatusProps | undefined = stageStatus
    ? stageStatus
    : verified
      ? "Valid Configuration"
      : verified === false
        ? "Pending Verification"
        : undefined;

  return {
    status,
    domainJson: domain ? buildDomainJson(domain, verified ?? false) : undefined,
    configJson: domain ? buildConfigJson() : undefined,
    loading,
    mutate,
  };
}
