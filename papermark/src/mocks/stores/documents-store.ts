/**
 * Papermark UI Clone — Mock Data Layer: documents Zustand store (MOCK-003.1).
 *
 * Owns the documents domain: documents, folders, document versions and
 * document/dataroom links, seeded from `@/mocks/seed` and mutated through
 * latency-simulated actions (`simulateAsync`, ~300ms ±80ms jitter) so feature
 * components exercise realistic pending → success transitions in place of the
 * severed upstream SWR mutations.
 *
 * Status conventions (1:1 upstream Prisma semantics):
 * - trash: `deletedAt !== null` (restorable)
 * - archive: `archivedAt !== null` (hidden from the main documents list)
 * - permanent delete: only from trash — removes the document plus its
 *   versions and links
 *
 * Derived counters (`Document._count.links/versions`,
 * `FolderWithCount._count.documents/childFolders`) are reconciled after every
 * mutation, mirroring the seed reconciliation pass in `@/mocks/seed`.
 */

import { create } from "zustand";

import { generateId } from "@/lib/id";

import type {
  Document,
  DocumentLink,
  DocumentType,
  DocumentVersion,
  FolderWithCount,
} from "@/mocks/schemas";
import {
  createRuntimeLinkSlug,
  SEED_DOCUMENT_LINKS,
  SEED_DOCUMENT_VERSIONS,
  SEED_DOCUMENTS,
  SEED_FOLDERS,
  SEED_TEAMS,
  SEED_USERS,
} from "@/mocks/seed";
import { simulateAsync } from "@/mocks/simulate-async";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

/** Payload for `uploadDocument` (mirrors the upstream upload dialog fields). */
export interface UploadDocumentInput {
  name: string;
  contentType: string;
  folderId?: string | null;
  numPages?: number | null;
  fileSize?: number | null;
  description?: string | null;
}

/**
 * Editable link settings accepted by `createLink` / `updateLinkSettings`.
 * Includes every viewer-facing control (protection, access lists, feedback,
 * agreement, watermark, metatags, conversation/upload/index toggles, …) that
 * the upstream link sheet edits. Identity, ownership, timestamps and counts
 * are store-managed and cannot be patched.
 */
export type DocumentLinkSettingsPatch = Partial<
  Omit<
    DocumentLink,
    | "id"
    | "slug"
    | "linkType"
    | "documentId"
    | "dataroomId"
    | "domainId"
    | "domainSlug"
    | "teamId"
    | "createdAt"
    | "updatedAt"
    | "deletedAt"
    | "_count"
  >
>;

/** Lightweight document entry embedded in the folder tree nodes. */
export interface FolderTreeDocument {
  id: string;
  name: string;
  folderId: string | null;
}

/** Upstream `FolderWithDocuments` (use-folders.ts) over `FolderWithCount`. */
export interface FolderTreeNode extends FolderWithCount {
  childFolders: FolderTreeNode[];
  documents: FolderTreeDocument[];
}

/** One boolean pending flag per store action. */
export interface DocumentsLoadingState {
  isUploading: boolean;
  isCreatingLink: boolean;
  isUpdatingLink: boolean;
  isMoving: boolean;
  isCreatingFolder: boolean;
  isRenamingFolder: boolean;
  isDeletingFolder: boolean;
  isTrashing: boolean;
  isDeleting: boolean;
  isRestoring: boolean;
  isArchiving: boolean;
  isAddingVersion: boolean;
}

export interface DocumentsStoreState extends DocumentsLoadingState {
  documents: Document[];
  folders: FolderWithCount[];
  versions: DocumentVersion[];
  links: DocumentLink[];
  /**
   * Hidden folder ids (upstream `Folder.hiddenInAllDocuments` at pin
   * `ed19717`). The clone's M2 schema carries no per-folder flag, so the
   * hidden set lives as a store slice; hidden documents use the seeded
   * `hiddenFromToolbox` marker instead.
   */
  hiddenFolderIds: string[];

  /* Actions (all latency-simulated via `simulateAsync`). */
  uploadDocument(input: UploadDocumentInput): Promise<Document>;
  createLink(documentId: string, settings?: DocumentLinkSettingsPatch): Promise<DocumentLink>;
  /** Creates a link for a dataroom (`DATAROOM_LINK`) with upstream default props. */
  createDataroomLink(dataroomId: string, settings?: DocumentLinkSettingsPatch): Promise<DocumentLink>;
  updateLinkSettings(linkId: string, settings: DocumentLinkSettingsPatch): Promise<DocumentLink | null>;
  moveDocumentsToFolder(documentIds: string[], folderId: string | null): Promise<void>;
  createFolder(name: string, parentId?: string | null): Promise<FolderWithCount>;
  renameFolder(folderId: string, name: string): Promise<FolderWithCount | null>;
  deleteFolder(folderId: string): Promise<void>;
  trashDocument(documentId: string): Promise<Document | null>;
  deleteDocument(documentId: string): Promise<boolean>;
  restoreDocument(documentId: string): Promise<Document | null>;
  archiveDocument(documentId: string): Promise<Document | null>;
  addDocumentVersion(documentId: string, name: string): Promise<DocumentVersionResult | null>;
  renameDocument(documentId: string, name: string): Promise<Document | null>;
  hideDocument(documentId: string): Promise<Document | null>;
  unhideDocument(documentId: string): Promise<Document | null>;
  hideFolder(folderId: string): Promise<void>;
  unhideFolder(folderId: string): Promise<void>;
  unhideDocuments(documentIds: string[]): Promise<void>;
  unhideFolders(folderIds: string[]): Promise<void>;
  deleteDocumentForever(documentId: string): Promise<boolean>;

  /* Selectors (synchronous; call via `useDocumentsStore.getState()` or hooks). */
  getDocumentsByFolder(folderId: string | null): Document[];
  getDocument(documentId: string): Document | undefined;
  getLinksForDocument(documentId: string): DocumentLink[];
  getLink(linkId: string): DocumentLink | undefined;
  getFolderTree(): FolderTreeNode[];
  getTrashedDocuments(): Document[];
  getHiddenDocuments(): Document[];
  getHiddenFolders(): FolderWithCount[];
}

/** Result of `addDocumentVersion` — the bumped document plus the new version. */
export interface DocumentVersionResult {
  document: Document;
  version: DocumentVersion;
}

/* ------------------------------------------------------------------ */
/* Internal helpers                                                    */
/* ------------------------------------------------------------------ */

const DEFAULT_TEAM_ID = SEED_TEAMS[0].id;
const DEFAULT_OWNER_ID = SEED_USERS[0].id;

function nowIso(): string {
  return new Date().toISOString();
}

/** Derives the upstream `DocumentType` from an uploaded file's mime type. */
function deriveDocumentType(contentType: string): DocumentType {
  const mime = contentType.toLowerCase();
  if (mime.includes("spreadsheetml") || mime.includes("ms-excel") || mime === "text/csv") {
    return "excel";
  }
  if (mime.startsWith("image/")) {
    return "image";
  }
  if (mime === "text/html") {
    return "html";
  }
  if (mime.includes("notion")) {
    return "notion";
  }
  return "pdf";
}

function versionFileExtension(type: DocumentType): string {
  return type === "excel" ? "xlsx" : "pdf";
}

/**
 * Computes `path` / `folderList` for a folder by walking its ancestor chain
 * inside the given (final-name) folder collection.
 */
function buildFolderIdentity(
  folders: FolderWithCount[],
  folder: Pick<FolderWithCount, "name" | "parentId">,
): Pick<FolderWithCount, "path" | "folderList"> {
  const ancestorNames: string[] = [];
  const visited = new Set<string>();
  let cursorId: string | null = folder.parentId;
  while (cursorId !== null && !visited.has(cursorId)) {
    visited.add(cursorId);
    const parent = folders.find((candidate) => candidate.id === cursorId);
    if (!parent) break;
    ancestorNames.unshift(parent.name);
    cursorId = parent.parentId;
  }
  const folderList = [...ancestorNames, folder.name];
  return { path: folderList.join("/"), folderList };
}

/** Collects a folder id plus every transitive child folder id. */
function collectFolderSubtreeIds(
  folders: ReadonlyArray<Pick<FolderWithCount, "id" | "parentId">>,
  rootId: string,
): Set<string> {
  const ids = new Set<string>([rootId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const folder of folders) {
      if (folder.parentId !== null && ids.has(folder.parentId) && !ids.has(folder.id)) {
        ids.add(folder.id);
        grew = true;
      }
    }
  }
  return ids;
}

/**
 * Recomputes the derived counters after a mutation, following the seed
 * reconciliation conventions: `Document._count.links` skips archived links,
 * and folder counters only see non-deleted documents / child folders.
 */
function reconcileCounts(
  documents: Document[],
  folders: FolderWithCount[],
  versions: DocumentVersion[],
  links: DocumentLink[],
): { documents: Document[]; folders: FolderWithCount[] } {
  return {
    documents: documents.map((doc) => ({
      ...doc,
      _count: {
        links: links.filter((link) => link.documentId === doc.id && !link.isArchived).length,
        views: doc._count.views,
        versions: versions.filter((version) => version.documentId === doc.id).length,
        datarooms: doc._count.datarooms,
      },
    })),
    folders: folders.map((folder) => ({
      ...folder,
      _count: {
        documents: documents.filter((doc) => doc.folderId === folder.id && doc.deletedAt === null).length,
        childFolders: folders.filter((child) => child.parentId === folder.id && child.deletedAt === null).length,
      },
    })),
  };
}

/** Builds the document + initial version row produced by `uploadDocument`. */
function buildUploadedDocument(input: UploadDocumentInput): DocumentVersionResult {
  const now = nowIso();
  const type = deriveDocumentType(input.contentType);
  const document: Document = {
    id: `doc_${generateId(12)}`,
    name: input.name,
    description: input.description ?? null,
    folderId: input.folderId ?? null,
    ownerId: DEFAULT_OWNER_ID,
    contentType: input.contentType,
    type,
    versionNumber: 1,
    numPages: input.numPages ?? null,
    fileSize: input.fileSize ?? null,
    isDownloadAllowed: false,
    downloadOnly: false,
    hiddenFromToolbox: false,
    disableNotification: false,
    onlyDirectLinks: false,
    language: "en",
    orderIndex: null,
    hierarchicalIndex: null,
    teamId: DEFAULT_TEAM_ID,
    createdAt: now,
    updatedAt: now,
    archivedAt: null,
    deletedAt: null,
    _count: { links: 0, views: 0, versions: 1, datarooms: 0 },
  };
  const version: DocumentVersion = {
    id: `ver_${generateId(12)}`,
    documentId: document.id,
    versionNumber: 1,
    type,
    hasPages: input.numPages !== null,
    numPages: input.numPages ?? null,
    file: `/files/${document.id}/v1.${versionFileExtension(type)}`,
    previewFile: null,
    isVertical: false,
    createdAt: now,
    updatedAt: now,
  };
  return { document, version };
}

/** Builds a fresh document link from upstream default link props + a patch. */
function buildCreatedLink(
  documentId: string,
  settings: DocumentLinkSettingsPatch,
  dataroomIdOverride?: string,
): DocumentLink {
  const now = nowIso();
  const link: DocumentLink = {
    id: `link_${generateId(12)}`,
    name: settings.name ?? "Untitled Link",
    slug: createRuntimeLinkSlug(),
    linkType: "DOCUMENT_LINK",
    documentId,
    dataroomId: null,    domainId: null,
    domainSlug: null,
    expiresAt: null,
    password: null,
    emailProtected: false,
    emailAuthenticated: false,
    allowDownload: false,
    allowList: [],
    denyList: [],
    enableNotification: false,
    enableFeedback: false,
    enableQuestion: false,
    questionText: null,
    questionType: null,
    enableAgreement: false,
    agreementId: null,
    enableScreenshotProtection: false,
    enableConfidentialView: false,
    enableCustomMetatag: false,
    metaTitle: null,
    metaDescription: null,
    metaImage: null,
    metaFavicon: null,
    welcomeMessage: null,
    brandId: null,
    dataroomBrandId: null,
    showBanner: true,
    enableWatermark: false,
    watermarkConfig: null,
    audienceType: "GENERAL",
    groupId: null,
    enableConversation: false,
    enableUpload: false,
    enableIndexFile: false,
    isArchived: false,
    teamId: DEFAULT_TEAM_ID,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    _count: { views: 0 },
  };
  const dataroomOverrides = dataroomIdOverride
    ? { linkType: "DATAROOM_LINK" as const, documentId: null, dataroomId: dataroomIdOverride }
    : {};
  return { ...link, ...settings, ...dataroomOverrides };
}

/** Builds a new `DATAROOM_LINK` row for a dataroom (link-sheet DATAROOM mode). */
function buildCreatedDataroomLink(
  dataroomId: string,
  settings: DocumentLinkSettingsPatch,
): DocumentLink {
  return buildCreatedLink("", settings, dataroomId);
}

/** Builds a new folder with its ancestor-aware `path` / `folderList`. */
function buildCreatedFolder(
  folders: FolderWithCount[],
  name: string,
  parentId: string | null,
): FolderWithCount {
  const now = nowIso();
  const folder: FolderWithCount = {
    id: `f_${generateId(10)}`,
    name,
    parentId,
    teamId: DEFAULT_TEAM_ID,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    _count: { documents: 0, childFolders: 0 },
    path: name,
    folderList: [name],
  };
  return { ...folder, ...buildFolderIdentity(folders, folder) };
}

/* ------------------------------------------------------------------ */
/* Store                                                               */
/* ------------------------------------------------------------------ */

export const useDocumentsStore = create<DocumentsStoreState>()((set, get) => ({
  documents: [...SEED_DOCUMENTS],
  folders: [...SEED_FOLDERS],
  versions: [...SEED_DOCUMENT_VERSIONS],
  links: [...SEED_DOCUMENT_LINKS],
  hiddenFolderIds: [],

  isUploading: false,
  isCreatingLink: false,
  isUpdatingLink: false,
  isMoving: false,
  isCreatingFolder: false,
  isRenamingFolder: false,
  isDeletingFolder: false,
  isTrashing: false,
  isDeleting: false,
  isRestoring: false,
  isArchiving: false,
  isAddingVersion: false,

  /* --------------------------- actions --------------------------- */

  /** Creates a document (prepended to the list) plus its initial version. */
  uploadDocument: async (input) => {
    set({ isUploading: true });
    const created = await simulateAsync(() => buildUploadedDocument(input));
    set((state) => {
      const documents = [created.document, ...state.documents];
      const versions = [created.version, ...state.versions];
      const counts = reconcileCounts(documents, state.folders, versions, state.links);
      return { documents: counts.documents, folders: counts.folders, versions, isUploading: false };
    });
    return created.document;
  },

  /** Creates a link for a document with upstream default props + settings. */
  createLink: async (documentId, settings) => {
    set({ isCreatingLink: true });
    const created = await simulateAsync(() => buildCreatedLink(documentId, settings ?? {}));
    set((state) => {
      const links = [created, ...state.links];
      const counts = reconcileCounts(state.documents, state.folders, state.versions, links);
      return { documents: counts.documents, folders: counts.folders, links, isCreatingLink: false };
    });
    return created;
  },

  /** Creates a dataroom link (`DATAROOM_LINK`) with upstream default props. */
  createDataroomLink: async (dataroomId, settings) => {
    set({ isCreatingLink: true });
    const created = await simulateAsync(() => buildCreatedDataroomLink(dataroomId, settings ?? {}));
    set((state) => {
      const links = [created, ...state.links];
      const counts = reconcileCounts(state.documents, state.folders, state.versions, links);
      return { documents: counts.documents, folders: counts.folders, links, isCreatingLink: false };
    });
    return created;
  },

  /** Patches a link's settings (incl. advanced controls), bumping `updatedAt`. */
  updateLinkSettings: async (linkId, settings) => {
    set({ isUpdatingLink: true });
    const updated = await simulateAsync((): DocumentLink | null => {
      const existing = get().links.find((link) => link.id === linkId);
      if (!existing) return null;
      return { ...existing, ...settings, updatedAt: nowIso() };
    });
    if (!updated) {
      set({ isUpdatingLink: false });
      return null;
    }
    set((state) => {
      const links = state.links.map((link) => (link.id === updated.id ? updated : link));
      const counts = reconcileCounts(state.documents, state.folders, state.versions, links);
      return { documents: counts.documents, folders: counts.folders, links, isUpdatingLink: false };
    });
    return updated;
  },

  /**
   * Moves documents into a folder (`folderId`) or back to the root listing
   * (`folderId === null`). Trashed documents are skipped; an unknown target
   * folder is a no-op.
   */
  moveDocumentsToFolder: async (documentIds, folderId) => {
    set({ isMoving: true });
    const targetIds = new Set(documentIds);
    await simulateAsync(true);
    const state = get();
    const folderExists =
      folderId === null || state.folders.some((folder) => folder.id === folderId && folder.deletedAt === null);
    if (!folderExists) {
      set({ isMoving: false });
      return;
    }
    const now = nowIso();
    const documents = state.documents.map((doc) =>
      targetIds.has(doc.id) && doc.deletedAt === null ? { ...doc, folderId, updatedAt: now } : doc,
    );
    const counts = reconcileCounts(documents, state.folders, state.versions, state.links);
    set({ documents: counts.documents, folders: counts.folders, isMoving: false });
  },

  /** Creates a folder under `parentId` (or at the root when omitted). */
  createFolder: async (name, parentId) => {
    set({ isCreatingFolder: true });
    const created = await simulateAsync(() => buildCreatedFolder(get().folders, name, parentId ?? null));
    set((state) => {
      const folders = [...state.folders, created];
      const counts = reconcileCounts(state.documents, folders, state.versions, state.links);
      return { documents: counts.documents, folders: counts.folders, isCreatingFolder: false };
    });
    return created;
  },

  /** Renames a folder and refreshes `path` / `folderList` for its subtree. */
  renameFolder: async (folderId, name) => {
    set({ isRenamingFolder: true });
    await simulateAsync(true);
    const state = get();
    const target = state.folders.find((folder) => folder.id === folderId);
    if (!target) {
      set({ isRenamingFolder: false });
      return null;
    }
    const now = nowIso();
    const subtreeIds = collectFolderSubtreeIds(state.folders, folderId);
    const foldersRenamed = state.folders.map((folder) =>
      folder.id === folderId ? { ...folder, name, updatedAt: now } : folder,
    );
    const folders = foldersRenamed.map((folder) =>
      subtreeIds.has(folder.id) ? { ...folder, ...buildFolderIdentity(foldersRenamed, folder) } : folder,
    );
    const counts = reconcileCounts(state.documents, folders, state.versions, state.links);
    set({ documents: counts.documents, folders: counts.folders, isRenamingFolder: false });
    return folders.find((folder) => folder.id === folderId) ?? null;
  },

  /**
   * Deletes a folder subtree (soft delete) and trashes the documents it
   * contains, mirroring the upstream folder deletion flow.
   */
  deleteFolder: async (folderId) => {
    set({ isDeletingFolder: true });
    await simulateAsync(true);
    const state = get();
    const target = state.folders.find((folder) => folder.id === folderId);
    if (!target) {
      set({ isDeletingFolder: false });
      return;
    }
    const now = nowIso();
    const subtreeIds = collectFolderSubtreeIds(state.folders, folderId);
    const folders = state.folders.map((folder) =>
      subtreeIds.has(folder.id) ? { ...folder, deletedAt: now, updatedAt: now } : folder,
    );
    const documents = state.documents.map((doc) =>
      doc.folderId !== null && subtreeIds.has(doc.folderId) && doc.deletedAt === null
        ? { ...doc, deletedAt: now, updatedAt: now }
        : doc,
    );
    const counts = reconcileCounts(documents, folders, state.versions, state.links);
    set({ documents: counts.documents, folders: counts.folders, isDeletingFolder: false });
  },

  /** Moves a document to trash (`deletedAt`), restorable via `restoreDocument`. */
  trashDocument: async (documentId) => {
    set({ isTrashing: true });
    await simulateAsync(true);
    const state = get();
    const target = state.documents.find((doc) => doc.id === documentId);
    if (!target) {
      set({ isTrashing: false });
      return null;
    }
    const now = nowIso();
    const documents = state.documents.map((doc) =>
      doc.id === documentId ? { ...doc, deletedAt: now, updatedAt: now } : doc,
    );
    const counts = reconcileCounts(documents, state.folders, state.versions, state.links);
    set({ documents: counts.documents, folders: counts.folders, isTrashing: false });
    return get().documents.find((doc) => doc.id === documentId) ?? null;
  },

  /**
   * Permanently removes a trashed document together with its versions and
   * links. Documents outside the trash are rejected (no-op → `false`).
   */
  deleteDocument: async (documentId) => {
    set({ isDeleting: true });
    await simulateAsync(true);
    const state = get();
    const target = state.documents.find((doc) => doc.id === documentId);
    if (!target || target.deletedAt === null) {
      set({ isDeleting: false });
      return false;
    }
    const documents = state.documents.filter((doc) => doc.id !== documentId);
    const versions = state.versions.filter((version) => version.documentId !== documentId);
    const links = state.links.filter((link) => link.documentId !== documentId);
    const counts = reconcileCounts(documents, state.folders, versions, links);
    set({
      documents: counts.documents,
      folders: counts.folders,
      versions,
      links,
      isDeleting: false,
    });
    return true;
  },

  /** Restores a trashed document back to its folder. */
  restoreDocument: async (documentId) => {
    set({ isRestoring: true });
    await simulateAsync(true);
    const state = get();
    const target = state.documents.find((doc) => doc.id === documentId);
    if (!target || target.deletedAt === null) {
      set({ isRestoring: false });
      return null;
    }
    const now = nowIso();
    const documents = state.documents.map((doc) =>
      doc.id === documentId ? { ...doc, deletedAt: null, updatedAt: now } : doc,
    );
    const counts = reconcileCounts(documents, state.folders, state.versions, state.links);
    set({ documents: counts.documents, folders: counts.folders, isRestoring: false });
    return get().documents.find((doc) => doc.id === documentId) ?? null;
  },

  /** Archives a document (`archivedAt`), hiding it from the main list. */
  archiveDocument: async (documentId) => {
    set({ isArchiving: true });
    await simulateAsync(true);
    const state = get();
    const target = state.documents.find((doc) => doc.id === documentId);
    if (!target || target.archivedAt !== null) {
      set({ isArchiving: false });
      return null;
    }
    const now = nowIso();
    const documents = state.documents.map((doc) =>
      doc.id === documentId ? { ...doc, archivedAt: now, updatedAt: now } : doc,
    );
    const counts = reconcileCounts(documents, state.folders, state.versions, state.links);
    set({ documents: counts.documents, folders: counts.folders, isArchiving: false });
    return get().documents.find((doc) => doc.id === documentId) ?? null;
  },

  /**
   * Uploads a new version for a document: bumps `versionNumber`, renames the
   * document to `name`, and appends the version row to the history.
   */
  addDocumentVersion: async (documentId, name) => {
    set({ isAddingVersion: true });
    const created = await simulateAsync((): DocumentVersionResult | null => {
      const target = get().documents.find((doc) => doc.id === documentId);
      if (!target) return null;
      const now = nowIso();
      const versionNumber = target.versionNumber + 1;
      const version: DocumentVersion = {
        id: `ver_${generateId(12)}`,
        documentId,
        versionNumber,
        type: target.type,
        hasPages: target.numPages !== null,
        numPages: target.numPages,
        file: `/files/${documentId}/v${versionNumber}.${versionFileExtension(target.type)}`,
        previewFile: null,
        isVertical: false,
        createdAt: now,
        updatedAt: now,
      };
      const document: Document = { ...target, name, versionNumber, updatedAt: now };
      return { document, version };
    });
    if (!created) {
      set({ isAddingVersion: false });
      return null;
    }
    set((state) => {
      const documents = state.documents.map((doc) => (doc.id === documentId ? created.document : doc));
      const versions = [...state.versions, created.version];
      const counts = reconcileCounts(documents, state.folders, versions, state.links);
      return { documents: counts.documents, folders: counts.folders, versions, isAddingVersion: false };
    });
    return created;
  },

  /**
   * Hides a document from All Documents (upstream `hiddenInAllDocuments`;
   * clone marker: `hiddenFromToolbox`), restorable via `unhideDocument`.
   */
  hideDocument: async (documentId) => {
    await simulateAsync(true);
    const state = get();
    const target = state.documents.find((doc) => doc.id === documentId);
    if (!target || target.deletedAt !== null) return null;
    const now = nowIso();
    const documents = state.documents.map((doc) =>
      doc.id === documentId ? { ...doc, hiddenFromToolbox: true, updatedAt: now } : doc,
    );
    set({ documents });
    return get().documents.find((doc) => doc.id === documentId) ?? null;
  },

  /** Shows a hidden document again in All Documents. */
  unhideDocument: async (documentId) => {
    await simulateAsync(true);
    const state = get();
    const target = state.documents.find((doc) => doc.id === documentId);
    if (!target) return null;
    const now = nowIso();
    const documents = state.documents.map((doc) =>
      doc.id === documentId ? { ...doc, hiddenFromToolbox: false, updatedAt: now } : doc,
    );
    set({ documents });
    return get().documents.find((doc) => doc.id === documentId) ?? null;
  },

  /** Hides a folder (and its subtree id set) from All Documents. */
  hideFolder: async (folderId) => {
    await simulateAsync(true);
    const state = get();
    if (!state.folders.some((folder) => folder.id === folderId && folder.deletedAt === null)) {
      return;
    }
    set({ hiddenFolderIds: [...new Set([...state.hiddenFolderIds, folderId])] });
  },

  /** Shows a hidden folder again in All Documents. */
  unhideFolder: async (folderId) => {
    await simulateAsync(true);
    const state = get();
    set({ hiddenFolderIds: state.hiddenFolderIds.filter((id) => id !== folderId) });
  },

  /** Renames a document (inline header edit; bumps `updatedAt`). */
  renameDocument: async (documentId, name) => {
    await simulateAsync(true);
    const state = get();
    const target = state.documents.find((doc) => doc.id === documentId);
    if (!target) return null;
    const now = nowIso();
    const documents = state.documents.map((doc) =>
      doc.id === documentId ? { ...doc, name, updatedAt: now } : doc,
    );
    set({ documents });
    return get().documents.find((doc) => doc.id === documentId) ?? null;
  },

  /**
   * Permanently removes a document (hidden or not) together with its versions
   * and links — the upstream hidden-card `DELETE /documents/:id` flow, which
   * is not restricted to the trash (unlike `deleteDocument`).
   */
  deleteDocumentForever: async (documentId) => {    await simulateAsync(true);
    const state = get();
    if (!state.documents.some((doc) => doc.id === documentId)) return false;
    const documents = state.documents.filter((doc) => doc.id !== documentId);
    const versions = state.versions.filter((version) => version.documentId !== documentId);
    const links = state.links.filter((link) => link.documentId !== documentId);
    const counts = reconcileCounts(documents, state.folders, versions, links);
    set({
      documents: counts.documents,
      folders: counts.folders,
      versions,
      links,
    });
    return true;
  },

  /** Bulk unhide for the hidden-page toolbar (one latency tick for the batch). */
  unhideDocuments: async (documentIds) => {
    await simulateAsync(true);
    const state = get();
    const ids = new Set(documentIds);
    const now = nowIso();
    const documents = state.documents.map((doc) =>
      ids.has(doc.id) ? { ...doc, hiddenFromToolbox: false, updatedAt: now } : doc,
    );
    set({ documents });
  },

  /** Bulk unhide for the hidden-page toolbar (one latency tick for the batch). */
  unhideFolders: async (folderIds) => {
    await simulateAsync(true);
    const state = get();
    const ids = new Set(folderIds);
    set({ hiddenFolderIds: state.hiddenFolderIds.filter((id) => !ids.has(id)) });
  },

  /* -------------------------- selectors -------------------------- */

  /**
   * Active (non-trashed, non-archived) documents in a folder; `null` targets
   * the root listing. Ordering follows the store list (newest uploads first).
   */
  getDocumentsByFolder: (folderId) =>
    get().documents.filter(
      (doc) => doc.folderId === folderId && doc.deletedAt === null && doc.archivedAt === null,
    ),

  getDocument: (documentId) => get().documents.find((doc) => doc.id === documentId),

  /** Every non-deleted link of a document (archived links included). */
  getLinksForDocument: (documentId) =>
    get().links.filter((link) => link.documentId === documentId && link.deletedAt === null),

  getLink: (linkId) => get().links.find((link) => link.id === linkId),

  /** Upstream `FolderWithDocuments` tree (non-deleted folders only). */
  getFolderTree: () => {
    const { folders, documents } = get();
    const activeFolders = folders.filter((folder) => folder.deletedAt === null);
    const visibleDocuments = documents.filter(
      (doc) => doc.deletedAt === null && doc.archivedAt === null,
    );
    const buildLevel = (parentId: string | null): FolderTreeNode[] =>
      activeFolders
        .filter((folder) => folder.parentId === parentId)
        .map((folder) => ({
          ...folder,
          childFolders: buildLevel(folder.id),
          documents: visibleDocuments
            .filter((doc) => doc.folderId === folder.id)
            .map((doc) => ({ id: doc.id, name: doc.name, folderId: doc.folderId })),
        }));
    return buildLevel(null);
  },

  /** Documents currently in the trash (`deletedAt !== null`). */
  getTrashedDocuments: () => get().documents.filter((doc) => doc.deletedAt !== null),

  /**
   * Hidden documents (clone marker `hiddenFromToolbox`, upstream
   * `hiddenInAllDocuments` API surface at pin `ed19717`).
   */
  getHiddenDocuments: () =>
    get().documents.filter((doc) => doc.hiddenFromToolbox && doc.deletedAt === null),

  /** Hidden folders (root-level entries of the `hiddenFolderIds` slice). */
  getHiddenFolders: () => {
    const state = get();
    return state.folders.filter(
      (folder) => state.hiddenFolderIds.includes(folder.id) && folder.deletedAt === null,
    );
  },
}));
