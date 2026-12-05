/**
 * Papermark UI Clone — Mock Data Layer: analytics store (MOCK-004.1 / ZIP-3540).
 *
 * Zustand store + pure selectors over the deterministic analytics seeds
 * (`SEED_VISITS` / `SEED_VISITORS` / `SEED_STATS`), replacing the server state
 * behind the upstream analytics data hooks (`use-analytics.ts`,
 * `use-visits.ts`, `use-visitors.ts`, `use-dataroom-analytics.ts`) with local
 * client state (Zero Backend Rule).
 *
 * Mutating actions resolve through `simulateAsync` (~300ms ±80ms jitter) so
 * loading states behave like the real network-backed components. Selectors
 * are pure functions that recompute aggregates for the active date range on
 * every call — never cached, never mutating.
 *
 * Time-range + granularity semantics mirror the upstream analytics pages:
 * `dateRange` is inclusive on both ends (`end: null` = open-ended "now"),
 * `totalViews` / bucket `views` counts exclude bot traffic while
 * `totalVisits` / bucket `visits` counts keep every recorded visit.
 */

import { create } from "zustand";

import { simulateAsync } from "@/mocks/simulate-async";
import {
  createRuntimeVisit,
  SEED_BASE_DATE,
  SEED_STATS,
  SEED_VISITS,
  SEED_VISITORS,
} from "@/mocks/seed";
import { useDocumentsStore } from "@/mocks/stores/documents-store";
import type { DocumentLink } from "@/mocks/schemas";
import type {
  AggregatedStats,
  ISODateString,
  StatsBucket,
  Visit,
  Visitor,
} from "@/mocks/schemas";
import type {
  VisitorAccessSource,
  VisitorStatus,
} from "@/components/features/visitor-status-badge";

/* ------------------------------------------------------------------ */
/* Shared types                                                        */
/* ------------------------------------------------------------------ */

/** Inclusive analytics window; `end: null` means "up to now". */
export interface AnalyticsDateRange {
  start: ISODateString;
  end: ISODateString | null;
}

/** Chart bucketing step used by the views time-series (day/week/month). */
export type AnalyticsGranularity = "day" | "week" | "month";

/** One `{ date, views }` slot — the upstream dashboard chart input shape. */
export interface GranularityPoint {
  date: ISODateString;
  views: number;
}

/** Input for `trackVisit` — mirrors `createRuntimeVisit` in `@/mocks/seed`. */
export interface TrackVisitInput {
  documentId: string;
  linkId: string;
  dataroomId?: string | null;
  viewerId?: string | null;
  viewerEmail?: string | null;
  country?: string;
  city?: string;
  referrer?: string;
}

/** A single visitor's rollup + the in-range visits behind it. */
export interface VisitorProfile {
  visitor: Visitor;
  visits: Visit[];
}

/** One row of the "top documents" ranking for the active range. */
export interface TopDocumentRow {
  documentId: string;
  views: number;
  visitors: number;
  totalDuration: number;
  lastViewedAt: ISODateString | null;
}

/** Headline counters for the active range (`getTotalViews/Visitors`). */
export interface RangeTotals {
  totalViews: number;
  totalVisitors: number;
}

/** Minimal state slice the pure stats resolver needs. */
export interface StatsSelectorContext {
  visits: Visit[];
  statsByDocumentId: Record<string, AggregatedStats>;
  dateRange: AnalyticsDateRange;
}

/* ------------------------------------------------------------------ */
/* Pure helpers (exported so hooks can recompute without touching the  */
/* store snapshot — keeps selectors testable and memo-friendly)        */
/* ------------------------------------------------------------------ */

/**
 * Default dashboard window: the trailing 30 days before the seed anchor.
 * Seed visits span ~45 days back from `SEED_BASE_DATE`, so the default range
 * covers the most recent two-thirds of the stream.
 */
export const DEFAULT_ANALYTICS_RANGE: AnalyticsDateRange = {
  start: new Date(new Date(SEED_BASE_DATE).getTime() - 30 * 86_400_000).toISOString(),
  end: null,
};

/** Merge a caller-supplied partial range over a fallback (store) range. */
export function normalizeRange(
  partial: Partial<AnalyticsDateRange> | undefined,
  fallback: AnalyticsDateRange,
): AnalyticsDateRange {
  if (partial === undefined) return fallback;
  return {
    start: partial.start ?? fallback.start,
    end: partial.end !== undefined ? partial.end : fallback.end,
  };
}

/** Visits whose `viewedAt` falls inside the inclusive range (bots kept). */
export function filterVisitsByRange(visits: Visit[], range: AnalyticsDateRange): Visit[] {
  const startMs = new Date(range.start).getTime();
  const endMs = range.end === null ? Number.POSITIVE_INFINITY : new Date(range.end).getTime();
  return visits.filter((visit) => {
    const viewedMs = new Date(visit.viewedAt).getTime();
    return viewedMs >= startMs && viewedMs <= endMs;
  });
}

/**
 * Geo / user-agent rollup — same semantics as the seed's `bucketize`:
 * `visits` counts everything, `views` excludes bots, `duration` keeps all.
 * Sorted by views, descending.
 */
export function rollupBuckets(visits: Visit[], getKey: (visit: Visit) => string): StatsBucket[] {
  const totals = new Map<string, StatsBucket>();
  for (const visit of visits) {
    const key = getKey(visit);
    const bucket = totals.get(key) ?? { key, views: 0, visits: 0, duration: 0 };
    bucket.visits += 1;
    if (!visit.isBot) bucket.views += 1;
    bucket.duration += visit.duration;
    totals.set(key, bucket);
  }
  return [...totals.values()].sort((a, b) => b.views - a.views);
}

/**
 * Rebuild an `AggregatedStats` for an arbitrary visit subset + range. Faithful
 * port of the seed's `buildStatsFor` (denomination `"views"`, per-page
 * exponential-decay duration curve, rollup buckets) so runtime recomputes are
 * indistinguishable from the seeded full-history stats.
 */
export function buildAggregatedStats(params: {
  documentId: string;
  dataroomId: string | null;
  visits: Visit[];
  pageCount: number;
}): AggregatedStats {
  const { documentId, dataroomId, visits, pageCount } = params;
  const pages = Math.max(1, Math.floor(pageCount));
  const humanVisits = visits.filter((visit) => !visit.isBot);
  const totalDuration = visits.reduce((sum, visit) => sum + visit.duration, 0);
  const avgCompletionRate =
    humanVisits.length > 0
      ? humanVisits.reduce((sum, visit) => sum + visit.completionRate, 0) / humanVisits.length
      : 0;
  const avgViewDuration = humanVisits.length > 0 ? totalDuration / humanVisits.length : 0;

  const durationData = Array.from({ length: pages }, (_, page) => {
    const weight = Math.exp(-page / (pages * 1.6));
    return { pageNumber: String(page + 1), avg_duration: Math.round(avgViewDuration * weight) };
  });

  return {
    documentId,
    dataroomId,
    totalViews: humanVisits.length,
    totalVisits: visits.length,
    totalDuration,
    avgCompletionRate,
    denomination: "views",
    views: visits,
    duration: { data: durationData },
    byCountry: rollupBuckets(visits, (visit) => visit.country),
    byCity: rollupBuckets(visits, (visit) => visit.city),
    byDevice: rollupBuckets(visits, (visit) => visit.device),
    byBrowser: rollupBuckets(visits, (visit) => visit.browser),
    byReferrer: rollupBuckets(visits, (visit) => visit.referrer),
    visitorsCount: new Set(humanVisits.map((visit) => visit.viewerId).filter((id) => id !== null))
      .size,
    lastViewedAt: visits.length > 0 ? (visits.map((visit) => visit.viewedAt).sort().at(-1) ?? null) : null,
  };
}

/**
 * Resolve stats for a document id OR a dataroom id within a context:
 * - document id  → that document's in-range visits, page depth from the
 *   seeded stats entry (runtime-created docs default to 1 page);
 * - dataroom id  → aggregate of every visit carrying that `dataroomId`,
 *   page depth = deepest member document;
 * - otherwise    → `null` (upstream 404 → `stats: undefined` behavior).
 */
export function resolveStatsForId(id: string, ctx: StatsSelectorContext): AggregatedStats | null {
  const inRange = filterVisitsByRange(ctx.visits, ctx.dateRange);
  const docVisits = inRange.filter((visit) => visit.documentId === id);
  const seededStats = ctx.statsByDocumentId[id];

  if (docVisits.length > 0 || seededStats !== undefined) {
    return buildAggregatedStats({
      documentId: id,
      dataroomId: seededStats?.dataroomId ?? null,
      visits: docVisits,
      pageCount: seededStats !== undefined ? Math.max(1, seededStats.duration.data.length) : 1,
    });
  }

  const dataroomVisits = inRange.filter((visit) => visit.dataroomId === id);
  if (dataroomVisits.length > 0) {
    let pageCount = 1;
    for (const documentId of new Set(dataroomVisits.map((visit) => visit.documentId))) {
      const memberStats = ctx.statsByDocumentId[documentId];
      if (memberStats !== undefined) {
        pageCount = Math.max(pageCount, memberStats.duration.data.length);
      }
    }
    return buildAggregatedStats({
      documentId: id,
      dataroomId: id,
      visits: dataroomVisits,
      pageCount,
    });
  }

  return null;
}

/**
 * Visitor rollup over in-range human visits: totals (`totalViews`,
 * `uniqueDocuments`, `totalDuration`, `lastActive`) are recomputed from the
 * range so tables behave exactly like the upstream visitors table, while the
 * profile fields (email, name, verified, internal) come from the seeded
 * visitor when known and degrade gracefully for unknown viewer ids.
 * Sorted by views (desc), then id — stable ordering for table rendering.
 */
export function rollupVisitorsInRange(baseVisitors: Visitor[], rangeVisits: Visit[]): Visitor[] {
  const byId = new Map(baseVisitors.map((visitor) => [visitor.id, visitor]));
  const grouped = new Map<string, Visit[]>();
  for (const visit of rangeVisits) {
    if (visit.isBot || visit.viewerId === null) continue;
    const existing = grouped.get(visit.viewerId);
    if (existing !== undefined) {
      existing.push(visit);
    } else {
      grouped.set(visit.viewerId, [visit]);
    }
  }

  const rolled: Visitor[] = [];
  for (const [viewerId, list] of grouped) {
    const base = byId.get(viewerId);
    const firstVisit = list[0];
    const activeDates = list.map((visit) => visit.viewedAt).sort();
    rolled.push({
      id: viewerId,
      email: base !== undefined ? base.email : (firstVisit.viewerEmail ?? "unknown@anonymous"),
      viewerName: base !== undefined ? base.viewerName : null,
      verified: base !== undefined ? base.verified : firstVisit.verified,
      internal: base !== undefined ? base.internal : firstVisit.internal,
      totalViews: list.length,
      uniqueDocuments: new Set(list.map((visit) => visit.documentId)).size,
      totalDuration: list.reduce((sum, visit) => sum + visit.duration, 0),
      lastActive: activeDates[activeDates.length - 1],
      createdAt: base !== undefined ? base.createdAt : activeDates[0],
    });
  }
  return rolled.sort((a, b) => b.totalViews - a.totalViews || a.id.localeCompare(b.id));
}

/** Headline counters for a visit subset: views exclude bots. */
export function computeRangeTotals(rangeVisits: Visit[]): RangeTotals {
  const humanVisits = rangeVisits.filter((visit) => !visit.isBot);
  return {
    totalViews: humanVisits.length,
    totalVisitors: new Set(humanVisits.map((visit) => visit.viewerId).filter((id) => id !== null))
      .size,
  };
}

/** Top documents by in-range views (bots excluded), limited to `limit`. */
export function rankTopDocuments(rangeVisits: Visit[], limit: number): TopDocumentRow[] {
  const grouped = new Map<string, Visit[]>();
  for (const visit of rangeVisits) {
    const existing = grouped.get(visit.documentId);
    if (existing !== undefined) {
      existing.push(visit);
    } else {
      grouped.set(visit.documentId, [visit]);
    }
  }

  return [...grouped.entries()]
    .map(([documentId, list]) => {
      const humanVisits = list.filter((visit) => !visit.isBot);
      return {
        documentId,
        views: humanVisits.length,
        visitors: new Set(humanVisits.map((visit) => visit.viewerId).filter((id) => id !== null))
          .size,
        totalDuration: list.reduce((sum, visit) => sum + visit.duration, 0),
        lastViewedAt: list.map((visit) => visit.viewedAt).sort().at(-1) ?? null,
      };
    })
    .sort((a, b) => b.views - a.views || a.documentId.localeCompare(b.documentId))
    .slice(0, Math.max(0, limit));
}

/** UTC bucket key for a timestamp at the requested granularity. */
function granularityBucketKey(iso: ISODateString, granularity: AnalyticsGranularity): ISODateString {
  if (granularity === "day") return iso.slice(0, 10);
  if (granularity === "month") return iso.slice(0, 7);
  // Week: roll back to Monday 00:00 UTC (ISO week start).
  const date = new Date(iso);
  const utcMidnight = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const daysSinceMonday = (date.getUTCDay() + 6) % 7;
  return new Date(utcMidnight - daysSinceMonday * 86_400_000).toISOString().slice(0, 10);
}

/** `{ date, views }` time-series per granularity — upstream chart input. */
export function bucketViewsByGranularity(
  rangeVisits: Visit[],
  granularity: AnalyticsGranularity,
): GranularityPoint[] {
  const buckets = new Map<ISODateString, number>();
  for (const visit of rangeVisits) {
    if (visit.isBot) continue;
    const key = granularityBucketKey(visit.viewedAt, granularity);
    buckets.set(key, (buckets.get(key) ?? 0) + 1);
  }
  return [...buckets.entries()]
    .map(([date, views]) => ({ date, views }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/* ------------------------------------------------------------------ */
/* CSV export                                                          */
/* ------------------------------------------------------------------ */

const VISITS_CSV_HEADER =
  "viewedAt,viewerEmail,documentId,dataroomId,linkId,country,city,device,browser,os,referrer,durationSeconds,completionRate,isBot";

function escapeCsvField(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** Mock CSV export — the string the upstream export-visits job would emit. */
export function buildVisitsCsv(visits: Visit[]): string {
  const rows = visits.map((visit) =>
    [
      visit.viewedAt,
      visit.viewerEmail ?? "",
      visit.documentId,
      visit.dataroomId ?? "",
      visit.linkId,
      visit.country,
      visit.city,
      visit.device,
      visit.browser,
      visit.os,
      visit.referrer,
      String(visit.duration),
      visit.completionRate.toFixed(4),
      visit.isBot ? "true" : "false",
    ]
      .map(escapeCsvField)
      .join(","),
  );
  return [VISITS_CSV_HEADER, ...rows].join("\n");
}

/* ------------------------------------------------------------------ */
/* Store                                                               */
/* ------------------------------------------------------------------ */

export interface MockAnalyticsStoreState {
  visits: Visit[];
  visitors: Visitor[];
  /** Full-history per-document stats (seeded, kept fresh by `trackVisit`). */
  statsByDocumentId: Record<string, AggregatedStats>;
  dateRange: AnalyticsDateRange;
  granularity: AnalyticsGranularity;
  /** True while one of the async actions below is in flight. */
  loading: boolean;
  /** Visitor-directory groups (PAGE-1501) — store-local mock rows. */
  visitorGroups: VisitorGroupRecord[];
  /** True while a visitor-group mutation is in flight. */
  visitorGroupsLoading: boolean;
  setDateRange(range: AnalyticsDateRange): Promise<void>;
  setGranularity(granularity: AnalyticsGranularity): Promise<void>;
  trackVisit(input: TrackVisitInput): Promise<Visit>;
  exportVisits(): Promise<string>;
  createVisitorGroup(input: CreateVisitorGroupInput): Promise<VisitorGroupRecord>;
  updateVisitorGroup(
    groupId: string,
    input: UpdateVisitorGroupInput,
  ): Promise<VisitorGroupRecord | null>;
  deleteVisitorGroup(groupId: string): Promise<boolean>;
}

/** Store-local group rows (the upstream rows lived server-side; copy-on-boot). */
const INITIAL_VISITOR_GROUPS: VisitorGroupRecord[] = [
  {
    id: "vgrp_0001",
    name: "Series B Investors",
    emails: ["sarah.lin@northwind.vc", "investor@meridian.fund", "@vc-portfolio.com"],
    createdAt: SEED_BASE_DATE,
    updatedAt: SEED_BASE_DATE,
    _count: { links: 0 },
  },
  {
    id: "vgrp_0002",
    name: "Acme Enterprise Contacts",
    emails: ["procurement@acme.com", "@acme.com"],
    createdAt: SEED_BASE_DATE,
    updatedAt: SEED_BASE_DATE,
    _count: { links: 0 },
  },
  {
    id: "vgrp_0003",
    name: "Compliance Auditors",
    emails: ["audit@kpmg.com", "@deloitte.com"],
    createdAt: SEED_BASE_DATE,
    updatedAt: SEED_BASE_DATE,
    _count: { links: 0 },
  },
];

let groupSequence = INITIAL_VISITOR_GROUPS.length;

export const useMockAnalyticsStore = create<MockAnalyticsStoreState>()((set, get) => ({
  visits: SEED_VISITS,
  visitors: SEED_VISITORS,
  statsByDocumentId: SEED_STATS,
  dateRange: DEFAULT_ANALYTICS_RANGE,
  granularity: "day",
  loading: false,
  visitorGroups: INITIAL_VISITOR_GROUPS.map((group) => ({ ...group, emails: [...group.emails], _count: { ...group._count } })),
  visitorGroupsLoading: false,
  createVisitorGroup: async (input) => {
    set({ visitorGroupsLoading: true });
    const created = await simulateAsync((): VisitorGroupRecord => {
      groupSequence += 1;
      const now = new Date().toISOString();
      const links = useDocumentsStore.getState().links;
      return {
        id: `vgrp_${groupSequence.toString(36).padStart(4, "0")}`,
        name: input.name,
        emails: [...input.emails],
        createdAt: now,
        updatedAt: now,
        _count: { links: countGroupLinks(input.emails, links) },
      };
    });
    set((state) => ({ visitorGroups: [created, ...state.visitorGroups], visitorGroupsLoading: false }));
    return created;
  },

  updateVisitorGroup: async (groupId, input) => {
    set({ visitorGroupsLoading: true });
    const updated = await simulateAsync((): VisitorGroupRecord | null => {
      const existing = get().visitorGroups.find((group) => group.id === groupId);
      if (!existing) return null;
      const links = useDocumentsStore.getState().links;
      const emails = input.emails ? [...input.emails] : existing.emails;
      return {
        ...existing,
        name: input.name ?? existing.name,
        emails,
        updatedAt: new Date().toISOString(),
        _count: { links: countGroupLinks(emails, links) },
      };
    });
    if (updated) {
      set((state) => ({
        visitorGroups: state.visitorGroups.map((group) =>
          group.id === updated.id ? updated : group,
        ),
        visitorGroupsLoading: false,
      }));
    } else {
      set({ visitorGroupsLoading: false });
    }
    return updated;
  },

  deleteVisitorGroup: async (groupId) => {
    set({ visitorGroupsLoading: true });
    await simulateAsync(true);
    const exists = get().visitorGroups.some((group) => group.id === groupId);
    if (exists) {
      set((state) => ({
        visitorGroups: state.visitorGroups.filter((group) => group.id !== groupId),
        visitorGroupsLoading: false,
      }));
    } else {
      set({ visitorGroupsLoading: false });
    }
    return exists;
  },

  setDateRange: async (range) => {
    set({ loading: true });
    const committed = await simulateAsync(range);
    set({ dateRange: committed, loading: false });
  },

  setGranularity: async (granularity) => {
    set({ loading: true });
    const committed = await simulateAsync(granularity);
    set({ granularity: committed, loading: false });
  },

  trackVisit: async (input) => {
    set({ loading: true });
    const visit = await simulateAsync(() => createRuntimeVisit(input));
    set((state) => {
      const visits = [...state.visits, visit];

      // Keep the full-history stats map fresh for the touched document.
      const existingStats = state.statsByDocumentId[visit.documentId];
      const documentVisits = visits.filter((candidate) => candidate.documentId === visit.documentId);
      const statsByDocumentId: Record<string, AggregatedStats> = {
        ...state.statsByDocumentId,
        [visit.documentId]: buildAggregatedStats({
          documentId: visit.documentId,
          dataroomId: existingStats !== undefined ? existingStats.dataroomId : visit.dataroomId,
          visits: documentVisits,
          pageCount:
            existingStats !== undefined ? Math.max(1, existingStats.duration.data.length) : 1,
        }),
      };

      // Reconcile the known visitor's full-history totals (seed semantics).
      const visitors =
        visit.viewerId === null
          ? state.visitors
          : state.visitors.map((visitor) => {
              if (visitor.id !== visit.viewerId) return visitor;
              const mine = visits.filter((candidate) => candidate.viewerId === visitor.id);
              return {
                ...visitor,
                totalViews: mine.length,
                uniqueDocuments: new Set(mine.map((candidate) => candidate.documentId)).size,
                totalDuration: mine.reduce((sum, candidate) => sum + candidate.duration, 0),
                lastActive: visit.viewedAt,
              };
            });

      return { visits, visitors, statsByDocumentId, loading: false };
    });
    return visit;
  },

  exportVisits: async () => {
    set({ loading: true });
    const { visits, dateRange } = get();
    const csv = await simulateAsync(() => buildVisitsCsv(filterVisitsByRange(visits, dateRange)));
    set({ loading: false });
    return csv;
  },
}));

/* ------------------------------------------------------------------ */
/* Selectors — pure reads of the current snapshot, recomputed per      */
/* range on every call (no caching, no mutation)                       */
/* ------------------------------------------------------------------ */

/** All in-range visits; `range` defaults to the active store range. */
export function getVisitsFiltered(range?: Partial<AnalyticsDateRange>): Visit[] {
  const state = useMockAnalyticsStore.getState();
  return filterVisitsByRange(state.visits, normalizeRange(range, state.dateRange));
}

/** Aggregated stats for a document id or a dataroom id (null when unknown). */
export function getStatsForDocument(id: string): AggregatedStats | null {
  const state = useMockAnalyticsStore.getState();
  return resolveStatsForId(id, state);
}

/** Top documents ranked by views in the active range. */
export function getTopDocuments(limit: number): TopDocumentRow[] {
  const state = useMockAnalyticsStore.getState();
  return rankTopDocuments(filterVisitsByRange(state.visits, state.dateRange), limit);
}

/** One visitor's rollup + their in-range visits (null when no in-range hits). */
export function getVisitorProfile(visitorId: string): VisitorProfile | null {
  const state = useMockAnalyticsStore.getState();
  const rangeVisits = filterVisitsByRange(state.visits, state.dateRange);
  const visitor = rollupVisitorsInRange(state.visitors, rangeVisits).find(
    (candidate) => candidate.id === visitorId,
  );
  if (visitor === undefined) return null;
  return { visitor, visits: rangeVisits.filter((visit) => visit.viewerId === visitorId) };
}

/** Country rollup over the active range (views exclude bots). */
export function getCountryBreakdown(): StatsBucket[] {
  const state = useMockAnalyticsStore.getState();
  return rollupBuckets(filterVisitsByRange(state.visits, state.dateRange), (visit) => visit.country);
}

/** Device rollup over the active range (views exclude bots). */
export function getDeviceBreakdown(): StatsBucket[] {
  const state = useMockAnalyticsStore.getState();
  return rollupBuckets(filterVisitsByRange(state.visits, state.dateRange), (visit) => visit.device);
}

/** Total (non-bot) views in the active range. */
export function getTotalViewsInRange(): number {
  const state = useMockAnalyticsStore.getState();
  return computeRangeTotals(filterVisitsByRange(state.visits, state.dateRange)).totalViews;
}

/** Distinct visitors in the active range. */
export function getTotalVisitorsInRange(): number {
  const state = useMockAnalyticsStore.getState();
  return computeRangeTotals(filterVisitsByRange(state.visits, state.dateRange)).totalVisitors;
}

/** Views time-series at the active granularity (`granularity` to override). */
export function getViewsTimeSeries(granularity?: AnalyticsGranularity): GranularityPoint[] {
  const state = useMockAnalyticsStore.getState();
  return bucketViewsByGranularity(
    filterVisitsByRange(state.visits, state.dateRange),
    granularity ?? state.granularity,
  );
}

/* ------------------------------------------------------------------ */
/* Visitor groups + visitor directory (PAGE-1501 / ZIP-4304)           */
/* ------------------------------------------------------------------ */

/**
 * Visitor-directory group (upstream `VisitorGroupWithCount`, pin `ed19717`):
 * a named list of email addresses and `@domain` entries applied to link
 * allow lists. The mock layer keeps the rows store-local (no seed constant —
 * copy-on-boot), and `links` counts are re-derived from the documents store
 * on every write/read.
 */
export interface VisitorGroupRecord {
  id: string;
  name: string;
  emails: string[];
  createdAt: ISODateString;
  updatedAt: ISODateString;
  _count: { links: number };
}

export interface CreateVisitorGroupInput {
  name: string;
  emails: string[];
}

export interface UpdateVisitorGroupInput {
  name?: string;
  emails?: string[];
}

/** Directory row shape consumed by `ContactsTable` (upstream `ViewerWithStats`). */
export interface VisitorDirectoryRow {
  id: string | null;
  email: string;
  viewerName: string | null;
  verified: boolean;
  internal: boolean;
  isDomain: boolean;
  agreement: { name: string; signed: boolean } | null;
  status: VisitorStatus;
  createdAt: ISODateString | null;
  updatedAt: ISODateString | null;
  totalVisits: number;
  lastViewed: ISODateString | null;
  invitedAt: ISODateString | null;
  invitationStatus: string | null;
  accessSources: VisitorAccessSource[];
}

export interface VisitorDirectoryPagination {
  currentPage: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface VisitorDirectoryParams {
  visitors: Visitor[];
  visits: Visit[];
  links: DocumentLink[];
  visitorGroups: VisitorGroupRecord[];
  searchQuery?: string;
  status?: string;
  sortBy?: string;
  sortOrder?: string;
  currentPage: number;
  pageSize: number;
}

export interface VisitorDirectoryResult {
  rows: VisitorDirectoryRow[];
  anonymous: { visits: number; lastViewed: ISODateString | null };
  pagination: VisitorDirectoryPagination;
}

/** One applied link of a visitor group (upstream `VisitorGroupLink`). */
export interface VisitorGroupLinkRow {
  id: string;
  linkId: string;
  linkName: string | null;
  linkType: "DOCUMENT_LINK" | "DATAROOM_LINK";
  documentId: string | null;
  documentName: string | null;
  dataroomId: string | null;
  dataroomName: string | null;
}

export interface VisitorGroupDetail {
  group: VisitorGroupRecord;
  emails: string[];
  linkCount: number;
  links: VisitorGroupLinkRow[];
}

/**
 * Domain normalization for allow/deny matching: `@example.org` and
 * `example.org` both normalize to `example.org`; email entries stay intact.
 */function normalizeMember(member: string): { kind: "email" | "domain"; value: string } {
  const trimmed = member.trim();
  if (trimmed.startsWith("@")) {
    return { kind: "domain", value: trimmed.slice(1).toLowerCase() };
  }
  if (trimmed.includes("@")) {
    return { kind: "email", value: trimmed.toLowerCase() };
  }
  return { kind: "domain", value: trimmed.toLowerCase() };
}

/** Links whose allow list mentions any of the group's members. */
export function countGroupLinks(members: string[], links: DocumentLink[]): number {
  const normalized = members.map(normalizeMember);
  return links.filter((link) =>
    normalized.some((member) =>
      link.allowList.some((entry) => {
        const candidate = normalizeMember(entry);
        return (
          candidate.value === member.value ||
          (member.kind === "domain" && candidate.kind === "email" && candidate.value.endsWith(`@${member.value}`))
        );
      }),
    ),
  ).length;
}

/** Email/domain → access sources, joined from link allow/deny lists + groups. */
function buildSourceMaps(
  links: DocumentLink[],
  visitorGroups: VisitorGroupRecord[],
): {
  emailSources: Map<string, VisitorAccessSource[]>;
  domainSources: Map<string, VisitorAccessSource[]>;
  deniedEmails: Map<string, VisitorAccessSource[]>;
  deniedDomains: Map<string, VisitorAccessSource[]>;
} {
  const emailSources = new Map<string, VisitorAccessSource[]>();
  const domainSources = new Map<string, VisitorAccessSource[]>();
  const deniedEmails = new Map<string, VisitorAccessSource[]>();
  const deniedDomains = new Map<string, VisitorAccessSource[]>();

  const push = (
    map: Map<string, VisitorAccessSource[]>,
    key: string,
    source: VisitorAccessSource,
  ) => {
    const existing = map.get(key);
    if (existing) {
      existing.push(source);
    } else {
      map.set(key, [source]);
    }
  };

  for (const link of links) {
    const name = link.name || "Untitled link";
    for (const entry of link.allowList) {
      const member = normalizeMember(entry);
      const source: VisitorAccessSource = { type: "ALLOW_LIST", name, id: link.id };
      if (member.kind === "email") {
        push(emailSources, member.value, source);
      } else {
        push(domainSources, member.value, source);
      }
    }
    for (const entry of link.denyList) {
      const member = normalizeMember(entry);
      const source: VisitorAccessSource = { type: "DENY_LIST", name, id: link.id };
      if (member.kind === "email") {
        push(deniedEmails, member.value, source);
      } else {
        push(deniedDomains, member.value, source);
      }
    }
  }

  for (const group of visitorGroups) {
    for (const member of group.emails) {
      const normalized = normalizeMember(member);
      const source: VisitorAccessSource = { type: "VISITOR_GROUP", name: group.name, id: group.id };
      if (normalized.kind === "email") {
        push(emailSources, normalized.value, source);
      } else {
        push(domainSources, normalized.value, source);
      }
    }
  }

  return { emailSources, domainSources, deniedEmails, deniedDomains };
}

/** Sorts directory rows (`lastViewed` / `totalVisits`) with an email tiebreak. */
function sortDirectoryRows(
  rows: VisitorDirectoryRow[],
  sortBy: string,
  sortOrder: string,
): VisitorDirectoryRow[] {
  const direction = sortOrder === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    let delta = 0;
    if (sortBy === "totalVisits") {
      delta = a.totalVisits - b.totalVisits;
    } else {
      const aMs = a.lastViewed ? new Date(a.lastViewed).getTime() : 0;
      const bMs = b.lastViewed ? new Date(b.lastViewed).getTime() : 0;
      delta = aMs - bMs;
    }
    if (delta !== 0) return delta * direction;
    return a.email.localeCompare(b.email);
  });
}

/**
 * Visitor-directory kernel (upstream `GET /teams/:teamId/viewers`): joins the
 * visitor rollup with the visit stream, link allow/deny lists and the
 * visitor-group memberships into status-labelled rows, then applies the
 * search / status filter, sort and manual pagination.
 */
export function buildVisitorDirectory(params: VisitorDirectoryParams): VisitorDirectoryResult {
  const {
    visitors,
    visits,
    links,
    visitorGroups,
    searchQuery,
    status,
    sortBy = "lastViewed",
    sortOrder = "desc",
    currentPage,
    pageSize,
  } = params;

  const { emailSources, domainSources, deniedEmails, deniedDomains } = buildSourceMaps(
    links,
    visitorGroups,
  );

  const linkNameById = new Map(links.map((link) => [link.id, link.name || "Untitled link"]));

  // Visit stream rollup: totals + last view + the links each contact used.
  const visitTotals = new Map<
    string,
    { totalVisits: number; lastViewed: ISODateString | null; visitedLinks: Set<string> }
  >();
  for (const visit of visits) {
    if (visit.viewerEmail === null) continue;
    const key = visit.viewerEmail.toLowerCase();
    const existing = visitTotals.get(key) ?? {
      totalVisits: 0,
      lastViewed: null,
      visitedLinks: new Set<string>(),
    };
    existing.totalVisits += 1;
    if (existing.lastViewed === null || visit.viewedAt > existing.lastViewed) {
      existing.lastViewed = visit.viewedAt;
    }
    existing.visitedLinks.add(linkNameById.get(visit.linkId) || "Untitled link");
    visitTotals.set(key, existing);
  }

  const rows: VisitorDirectoryRow[] = [];

  // Known visitors (the seeded directory).
  for (const visitor of visitors) {
    const emailKey = visitor.email.toLowerCase();
    const domainKey = emailKey.split("@")[1] ?? "";
    const denied = [
      ...(deniedEmails.get(emailKey) ?? []),
      ...(deniedDomains.get(domainKey) ?? []),
    ];
    const allowed = [
      ...(emailSources.get(emailKey) ?? []),
      ...(domainSources.get(domainKey) ?? []),
    ];
    const activity = visitTotals.get(emailKey);
    const totalVisits = activity?.totalVisits ?? visitor.totalViews;
    const lastViewed = activity?.lastViewed ?? visitor.lastActive;

    let rowStatus: VisitorStatus;
    let accessSources: VisitorAccessSource[];
    if (denied.length > 0) {
      rowStatus = "BLOCKED";
      accessSources = denied;
    } else if (totalVisits > 0) {
      rowStatus = "VISITED";
      accessSources = allowed;
    } else if (allowed.length > 0) {
      rowStatus = "ALLOWED";
      accessSources = allowed;
    } else {
      rowStatus = "NONE";
      accessSources = [];
    }

    rows.push({
      id: visitor.id,
      email: visitor.email,
      viewerName: visitor.viewerName,
      verified: visitor.verified,
      internal: visitor.internal,
      isDomain: false,
      agreement: null,
      status: rowStatus,
      createdAt: visitor.createdAt,
      updatedAt: lastViewed,
      totalVisits,
      lastViewed,
      invitedAt: null,
      invitationStatus: null,
      accessSources,
    });
  }

  // Group members without a visitor profile (allow-list style rows, no id).
  const knownEmails = new Set(rows.map((row) => row.email.toLowerCase()));
  for (const group of visitorGroups) {
    for (const member of group.emails) {
      const normalized = normalizeMember(member);
      if (normalized.kind === "email") {
        if (knownEmails.has(normalized.value)) continue;
        knownEmails.add(normalized.value);
        const denied = deniedEmails.get(normalized.value) ?? [];
        const allowed = [
          ...(emailSources.get(normalized.value) ?? []),
          ...(domainSources.get(normalized.value.split("@")[1] ?? "") ?? []),
        ];
        const memberSources = allowed.length > 0 ? allowed : [
          { type: "VISITOR_GROUP", name: group.name, id: group.id } as VisitorAccessSource,
        ];
        rows.push({
          id: null,
          email: normalized.value,
          viewerName: null,
          verified: false,
          internal: false,
          isDomain: false,
          agreement: null,
          status: denied.length > 0 ? "BLOCKED" : "ALLOWED",
          createdAt: group.createdAt,
          updatedAt: null,
          totalVisits: 0,
          lastViewed: null,
          invitedAt: null,
          invitationStatus: null,
          accessSources: denied.length > 0 ? denied : memberSources,
        });
      } else {
        const domainKey = normalized.value;
        if (knownEmails.has(domainKey)) continue;
        knownEmails.add(domainKey);
        const denied = deniedDomains.get(domainKey) ?? [];
        const allowed = domainSources.get(domainKey) ?? [];
        rows.push({
          id: null,
          email: domainKey,
          viewerName: `@${domainKey}`,
          verified: false,
          internal: false,
          isDomain: true,
          agreement: null,
          status: denied.length > 0 ? "BLOCKED" : "ALLOWED",
          createdAt: group.createdAt,
          updatedAt: null,
          totalVisits: 0,
          lastViewed: null,
          invitedAt: null,
          invitationStatus: null,
          accessSources: denied.length > 0 ? denied : allowed.length > 0 ? allowed : [],
        });
      }
    }
  }

  // Status filter (upstream filter values → badge statuses).
  const statusFilterMap: Record<string, VisitorStatus> = {
    visited: "VISITED",
    invited: "INVITED",
    allowed: "ALLOWED",
    assigned: "ASSIGNED",
    blocked: "BLOCKED",
    none: "NONE",
  };
  const statusFilter = status && status !== "all" ? statusFilterMap[status] : undefined;

  const query = searchQuery?.trim().toLowerCase() ?? "";
  const filtered = rows.filter((row) => {
    if (statusFilter !== undefined && row.status !== statusFilter) return false;
    if (query.length === 0) return true;
    return (
      row.email.toLowerCase().includes(query) ||
      (row.viewerName ?? "").toLowerCase().includes(query)
    );
  });

  const sorted = sortDirectoryRows(filtered, sortBy, sortOrder);

  const totalItems = sorted.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const start = (safePage - 1) * pageSize;
  const pageRows = sorted.slice(start, start + pageSize);

  const anonymousVisits = visits.filter((visit) => visit.viewerId === null);
  const anonymousLastViewed = anonymousVisits.reduce<ISODateString | null>((latest, visit) => {
    if (latest === null || visit.viewedAt > latest) return visit.viewedAt;
    return latest;
  }, null);

  return {
    rows: pageRows,
    anonymous: { visits: anonymousVisits.length, lastViewed: anonymousLastViewed },
    pagination: {
      currentPage: safePage,
      pageSize,
      totalItems,
      totalPages,
      hasNext: safePage < totalPages,
      hasPrev: safePage > 1,
    },
  };
}

/** Group detail kernel: members + the applied links with entity names joined. */
export function buildVisitorGroupDetail(
  group: VisitorGroupRecord,
  links: DocumentLink[],
  documents: Array<{ id: string; name: string }>,
  datarooms: Array<{ id: string; name: string }>,
): VisitorGroupDetail {
  const members = [...group.emails].sort((a, b) => a.localeCompare(b));
  const documentNameById = new Map(documents.map((doc) => [doc.id, doc.name]));
  const dataroomNameById = new Map(datarooms.map((room) => [room.id, room.name]));

  const appliedLinks: VisitorGroupLinkRow[] = [];
  for (const link of links) {
    const applies = group.emails.some((member) => {
      const normalized = normalizeMember(member);
      return link.allowList.some((entry) => {
        const candidate = normalizeMember(entry);
        return (
          candidate.value === normalized.value ||
          (normalized.kind === "domain" &&
            candidate.kind === "email" &&
            candidate.value.endsWith(`@${normalized.value}`))
        );
      });
    });
    if (!applies) continue;
    appliedLinks.push({
      id: `${group.id}-${link.id}`,
      linkId: link.id,
      linkName: link.name,
      linkType: link.linkType,
      documentId: link.documentId,
      documentName: link.documentId ? documentNameById.get(link.documentId) ?? null : null,
      dataroomId: link.dataroomId,
      dataroomName: link.dataroomId ? dataroomNameById.get(link.dataroomId) ?? null : null,
    });
  }

  return {
    group: { ...group, _count: { links: appliedLinks.length } },
    emails: members,
    linkCount: appliedLinks.length,
    links: appliedLinks,
  };
}

/** Visitor groups snapshot (seed order — newest first on create). */
export function getVisitorGroups(): VisitorGroupRecord[] {
  return useMockAnalyticsStore.getState().visitorGroups;
}

/** Single visitor group, `undefined` when unknown. */
export function getVisitorGroup(groupId: string): VisitorGroupRecord | undefined {
  return useMockAnalyticsStore.getState().visitorGroups.find((group) => group.id === groupId);
}

/* -------------------------------------------------------------------------- */
/* Visitor detail (PAGE-1502 — upstream use-viewer + GET /viewers/:id)         */
/* -------------------------------------------------------------------------- */

/** Per-document view rollup row of a visitor's detail page (upstream `views[]`). */
export interface VisitorDetailViewRow {
  documentId: string;
  document: { id: string; name: string | null; type: string | null };
  lastViewed: ISODateString;
  /** Summed visit durations in seconds (mock kernel unit). */
  totalDuration: number;
  viewCount: number;
}

/** Access record of a visitor (upstream `VisitorRecord` — badge/card input). */
export interface VisitorAccessRecord {
  status: VisitorStatus;
  invitedAt: ISODateString | null;
  invitationStatus: string | null;
  agreement: { name: string; signed: boolean } | null;
  accessSources: VisitorAccessSource[];
}

/** Identity + access + the paginated/sorted view rollup (upstream `ViewerWithViews`). */
export interface VisitorDetailViewer {
  id: string;
  email: string;
  createdAt: ISODateString;
  updatedAt: ISODateString;
  access: VisitorAccessRecord | null;
  views: VisitorDetailViewRow[];
  pagination?: VisitorDirectoryPagination;
  sorting?: { sortBy: string; sortOrder: string };
}

export interface VisitorDetailResult {
  /** Null when the visitor id is unknown (the upstream 404 branch). */
  viewer: VisitorDetailViewer | null;
}

export interface VisitorDetailParams {
  visitorId: string;
  visitors: Visitor[];
  visits: Visit[];
  documents: Array<{ id: string; name: string; type: string }>;
  links: DocumentLink[];
  visitorGroups: VisitorGroupRecord[];
  currentPage: number;
  pageSize: number;
  sortBy: string;
  sortOrder: string;
}

/**
 * Visitor-detail kernel (upstream `GET /teams/:teamId/viewers/:id`): the
 * visitor's identity, its access record (projected through the directory
 * kernel so the BLOCKED > VISITED > ALLOWED > NONE status semantics stay
 * single-sourced) and the per-document view rollup with the table's sort
 * and manual pagination applied.
 */
export function buildVisitorDetail(params: VisitorDetailParams): VisitorDetailResult {
  const {
    visitorId,
    visitors,
    visits,
    documents,
    links,
    visitorGroups,
    currentPage,
    pageSize,
    sortBy,
    sortOrder,
  } = params;

  const visitor = visitors.find((candidate) => candidate.id === visitorId);
  if (visitor === undefined) {
    return { viewer: null };
  }

  // Access record: the directory kernel derives the exact same status row for
  // a single-visitor projection (per-email status inputs — visits rollup,
  // link allow/deny lists, group memberships — are independent of other rows).
  const accessRow =
    buildVisitorDirectory({
      visitors: [visitor],
      visits,
      links,
      visitorGroups,
      currentPage: 1,
      pageSize: 1,
    }).rows.find((row) => row.id === visitorId) ?? null;

  // Detail sources carry the dataroom id of their link so the access card can
  // offer in-place editing (the upstream endpoint joins `dataroomId` the same way).
  const linkById = new Map(links.map((link) => [link.id, link]));

  // Per-document view rollup over the visitor's visit stream.
  const documentById = new Map(documents.map((doc) => [doc.id, doc]));
  const emailKey = visitor.email.toLowerCase();
  const rollup = new Map<
    string,
    { viewCount: number; lastViewed: ISODateString; totalDuration: number }
  >();
  for (const visit of visits) {
    if ((visit.viewerEmail ?? "").toLowerCase() !== emailKey) continue;
    const existing = rollup.get(visit.documentId);
    if (existing) {
      existing.viewCount += 1;
      existing.totalDuration += visit.duration;
      if (visit.viewedAt > existing.lastViewed) existing.lastViewed = visit.viewedAt;
    } else {
      rollup.set(visit.documentId, {
        viewCount: 1,
        lastViewed: visit.viewedAt,
        totalDuration: visit.duration,
      });
    }
  }

  const direction = sortOrder === "asc" ? 1 : -1;
  const views: VisitorDetailViewRow[] = [...rollup.entries()]
    .map(([documentId, agg]) => {
      const document = documentById.get(documentId);
      return {
        documentId,
        document: {
          id: documentId,
          name: document?.name ?? null,
          type: document?.type ?? null,
        },
        lastViewed: agg.lastViewed,
        totalDuration: agg.totalDuration,
        viewCount: agg.viewCount,
      } satisfies VisitorDetailViewRow;
    })
    .sort((a, b) => {
      let delta = 0;
      if (sortBy === "totalDuration") {
        delta = a.totalDuration - b.totalDuration;
      } else if (sortBy === "viewCount") {
        delta = a.viewCount - b.viewCount;
      } else {
        delta = new Date(a.lastViewed).getTime() - new Date(b.lastViewed).getTime();
      }
      if (delta !== 0) return delta * direction;
      return a.documentId.localeCompare(b.documentId);
    });

  const totalItems = views.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const start = (safePage - 1) * pageSize;

  return {
    viewer: {
      id: visitor.id,
      email: visitor.email,
      createdAt: visitor.createdAt,
      updatedAt: accessRow?.updatedAt ?? visitor.lastActive,
      access: accessRow
        ? {
            status: accessRow.status,
            invitedAt: accessRow.invitedAt,
            invitationStatus: accessRow.invitationStatus,
            agreement: accessRow.agreement,
            accessSources: accessRow.accessSources.map((source) => {
              const link =
                typeof source.id === "string" ? linkById.get(source.id) : undefined;
              return link ? { ...source, dataroomId: link.dataroomId } : source;
            }),
          }
        : null,
      views: views.slice(start, start + pageSize),
      pagination: {
        currentPage: safePage,
        pageSize,
        totalItems,
        totalPages,
        hasNext: safePage < totalPages,
        hasPrev: safePage > 1,
      },
      sorting: { sortBy, sortOrder },
    },
  };
}

/**
 * Per-document mean visit duration (seconds) for one visitor — the severed
 * `withDuration=true` companion fetch of the upstream viewer endpoint, which
 * overrides the raw `totalDuration` rollup in the detail table.
 */
export function buildVisitorDurations(
  visitorEmail: string,
  visits: Visit[],
): Record<string, number> {
  const emailKey = visitorEmail.toLowerCase();
  const totals = new Map<string, { sum: number; count: number }>();
  for (const visit of visits) {
    if ((visit.viewerEmail ?? "").toLowerCase() !== emailKey) continue;
    const existing = totals.get(visit.documentId) ?? { sum: 0, count: 0 };
    existing.sum += visit.duration;
    existing.count += 1;
    totals.set(visit.documentId, existing);
  }
  const durations: Record<string, number> = {};
  for (const [documentId, agg] of totals) {
    durations[documentId] = agg.count > 0 ? agg.sum / agg.count : 0;
  }
  return durations;
}

/* ------------------------------------------------------------------ */
/* Dataroom visitors (PAGE-1001.2 / PAGE-1006.1 — ZIP-4221)            */
/* ------------------------------------------------------------------ */

/** One visit row inside a dataroom visitor's expanded history. */
export interface DataroomVisitRow {
  id: string;
  documentId: string | null;
  documentName: string | null;
  viewedAt: ISODateString;
  /** Seconds (kernel basis; components convert for display). */
  duration: number;
  device: string;
  browser: string;
  os: string;
  country: string;
  isBot: boolean;
}

/** Dataroom-scoped visitor rollup row (upstream `GET /datarooms/:id/visitors`). */
export interface DataroomVisitorRow {
  visitorId: string | null;
  email: string;
  viewerName: string | null;
  verified: boolean;
  totalViews: number;
  /** Seconds across the dataroom's visits. */
  totalDuration: number;
  lastViewed: ISODateString | null;
  firstViewed: ISODateString | null;
  visits: DataroomVisitRow[];
}

export interface DataroomVisitorsParams {
  dataroomId: string;
  visits: Visit[];
  visitors: Visitor[];
  documentNames: Record<string, string>;
  searchQuery?: string;
  sortBy?: string;
  sortOrder?: string;
  currentPage: number;
  pageSize: number;
}

export interface DataroomVisitorsResult {
  rows: DataroomVisitorRow[];
  /** Total human dataroom views (the stats-card Views denomination). */
  totalViews: number;
  pagination: VisitorDirectoryPagination;
}

/**
 * Dataroom-scoped visitor rollup (upstream dataroom visitors endpoint):
 * groups the dataroom's visit stream by visitor email, joins the visitor
 * identity rows, and applies the search filter, tri-state sort and manual
 * pagination. Bots roll into their email bucket but keep `verified: false`.
 */
export function buildDataroomVisitors(params: DataroomVisitorsParams): DataroomVisitorsResult {
  const {
    dataroomId,
    visits,
    visitors,
    documentNames,
    searchQuery,
    sortBy = "lastViewed",
    sortOrder = "desc",
    currentPage,
    pageSize,
  } = params;

  const visitorByEmail = new Map(
    visitors.map((visitor) => [visitor.email.toLowerCase(), visitor]),
  );

  interface Bucket {
    visitorId: string | null;
    email: string;
    viewerName: string | null;
    verified: boolean;
    totalViews: number;
    totalDuration: number;
    lastViewed: ISODateString | null;
    firstViewed: ISODateString | null;
    visits: DataroomVisitRow[];
  }
  const buckets = new Map<string, Bucket>();
  let totalViews = 0;

  for (const visit of visits) {
    if (visit.dataroomId !== dataroomId) continue;
    if (!visit.isBot) totalViews += 1;
    const key = (visit.viewerEmail ?? "(anonymous)").toLowerCase();
    const existing = buckets.get(key) ?? {
      visitorId: visit.viewerId,
      email: visit.viewerEmail ?? "(anonymous)",
      viewerName:
        visitorByEmail.get(key)?.viewerName ?? (visit.viewerEmail ? null : "Anonymous visitor"),
      verified: visit.verified,
      totalViews: 0,
      totalDuration: 0,
      lastViewed: null,
      firstViewed: null,
      visits: [],
    };
    existing.visitorId = existing.visitorId ?? visit.viewerId;
    existing.totalViews += 1;
    existing.totalDuration += visit.duration;
    if (existing.lastViewed === null || visit.viewedAt > existing.lastViewed) {
      existing.lastViewed = visit.viewedAt;
    }
    if (existing.firstViewed === null || visit.viewedAt < existing.firstViewed) {
      existing.firstViewed = visit.viewedAt;
    }
    existing.verified = existing.verified || visit.verified;
    existing.visits.push({
      id: visit.id,
      documentId: visit.documentId,
      documentName: documentNames[visit.documentId] ?? null,
      viewedAt: visit.viewedAt,
      duration: visit.duration,
      device: visit.device,
      browser: visit.browser,
      os: visit.os,
      country: visit.country,
      isBot: visit.isBot,
    });
    buckets.set(key, existing);
  }

  const query = (searchQuery ?? "").trim().toLowerCase();
  let rows = [...buckets.values()];
  if (query.length > 0) {
    rows = rows.filter(
      (row) =>
        row.email.toLowerCase().includes(query) ||
        (row.viewerName ?? "").toLowerCase().includes(query),
    );
  }

  const direction = sortOrder === "asc" ? 1 : -1;
  const sortKey = (row: Bucket): string | number => {
    switch (sortBy) {
      case "email":
        return row.email.toLowerCase();
      case "views":
        return row.totalViews;
      default:
        return row.lastViewed ?? "";
    }
  };
  rows.sort((a, b) => {
    const ka = sortKey(a);
    const kb = sortKey(b);
    if (ka < kb) return -direction;
    if (ka > kb) return direction;
    return 0;
  });

  const totalItems = rows.length;
  const safePageSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const start = (safePage - 1) * safePageSize;

  return {
    rows: rows.slice(start, start + safePageSize).map((bucket) => ({
      ...bucket,
      visits: [...bucket.visits].sort((a, b) => b.viewedAt.localeCompare(a.viewedAt)),
    })),
    totalViews,
    pagination: {
      currentPage: safePage,
      pageSize: safePageSize,
      totalItems,
      totalPages,
      hasNext: safePage < totalPages,
      hasPrev: safePage > 1,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Dataroom participants (PAGE-1017 — ZIP-3912)                        */
/* ------------------------------------------------------------------ */

/**
 * Structural viewer-invitation row (upstream `DataroomInvitation`): the
 * session-store keeps the dataroom-scoped slice; the kernel only needs the
 * identity + lifecycle columns.
 */
export interface ParticipantInvitationInput {
  id: string;
  email: string;
  dataroomId: string;
  /** Invitation lifecycle state (`SENT` / `ACCEPTED` / `BOUNCED` / ...). */
  status: string;
  createdAt: ISODateString;
  updatedAt: ISODateString | null;
}

/** Dataroom viewer-group projection (datarooms-store `groups`). */
export interface ParticipantGroupInput {
  id: string;
  name: string;
}

/**
 * Viewer-group access projection (datarooms-store `GroupAccessState` —
 * structural so the store slice feeds it without a type import cycle).
 */
export interface ParticipantGroupAccessInput {
  allowAll: boolean;
  domains: string[];
  members: Array<{ email: string }>;
}

/** Dataroom-scoped team-member assignment (session-store assignments map). */
export interface ParticipantAssignmentInput {
  email: string;
}

/** One participants-table row (upstream `DataroomVisitor`, pin `ed19717`). */
export interface DataroomParticipantRow {
  id: string | null;
  email: string;
  viewerName: string | null;
  verified: boolean;
  /** Agreements are outside the mock domain (documented fold — always null). */
  agreement: { name: string; signed: boolean; signedAt: ISODateString | null } | null;
  isDomain: boolean;
  status: VisitorStatus;
  invitedAt: ISODateString | null;
  invitationStatus: string | null;
  accessSources: VisitorAccessSource[];
  createdAt: ISODateString | null;
  updatedAt: ISODateString | null;
  totalVisits: number;
  /** Distinct documents viewed (the "(N docs)" suffix). */
  documentViews: number;
  /** Download events are outside the mock visit dimension (documented fold — 0). */
  downloads: number;
  lastViewed: ISODateString | null;
  internal: boolean;
  dataroomName: string;
  /** Links this person actually came through (tooltip on the VISITED chip). */
  linkNames: string[];
  hasVisitedLinks: boolean;
}

/** Email-less dataroom traffic rollup (upstream `AnonymousVisitorStats`). */
export interface DataroomAnonymousStats {
  visits: number;
  lastViewed: ISODateString | null;
}

export interface DataroomParticipantsParams {
  dataroomId: string;
  dataroomName: string;
  visits: Visit[];
  visitors: Visitor[];
  links: DocumentLink[];
  visitorGroups: VisitorGroupRecord[];
  groups: ParticipantGroupInput[];
  groupAccess: Record<string, ParticipantGroupAccessInput>;
  assignments: ParticipantAssignmentInput[];
  /** Viewer invitations (session-store `dataroomInvitations` slice). */
  invitations?: ParticipantInvitationInput[];
  searchQuery?: string;
  /** Lowercase status option (`"visited"` / `"invited"` / ...; `"all"` = off). */
  status?: string;
  sortBy?: string;
  sortOrder?: string;
  currentPage: number;
  pageSize: number;
}

export interface DataroomParticipantsResult {
  rows: DataroomParticipantRow[];
  anonymous: DataroomAnonymousStats;
  pagination: VisitorDirectoryPagination;
  /** True when the search and/or status filter is active. */
  isFiltered: boolean;
}

/** Merges access sources, dropping type+name+id duplicates. */
function dedupeSources(sources: VisitorAccessSource[]): VisitorAccessSource[] {
  const seen = new Set<string>();
  const merged: VisitorAccessSource[] = [];
  for (const source of sources) {
    const key = `${source.type}|${source.name}|${source.id ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(source);
  }
  return merged;
}

/**
 * Dataroom participants directory (upstream dataroom participants data hook,
 * pin `ed19717`): joins the dataroom's visit stream with the visitor roster,
 * link allow/deny lists, visitor-group rosters, viewer-group access columns,
 * viewer invitations and team-member assignments into status-labelled rows,
 * then applies the search / status filter, sort and manual pagination.
 * Status ladder: `BLOCKED` (deny hit) > `VISITED` (activity) > `INVITED`
 * (invitation) > `ASSIGNED` (team assignment) > `ALLOWED` (allow list /
 * group) > `NONE`. Email-less traffic (bots in the mock domain) aggregates
 * into the anonymous footer stats instead of a bucket.
 */
export function buildDataroomParticipants(
  params: DataroomParticipantsParams,
): DataroomParticipantsResult {
  const {
    dataroomId,
    dataroomName,
    visits,
    visitors,
    links,
    visitorGroups,
    groups,
    groupAccess,
    assignments,
    invitations = [],
    searchQuery,
    status,
    sortBy = "lastViewed",
    sortOrder = "desc",
    currentPage,
    pageSize,
  } = params;

  const dataroomLinks = links.filter(
    (link) => link.linkType === "DATAROOM_LINK" && link.dataroomId === dataroomId,
  );
  const linkNameById = new Map(
    dataroomLinks.map((link) => [link.id, link.name || "Untitled link"]),
  );

  /* Access-source joins scoped to the dataroom's own links. */
  const emailSources = new Map<string, VisitorAccessSource[]>();
  const domainSources = new Map<string, VisitorAccessSource[]>();
  const deniedEmails = new Map<string, VisitorAccessSource[]>();
  const deniedDomains = new Map<string, VisitorAccessSource[]>();
  const pushSource = (
    map: Map<string, VisitorAccessSource[]>,
    key: string,
    source: VisitorAccessSource,
  ) => {
    const existing = map.get(key);
    if (existing) {
      existing.push(source);
    } else {
      map.set(key, [source]);
    }
  };

  for (const link of dataroomLinks) {
    const name = link.name || "Untitled link";
    for (const entry of link.allowList) {
      const member = normalizeMember(entry);
      pushSource(
        member.kind === "email" ? emailSources : domainSources,
        member.value,
        { type: "ALLOW_LIST", name, id: link.id },
      );
    }
    for (const entry of link.denyList) {
      const member = normalizeMember(entry);
      pushSource(
        member.kind === "email" ? deniedEmails : deniedDomains,
        member.value,
        { type: "DENY_LIST", name, id: link.id },
      );
    }
  }

  /* Team visitor groups whose rosters are mentioned on the dataroom's link
   * allow lists (the dataroom-scoped proxy for the upstream group-link join). */
  for (const group of visitorGroups) {
    for (const member of group.emails) {
      const normalized = normalizeMember(member);
      const mentioned = dataroomLinks.some((link) =>
        link.allowList.some((entry) => {
          const candidate = normalizeMember(entry);
          if (candidate.value === normalized.value) return true;
          if (candidate.kind === "domain" && normalized.kind === "email") {
            return normalized.value.endsWith(`@${candidate.value}`);
          }
          if (normalized.kind === "domain" && candidate.kind === "email") {
            return candidate.value.endsWith(`@${normalized.value}`);
          }
          return false;
        }),
      );
      if (!mentioned) continue;
      pushSource(
        normalized.kind === "email" ? emailSources : domainSources,
        normalized.value,
        { type: "VISITOR_GROUP", name: group.name, id: group.id },
      );
    }
  }

  /* Viewer-group membership (GROUP sources) from the groups attached to the
   * dataroom's GROUP-audience links. */
  const groupNameById = new Map(groups.map((group) => [group.id, group.name]));
  const groupEmailSources = new Map<string, VisitorAccessSource[]>();
  const groupDomainSources = new Map<string, VisitorAccessSource[]>();
  const allowAllGroups: Array<{ name: string; id: string }> = [];
  const groupIdsOnLinks = new Set<string>();
  for (const link of dataroomLinks) {
    if (link.groupId) groupIdsOnLinks.add(link.groupId);
  }
  for (const groupId of groupIdsOnLinks) {
    const access = groupAccess[groupId];
    if (!access) continue;
    const name = groupNameById.get(groupId) ?? "Viewer group";
    const source: VisitorAccessSource = { type: "GROUP", name, id: groupId, dataroomId };
    if (access.allowAll) allowAllGroups.push({ name, id: groupId });
    for (const member of access.members) {
      pushSource(groupEmailSources, member.email.toLowerCase(), source);
    }
    for (const domain of access.domains) {
      pushSource(groupDomainSources, normalizeMember(domain).value, source);
    }
  }

  /* Visit-stream rollup: totals, distinct documents, last view, link names. */
  interface ParticipantBucket {
    email: string;
    visitorId: string | null;
    totalVisits: number;
    documentIds: Set<string>;
    lastViewed: ISODateString | null;
    firstViewed: ISODateString | null;
    linkNames: Set<string>;
  }
  const buckets = new Map<string, ParticipantBucket>();
  let anonymousVisits = 0;
  let anonymousLastViewed: ISODateString | null = null;

  for (const visit of visits) {
    if (visit.dataroomId !== dataroomId) continue;
    if (visit.viewerEmail === null) {
      anonymousVisits += 1;
      if (anonymousLastViewed === null || visit.viewedAt > anonymousLastViewed) {
        anonymousLastViewed = visit.viewedAt;
      }
      continue;
    }
    const key = visit.viewerEmail.toLowerCase();
    const existing = buckets.get(key) ?? {
      email: visit.viewerEmail,
      visitorId: visit.viewerId,
      totalVisits: 0,
      documentIds: new Set<string>(),
      lastViewed: null,
      firstViewed: null,
      linkNames: new Set<string>(),
    };
    existing.visitorId = existing.visitorId ?? visit.viewerId;
    existing.totalVisits += 1;
    existing.documentIds.add(visit.documentId);
    existing.linkNames.add(linkNameById.get(visit.linkId) ?? "Untitled link");
    if (existing.lastViewed === null || visit.viewedAt > existing.lastViewed) {
      existing.lastViewed = visit.viewedAt;
    }
    if (existing.firstViewed === null || visit.viewedAt < existing.firstViewed) {
      existing.firstViewed = visit.viewedAt;
    }
    buckets.set(key, existing);
  }

  /* Identity rosters keyed by lowercase email. */
  const visitorByEmail = new Map(
    visitors.map((visitor) => [visitor.email.toLowerCase(), visitor]),
  );
  const invitationByEmail = new Map<string, ParticipantInvitationInput>();
  for (const invitation of invitations) {
    if (invitation.dataroomId !== dataroomId) continue;
    invitationByEmail.set(invitation.email.toLowerCase(), invitation);
  }
  const assignmentEmails = new Set(
    assignments.map((assignment) => assignment.email.toLowerCase()),
  );

  /* Row assembly: activity buckets first, then invitation / group /
   * assignment synthesised rows — deduped by email key. */
  const rows: DataroomParticipantRow[] = [];
  const seenEmails = new Set<string>();
  const ensureRow = (
    emailKey: string,
    defaults: {
      email: string;
      viewerName: string | null;
      isDomain: boolean;
      createdAt: ISODateString | null;
    },
  ): void => {
    if (seenEmails.has(emailKey)) return;
    seenEmails.add(emailKey);

    const bucket = buckets.get(emailKey);
    const visitor = visitorByEmail.get(emailKey);
    const invitation = invitationByEmail.get(emailKey);
    const domainKey = emailKey.split("@")[1] ?? "";
    const denied = [
      ...(deniedEmails.get(emailKey) ?? []),
      ...(deniedDomains.get(domainKey) ?? []),
    ];
    const allowed = [
      ...(emailSources.get(emailKey) ?? []),
      ...(domainSources.get(domainKey) ?? []),
    ];
    const groupSources = [
      ...(groupEmailSources.get(emailKey) ?? []),
      ...(groupDomainSources.get(domainKey) ?? []),
    ];
    const isAssigned = assignmentEmails.has(emailKey);
    // `allowAll` viewer groups cover everyone with dataroom activity (the
    // upstream "all viewers are in this group" semantics).
    const allowAllSources = bucket
      ? allowAllGroups.map<VisitorAccessSource>(({ name, id }) => ({
          type: "GROUP",
          name,
          id,
          dataroomId,
        }))
      : [];

    const accessSources = dedupeSources([
      ...denied,
      ...allowed,
      ...groupSources,
      ...allowAllSources,
    ]);

    let rowStatus: VisitorStatus;
    if (denied.length > 0) {
      rowStatus = "BLOCKED";
    } else if (bucket) {
      rowStatus = "VISITED";
    } else if (invitation) {
      rowStatus = "INVITED";
    } else if (isAssigned) {
      rowStatus = "ASSIGNED";
    } else if (accessSources.length > 0) {
      rowStatus = "ALLOWED";
    } else {
      rowStatus = "NONE";
    }

    const displaySources = [
      ...accessSources,
      ...(invitation
        ? [
            {
              type: "INVITATION",
              name: dataroomName,
              id: invitation.id,
            } as VisitorAccessSource,
          ]
        : []),
      ...(isAssigned
        ? [{ type: "ASSIGNMENT", name: dataroomName } as VisitorAccessSource]
        : []),
    ];

    const linkNames = bucket ? [...bucket.linkNames].sort() : [];

    rows.push({
      id: bucket?.visitorId ?? visitor?.id ?? null,
      email: defaults.email,
      viewerName: visitor?.viewerName ?? defaults.viewerName,
      verified: visitor?.verified ?? false,
      agreement: null,
      isDomain: defaults.isDomain,
      status: rowStatus,
      invitedAt: invitation?.createdAt ?? null,
      invitationStatus: invitation?.status ?? null,
      accessSources: displaySources,
      createdAt: visitor?.createdAt ?? defaults.createdAt,
      updatedAt: bucket?.lastViewed ?? invitation?.createdAt ?? null,
      totalVisits: bucket?.totalVisits ?? visitor?.totalViews ?? 0,
      documentViews: bucket?.documentIds.size ?? 0,
      downloads: 0,
      lastViewed: bucket?.lastViewed ?? null,
      internal: visitor?.internal ?? false,
      dataroomName,
      linkNames,
      hasVisitedLinks: linkNames.length > 0,
    });
  };

  for (const [emailKey, bucket] of buckets) {
    ensureRow(emailKey, {
      email: bucket.email,
      viewerName: null,
      isDomain: false,
      createdAt: bucket.firstViewed,
    });
  }
  for (const [emailKey, invitation] of invitationByEmail) {
    ensureRow(emailKey, {
      email: invitation.email,
      viewerName: null,
      isDomain: false,
      createdAt: invitation.createdAt,
    });
  }
  for (const emailKey of groupEmailSources.keys()) {
    ensureRow(emailKey, { email: emailKey, viewerName: null, isDomain: false, createdAt: null });
  }
  for (const domainKey of groupDomainSources.keys()) {
    ensureRow(domainKey, {
      email: domainKey,
      viewerName: `@${domainKey}`,
      isDomain: true,
      createdAt: null,
    });
  }
  for (const assignment of assignments) {
    ensureRow(assignment.email.toLowerCase(), {
      email: assignment.email,
      viewerName: null,
      isDomain: false,
      createdAt: null,
    });
  }

  /* Search + status filter, then sort + paginate. */
  const query = (searchQuery ?? "").trim().toLowerCase();
  const statusFilter = status && status !== "all" ? status.toLowerCase() : null;
  const isFiltered = query.length > 0 || statusFilter !== null;

  const filtered = [...rows];
  if (query.length > 0) {
    const matches = filtered.filter(
      (row) =>
        row.email.toLowerCase().includes(query) ||
        (row.viewerName ?? "").toLowerCase().includes(query),
    );
    filtered.length = 0;
    filtered.push(...matches);
  }
  if (statusFilter !== null) {
    const matches = filtered.filter((row) => row.status.toLowerCase() === statusFilter);
    filtered.length = 0;
    filtered.push(...matches);
  }

  const direction = sortOrder === "asc" ? 1 : -1;
  filtered.sort((a, b) => {
    let delta = 0;
    if (sortBy === "totalVisits") {
      delta = a.totalVisits - b.totalVisits;
    } else {
      const aMs = a.lastViewed ? new Date(a.lastViewed).getTime() : 0;
      const bMs = b.lastViewed ? new Date(b.lastViewed).getTime() : 0;
      delta = aMs - bMs;
    }
    if (delta !== 0) return delta * direction;
    return a.email.localeCompare(b.email);
  });

  const totalItems = filtered.length;
  const safePageSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const start = (safePage - 1) * safePageSize;

  return {
    rows: filtered.slice(start, start + safePageSize),
    anonymous: { visits: anonymousVisits, lastViewed: anonymousLastViewed },
    pagination: {
      currentPage: safePage,
      pageSize: safePageSize,
      totalItems,
      totalPages,
      hasNext: safePage < totalPages,
      hasPrev: safePage > 1,
    },
    isFiltered,
  };
}

/* ------------------------------------------------------------------ */
/* Dataroom viewers (PAGE-1020 — ZIP-3921)                             */
/* ------------------------------------------------------------------ */

/** One document view inside a dataroom view session (upstream loose `view`). */
export interface DataroomViewerViewDocument {
  /** Deterministic per-session aggregate id (`${viewId}-${documentId}`). */
  id: string;
  documentId: string;
  documentName: string;
  documentType: string | null;
  /** First view of the document inside the session. */
  viewedAt: ISODateString;
  /** Downloads are outside the mock visit dimension (documented fold — null). */
  downloadedAt: ISODateString | null;
  /** Aggregated seconds across the session's views of the document. */
  totalDuration: number;
  /** Mean completion rate (0..1) across the session's views. */
  completionRate: number;
  /** Page-level stats are outside the mock visit dimension (0 — no expander). */
  totalPages: number;
}

/** One dataroom view session (upstream `viewer.views[]` entry). */
export interface DataroomViewerView {
  id: string;
  viewedAt: ISODateString;
  downloadedAt: ISODateString | null;
  documents: DataroomViewerViewDocument[];
}

/** One dataroom viewers-table row (upstream `GET /datarooms/:id/viewers`). */
export interface DataroomViewerRow {
  id: string | null;
  email: string | null;
  viewerName: string | null;
  verified: boolean;
  internal: boolean;
  invitedAt: ISODateString | null;
  lastViewedAt: ISODateString | null;
  dataroomName: string;
  views: DataroomViewerView[];
}

export interface DataroomViewersParams {
  dataroomId: string;
  dataroomName: string;
  visits: Visit[];
  documents: Array<{ id: string; name: string; type: string }>;
  invitations?: ParticipantInvitationInput[];
}

/**
 * Dataroom viewers kernel (upstream `GET /datarooms/:id/viewers` serving the
 * users page, pin `ed19717`): buckets the dataroom's visit stream into per
 * visitor rows whose `views` are view sessions (deterministic
 * email + link + calendar-day buckets — the clone visit model has no
 * session id column). Each session aggregates its document views (duration
 * summed, completion averaged) so the per-view event timeline renders from
 * the embedded payload. Uploads and downloads are outside the mock visit
 * dimension (documented folds — no upload/bulk/download events materialize).
 * Email-less traffic (bots in the mock domain) renders as the upstream
 * "Anonymous" rows.
 */
export function buildDataroomViewers(params: DataroomViewersParams): DataroomViewerRow[] {
  const { dataroomId, dataroomName, visits, documents, invitations = [] } = params;

  const documentById = new Map(
    documents.map((document) => [document.id, document]),
  );
  const invitationByEmail = new Map<string, ParticipantInvitationInput>();
  for (const invitation of invitations) {
    if (invitation.dataroomId !== dataroomId) continue;
    invitationByEmail.set(invitation.email.toLowerCase(), invitation);
  }

  interface ViewSession {
    id: string;
    email: string | null;
    linkId: string;
    dayBucket: string;
    viewedAt: ISODateString;
    documents: Map<string, DataroomViewerViewDocument>;
  }
  const sessions = new Map<string, ViewSession>();
  const documentViewCounts = new Map<string, number>();
  const visitorIds = new Map<string, string | null>();
  const verifiedEmails = new Set<string>();
  const internalEmails = new Set<string>();

  for (const visit of visits) {
    if (visit.dataroomId !== dataroomId) continue;
    const emailKey = visit.viewerEmail?.toLowerCase() ?? "(anonymous)";
    const dayBucket = visit.viewedAt.slice(0, 10);
    const sessionId = `${emailKey}|${visit.linkId}|${dayBucket}`;
    visitorIds.set(emailKey, visit.viewerId);
    if (visit.verified) verifiedEmails.add(emailKey);
    if (visit.internal) internalEmails.add(emailKey);

    const session = sessions.get(sessionId) ?? {
      id: sessionId,
      email: visit.viewerEmail,
      linkId: visit.linkId,
      dayBucket,
      viewedAt: visit.viewedAt,
      documents: new Map<string, DataroomViewerViewDocument>(),
    };
    if (visit.viewedAt < session.viewedAt) session.viewedAt = visit.viewedAt;

    const aggregate = session.documents.get(visit.documentId) ?? {
      id: `${sessionId}-${visit.documentId}`,
      documentId: visit.documentId,
      documentName: documentById.get(visit.documentId)?.name ?? "Untitled document",
      documentType: documentById.get(visit.documentId)?.type ?? null,
      viewedAt: visit.viewedAt,
      downloadedAt: null,
      totalDuration: 0,
      completionRate: 0,
      totalPages: 0,
    };
    if (visit.viewedAt < aggregate.viewedAt) aggregate.viewedAt = visit.viewedAt;
    aggregate.totalDuration += visit.duration;
    // Running mean over the session's views of the document (completionRate
    // is the 0..1 visit completion; counts live beside the aggregate map).
    const aggregateKey = aggregate.id;
    const previousCount = documentViewCounts.get(aggregateKey) ?? 0;
    aggregate.completionRate =
      (aggregate.completionRate * previousCount + visit.completionRate) /
      (previousCount + 1);
    documentViewCounts.set(aggregateKey, previousCount + 1);
    session.documents.set(visit.documentId, aggregate);
    sessions.set(sessionId, session);
  }

  /* Group sessions per visitor email, preserving the visitor roster order. */
  const rows = new Map<string, DataroomViewerRow>();
  for (const session of sessions.values()) {
    const emailKey = session.email?.toLowerCase() ?? "(anonymous)";
    const invitation = session.email ? invitationByEmail.get(emailKey) : undefined;
    const views = rows.get(emailKey)?.views ?? [];
    views.push({
      id: session.id,
      viewedAt: session.viewedAt,
      downloadedAt: null,
      documents: [...session.documents.values()].sort((a, b) =>
        a.viewedAt.localeCompare(b.viewedAt),
      ),
    });
    const rowViews = [...views].sort((a, b) => b.viewedAt.localeCompare(a.viewedAt));
    rows.set(emailKey, {
      id: visitorIds.get(emailKey) ?? null,
      email: session.email,
      viewerName: session.email ? null : "Anonymous",
      verified: verifiedEmails.has(emailKey),
      internal: internalEmails.has(emailKey),
      invitedAt: invitation?.createdAt ?? null,
      lastViewedAt: rowViews[0]?.viewedAt ?? null,
      dataroomName,
      views: rowViews,
    });
  }

  return [...rows.values()].sort((a, b) => {
    const aMs = a.lastViewedAt ? new Date(a.lastViewedAt).getTime() : 0;
    const bMs = b.lastViewedAt ? new Date(b.lastViewedAt).getTime() : 0;
    if (aMs !== bMs) return bMs - aMs;
    return (a.email ?? "").localeCompare(b.email ?? "");
  });
}
