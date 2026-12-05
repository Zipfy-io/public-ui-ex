/**
 * Papermark UI Clone — Mock Data Layer: datarooms hooks (MOCK-005.1).
 *
 * Replaces the severed upstream data hooks (`lib/[folded-segment]/use-datarooms.ts`,
 * `use-dataroom.ts`, `use-dataroom-document.ts`, `use-dataroom-groups.ts`) with
 * typed state + action callbacks backed by the `@/mocks/stores/datarooms-store`
 * Zustand store.
 *
 * The first consumption triggers the store's simulated datarooms fetch once;
 * id-scoped hooks re-trigger their scope's fetch on mount and let the store's
 * dedupe window collapse repeat requests, so components observe the same
 * `loading → data` lifecycle as the upstream hooks. Writes run through the
 * store's ~300ms `simulateAsync` actions and surface via the shared
 * `pendingMutations` counter.
 */

import { useEffect } from "react";

import { useDataroomsStore } from "@/mocks/stores/datarooms-store";
import { useDocumentsStore } from "@/mocks/stores/documents-store";
import type {
  Dataroom,
  DataroomDocument,
  DataroomGroup,
  DataroomPermission,
  DocumentLink,
} from "@/mocks/schemas";
import type {
  DataroomsState,
  GroupMemberRow,
} from "@/mocks/stores/datarooms-store";

/* ------------------------------------------------------------------ */
/* First-fetch simulation                                              */
/* ------------------------------------------------------------------ */

let dataroomsHydrationStarted = false;

function startDataroomsHydration(): void {
  if (dataroomsHydrationStarted) return;
  dataroomsHydrationStarted = true;
  void useDataroomsStore.getState().fetchDatarooms();
}

/* ------------------------------------------------------------------ */
/* Master hook                                                         */
/* ------------------------------------------------------------------ */

export interface UseMockDataroomsResult extends DataroomsState {}

/**
 * Full datarooms store access: domain state, per-scope loading flags and
 * every action callback (create/settings/delete, document attach/remove,
 * group lifecycle, permission upserts).
 */
export function useMockDatarooms(): UseMockDataroomsResult {
  startDataroomsHydration();
  return useDataroomsStore();
}

/* ------------------------------------------------------------------ */
/* Datarooms listing (upstream `useDatarooms`)                         */
/* ------------------------------------------------------------------ */

export interface UseDataroomsResult {
  datarooms: Dataroom[];
  loading: boolean;
}

/**
 * Team datarooms (soft-deleted rows excluded by the store's fetch scope).
 */
export function useDatarooms(): UseDataroomsResult {
  startDataroomsHydration();
  const datarooms = useDataroomsStore((state) => state.datarooms);
  const loading = useDataroomsStore((state) => state.isLoadingDatarooms);
  return { datarooms, loading };
}

/* ------------------------------------------------------------------ */
/* Single dataroom (upstream `useDataroom`)                            */
/* ------------------------------------------------------------------ */

export interface UseDataroomResult {
  dataroom: Dataroom | undefined;
  loading: boolean;
}

/**
 * One dataroom by id (pass `undefined` while the route param is resolving).
 */
export function useDataroom(dataroomId?: string): UseDataroomResult {
  startDataroomsHydration();

  const dataroom = useDataroomsStore((state) =>
    dataroomId
      ? state.datarooms.find((room) => room.id === dataroomId)
      : undefined,
  );
  const loading = useDataroomsStore((state) => state.isLoadingDataroom);

  useEffect(() => {
    if (!dataroomId) return;
    void useDataroomsStore.getState().fetchDataroom(dataroomId);
  }, [dataroomId]);

  return { dataroom, loading };
}

/* ------------------------------------------------------------------ */
/* Dataroom documents (upstream `useDataroomDocument(s)`)              */
/* ------------------------------------------------------------------ */

export interface UseDataroomDocumentsResult {
  documents: DataroomDocument[];
  loading: boolean;
}

/**
 * Document rows attached to the dataroom (store order: newest-first).
 */
export function useDataroomDocuments(dataroomId?: string): UseDataroomDocumentsResult {
  startDataroomsHydration();

  const documents = useDataroomsStore((state) =>
    dataroomId
      ? state.dataroomDocuments.filter(
          (row) => row.dataroomId === dataroomId,
        )
      : [],
  );
  const loading = useDataroomsStore((state) => state.isLoadingDataroomDocuments);

  useEffect(() => {
    if (!dataroomId) return;
    void useDataroomsStore.getState().fetchDataroomDocuments(dataroomId);
  }, [dataroomId]);

  return { documents, loading };
}

/* ------------------------------------------------------------------ */
/* Dataroom groups (upstream `useDataroomGroups`)                      */
/* ------------------------------------------------------------------ */

export interface UseDataroomGroupsResult {
  groups: DataroomGroup[];
  loading: boolean;
}

/**
 * Viewer groups of the dataroom (store order: priority).
 */
export function useDataroomGroups(dataroomId?: string): UseDataroomGroupsResult {
  startDataroomsHydration();

  const groups = useDataroomsStore((state) =>
    dataroomId ? state.groups.filter((group) => group.dataroomId === dataroomId) : [],
  );
  const loading = useDataroomsStore((state) => state.isLoadingDataroomGroups);

  useEffect(() => {
    if (!dataroomId) return;
    void useDataroomsStore.getState().fetchDataroomGroups(dataroomId);
  }, [dataroomId]);

  return { groups, loading };
}

/* ------------------------------------------------------------------ */
/* Group permissions (upstream group detail controls)                  */
/* ------------------------------------------------------------------ */

export interface UseGroupPermissionsResult {
  permissions: DataroomPermission[];
  loading: boolean;
}

/**
 * Permission rows for a viewer group (document/folder/dataroom-wide scopes).
 */
export function useGroupPermissions(groupId?: string): UseGroupPermissionsResult {
  startDataroomsHydration();

  const permissions = useDataroomsStore((state) =>
    groupId
      ? state.permissions
          .filter((permission) => permission.viewerGroupId === groupId)
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      : [],
  );
  const loading = useDataroomsStore((state) => state.isLoadingGroupPermissions);

  useEffect(() => {
    if (!groupId) return;
    void useDataroomsStore.getState().fetchGroupPermissions(groupId);
  }, [groupId]);

  return { permissions, loading };
}

/* ------------------------------------------------------------------ */
/* Single group (upstream `useDataroomGroup`)                          */
/* ------------------------------------------------------------------ */

export interface UseDataroomGroupResult {
  /** The group row, `null` while loading / unknown id (upstream parity). */
  viewerGroup: DataroomGroup | null;
  viewerGroupMembers: GroupMemberRow[];
  viewerGroupDomains: string[];
  viewerGroupAllowAll: boolean;
  viewerGroupPermissions: DataroomPermission[];
  loading: boolean;
}

/**
 * Single viewer group of a dataroom with the membership/domain/allowAll
 * columns from the store's `groupAccess` slice (upstream `useDataroomGroup`:
 * the SWR join of `ViewerGroup` + members + domains + access controls).
 */
export function useDataroomGroup(
  dataroomId?: string,
  groupId?: string,
): UseDataroomGroupResult {
  startDataroomsHydration();

  const viewerGroup = useDataroomsStore((state) =>
    dataroomId && groupId
      ? state.groups.find(
          (group) => group.id === groupId && group.dataroomId === dataroomId,
        ) ?? null
      : null,
  );
  const access = useDataroomsStore((state) =>
    groupId ? state.groupAccess[groupId] : undefined,
  );
  const viewerGroupPermissions = useDataroomsStore((state) =>
    groupId
      ? state.permissions
          .filter((permission) => permission.viewerGroupId === groupId)
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      : [],
  );
  const loading = useDataroomsStore((state) => state.isLoadingDataroomGroups);

  useEffect(() => {
    if (!dataroomId) return;
    void useDataroomsStore.getState().fetchDataroomGroups(dataroomId);
  }, [dataroomId]);

  return {
    viewerGroup,
    viewerGroupMembers: groupId ? (access?.members ?? []) : [],
    viewerGroupDomains: groupId ? (access?.domains ?? []) : [],
    viewerGroupAllowAll: groupId ? (access?.allowAll ?? false) : false,
    viewerGroupPermissions,
    loading,
  };
}

/* ------------------------------------------------------------------ */
/* Group links (upstream `useDataroomGroupLinks`)                      */
/* ------------------------------------------------------------------ */

export interface UseDataroomGroupLinksResult {
  links: DocumentLink[];
  loading: boolean;
}

/**
 * Links assigned to a viewer group (documents-store `groupId` column; the
 * upstream link join severs to the shared links slice).
 */
export function useDataroomGroupLinks(
  dataroomId?: string,
  groupId?: string,
): UseDataroomGroupLinksResult {
  startDataroomsHydration();

  const links = useDocumentsStore((state) =>
    dataroomId && groupId
      ? state.links.filter(
          (link) =>
            link.linkType === "DATAROOM_LINK" &&
            link.dataroomId === dataroomId &&
            !link.isArchived &&
            link.groupId === groupId,
        )
      : [],
  );

  return { links, loading: false };
}
