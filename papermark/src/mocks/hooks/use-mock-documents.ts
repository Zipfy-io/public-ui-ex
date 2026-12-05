/**
 * Papermark UI Clone — Mock Data Layer: documents hooks (MOCK-003.1).
 *
 * Replaces the severed upstream data hooks (`lib/[folded-segment]/use-documents.ts`,
 * `use-document.ts`, `use-folders.ts`, `use-link.ts`, the links listing and
 * the document version history) with typed state + action callbacks backed by
 * the `@/mocks/stores/documents-store` Zustand store.
 *
 * The first consumption of every hook kicks off a single ~300ms simulated
 * fetch (module-level, once per session) so components observe the same
 * `loading → data` lifecycle as the SWR-backed upstream hooks; afterwards the
 * store state is available synchronously and mutations flip the per-action
 * pending flags exported by `useMockDocuments()`.
 */

import { useMemo, useSyncExternalStore } from "react";

import { simulateAsync } from "@/mocks/simulate-async";

import type {
  Document,
  DocumentLink,
  DocumentVersion,
  FolderWithCount,
} from "@/mocks/schemas";
import type {
  DocumentsStoreState,
  FolderTreeNode,
} from "@/mocks/stores/documents-store";
import { useDocumentsStore } from "@/mocks/stores/documents-store";

/* ------------------------------------------------------------------ */
/* First-fetch simulation                                              */
/* ------------------------------------------------------------------ */

let documentsHydrated = false;
let documentsHydrationStarted = false;
const documentsHydrationListeners = new Set<() => void>();

function startDocumentsHydration(): void {
  if (documentsHydrationStarted) return;
  documentsHydrationStarted = true;
  void simulateAsync(true).then(() => {
    documentsHydrated = true;
    for (const listener of documentsHydrationListeners) listener();
  });
}

function subscribeToDocumentsHydration(onStoreChange: () => void): () => void {
  startDocumentsHydration();
  documentsHydrationListeners.add(onStoreChange);
  return () => {
    documentsHydrationListeners.delete(onStoreChange);
  };
}

/** `true` once the simulated first documents fetch has resolved. */
function useDocumentsHydration(): boolean {
  return useSyncExternalStore(
    subscribeToDocumentsHydration,
    () => documentsHydrated,
    () => false,
  );
}

/* ------------------------------------------------------------------ */
/* Master hook                                                         */
/* ------------------------------------------------------------------ */

export interface UseMockDocumentsResult extends DocumentsStoreState {}

/**
 * Full documents store access: domain state, per-action pending flags and
 * every action callback (upload/link/folder/trash/version lifecycle).
 */
export function useMockDocuments(): UseMockDocumentsResult {
  useDocumentsHydration();
  return useDocumentsStore();
}

/* ------------------------------------------------------------------ */
/* Documents listing (upstream `useDocuments` / `useFolderDocuments`)  */
/* ------------------------------------------------------------------ */

export interface UseDocumentsResult {
  /** Active documents of the folder (or the root listing when `null`). */
  documents: Document[];
  /** Child folders of the current folder (upstream response `folders`). */
  folders: FolderWithCount[];
  loading: boolean;
  error: null;
}

/**
 * Documents + child folders of the given folder. Omit or pass `null` for the
 * root listing, mirroring `/documents` and `/documents/folder/<name>` views.
 */
export function useDocuments(folderId?: string | null): UseDocumentsResult {
  const hydrated = useDocumentsHydration();
  const allDocuments = useDocumentsStore((state) => state.documents);
  const allFolders = useDocumentsStore((state) => state.folders);
  const selectDocumentsByFolder = useDocumentsStore((state) => state.getDocumentsByFolder);

  const activeFolderId = folderId ?? null;
  const documents = useMemo(
    () => selectDocumentsByFolder(activeFolderId),
    [selectDocumentsByFolder, allDocuments, allFolders, activeFolderId],
  );
  const folders = useMemo(
    () => allFolders.filter((folder) => folder.parentId === activeFolderId && folder.deletedAt === null),
    [allFolders, activeFolderId],
  );

  return { documents, folders, loading: !hydrated, error: null };
}

/* ------------------------------------------------------------------ */
/* Single document (upstream `useDocument`)                            */
/* ------------------------------------------------------------------ */

export interface UseDocumentResult {
  document: Document | undefined;
  /** Latest version of the document (upstream `versions[0]`). */
  primaryVersion: DocumentVersion | undefined;
  /** Full version history, newest first. */
  versions: DocumentVersion[];
  loading: boolean;
  error: null;
}

export function useDocument(documentId?: string): UseDocumentResult {
  const hydrated = useDocumentsHydration();
  const documents = useDocumentsStore((state) => state.documents);
  const allVersions = useDocumentsStore((state) => state.versions);

  const result = useMemo(() => {
    const document = documentId
      ? documents.find((candidate) => candidate.id === documentId)
      : undefined;
    const versions = documentId
      ? allVersions
          .filter((version) => version.documentId === documentId)
          .sort((a, b) => b.versionNumber - a.versionNumber)
      : [];
    return { document, primaryVersion: versions[0], versions };
  }, [documents, allVersions, documentId]);

  return { ...result, loading: documentId ? !hydrated : false, error: null };
}

/* ------------------------------------------------------------------ */
/* Document links (upstream links listing on the document page)        */
/* ------------------------------------------------------------------ */

export interface UseDocumentLinksResult {
  links: DocumentLink[];
  loading: boolean;
  error: null;
}

/** All non-deleted links (archived included) of the given document. */
export function useDocumentLinks(documentId?: string): UseDocumentLinksResult {
  const hydrated = useDocumentsHydration();
  const links = useDocumentsStore((state) => state.links);

  const scopedLinks = useMemo(
    () =>
      documentId
        ? links.filter((link) => link.documentId === documentId && link.deletedAt === null)
        : [],
    [links, documentId],
  );

  return { links: scopedLinks, loading: documentId ? !hydrated : false, error: null };
}

/* ------------------------------------------------------------------ */
/* Single link (upstream `use-link.ts` context)                        */
/* ------------------------------------------------------------------ */

export interface UseLinkResult {
  link: DocumentLink | undefined;
  loading: boolean;
  error: null;
}

export function useLink(linkId?: string): UseLinkResult {
  const hydrated = useDocumentsHydration();
  const links = useDocumentsStore((state) => state.links);

  const link = useMemo(
    () => (linkId ? links.find((candidate) => candidate.id === linkId) : undefined),
    [links, linkId],
  );

  return { link, loading: linkId ? !hydrated : false, error: null };
}

/* ------------------------------------------------------------------ */
/* Folder tree (upstream `useFolders`)                                 */
/* ------------------------------------------------------------------ */

export interface UseFoldersResult {
  folders: FolderTreeNode[];
  loading: boolean;
  error: null;
}

/** Nested root-level folder tree with child folders and document stubs. */
export function useFolders(): UseFoldersResult {
  const hydrated = useDocumentsHydration();
  const foldersSlice = useDocumentsStore((state) => state.folders);
  const documentsSlice = useDocumentsStore((state) => state.documents);
  const selectFolderTree = useDocumentsStore((state) => state.getFolderTree);

  const folders = useMemo(
    () => selectFolderTree(),
    [selectFolderTree, foldersSlice, documentsSlice],
  );

  return { folders, loading: !hydrated, error: null };
}

/* ------------------------------------------------------------------ */
/* Version history (upstream versions endpoint on the document page)   */
/* ------------------------------------------------------------------ */

export interface UseDocumentVersionHistoryResult {
  /** Version history of the document, newest first. */
  versions: DocumentVersion[];
  loading: boolean;
  error: null;
}

export function useDocumentVersionHistory(documentId?: string): UseDocumentVersionHistoryResult {
  const hydrated = useDocumentsHydration();
  const versions = useDocumentsStore((state) => state.versions);

  const history = useMemo(() => {
    if (!documentId) return [];
    return versions
      .filter((version) => version.documentId === documentId)
      .sort((a, b) => b.versionNumber - a.versionNumber);
  }, [versions, documentId]);

  return { versions: history, loading: documentId ? !hydrated : false, error: null };
}
