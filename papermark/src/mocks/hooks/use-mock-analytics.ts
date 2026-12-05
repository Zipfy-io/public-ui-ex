/**
 * Papermark UI Clone — Mock Data Layer: analytics hooks (MOCK-004.1 / ZIP-3540).
 *
 * 1:1 replacements for the upstream analytics data hooks
 * (`use-analytics.ts`, `use-visits.ts`, `use-visitors.ts`,
 * `use-dataroom-analytics.ts`), reading from the mock analytics store
 * (`@/mocks/stores/analytics-store`) instead of the API (Zero Backend Rule).
 *
 * Every hook mimics the upstream data-hook response contract (`data` +
 * `loading` + `error`, previous data retained while a new range/id resolves):
 * on mount and on every id/range change the payload recomputes through `simulateAsync`
 * (~300ms ±80ms jitter) so skeletons and spinners are exercised exactly like
 * the real network-backed components.
 */

import { useEffect, useMemo, useRef, useState } from "react";

import { simulateAsync } from "@/mocks/simulate-async";
import { useMockQuery } from "@/mocks/hooks/use-mock-query";
import type { MockQueryResult } from "@/mocks/hooks/use-mock-query";
import type { AggregatedStats, Visit, Visitor } from "@/mocks/schemas";
import { useDocumentsStore } from "@/mocks/stores/documents-store";
import { useDataroomsStore } from "@/mocks/stores/datarooms-store";
import { useSessionStore } from "@/mocks/stores/session-store";
import type {
  AnalyticsDateRange,
  AnalyticsGranularity,
  DataroomAnonymousStats,
  DataroomParticipantRow,
  DataroomViewerRow,
  DataroomVisitorRow,
  GranularityPoint,
  MockAnalyticsStoreState,
  RangeTotals,
  StatsSelectorContext,
  TrackVisitInput,
  VisitorDetailResult,
  VisitorDetailViewer,
  VisitorDirectoryPagination,
  VisitorDirectoryRow,
  VisitorGroupDetail,
  VisitorGroupRecord,
  VisitorProfile,
} from "@/mocks/stores/analytics-store";
import {
  bucketViewsByGranularity,
  buildDataroomParticipants,
  buildDataroomViewers,
  buildDataroomVisitors,
  buildVisitorDirectory,
  buildVisitorDetail,
  buildVisitorDurations,
  buildVisitorGroupDetail,
  computeRangeTotals,
  countGroupLinks,
  filterVisitsByRange,
  normalizeRange,
  resolveStatsForId,
  rollupVisitorsInRange,
  useMockAnalyticsStore,
} from "@/mocks/stores/analytics-store";

/* ------------------------------------------------------------------ */
/* useMockAnalytics — dashboard-level hook (replaces use-analytics)    */
/* ------------------------------------------------------------------ */

export interface UseMockAnalyticsResult {
  visits: Visit[];
  visitors: Visitor[];
  dateRange: AnalyticsDateRange;
  granularity: AnalyticsGranularity;
  loading: boolean;
  /** Headline counters for the active range. */
  totals: RangeTotals;
  /** `{ date, views }` slots at the active granularity (upstream chart input). */
  timeSeries: GranularityPoint[];
  setDateRange: MockAnalyticsStoreState["setDateRange"];
  setGranularity: MockAnalyticsStoreState["setGranularity"];
  trackVisit: MockAnalyticsStoreState["trackVisit"];
  exportVisits: MockAnalyticsStoreState["exportVisits"];
}

/** Dashboard analytics state + actions + range-derived aggregates. */
export function useMockAnalytics(): UseMockAnalyticsResult {
  const visits = useMockAnalyticsStore((state) => state.visits);
  const visitors = useMockAnalyticsStore((state) => state.visitors);
  const dateRange = useMockAnalyticsStore((state) => state.dateRange);
  const granularity = useMockAnalyticsStore((state) => state.granularity);
  const storeLoading = useMockAnalyticsStore((state) => state.loading);
  const setDateRange = useMockAnalyticsStore((state) => state.setDateRange);
  const setGranularity = useMockAnalyticsStore((state) => state.setGranularity);
  const trackVisit = useMockAnalyticsStore((state) => state.trackVisit);
  const exportVisits = useMockAnalyticsStore((state) => state.exportVisits);

  const { data: dashboard, loading: queryLoading } = useMockQuery(
    () => {
      const rangeVisits = filterVisitsByRange(visits, dateRange);
      return {
        totals: computeRangeTotals(rangeVisits),
        timeSeries: bucketViewsByGranularity(rangeVisits, granularity),
      };
    },
    [visits, dateRange.start, dateRange.end, granularity],
  );

  return {
    visits,
    visitors,
    dateRange,
    granularity,
    loading: storeLoading || queryLoading,
    totals: dashboard.totals,
    timeSeries: dashboard.timeSeries,
    setDateRange,
    setGranularity,
    trackVisit,
    exportVisits,
  };
}

/* ------------------------------------------------------------------ */
/* useStats — replaces use-stats / use-document-stats /                */
/* use-dataroom-stats (document id OR dataroom id)                     */
/* ------------------------------------------------------------------ */

export interface UseMockStatsResult {
  stats: AggregatedStats | null;
  loading: boolean;
  /** The mock layer never fails; kept for upstream return-shape parity. */
  error: null;
}

/**
 * Aggregated stats for a document id or a dataroom id. Without an explicit
 * `range`, the store's active date range applies.
 */
export function useStats(
  id: string | null | undefined,
  range?: Partial<AnalyticsDateRange>,
): UseMockStatsResult {
  const visits = useMockAnalyticsStore((state) => state.visits);
  const statsByDocumentId = useMockAnalyticsStore((state) => state.statsByDocumentId);
  const storeRange = useMockAnalyticsStore((state) => state.dateRange);
  const effectiveRange = useMemo(() => normalizeRange(range, storeRange), [range, storeRange]);

  const { data: stats, loading } = useMockQuery<AggregatedStats | null>(
    () => {
      if (id === null || id === undefined || id === "") return null;
      const ctx: StatsSelectorContext = { visits, statsByDocumentId, dateRange: effectiveRange };
      return resolveStatsForId(id, ctx);
    },
    [id ?? null, visits, statsByDocumentId, effectiveRange.start, effectiveRange.end],
  );

  return { stats, loading, error: null };
}

/* ------------------------------------------------------------------ */
/* useVisits — replaces use-visits (views-table consumption)           */
/* ------------------------------------------------------------------ */

export interface UseMockVisitsResult {
  visits: Visit[];
  loading: boolean;
}

/** In-range visit rows for the detailed views table. */
export function useVisits(range?: Partial<AnalyticsDateRange>): UseMockVisitsResult {
  const visits = useMockAnalyticsStore((state) => state.visits);
  const storeRange = useMockAnalyticsStore((state) => state.dateRange);
  const effectiveRange = useMemo(() => normalizeRange(range, storeRange), [range, storeRange]);

  const { data, loading } = useMockQuery(
    () => filterVisitsByRange(visits, effectiveRange),
    [visits, effectiveRange.start, effectiveRange.end],
  );

  return { visits: data, loading };
}

/* ------------------------------------------------------------------ */
/* useVisitors — replaces use-visitors / use-dataroom-visitors         */
/* ------------------------------------------------------------------ */

export interface UseMockVisitorsResult {
  visitors: Visitor[];
  loading: boolean;
}

/**
 * Visitor rollup over the active range — totals recomputed per range
 * (`totalViews`, `uniqueDocuments`, `totalDuration`, `lastActive`), sorted by
 * views descending like the upstream visitors table.
 */
export function useVisitors(range?: Partial<AnalyticsDateRange>): UseMockVisitorsResult {
  const visits = useMockAnalyticsStore((state) => state.visits);
  const visitors = useMockAnalyticsStore((state) => state.visitors);
  const storeRange = useMockAnalyticsStore((state) => state.dateRange);
  const effectiveRange = useMemo(() => normalizeRange(range, storeRange), [range, storeRange]);

  const { data, loading } = useMockQuery(
    () => rollupVisitorsInRange(visitors, filterVisitsByRange(visits, effectiveRange)),
    [visits, visitors, effectiveRange.start, effectiveRange.end],
  );

  return { visitors: data, loading };
}

/* ------------------------------------------------------------------ */
/* useVisitor — single visitor profile                                 */
/* ------------------------------------------------------------------ */

export interface UseMockVisitorResult {
  visitor: Visitor | null;
  /** The visitor's in-range visits (drives the per-visit detail list). */
  visits: Visit[];
  loading: boolean;
}

/** One visitor's in-range rollup + visit rows; nulls when unknown/idle. */
export function useVisitor(id: string | null | undefined): UseMockVisitorResult {
  const visits = useMockAnalyticsStore((state) => state.visits);
  const visitors = useMockAnalyticsStore((state) => state.visitors);
  const storeRange = useMockAnalyticsStore((state) => state.dateRange);
  const effectiveRange = useMemo(() => normalizeRange(undefined, storeRange), [storeRange]);

  const { data, loading } = useMockQuery<VisitorProfile | null>(
    () => {
      if (id === null || id === undefined || id === "") return null;
      const rangeVisits = filterVisitsByRange(visits, effectiveRange);
      const visitor = rollupVisitorsInRange(visitors, rangeVisits).find(
        (candidate) => candidate.id === id,
      );
      if (visitor === undefined) return null;
      return { visitor, visits: rangeVisits.filter((visit) => visit.viewerId === id) };
    },
    [id ?? null, visits, visitors, effectiveRange.start, effectiveRange.end],
  );

  return { visitor: data?.visitor ?? null, visits: data?.visits ?? [], loading };
}

/* ------------------------------------------------------------------ */
/* useExportVisits — replaces the export-visits API flow               */
/* ------------------------------------------------------------------ */

export interface UseMockExportVisitsResult {
  /** Resolves to the mock CSV string for the active range (~300ms). */
  exportVisits: () => Promise<string>;
  loading: boolean;
}

/** CSV export over the active range, backed by the store action. */
export function useExportVisits(): UseMockExportVisitsResult {
  const exportVisits = useMockAnalyticsStore((state) => state.exportVisits);
  const loading = useMockAnalyticsStore((state) => state.loading);
  return { exportVisits, loading };
}

/* ------------------------------------------------------------------ */
/* Visitor directory + groups (PAGE-1501 — upstream use-viewers/use-visitor-groups) */
/* ------------------------------------------------------------------ */

export interface UseVisitorsDirectoryResult {
  viewers: VisitorDirectoryRow[];
  anonymous: { visits: number; lastViewed: string | null };
  pagination: VisitorDirectoryPagination;
  loading: boolean;
  isValidating: boolean;
  isFiltered: boolean;
}

export interface VisitorsDirectoryParams {
  currentPage: number;
  pageSize: number;
  sortBy: string;
  sortOrder: string;
  status: string;
  searchQuery?: string;
}

/**
 * Paginated visitor directory (upstream `useViewers(page, pageSize, sortBy,
 * sortOrder, status)` + `?search=`): the analytics kernel joins the visit
 * rollup with the link allow/deny lists and the visitor-group memberships;
 * the documents-store links slice participates reactively so allow-list
 * edits re-rank statuses.
 */
export function useVisitorsDirectory(
  params: VisitorsDirectoryParams,
): UseVisitorsDirectoryResult {
  const { currentPage, pageSize, sortBy, sortOrder, status, searchQuery } = params;
  const visits = useMockAnalyticsStore((state) => state.visits);
  const visitors = useMockAnalyticsStore((state) => state.visitors);
  const visitorGroups = useMockAnalyticsStore((state) => state.visitorGroups);
  const groupsLoading = useMockAnalyticsStore((state) => state.visitorGroupsLoading);
  const links = useDocumentsStore((state) => state.links);

  const { data, loading } = useMockQuery(
    () =>
      buildVisitorDirectory({
        visitors,
        visits,
        links,
        visitorGroups,
        searchQuery,
        status,
        sortBy,
        sortOrder,
        currentPage,
        pageSize,
      }),
    [visits, visitors, links, visitorGroups, searchQuery, status, sortBy, sortOrder, currentPage, pageSize],
  );

  return {
    viewers: data.rows,
    anonymous: data.anonymous,
    pagination: data.pagination,
    loading,
    isValidating: loading,
    isFiltered: Boolean(searchQuery) || status !== "all",
  };
}

export interface UseVisitorGroupsResult {
  visitorGroups: VisitorGroupRecord[];
  loading: boolean;
}

/** Visitor-group list with live `_count.links` (re-derived from the links slice). */
export function useVisitorGroups(): UseVisitorGroupsResult {
  const visitorGroups = useMockAnalyticsStore((state) => state.visitorGroups);
  const visitorGroupsLoading = useMockAnalyticsStore(
    (state) => state.visitorGroupsLoading,
  );
  const links = useDocumentsStore((state) => state.links);

  const { data, loading } = useMockQuery(
    () =>
      visitorGroups.map((group) => ({
        ...group,
        _count: { links: countGroupLinks(group.emails, links) },
      })),
    [visitorGroups, links],
  );

  return { visitorGroups: data, loading: loading || visitorGroupsLoading };
}

export interface UseVisitorGroupDetailResult {
  detail: VisitorGroupDetail | null;
  loading: boolean;
}

/** Group detail (members + applied links with document/dataroom names joined). */
export function useVisitorGroupDetail(groupId?: string | null): UseVisitorGroupDetailResult {
  const group = useMockAnalyticsStore((state) =>
    groupId ? state.visitorGroups.find((candidate) => candidate.id === groupId) ?? null : null,
  );
  const links = useDocumentsStore((state) => state.links);
  const documents = useDocumentsStore((state) => state.documents);
  const datarooms = useDataroomsStore((state) => state.datarooms);

  return useMemo(() => {
    if (!group) {
      return { detail: null, loading: false };
    }
    const detail = buildVisitorGroupDetail(group, links, documents, datarooms);
    return { detail, loading: false };
  }, [group, links, documents, datarooms]);
}

/* ------------------------------------------------------------------ */
/* useViewerDetail — visitor detail page (PAGE-1502, upstream use-viewer) */
/* ------------------------------------------------------------------ */

export interface UseViewerDetailResult {
  viewer: VisitorDetailViewer | null;
  durations: Record<string, number>;
  loadingDurations: boolean;
  loading: boolean;
  /** The mock layer never fails; kept for upstream return-shape parity. */
  error: null;
}

export interface ViewerDetailQueryParams {
  currentPage: number;
  pageSize: number;
  sortBy: string;
  sortOrder: string;
}

/**
 * One visitor's detail payload (upstream `useViewer(page, pageSize, sortBy,
 * sortOrder)`): identity + access record, the per-document view rollup page
 * and the companion durations fetch — both resolve through `simulateAsync`
 * (~300ms) so the header skeleton and the table's Time Spent skeletons are
 * exercised exactly like the network-backed upstream.
 */
export function useViewerDetail(
  visitorId: string | null | undefined,
  params: ViewerDetailQueryParams,
): UseViewerDetailResult {
  const { currentPage, pageSize, sortBy, sortOrder } = params;
  const visits = useMockAnalyticsStore((state) => state.visits);
  const visitors = useMockAnalyticsStore((state) => state.visitors);
  const visitorGroups = useMockAnalyticsStore((state) => state.visitorGroups);
  const links = useDocumentsStore((state) => state.links);
  const documents = useDocumentsStore((state) => state.documents);

  const id = visitorId ?? null;

  const { data: detail, loading } = useMockQuery<VisitorDetailResult | null>(
    () => {
      if (id === null) return null;
      return buildVisitorDetail({
        visitorId: id,
        visitors,
        visits,
        documents: documents.map((doc) => ({ id: doc.id, name: doc.name, type: doc.type })),
        links,
        visitorGroups,
        currentPage,
        pageSize,
        sortBy,
        sortOrder,
      });
    },
    [id, visits, visitors, links, visitorGroups, documents, currentPage, pageSize, sortBy, sortOrder],
  );

  const views = detail?.viewer?.views ?? [];
  const shouldFetchDurations = views.length > 0 && detail?.viewer != null;

  const { data: durations, loading: durationsLoading } = useMockQuery<Record<string, number>>(
    () => (detail?.viewer ? buildVisitorDurations(detail.viewer.email, visits) : {}),
    [detail?.viewer?.email ?? null, visits, shouldFetchDurations],
  );

  return {
    viewer: detail?.viewer ?? null,
    durations,
    loadingDurations: shouldFetchDurations && durationsLoading,
    loading,
    error: null,
  };
}

/* ------------------------------------------------------------------ */
/* Dataroom visitors (PAGE-1001.2 / PAGE-1006.1 — ZIP-4221)            */
/* ------------------------------------------------------------------ */

export interface DataroomVisitorsHookParams {
  dataroomId: string;
  /**
   * Optional viewer-group scoping (the PAGE-1016 group-analytics tab —
   * upstream `GET /datarooms/:id/groups/:groupId/views`): the visit stream
   * is restricted to the dataroom's links carrying the group's `groupId`
   * before the same `buildDataroomVisitors` kernel runs.
   */
  groupId?: string;
  currentPage: number;
  pageSize: number;
  sortBy: string;
  sortOrder: string;
  searchQuery?: string;
}

export interface UseDataroomVisitorsResult {
  visitors: DataroomVisitorRow[];
  /** Total human dataroom views across the (unfiltered) visit stream. */
  totalViews: number;
  pagination: VisitorDirectoryPagination;
  loading: boolean;
  isValidating: boolean;
}

/**
 * Dataroom-scoped visitor rollup (upstream dataroom visitors endpoint): the
 * `buildDataroomVisitors` kernel over the analytics visit stream with the
 * documents-store names joined for the per-visit history rows.
 */
export function useDataroomVisitors(
  params: DataroomVisitorsHookParams,
): UseDataroomVisitorsResult {
  const { dataroomId, groupId, currentPage, pageSize, sortBy, sortOrder, searchQuery } = params;
  const visits = useMockAnalyticsStore((state) => state.visits);
  const visitors = useMockAnalyticsStore((state) => state.visitors);
  const documents = useDocumentsStore((state) => state.documents);
  const links = useDocumentsStore((state) => state.links);

  const groupLinkIds = useMemo(
    () =>
      new Set(
        groupId
          ? links
              .filter(
                (link) =>
                  link.linkType === "DATAROOM_LINK" &&
                  link.dataroomId === dataroomId &&
                  link.groupId === groupId,
              )
              .map((link) => link.id)
          : [],
      ),
    [links, dataroomId, groupId],
  );

  const scopedVisits = useMemo(
    () => (groupId ? visits.filter((visit) => groupLinkIds.has(visit.linkId)) : visits),
    [visits, groupLinkIds, groupId],
  );

  const documentNames = useMemo(
    () => Object.fromEntries(documents.map((document) => [document.id, document.name])),
    [documents],
  );

  const { data, loading } = useMockQuery(
    () =>
      buildDataroomVisitors({
        dataroomId,
        visits: scopedVisits,
        visitors,
        documentNames,
        searchQuery,
        sortBy,
        sortOrder,
        currentPage,
        pageSize,
      }),
    [dataroomId, scopedVisits, visitors, documentNames, searchQuery, sortBy, sortOrder, currentPage, pageSize],
  );

  return {
    visitors: data.rows,
    totalViews: data.totalViews,
    pagination: data.pagination,
    loading,
    isValidating: loading,
  };
}

/* ------------------------------------------------------------------ */
/* Dataroom participants (PAGE-1017 — ZIP-3912)                        */
/* ------------------------------------------------------------------ */

export interface DataroomParticipantsHookParams {
  dataroomId: string;
  currentPage: number;
  pageSize: number;
  sortBy?: string;
  sortOrder?: string;
  /** Lowercase status option (`"visited"` / `"invited"` / ...). */
  status?: string;
  searchQuery?: string;
}

export interface UseDataroomParticipantsResult {
  /** Null until the first payload resolves (the upstream skeleton window). */
  visitors: DataroomParticipantRow[] | null;
  anonymous: DataroomAnonymousStats;
  pagination: VisitorDirectoryPagination;
  sorting: { sortBy: string; sortOrder: string };
  isFiltered: boolean;
  loading: boolean;
  isValidating: boolean;
  /** Manual revalidation trigger (the upstream mutate handle). */
  mutate: () => void;
}

/**
 * Dataroom participants directory (upstream `useDataroomVisitors` serving
 * `pages/datarooms/[id]/participants`, pin `ed19717`): joins every store
 * slice the `buildDataroomParticipants` kernel needs — the dataroom's links
 * (documents store), groups + access columns (datarooms store) and the
 * team-member assignment roster (session store). The first payload keeps the
 * skeleton window (null rows) while later filter/sort changes retain the
 * previous data (`keepPreviousData` upstream parity).
 */
export function useDataroomParticipants(
  params: DataroomParticipantsHookParams,
): UseDataroomParticipantsResult {
  const {
    dataroomId,
    currentPage,
    pageSize,
    sortBy = "lastViewed",
    sortOrder = "desc",
    status,
    searchQuery,
  } = params;
  const visits = useMockAnalyticsStore((state) => state.visits);
  const visitors = useMockAnalyticsStore((state) => state.visitors);
  const visitorGroups = useMockAnalyticsStore((state) => state.visitorGroups);
  const links = useDocumentsStore((state) => state.links);
  const groups = useDataroomsStore((state) => state.groups);
  const groupAccess = useDataroomsStore((state) => state.groupAccess);
  const dataroomName = useDataroomsStore(
    (state) => state.datarooms.find((room) => room.id === dataroomId)?.name ?? "",
  );
  const teamMembers = useSessionStore((state) => state.teamMembers);
  const assignedMemberIds = useSessionStore(
    (state) => state.memberDataroomAssignments[dataroomId],
  );
  const dataroomInvitations = useSessionStore(
    (state) => state.dataroomInvitations[dataroomId],
  );
  const [refreshKey, setRefreshKey] = useState(0);

  const assignmentEmails = useMemo(
    () =>
      (assignedMemberIds ?? [])
        .map((memberId) => teamMembers.find((member) => member.id === memberId)?.user.email)
        .filter((email): email is string => typeof email === "string"),
    [assignedMemberIds, teamMembers],
  );

  const { data, loading } = useMockQuery(
    () =>
      buildDataroomParticipants({
        dataroomId,
        dataroomName,
        visits,
        visitors,
        links,
        visitorGroups,
        groups: groups.map((group) => ({ id: group.id, name: group.name })),
        groupAccess,
        assignments: assignmentEmails.map((email) => ({ email })),
        invitations: dataroomInvitations,
        searchQuery,
        status,
        sortBy,
        sortOrder,
        currentPage,
        pageSize,
      }),
    // `refreshKey` drives the manual revalidation trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      dataroomId,
      dataroomName,
      visits,
      visitors,
      links,
      visitorGroups,
      groups,
      groupAccess,
      assignmentEmails,
      dataroomInvitations,
      searchQuery,
      status,
      sortBy,
      sortOrder,
      currentPage,
      pageSize,
      refreshKey,
    ],
  );

  const resolvedOnce = useRef(false);
  if (!loading) resolvedOnce.current = true;

  return {
    visitors: loading && !resolvedOnce.current ? null : data.rows,
    anonymous: data.anonymous,
    pagination: data.pagination,
    sorting: { sortBy, sortOrder },
    isFiltered: data.isFiltered,
    loading,
    isValidating: loading,
    mutate: () => setRefreshKey((key) => key + 1),
  };
}

/* ------------------------------------------------------------------ */
/* Dataroom viewers (PAGE-1020 — ZIP-3921)                             */
/* ------------------------------------------------------------------ */

export interface UseDataroomViewersResult {
  /** Null until the first payload resolves (the upstream skeleton window). */
  viewers: DataroomViewerRow[] | null;
  loading: boolean;
  error: null;
}

/**
 * Dataroom viewers feed (upstream `lib/swr/use-dataroom#useDataroomViewers`
 * serving `pages/datarooms/[id]/users`, pin `ed19717`): resolves the
 * `buildDataroomViewers` session buckets through ~300ms `simulateAsync`,
 * embedding the per-session document aggregates so `DataroomViewStats`
 * renders without its own fetch hooks.
 */
export function useDataroomViewers({ dataroomId }: { dataroomId: string }): UseDataroomViewersResult {
  const visits = useMockAnalyticsStore((state) => state.visits);
  const dataroomName = useDataroomsStore(
    (state) => state.datarooms.find((room) => room.id === dataroomId)?.name ?? "",
  );
  const documents = useDocumentsStore((state) => state.documents);
  const dataroomInvitations = useSessionStore(
    (state) => state.dataroomInvitations[dataroomId],
  );

  const documentProjections = useMemo(
    () =>
      documents.map((document) => ({
        id: document.id,
        name: document.name,
        type: document.type,
      })),
    [documents],
  );

  const { data, loading } = useMockQuery(
    () =>
      buildDataroomViewers({
        dataroomId,
        dataroomName,
        visits,
        documents: documentProjections,
        invitations: dataroomInvitations,
      }),
    // Deps provided explicitly by the hook (store slices + projections).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dataroomId, dataroomName, visits, documentProjections, dataroomInvitations],
  );

  return {
    viewers: loading ? null : data,
    loading,
    error: null,
  };
}
