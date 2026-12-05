/**
 * @file src/lib/utils/hierarchical-display.ts
 * @description 1:1 port of upstream `lib/utils/hierarchical-display.ts` (pin `ed19717`).
 * Admin-side gate for showing hierarchical index prefixes on dataroom items.
 *
 * Upstream reads the Edge Config `dataroomIndex` feature flag plus the
 * Datarooms-Plus plan tier; both sever to the clone's billing-store plan flags
 * (`isDataroomsPlus`) with the feature flag folded to the `enabled` argument —
 * the viewer call-sites pass the link's `dataroomIndexEnabled` prop directly.
 */
import { usePlan } from "@/mocks/hooks/use-mock-billing";
import type { BasePlan } from "@/mocks/schemas";

/** Datarooms-Plus tier (incl. premium/unlimited) — the clone's plan-flag fold. */
const DATAROOMS_PLUS_PLANS: readonly BasePlan[] = [
  "datarooms-plus",
  "datarooms-premium",
  "datarooms-unlimited",
];

export function useDataroomIndexDisplayEnabled(): boolean {
  const { plan } = usePlan();
  return DATAROOMS_PLUS_PLANS.includes(plan.plan);
}

export function useHierarchicalDisplayName(
  name: string,
  hierarchicalIndex?: string | null,
): string {
  const enabled = useDataroomIndexDisplayEnabled();

  if (enabled && hierarchicalIndex) {
    return `${hierarchicalIndex} ${name}`;
  }

  return name;
}

export function getHierarchicalDisplayName(
  name: string,
  hierarchicalIndex?: string | null,
  isFeatureEnabled: boolean = false,
): string {
  if (isFeatureEnabled && hierarchicalIndex) {
    return `${hierarchicalIndex} ${name}`;
  }

  return name;
}

export const HIERARCHICAL_DISPLAY_STYLE = {
  fontVariantNumeric: "tabular-nums" as const,
};
