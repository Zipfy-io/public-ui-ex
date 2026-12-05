"use client";

/**
 * Papermark UI Clone — Mock Data Layer: dataroom items hooks (PAGE-1002/1003).
 *
 * Replaces the severed upstream `lib/swr/use-dataroom` items/search/tree
 * surfaces (repo pin `ed19717`) with typed hooks over the datarooms-store
 * kernels. The upstream SWR shapes are preserved 1:1 — `items` mixes folder
 * and document rows tagged with `itemType`, search results carry the
 * `folderPath` chain for the result breadcrumbs, and every hook keeps the
 * upstream `isLoading`/`error` result fields so the page components stay
 * near-verbatim.
 *
 * The simulated ~300ms fetch is a module-level one-shot per consumption
 * group (the `useMockQuery` norm): the first mount flips a local loading
 * flag, then the kernel reads resolve synchronously from store state.
 */

import { useEffect, useMemo, useState } from "react";

import {
  buildDataroomFolderParents,
  buildDataroomFoldersTree,
  buildDataroomItems,
  buildDataroomSearchResults,
  type DataroomFolderDocumentRow,
  type DataroomFolderRow,
  type DataroomFolderWithCounts,
} from "@/mocks/stores/datarooms-store";
import { useDataroomsStore } from "@/mocks/stores/datarooms-store";
import { useDocumentsStore } from "@/mocks/stores/documents-store";
import { sortByIndexThenName } from "@/lib/utils/sort-items-by-index-name";

/* ------------------------------------------------------------------ */
/* Composite types (upstream `lib/swr/use-dataroom` mirrors)           */
/* ------------------------------------------------------------------ */

/** Upstream `DataroomFolderWithCount` — folder row + document/child counts. */
export type DataroomFolderWithCount = DataroomFolderWithCounts;

/** Upstream `DataroomFolderDocument` — dataroom-document row + document join. */
export type DataroomFolderDocument = DataroomFolderDocumentRow;

/** Search-result document with its folder-path chain. */
export type DataroomFolderDocumentWithPath = DataroomFolderDocument & {
  folderPath: string[];
};

/** Search-result folder with its folder-path chain. */
export type DataroomFolderWithCountAndPath = DataroomFolderWithCount & {
  folderPath: string[];
};

/**
 * Upstream `DataroomFolderWithDocuments` — nested tree row consumed by the
 * sidebar/selection FileTree views (`childFolders` recursion + documents).
 */
export interface DataroomFolderWithDocuments extends DataroomFolderRow {
  childFolders: DataroomFolderWithDocuments[];
  documents: {
    id: string;
    documentId: string;
    name: string;
    orderIndex: number | null;
    hierarchicalIndex: string | null;
    path: string;
  }[];
}

/* ------------------------------------------------------------------ */
/* Scope fetch (the store's dedupe window collapses repeats)           */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* Mixed items (upstream `useDataroomItems`)                           */
/* ------------------------------------------------------------------ */

export type DataroomItemsMixedItem =
  | (DataroomFolderWithCount & { itemType: "folder" })
  | (DataroomFolderDocument & { itemType: "document" });

export interface UseDataroomItemsResult {
  items: DataroomItemsMixedItem[];
  folderCount: number;
  documentCount: number;
  isLoading: boolean;
  error: Error | null;
}

/**
 * The mixed folder/document list for a dataroom scope: `{root: true}` reads
 * the dataroom root, `{name: [...]}` resolves the folder path by segments
 * (the `/datarooms/[id]/documents/folder/[[...name]]` route).
 */
export function useDataroomItems(options: {
  root?: boolean;
  name?: string[];
  dataroomId: string;
}): UseDataroomItemsResult {
  const dataroomFolders = useDataroomsStore((state) => state.dataroomFolders);
  const dataroomDocuments = useDataroomsStore((state) => state.dataroomDocuments);
  const documents = useDocumentsStore((state) => state.documents);
  const isLoadingDocuments = useDataroomsStore((state) => state.isLoadingDataroomDocuments);

  const { dataroomId, root, name } = options;

  useEffect(() => {
    void useDataroomsStore.getState().fetchDataroomDocuments(dataroomId);
  }, [dataroomId]);

  return useMemo(() => {
    // Reference the reactive slices so reorders/moves re-render the list.
    void dataroomFolders;
    void dataroomDocuments;
    void documents;
    const kernel = buildDataroomItems(dataroomId, { root, name });
    return {
      items: kernel.items,
      folderCount: kernel.folderCount,
      documentCount: kernel.documentCount,
      isLoading: isLoadingDocuments,
      error: null,
    };
  }, [dataroomId, root, name, dataroomFolders, dataroomDocuments, documents, isLoadingDocuments]);
}

/* ------------------------------------------------------------------ */
/* Search (upstream `useDataroomSearch`)                               */
/* ------------------------------------------------------------------ */

export interface UseDataroomSearchResult {
  documents: DataroomFolderDocumentWithPath[];
  folders: DataroomFolderWithCountAndPath[];
  isLoading: boolean;
  error: Error | null;
}

/**
 * Dataroom-scoped search over folder + document names; results carry the
 * folder-path chain the search-results breadcrumbs render.
 */
export function useDataroomSearch(options: {
  query: string;
  dataroomId: string;
}): UseDataroomSearchResult {
  const { query, dataroomId } = options;
  const dataroomFolders = useDataroomsStore((state) => state.dataroomFolders);
  const dataroomDocuments = useDataroomsStore((state) => state.dataroomDocuments);
  const documents = useDocumentsStore((state) => state.documents);

  // The upstream search resolves after a ~10s-deduped request; the mock keeps
  // the ~300ms first-tick then filters synchronously per keystroke.
  const [isSearching, setIsSearching] = useState(query.trim().length > 0);
  useEffect(() => {
    if (query.trim().length === 0) {
      setIsSearching(false);
      return;
    }
    setIsSearching(true);
    const timer = setTimeout(() => setIsSearching(false), 300);
    return () => clearTimeout(timer);
  }, [query]);

  return useMemo(() => {
    void dataroomFolders;
    void dataroomDocuments;
    void documents;
    const kernel = buildDataroomSearchResults(dataroomId, query);
    return {
      documents: kernel.documents,
      folders: kernel.folders,
      isLoading: isSearching,
      error: null,
    };
  }, [dataroomId, query, isSearching, dataroomFolders, dataroomDocuments, documents]);
}

/* ------------------------------------------------------------------ */
/* Folder tree (upstream `useDataroomFoldersTree`)                     */
/* ------------------------------------------------------------------ */

export interface UseDataroomFoldersTreeResult {
  folders: DataroomFolderWithDocuments[];
  loading: boolean;
  error: Error | null;
}

/** Nested folder tree (+ documents) for the sidebar/selection FileTrees. */
export function useDataroomFoldersTree(options: {
  dataroomId: string;
}): UseDataroomFoldersTreeResult {
  const { dataroomId } = options;
  const dataroomFolders = useDataroomsStore((state) => state.dataroomFolders);
  const dataroomDocuments = useDataroomsStore((state) => state.dataroomDocuments);
  const documents = useDocumentsStore((state) => state.documents);

  return useMemo(() => {
    void documents;
    const tree = buildDataroomFoldersTree(dataroomId) as DataroomFolderWithDocuments[];
    return { folders: tree, loading: false, error: null };
  }, [dataroomId, dataroomFolders, dataroomDocuments, documents]);
}

/* ------------------------------------------------------------------ */
/* Folder parents (upstream `useDataroomFolderWithParents`)            */
/* ------------------------------------------------------------------ */

export interface UseDataroomFolderWithParentsResult {
  folders: { name: string; path: string; hierarchicalIndex: string | null }[];
  loading: boolean;
  error: Error | null;
}

/** Ancestor chain of the active folder path (breadcrumb state source). */
export function useDataroomFolderWithParents(options: {
  name: string[];
  dataroomId: string;
}): UseDataroomFolderWithParentsResult {
  const { name, dataroomId } = options;
  const dataroomFolders = useDataroomsStore((state) => state.dataroomFolders);

  return useMemo(() => {
    const chain =
      name && name.length > 0
        ? buildDataroomFolderParents(dataroomId, name)
        : [];
    return { folders: chain, loading: false, error: null };
  }, [dataroomId, name, dataroomFolders]);
}

/* ------------------------------------------------------------------ */
/* Dataroom links (upstream `useDataroomLinks`)                        */
/* ------------------------------------------------------------------ */

export interface UseDataroomLinksResult {
  links: {
    id: string;
    name: string | null;
    slug: string;
    domainId: string | null;
    domainSlug: string | null;
    isArchived: boolean;
  }[];
  loading: boolean;
  error: Error | null;
}

/**
 * Active dataroom links (the Generate Index dialog's link picker): the
 * documents-store link slice filtered to `DATAROOM_LINK` rows of the
 * dataroom, newest-first.
 */
export function useDataroomLinks(dataroomId: string): UseDataroomLinksResult {
  const links = useDocumentsStore((state) => state.links);
  const domains = useDocumentsStore((state) => {
    void state;
    return null;
  });

  return useMemo(() => {
    void domains;
    const dataroomLinks = links
      .filter((link) => link.linkType === "DATAROOM_LINK" && link.dataroomId === dataroomId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((link) => ({
        id: link.id,
        name: link.name ?? null,
        slug: link.slug,
        domainId: link.domainId ?? null,
        domainSlug: link.domainSlug ?? null,
        isArchived: link.isArchived,
      }));
    return { links: dataroomLinks, loading: false, error: null };
  }, [links, dataroomId]);
}


/* ------------------------------------------------------------------ */
/* Dataroom document overview (upstream `useDataroomDocumentOverview`)  */
/* ------------------------------------------------------------------ */

export interface DataroomDocumentOverviewResult {
  /** The DataroomDocument join-row id (the route param). */
  dataroomDocumentId: string | undefined;
  /** The underlying workspace document id (threads the P-07 endpoints). */
  documentId: string | undefined;
  /** The workspace document row (upstream `prismaDocument`). */
  document: ReturnType<typeof useDocumentsStore.getState>["documents"][number] | undefined;
  /** The document's primary version (upstream `document.primaryVersion`). */
  primaryVersion: ReturnType<typeof useDocumentsStore.getState>["versions"][number] | undefined;
  dataroom: { id: string; name: string } | undefined;
  dataroomFolder: { id: string; name: string; path: string } | null;
  counts: { links: number; views: number; otherViewCount: number } | undefined;
  loading: boolean;
  /** `{status: 400}` when the join row is unknown (upstream API contract). */
  error: { status: number } | null;
}

/**
 * Resolves a dataroom document detail overview from the route's
 * DataroomDocument id: the join row → underlying document + primary version
 * → dataroom + folder + counts. Unknown ids resolve a 400-shaped error so
 * the page renders its error surface (upstream 404s redirect to the
 * documents list via the hook's onError).
 */
export function useDataroomDocumentOverview({
  dataroomId,
  dataroomDocumentId,
}: {
  dataroomId: string;
  dataroomDocumentId: string;
}): DataroomDocumentOverviewResult {
  const dataroomDocuments = useDataroomsStore((state) => state.dataroomDocuments);
  const datarooms = useDataroomsStore((state) => state.datarooms);
  const dataroomFolders = useDataroomsStore((state) => state.dataroomFolders);
  const documents = useDocumentsStore((state) => state.documents);
  const versions = useDocumentsStore((state) => state.versions);
  const links = useDocumentsStore((state) => state.links);
  const visits = useDocumentsStore((state) => {
    void state;
    return null;
  });

  return useMemo(() => {
    void visits;
    const joinRow = dataroomDocuments.find(
      (row) => row.id === dataroomDocumentId && row.dataroomId === dataroomId,
    );
    if (!joinRow) {
      return {
        dataroomDocumentId,
        documentId: undefined,
        document: undefined,
        primaryVersion: undefined,
        dataroom: undefined,
        dataroomFolder: null,
        counts: undefined,
        loading: false,
        error: { status: 400 },
      };
    }
    const document = documents.find((candidate) => candidate.id === joinRow.documentId);
    const documentVersions = versions
      .filter((version) => version.documentId === joinRow.documentId)
      .sort((a, b) => b.versionNumber - a.versionNumber);
    const primaryVersion = documentVersions[0];
    const dataroom = datarooms.find((room) => room.id === dataroomId);
    const folder = joinRow.folderId
      ? (dataroomFolders.find((row) => row.id === joinRow.folderId) ?? null)
      : null;
    const documentLinks = links.filter((link) => link.documentId === joinRow.documentId);
    return {
      dataroomDocumentId,
      documentId: joinRow.documentId,
      document,
      primaryVersion,
      dataroom: dataroom ? { id: dataroom.id, name: dataroom.name } : undefined,
      dataroomFolder: folder ? { id: folder.id, name: folder.name, path: folder.path } : null,
      counts: {
        links: documentLinks.length,
        views: document?._count?.views ?? 0,
        otherViewCount: 0,
      },
      loading: false,
      error: null,
    };
  }, [
    dataroomId,
    dataroomDocumentId,
    dataroomDocuments,
    datarooms,
    dataroomFolders,
    documents,
    versions,
    links,
    visits,
  ]);
}

/** Re-export for the sidebar tree's mixed-item sorter (upstream identical). */
export { sortByIndexThenName };
