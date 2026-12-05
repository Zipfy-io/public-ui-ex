/**
 * Papermark UI Clone — Mock Data Layer: dataroom stats hooks (PAGE-1001.2,
 * ZIP-4221). Replaces the severed upstream dataroom-stats data hooks
 * (`useDataroomStats` / `useDataroomVisitorUserAgent`) with typed reads over
 * the analytics visit stream, keeping the upstream hook shapes
 * (`stats.dataroomViews`, `stats.documentViews`, `total_duration` in
 * milliseconds — the kernel stores seconds, converted at this boundary per
 * the MOCK-004 norm).
 */

"use client";

import { useMemo } from "react";

import { useMockAnalyticsStore } from "@/mocks/stores/analytics-store";
import { getDataroom } from "@/mocks/stores/datarooms-store";
import type { Visit } from "@/mocks/schemas";
import { useMockQuery } from "@/mocks/hooks/use-mock-query";

/** Upstream `useDataroomStats` data shape (durations in milliseconds). */
export interface DataroomStatsSnapshot {
  /** All dataroom visit rows (including bots — upstream counts them). */
  dataroomViews: Visit[];
  /** Dataroom visit rows that resolved to a document. */
  documentViews: Visit[];
  /** Total milliseconds spent (kernel seconds × 1000). */
  total_duration: number | null;
  totalViews: number;
  uniqueVisitors: number;
  lastViewedAt: string | null;
}

export interface UseDataroomStatsResult {
  stats: DataroomStatsSnapshot | null;
  loading: boolean;
  error: { status: number; message: string } | null;
}

/** Dataroom stats rollup (upstream `useDataroomStats`). */
export function useDataroomStats(dataroomId: string): UseDataroomStatsResult {
  const visits = useMockAnalyticsStore((state) => state.visits);

  const exists = useMemo(() => getDataroom(dataroomId) !== undefined, [dataroomId]);

  const { data, loading } = useMockQuery(() => {
    const dataroomVisits = visits.filter((visit) => visit.dataroomId === dataroomId);
    const documentVisits = dataroomVisits.filter((visit) => visit.documentId !== "");
    const totalSeconds = dataroomVisits.reduce((sum, visit) => sum + visit.duration, 0);
    const uniqueVisitorIds = new Set(
      dataroomVisits
        .filter((visit) => !visit.isBot && visit.viewerId !== null)
        .map((visit) => visit.viewerId),
    );
    const lastViewedAt =
      dataroomVisits.reduce<string | null>(
        (latest, visit) => (latest === null || visit.viewedAt > latest ? visit.viewedAt : latest),
        null,
      );
    const snapshot: DataroomStatsSnapshot = {
      dataroomViews: dataroomVisits,
      documentViews: documentVisits,
      total_duration: dataroomVisits.length > 0 ? totalSeconds * 1000 : null,
      totalViews: dataroomVisits.filter((visit) => !visit.isBot).length,
      uniqueVisitors: uniqueVisitorIds.size,
      lastViewedAt,
    };
    return snapshot;
  }, [visits, dataroomId]);

  if (!exists) {
    return { stats: null, loading: false, error: { status: 404, message: "Dataroom not found" } };
  }

  return { stats: data, loading, error: null };
}

/** One visit's user-agent snapshot (upstream `useDataroomVisitorUserAgent`). */
export interface VisitorUserAgentSnapshot {
  device: string;
  browser: string;
  os: string;
  country: string;
  city: string;
  referrer: string;
  ipAddress: string;
}

export interface UseDataroomVisitorUserAgentResult {
  userAgent: VisitorUserAgentSnapshot | null;
  error: { status: number } | null;
}

/** Dataroom visit user-agent lookup (upstream `useDataroomVisitorUserAgent`). */
export function useDataroomVisitorUserAgent(
  viewId: string,
): UseDataroomVisitorUserAgentResult {
  const visits = useMockAnalyticsStore((state) => state.visits);

  const userAgent = useMemo<VisitorUserAgentSnapshot | null>(() => {
    const visit = visits.find((candidate) => candidate.id === viewId);
    if (!visit) return null;
    return {
      device: visit.device,
      browser: visit.browser,
      os: visit.os,
      country: visit.country,
      city: visit.city,
      referrer: visit.referrer,
      ipAddress: `${10 + (visit.id.length % 200)}.${(visit.id.charCodeAt(0) % 254) + 1}.${
        (visit.id.charCodeAt(1) % 254) + 1
      }.${(visit.id.charCodeAt(2) % 253) + 2}`,
    };
  }, [visits, viewId]);

  if (!userAgent) {
    return { userAgent: null, error: { status: 404 } };
  }
  return { userAgent, error: null };
}
