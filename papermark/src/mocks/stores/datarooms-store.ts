/**
 * Papermark UI Clone — Mock Data Layer: datarooms store (MOCK-005.1 · ZIP-3541).
 *
 * Single Zustand store backing every dataroom surface: the dataroom list,
 * dataroom documents, viewer groups and their permission rows. State is seeded
 * from `SEED_DATAROOMS` / `SEED_DATAROOM_DOCUMENTS` / `SEED_DATAROOM_GROUPS` /
 * `SEED_DATAROOM_PERMISSIONS` (deep-cloned — the seed constants are never
 * mutated) and every write action resolves through `simulateAsync`
 * (~300ms ±80ms) so busy states behave like the real API.
 *
 * Read lifecycle mirrors the upstream data hooks: `fetch*` actions simulate a
 * request behind a 30s dedupe window (upstream `dedupingInterval: 30000`) and
 * drive the per-scope `isLoading*` flags consumed by the mock hooks in
 * `@/mocks/hooks/use-mock-datarooms`. Write actions run through a pending
 * counter so `isMutating` stays correct under React StrictMode double-dispatch.
 *
 * `frozenAt` (see `dr_compliance` in the seed) is preserved for badge rendering
 * but intentionally not enforced — this is a pure mock layer.
 */

import { create } from "zustand";

import { generateId } from "@/lib/id";
import type {
  Dataroom,
  DataroomDocument,
  DataroomGroup,
  DataroomPermission,
  ISODateString,
} from "@/mocks/schemas";
import {
  SEED_DATAROOM_DOCUMENTS,
  SEED_DATAROOM_GROUPS,
  SEED_DATAROOM_PERMISSIONS,
  SEED_DATAROOMS,
  SEED_TEAMS,
  SEED_VISITS,
} from "@/mocks/seed";
import { simulateAsync } from "@/mocks/simulate-async";
import { useDocumentsStore } from "@/mocks/stores/documents-store";

/* ------------------------------------------------------------------ */
/* Public input/output types                                           */
/* ------------------------------------------------------------------ */

/** Simulated-request scopes tracked by the `isLoading*` flags. */
export type DataroomsFetchScope =
  | "datarooms"
  | "dataroom"
  | "documents"
  | "groups"
  | "permissions";

/**
 * Bookkeeping keys for the dedupe window — either a bare scope or
 * `"<scope>:<id>"` for id-scoped reads (upstream dedupes per request key).
 */
export type DataroomsFetchKey = string;

/** Upstream create-dataroom request body (team-scoped POST). */
export interface CreateDataroomInput {
  name: string;
  description?: string | null;
  externalId?: string | null;
  /** Defaults to the active workspace from `SEED_TEAMS` (`team_acme`). */
  teamId?: string;
}

/** Upstream dataroom settings PATCH body (name / description / externalId). */
export interface UpdateDataroomSettingsInput {
  name?: string;
  description?: string | null;
  externalId?: string | null;
}

/** Upstream `Dataroom.defaultPermissionStrategy` values (permission-settings). */
export type DataroomPermissionStrategy =
  | "INHERIT_FROM_PARENT"
  | "ASK_EVERY_TIME"
  | "HIDDEN_BY_DEFAULT";

/** Upstream `Dataroom.defaultRootItemAccess` values. */
export type DataroomRootItemAccess = "VIEW_ONLY" | "VIEW_AND_DOWNLOAD" | "HIDDEN";

/**
 * Per-dataroom settings state carried by the upstream `Dataroom` row columns
 * that the clone's M2 `Dataroom` schema does not model (`internalName`,
 * notification/bulk-download toggles, AI agents + request-list feature flags,
 * dataroom tags and the default permission strategies). Copy-on-boot per
 * seeded dataroom id — the same norm as the settings-store `teamSettings`
 * slice and the documents-store `hiddenFolderIds` slice.
 */
export interface DataroomSettingsState {
  internalName: string | null;
  showLastUpdated: boolean;
  enableChangeNotifications: boolean;
  enableVisitorUploadChangeNotifications: boolean;
  allowBulkDownload: boolean;
  agentsEnabled: boolean;
  requestListEnabled: boolean;
  /** Dataroom-scoped tag ids (settings-store `Tag` rows). */
  tagIds: string[];
  defaultPermissionStrategy: DataroomPermissionStrategy;
  defaultGroupPermissionStrategy: DataroomPermissionStrategy;
  defaultRootItemAccess: DataroomRootItemAccess;
  defaultGroupRootItemAccess: DataroomRootItemAccess;
  /** Introduction-page toggle + Tiptap doc (upstream `Dataroom.introduction*`). */
  introductionEnabled: boolean;
  introductionContent: TiptapIntroductionContent;
}

/** Minimal Tiptap doc shape persisted in the settings slice. */
export interface TiptapIntroductionContent {
  type: "doc";
  content: TiptapIntroductionNode[];
}

export interface TiptapIntroductionNode {
  type: string;
  attrs?: Record<string, string | number | boolean | null>;
  content?: TiptapIntroductionNode[];
  text?: string;
  marks?: { type: string; attrs?: Record<string, string | number | boolean | null> }[];
}

/** Any dataroom-settings patch accepted by `updateDataroomSettings`. */
export type DataroomSettingsPatch = UpdateDataroomSettingsInput &
  Partial<Omit<DataroomSettingsState, "internalName">> & {
    internalName?: string | null;
  };

/** Upstream viewer-group PATCH body. */
export interface UpdateGroupInput {
  name?: string;
  description?: string | null;
  priority?: number | null;
}

/**
 * One row of a group's member list (upstream joins `ViewerGroupMembership` +
 * `Viewer`; the mock layer keeps just the resolved viewer email — the member
 * table renders the avatar + email pair only).
 */
export interface GroupMemberRow {
  id: string;
  email: string;
  addedAt: ISODateString;
}

/**
 * Group access columns not carried by the `DataroomGroup` schema (upstream
 * `ViewerGroup.allowAll` + `ViewerGroup.domains` + the membership rows) —
 * copy-on-boot slice keyed by group id (the `dataroomSettings` norm:
 * schemas stay untouched).
 */
export interface GroupAccessState {
  allowAll: boolean;
  /** Uppercased-with-@ domain entries, e.g. `"@acme.com"`. */
  domains: string[];
  members: GroupMemberRow[];
}

/** One entry of the bulk permission save (`POST .../permissions`). */
export interface GroupPermissionChange {
  view: boolean;
  download: boolean;
  /** `"DATAROOM_FOLDER"` folder rows; `"DATAROOM_DOCUMENT"` dataroom-document rows. */
  itemType: "DATAROOM_FOLDER" | "DATAROOM_DOCUMENT";
}

/**
 * Permission target for `setPermission` — either a dataroom document, a
 * dataroom folder, or both absent for a dataroom-wide row (mirrors the seed
 * shape where full-access rows carry `documentId: null, folderId: null`).
 */
export interface DataroomPermissionScope {
  documentId?: string | null;
  folderId?: string | null;
}

/** View/download access levels applied by `setPermission`. */
export interface DataroomPermissionLevels {
  canViewDocument: boolean;
  canDownloadDocument: boolean;
}

/**
 * Visitor rollup for a dataroom, derived from the analytics seed
 * (`SEED_VISITS` rows carrying the dataroom's id).
 */
export interface DataroomStats {
  dataroomId: string;
  /** All simulated visits including bots. */
  totalVisits: number;
  /** Visits excluding bots (the `views` denomination). */
  totalViews: number;
  /** Distinct verified viewer ids among human visits. */
  uniqueVisitors: number;
  /** Total seconds spent across all visits. */
  totalDuration: number;
  lastViewedAt: ISODateString | null;
}

/* ------------------------------------------------------------------ */
/* Dataroom folders (PAGE-1002/1003 items surfaces)                    */
/* ------------------------------------------------------------------ */

/**
 * Structural mirror of the upstream prisma `DataroomFolder` row the M2 schema
 * does not model (the same norm as the `dataroomSettings` slice — schemas.ts
 * is never extended from a page issue). Copy-on-boot per the demo tree below.
 */
export interface DataroomFolderRow {
  id: string;
  name: string;
  dataroomId: string;
  parentId: string | null;
  /** Materialized path — starts with "/" (upstream `DataroomFolder.path`). */
  path: string;
  hierarchicalIndex: string | null;
  orderIndex: number | null;
  icon: string | null;
  color: string | null;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

/** Folder row with the display counts the items surfaces join on. */
export interface DataroomFolderWithCounts extends DataroomFolderRow {
  _count: {
    documents: number;
    childFolders: number;
  };
}

/** One entry of the bulk reorder POST (`POST .../reorder`). */
export interface ReorderDataroomItemInput {
  category: "folder" | "document";
  id: string;
  orderIndex: number;
}

/* ------------------------------------------------------------------ */
/* Store state & actions                                               */
/* ------------------------------------------------------------------ */

export interface DataroomsState {
  datarooms: Dataroom[];
  dataroomDocuments: DataroomDocument[];
  dataroomFolders: DataroomFolderRow[];
  groups: DataroomGroup[];
  permissions: DataroomPermission[];
  /** Per-dataroom settings columns (see `DataroomSettingsState`). */
  dataroomSettings: Record<string, DataroomSettingsState>;
  /** Per-group access columns (see `GroupAccessState`). */
  groupAccess: Record<string, GroupAccessState>;

  /* Loading flags — one per simulated request scope (upstream parity). */
  isLoadingDatarooms: boolean;
  isLoadingDataroom: boolean;
  isLoadingDataroomDocuments: boolean;
  isLoadingDataroomGroups: boolean;
  isLoadingGroupPermissions: boolean;
  /** Write actions currently in flight (drives the derived `isMutating`). */
  pendingMutations: number;
  /** Dedupe bookkeeping: last completed request per fetch key. */
  lastFetchedMs: Record<DataroomsFetchKey, number>;

  /* Simulated reads (data is local; they only drive the loading flags). */
  fetchDatarooms: () => Promise<void>;
  fetchDataroom: (dataroomId: string) => Promise<void>;
  fetchDataroomDocuments: (dataroomId: string) => Promise<void>;
  fetchDataroomGroups: (dataroomId: string) => Promise<void>;
  fetchGroupPermissions: (groupId: string) => Promise<void>;

  /* Simulated writes (~300ms each, then applied to state). */
  /** Creates a dataroom and prepends it to the list (newest-first). */
  createDataroom: (input: CreateDataroomInput) => Promise<Dataroom>;
  /** PATCH-style settings update; resolves `null` when the dataroom is unknown. */
  updateDataroomSettings: (
    dataroomId: string,
    input: DataroomSettingsPatch,
  ) => Promise<Dataroom | null>;
  /** Soft delete (sets `deletedAt`); selectors exclude soft-deleted rows. */
  deleteDataroom: (dataroomId: string) => Promise<boolean>;
  /** Duplicates a dataroom with its document rows + settings (upstream duplicate). */
  duplicateDataroom: (dataroomId: string) => Promise<Dataroom | null>;
  /** Freezes a dataroom (sets `frozenAt`) — dataroom-freeze sever. */
  freezeDataroom: (dataroomId: string) => Promise<boolean>;
  /** Unfreezes a dataroom (clears `frozenAt`). */
  unfreezeDataroom: (dataroomId: string) => Promise<boolean>;
  /** Attaches a team document to a dataroom (idempotent per document). */
  addDocumentToDataroom: (
    dataroomId: string,
    documentId: string,
  ) => Promise<DataroomDocument | null>;
  /** Removes every dataroom-document row for the pair. */
  removeDocumentFromDataroom: (
    dataroomId: string,
    documentId: string,
  ) => Promise<boolean>;
  /** Creates a viewer group; priority is next-in-line for the dataroom. */
  createGroup: (
    dataroomId: string,
    name: string,
    description?: string,
  ) => Promise<DataroomGroup | null>;
  /** PATCH-style viewer-group update. */
  updateGroup: (groupId: string, input: UpdateGroupInput) => Promise<DataroomGroup | null>;
  /** Deletes a group and its permission rows, cascading the embedded controls. */
  deleteGroup: (groupId: string) => Promise<boolean>;
  /** Upserts view/download levels for a document, folder or dataroom-wide scope. */
  setPermission: (
    groupId: string,
    scope: DataroomPermissionScope,
    levels: DataroomPermissionLevels,
  ) => Promise<DataroomPermission | null>;
  /** Records a group invite by bumping `_count.members` (members are not modeled). */
  inviteGroupMember: (groupId: string, email: string) => Promise<DataroomGroup | null>;
  /** Duplicates a group with its permission rows + access columns (upstream duplicate). */
  duplicateGroup: (groupId: string) => Promise<DataroomGroup | null>;
  /** PATCHes the group's `allowAll` column (members tab switch). */
  setGroupAllowAll: (groupId: string, allowAll: boolean) => Promise<DataroomGroup | null>;
  /** POSTs emails/domains to the group membership (deduped; bumps `_count.members`). */
  addGroupMembers: (
    groupId: string,
    emails: string[],
    domains: string[],
  ) => Promise<DataroomGroup | null>;
  /** DELETEs one group member row. */
  removeGroupMember: (groupId: string, memberId: string) => Promise<DataroomGroup | null>;
  /** PATCHes the group's domain list without `domain`. */
  removeGroupDomain: (groupId: string, domain: string) => Promise<DataroomGroup | null>;
  /** Saves the permissions-tab change set (upsert rows; removes both-false rows). */
  applyGroupPermissionChanges: (
    dataroomId: string,
    groupId: string,
    changes: Record<string, GroupPermissionChange>,
  ) => Promise<number>;

  /* Dataroom-folder lifecycle (the /datarooms/[id]/documents surfaces). */
  /** Creates a folder (optionally nested under `parentId`); path derives from the parent. */
  createDataroomFolder: (
    dataroomId: string,
    name: string,
    parentId?: string | null,
  ) => Promise<DataroomFolderRow | null>;
  /** PATCH-style folder rename. */
  renameDataroomFolder: (folderId: string, name: string) => Promise<DataroomFolderRow | null>;
  /** Removes a folder and cascades: child folders detach upward, documents return to root. */
  deleteDataroomFolder: (folderId: string) => Promise<boolean>;
  /** PATCH-moves dataroom documents into a folder (bulk). */
  moveDataroomDocumentsToFolder: (
    dataroomId: string,
    documentIds: string[],
    folderId: string,
  ) => Promise<number>;
  /** PATCH-moves dataroom folders into another folder (bulk, cycle-safe). */
  moveDataroomFoldersToFolder: (
    dataroomId: string,
    folderIds: string[],
    targetFolderId: string,
  ) => Promise<number>;
  /** Saves the sortable list's new order (folders + documents interleaved). */
  reorderDataroomItems: (dataroomId: string, order: ReorderDataroomItemInput[]) => Promise<number>;
}

/* ------------------------------------------------------------------ */
/* Seeded initial state (cloned — seed constants stay untouched)        */
/* ------------------------------------------------------------------ */

const DEFAULT_TEAM_ID: string = SEED_TEAMS[0]?.id ?? "team_acme";
/** Upstream list requests dedupe for 30s — the mock window mirrors that. */
const FETCH_DEDUPE_WINDOW_MS = 30_000;

const initialDatarooms: Dataroom[] = SEED_DATAROOMS.map((dataroom) => ({
  ...dataroom,
  _count: { ...dataroom._count },
}));

const initialDataroomDocuments: DataroomDocument[] = SEED_DATAROOM_DOCUMENTS.map((row) => ({
  ...row,
}));

const initialPermissions: DataroomPermission[] = SEED_DATAROOM_PERMISSIONS.map((permission) => ({
  ...permission,
}));

const initialGroups: DataroomGroup[] = SEED_DATAROOM_GROUPS.map((group) => ({
  ...group,
  accessControls: [],
  _count: { ...group._count },
}));

/**
 * Demo group-access columns (copy-on-boot — `GroupAccessState` norm). The
 * seed groups carry only `_count.members`, so the boot synthesizes the
 * member rows deterministically from the count (one demo domain per group,
 * matching the visitor-directory domain vocabulary) plus one domain entry
 * on the Buyers group so the members tab renders both row kinds.
 */
const GROUP_MEMBER_DEMO_DOMAINS: Record<string, string> = {
  dg_investors: "vantagepulse.com",
  dg_legal_counsel: "brightpath.co.uk",
  dg_buyers: "kernwerk.de",
  dg_field_sales: "maplegrid.ca",
  dg_auditors: "dijkgraaf.nl",
};

const buildInitialGroupAccess = (
  groups: DataroomGroup[],
): Record<string, GroupAccessState> => {
  const table: Record<string, GroupAccessState> = {};
  for (const group of groups) {
    const domain = GROUP_MEMBER_DEMO_DOMAINS[group.id] ?? "acme.com";
    const members: GroupMemberRow[] = Array.from(
      { length: group._count.members },
      (_, index) => ({
        id: `${group.id}_member_${index + 1}`,
        email: `member${index + 1}@${domain}`,
        addedAt: group.createdAt,
      }),
    );
    table[group.id] = {
      allowAll: false,
      domains: group.id === "dg_buyers" ? ["@acme.com"] : [],
      members,
    };
  }
  return table;
};

const initialGroupAccess: Record<string, GroupAccessState> =
  buildInitialGroupAccess(initialGroups);

/**
 * Demo dataroom-folder tree (copy-on-boot — the seed constants stay untouched).
 * The upstream `/datarooms/[id]/documents` surfaces organize attachments into
 * nested folders; the seed documents are all root-level (`folderId: null`), so
 * the boot assigns a handful of rows into the tree to make the folder sidebar,
 * breadcrumb trail and drag-and-drop moves observable out of the box.
 */
const buildInitialFolders = (): {
  folders: DataroomFolderRow[];
  documents: DataroomDocument[];
} => {
  const timestamp = new Date().toISOString();
  const folder = (
    id: string,
    name: string,
    dataroomId: string,
    parentId: string | null,
    parentPath: string,
    orderIndex: number,
    hierarchicalIndex: string,
  ): DataroomFolderRow => ({
    id,
    name,
    dataroomId,
    parentId,
    path: `${parentPath}/${id}`,
    hierarchicalIndex,
    orderIndex,
    icon: null,
    color: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  });

  const folders: DataroomFolderRow[] = [
    folder("df_series_fundraising", "Fundraising", "dr_series_b", null, "", 0, "1"),
    folder("df_series_pitch", "Pitch Decks", "dr_series_b", "df_series_fundraising", "/df_series_fundraising", 0, "1.1"),
    folder("df_series_financials", "Financials", "dr_series_b", "df_series_fundraising", "/df_series_fundraising", 1, "1.2"),
    folder("df_series_legal", "Legal", "dr_series_b", null, "", 1, "2"),
    folder("df_falcon_dd", "Due Diligence", "dr_falcon", null, "", 0, "1"),
    folder("df_falcon_contracts", "Contracts", "dr_falcon", "df_falcon_dd", "/df_falcon_dd", 0, "1.1"),
  ];

  // Fold a few root-level dataroom documents into the demo tree (copies only).
  const assignments: Record<string, string> = {
    // dr_series_b: first two attachments → Pitch Decks, third → Financials.
    __series_b_0: "df_series_pitch",
    __series_b_1: "df_series_pitch",
    __series_b_2: "df_series_financials",
    __series_b_3: "df_series_legal",
    // dr_falcon: first two attachments → Contracts.
    __falcon_0: "df_falcon_contracts",
    __falcon_1: "df_falcon_contracts",
  };
  const seriesB = initialDataroomDocuments
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => row.dataroomId === "dr_series_b");
  const falcon = initialDataroomDocuments
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => row.dataroomId === "dr_falcon");

  const patch = (entry: { row: DataroomDocument; index: number }, slot: string): DataroomDocument => ({
    ...entry.row,
    folderId: assignments[slot] ?? null,
    updatedAt: timestamp,
  });

  const documents = initialDataroomDocuments.map((row, index) => {
    const seriesIndex = seriesB.findIndex((entry) => entry.index === index);
    if (seriesIndex >= 0 && seriesIndex < 4) {
      return patch({ row, index }, `__series_b_${seriesIndex}`);
    }
    const falconIndex = falcon.findIndex((entry) => entry.index === index);
    if (falconIndex >= 0 && falconIndex < 2) {
      return patch({ row, index }, `__falcon_${falconIndex}`);
    }
    return row;
  });

  return { folders, documents };
};

const boot = buildInitialFolders();
const initialDataroomFolders: DataroomFolderRow[] = boot.folders;
const bootedDataroomDocuments: DataroomDocument[] = boot.documents;

/**
 * Copy-on-boot per-dataroom settings (upstream `Dataroom` row columns the M2
 * schema does not carry). Seeded values mirror the datarooms index surface:
 * notifications off, bulk download on, AI agents + request lists off, one
 * demo dataroom tag, upstream permission defaults.
 */
const buildInitialSettings = (): Record<string, DataroomSettingsState> => {
  const settings: Record<string, DataroomSettingsState> = {};
  for (const dataroom of initialDatarooms) {
    settings[dataroom.id] = {
      internalName: null,
      showLastUpdated: true,
      enableChangeNotifications: false,
      enableVisitorUploadChangeNotifications: false,
      allowBulkDownload: true,
      agentsEnabled: dataroom.id === "dr_series_b",
      requestListEnabled: dataroom.id === "dr_series_b",
      tagIds: dataroom.id === "dr_series_b" ? ["tag_investor"] : [],
      defaultPermissionStrategy: "INHERIT_FROM_PARENT",
      defaultGroupPermissionStrategy: "INHERIT_FROM_PARENT",
      defaultRootItemAccess: "VIEW_ONLY",
      defaultGroupRootItemAccess: "VIEW_ONLY",
      introductionEnabled: false,
      introductionContent: { type: "doc", content: [] },
    };
  }
  return settings;
};

const initialDataroomSettings: Record<string, DataroomSettingsState> = buildInitialSettings();

/** Fallback settings for datarooms created before this slice existed. */
const DEFAULT_DATAROOM_SETTINGS: DataroomSettingsState = {
  internalName: null,
  showLastUpdated: true,
  enableChangeNotifications: false,
  enableVisitorUploadChangeNotifications: false,
  allowBulkDownload: true,
  agentsEnabled: false,
  requestListEnabled: false,
  tagIds: [],
  defaultPermissionStrategy: "INHERIT_FROM_PARENT",
  defaultGroupPermissionStrategy: "INHERIT_FROM_PARENT",
  defaultRootItemAccess: "VIEW_ONLY",
  defaultGroupRootItemAccess: "VIEW_ONLY",
  introductionEnabled: false,
  introductionContent: { type: "doc", content: [] },
};

// Rebuild each group's embedded access controls from the cloned permission rows
// (same reconciliation the seed performs against the raw seed arrays).
for (const group of initialGroups) {
  group.accessControls = initialPermissions.filter(
    (permission) => permission.viewerGroupId === group.id,
  );
}

/* ------------------------------------------------------------------ */
/* Module helpers                                                      */
/* ------------------------------------------------------------------ */

const nowIso = (): ISODateString => new Date().toISOString();

function findActiveDataroom(
  datarooms: Dataroom[],
  dataroomId: string,
): Dataroom | undefined {
  return datarooms.find(
    (dataroom) => dataroom.id === dataroomId && dataroom.deletedAt === null,
  );
}

/** Document rows in dataroom order: `orderIndex` ascending, nulls last. */
export function sortByOrderIndex(rows: DataroomDocument[]): DataroomDocument[] {
  return [...rows].sort(
    (a, b) =>
      (a.orderIndex ?? Number.MAX_SAFE_INTEGER) - (b.orderIndex ?? Number.MAX_SAFE_INTEGER) ||
      a.createdAt.localeCompare(b.createdAt),
  );
}

/** Viewer groups in display order: `priority` ascending, nulls last. */
export function sortByPriority(groups: DataroomGroup[]): DataroomGroup[] {
  return [...groups].sort(
    (a, b) =>
      (a.priority ?? Number.MAX_SAFE_INTEGER) - (b.priority ?? Number.MAX_SAFE_INTEGER) ||
      a.createdAt.localeCompare(b.createdAt),
  );
}

function buildCreatedDataroom(input: CreateDataroomInput): Dataroom {
  const timestamp = nowIso();
  return {
    id: `dr_${generateId()}`,
    name: input.name.trim(),
    description: input.description ?? null,
    externalId: input.externalId ?? null,
    teamId: input.teamId ?? DEFAULT_TEAM_ID,
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null,
    frozenAt: null,
    _count: { documents: 0, views: 0, viewerGroups: 0, permissionGroups: 0 },
    activeLinkCount: 0,
    lastViewedAt: null,
  };
}

function buildCreatedGroup(
  dataroom: Dataroom,
  name: string,
  description: string | undefined,
  priority: number,
): DataroomGroup {
  const timestamp = nowIso();
  return {
    id: `dg_${generateId()}`,
    name: name.trim(),
    description: description ?? null,
    dataroomId: dataroom.id,
    teamId: dataroom.teamId,
    priority,
    createdAt: timestamp,
    updatedAt: timestamp,
    accessControls: [],
    _count: { members: 0, views: 0 },
  };
}

function buildDataroomDocumentRow(
  dataroomId: string,
  documentId: string,
  orderIndex: number,
): DataroomDocument {
  const timestamp = nowIso();
  return {
    id: `dd_${generateId()}`,
    dataroomId,
    documentId,
    folderId: null,
    orderIndex,
    hierarchicalIndex: String(orderIndex),
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

function matchesPermissionScope(
  permission: DataroomPermission,
  groupId: string,
  scope: DataroomPermissionScope,
): boolean {
  const documentId = scope.documentId ?? null;
  const folderId = scope.folderId ?? null;
  return (
    permission.viewerGroupId === groupId &&
    permission.documentId === documentId &&
    permission.folderId === folderId
  );
}

/* ------------------------------------------------------------------ */
/* Store                                                               */
/* ------------------------------------------------------------------ */

export const useDataroomsStore = create<DataroomsState>()((set, get) => {
  /**
   * Runs a write action after the simulated ~300ms latency, keeping
   * `pendingMutations` correct across concurrent / StrictMode-doubled calls.
   */
  const mutate = async <T>(apply: () => T): Promise<T> => {
    set((state) => ({ pendingMutations: state.pendingMutations + 1 }));
    try {
      await simulateAsync(true);
      return apply();
    } finally {
      set((state) => ({ pendingMutations: state.pendingMutations - 1 }));
    }
  };

  /**
   * Simulates a read request for `scope` (optionally id-scoped) unless an
   * equivalent request completed within the dedupe window.
   */
  const runScopeFetch = async (
    scope: DataroomsFetchScope,
    setFlag: (loading: boolean) => void,
    id?: string,
  ): Promise<void> => {
    const fetchKey: DataroomsFetchKey = id === undefined ? scope : `${scope}:${id}`;
    if (Date.now() - (get().lastFetchedMs[fetchKey] ?? 0) < FETCH_DEDUPE_WINDOW_MS) {
      return;
    }
    setFlag(true);
    await simulateAsync(true);
    const timestamps: Record<DataroomsFetchKey, number> = { ...get().lastFetchedMs };
    timestamps[fetchKey] = Date.now();
    set({ lastFetchedMs: timestamps });
    setFlag(false);
  };

  return {
    datarooms: initialDatarooms,
    dataroomDocuments: bootedDataroomDocuments,
    dataroomFolders: initialDataroomFolders,
    groups: initialGroups,
    permissions: initialPermissions,
    dataroomSettings: initialDataroomSettings,
    groupAccess: initialGroupAccess,

    isLoadingDatarooms: false,
    isLoadingDataroom: false,
    isLoadingDataroomDocuments: false,
    isLoadingDataroomGroups: false,
    isLoadingGroupPermissions: false,
    pendingMutations: 0,
    lastFetchedMs: {
      datarooms: 0,
      dataroom: 0,
      documents: 0,
      groups: 0,
      permissions: 0,
    },

    fetchDatarooms: () =>
      runScopeFetch("datarooms", (loading) => set({ isLoadingDatarooms: loading })),
    fetchDataroom: (dataroomId) =>
      runScopeFetch("dataroom", (loading) => set({ isLoadingDataroom: loading }), dataroomId),
    fetchDataroomDocuments: (dataroomId) =>
      runScopeFetch("documents", (loading) => set({ isLoadingDataroomDocuments: loading }), dataroomId),
    fetchDataroomGroups: (dataroomId) =>
      runScopeFetch("groups", (loading) => set({ isLoadingDataroomGroups: loading }), dataroomId),
    fetchGroupPermissions: (groupId) =>
      runScopeFetch("permissions", (loading) => set({ isLoadingGroupPermissions: loading }), groupId),

    createDataroom: (input) =>
      mutate(() => {
        const dataroom = buildCreatedDataroom(input);
        set((state) => ({ datarooms: [dataroom, ...state.datarooms] }));
        return dataroom;
      }),

    updateDataroomSettings: (dataroomId, input) =>
      mutate(() => {
        const current = findActiveDataroom(get().datarooms, dataroomId);
        if (!current) {
          return null;
        }
        const updated: Dataroom = {
          ...current,
          name: input.name ?? current.name,
          description: input.description !== undefined ? input.description : current.description,
          externalId: input.externalId !== undefined ? input.externalId : current.externalId,
          updatedAt: nowIso(),
        };
        const settingsState = get().dataroomSettings;
        const currentSettings: DataroomSettingsState =
          settingsState[dataroomId] ?? DEFAULT_DATAROOM_SETTINGS;
        const nextSettings: DataroomSettingsState = {
          ...currentSettings,
          internalName:
            input.internalName !== undefined ? input.internalName : currentSettings.internalName,
          showLastUpdated:
            input.showLastUpdated !== undefined ? input.showLastUpdated : currentSettings.showLastUpdated,
          enableChangeNotifications:
            input.enableChangeNotifications !== undefined
              ? input.enableChangeNotifications
              : currentSettings.enableChangeNotifications,
          enableVisitorUploadChangeNotifications:
            input.enableVisitorUploadChangeNotifications !== undefined
              ? input.enableVisitorUploadChangeNotifications
              : currentSettings.enableVisitorUploadChangeNotifications,
          allowBulkDownload:
            input.allowBulkDownload !== undefined
              ? input.allowBulkDownload
              : currentSettings.allowBulkDownload,
          agentsEnabled:
            input.agentsEnabled !== undefined ? input.agentsEnabled : currentSettings.agentsEnabled,
          requestListEnabled:
            input.requestListEnabled !== undefined
              ? input.requestListEnabled
              : currentSettings.requestListEnabled,
          tagIds: input.tagIds !== undefined ? [...input.tagIds] : currentSettings.tagIds,
          defaultPermissionStrategy:
            input.defaultPermissionStrategy ?? currentSettings.defaultPermissionStrategy,
          defaultGroupPermissionStrategy:
            input.defaultGroupPermissionStrategy ?? currentSettings.defaultGroupPermissionStrategy,
          defaultRootItemAccess:
            input.defaultRootItemAccess ?? currentSettings.defaultRootItemAccess,
          defaultGroupRootItemAccess:
            input.defaultGroupRootItemAccess ?? currentSettings.defaultGroupRootItemAccess,
          introductionEnabled:
            input.introductionEnabled !== undefined
              ? input.introductionEnabled
              : currentSettings.introductionEnabled,
          introductionContent:
            input.introductionContent !== undefined
              ? input.introductionContent
              : currentSettings.introductionContent,
        };
        set((state) => ({
          datarooms: state.datarooms.map((dataroom) =>
            dataroom.id === dataroomId ? updated : dataroom,
          ),
          dataroomSettings: { ...state.dataroomSettings, [dataroomId]: nextSettings },
        }));
        return updated;
      }),

    deleteDataroom: (dataroomId) =>
      mutate(() => {
        const dataroom = findActiveDataroom(get().datarooms, dataroomId);
        if (!dataroom) {
          return false;
        }
        const deletedAt = nowIso();
        set((state) => ({
          datarooms: state.datarooms.map((candidate) =>
            candidate.id === dataroomId ? { ...candidate, deletedAt, updatedAt: deletedAt } : candidate,
          ),
        }));
        return true;
      }),

    duplicateDataroom: (dataroomId) =>
      mutate(() => {
        const source = findActiveDataroom(get().datarooms, dataroomId);
        if (!source) {
          return null;
        }
        const timestamp = nowIso();
        const copy: Dataroom = {
          ...source,
          id: `dr_${generateId()}`,
          name: `${source.name} (Copy)`,
          createdAt: timestamp,
          updatedAt: timestamp,
          deletedAt: null,
          frozenAt: null,
          _count: { ...source._count, views: 0 },
          activeLinkCount: 0,
          lastViewedAt: null,
        };
        const copiedDocumentRows: DataroomDocument[] = get()
          .dataroomDocuments.filter((row) => row.dataroomId === dataroomId)
          .map((row) => ({
            ...row,
            id: `dd_${generateId()}`,
            dataroomId: copy.id,
            createdAt: timestamp,
            updatedAt: timestamp,
          }));
        const sourceSettings = get().dataroomSettings[dataroomId] ?? DEFAULT_DATAROOM_SETTINGS;
        set((state) => ({
          datarooms: [copy, ...state.datarooms],
          dataroomDocuments: [...copiedDocumentRows, ...state.dataroomDocuments],
          dataroomSettings: {
            ...state.dataroomSettings,
            [copy.id]: { ...sourceSettings, tagIds: [...sourceSettings.tagIds] },
          },
        }));
        return copy;
      }),

    freezeDataroom: (dataroomId) =>
      mutate(() => {
        const dataroom = findActiveDataroom(get().datarooms, dataroomId);
        if (!dataroom || dataroom.frozenAt !== null) {
          return false;
        }
        const frozenAt = nowIso();
        set((state) => ({
          datarooms: state.datarooms.map((candidate) =>
            candidate.id === dataroomId ? { ...candidate, frozenAt, updatedAt: frozenAt } : candidate,
          ),
        }));
        return true;
      }),

    unfreezeDataroom: (dataroomId) =>
      mutate(() => {
        const dataroom = findActiveDataroom(get().datarooms, dataroomId);
        if (!dataroom || dataroom.frozenAt === null) {
          return false;
        }
        const timestamp = nowIso();
        set((state) => ({
          datarooms: state.datarooms.map((candidate) =>
            candidate.id === dataroomId ? { ...candidate, frozenAt: null, updatedAt: timestamp } : candidate,
          ),
        }));
        return true;
      }),

    addDocumentToDataroom: (dataroomId, documentId) =>
      mutate(() => {
        const dataroom = findActiveDataroom(get().datarooms, dataroomId);
        if (!dataroom) {
          return null;
        }
        const existing = get().dataroomDocuments.find(
          (row) => row.dataroomId === dataroomId && row.documentId === documentId,
        );
        if (existing) {
          return existing;
        }
        const nextOrderIndex =
          get()
            .dataroomDocuments.filter((row) => row.dataroomId === dataroomId)
            .reduce((max, row) => Math.max(max, row.orderIndex ?? 0), 0) + 1;
        const row = buildDataroomDocumentRow(dataroomId, documentId, nextOrderIndex);
        set((state) => ({
          dataroomDocuments: [...state.dataroomDocuments, row],
          datarooms: state.datarooms.map((candidate) =>
            candidate.id === dataroomId
              ? { ...candidate, _count: { ...candidate._count, documents: candidate._count.documents + 1 } }
              : candidate,
          ),
        }));
        return row;
      }),

    removeDocumentFromDataroom: (dataroomId, documentId) =>
      mutate(() => {
        const removed = get().dataroomDocuments.filter(
          (row) => row.dataroomId === dataroomId && row.documentId === documentId,
        );
        if (removed.length === 0) {
          return false;
        }
        set((state) => ({
          dataroomDocuments: state.dataroomDocuments.filter(
            (row) => !(row.dataroomId === dataroomId && row.documentId === documentId),
          ),
          datarooms: state.datarooms.map((candidate) =>
            candidate.id === dataroomId
              ? {
                  ...candidate,
                  _count: {
                    ...candidate._count,
                    documents: Math.max(0, candidate._count.documents - removed.length),
                  },
                }
              : candidate,
          ),
        }));
        return true;
      }),

    createGroup: (dataroomId, name, description) =>
      mutate(() => {
        const dataroom = findActiveDataroom(get().datarooms, dataroomId);
        if (!dataroom) {
          return null;
        }
        const nextPriority =
          get()
            .groups.filter((group) => group.dataroomId === dataroomId)
            .reduce((max, group) => Math.max(max, group.priority ?? 0), 0) + 1;
        const group = buildCreatedGroup(dataroom, name, description, nextPriority);
        set((state) => ({
          groups: [...state.groups, group],
          datarooms: state.datarooms.map((candidate) =>
            candidate.id === dataroomId
              ? { ...candidate, _count: { ...candidate._count, viewerGroups: candidate._count.viewerGroups + 1 } }
              : candidate,
          ),
        }));
        return group;
      }),

    updateGroup: (groupId, input) =>
      mutate(() => {
        const group = get().groups.find((candidate) => candidate.id === groupId);
        if (!group) {
          return null;
        }
        const updated: DataroomGroup = {
          ...group,
          name: input.name ?? group.name,
          description: input.description !== undefined ? input.description : group.description,
          priority: input.priority !== undefined ? input.priority : group.priority,
          updatedAt: nowIso(),
        };
        set((state) => ({
          groups: state.groups.map((candidate) => (candidate.id === groupId ? updated : candidate)),
        }));
        return updated;
      }),

    deleteGroup: (groupId) =>
      mutate(() => {
        const group = get().groups.find((candidate) => candidate.id === groupId);
        if (!group) {
          return false;
        }
        set((state) => ({
          groups: state.groups.filter((candidate) => candidate.id !== groupId),
          permissions: state.permissions.filter(
            (permission) => permission.viewerGroupId !== groupId,
          ),
          datarooms: state.datarooms.map((candidate) =>
            candidate.id === group.dataroomId
              ? {
                  ...candidate,
                  _count: {
                    ...candidate._count,
                    viewerGroups: Math.max(0, candidate._count.viewerGroups - 1),
                  },
                }
              : candidate,
          ),
        }));
        const groupAccess = { ...get().groupAccess };
        delete groupAccess[groupId];
        set({ groupAccess });
        return true;
      }),

    setPermission: (groupId, scope, levels) =>
      mutate(() => {
        const group = get().groups.find((candidate) => candidate.id === groupId);
        if (!group) {
          return null;
        }
        const state = get();
        const existing = state.permissions.find((permission) =>
          matchesPermissionScope(permission, groupId, scope),
        );
        const timestamp = nowIso();
        let permission: DataroomPermission;
        let permissions: DataroomPermission[];
        if (existing) {
          permission = {
            ...existing,
            canViewDocument: levels.canViewDocument,
            canDownloadDocument: levels.canDownloadDocument,
            updatedAt: timestamp,
          };
          permissions = state.permissions.map((candidate) =>
            candidate.id === existing.id ? permission : candidate,
          );
        } else {
          permission = {
            id: `dp_${generateId()}`,
            dataroomId: group.dataroomId,
            folderId: scope.folderId ?? null,
            documentId: scope.documentId ?? null,
            viewerGroupId: groupId,
            permissionGroupId: null,
            canViewDocument: levels.canViewDocument,
            canDownloadDocument: levels.canDownloadDocument,
            canUploadDocument: false,
            canComment: false,
            createdAt: timestamp,
            updatedAt: timestamp,
          };
          permissions = [...state.permissions, permission];
        }
        // Keep the group's embedded access controls in sync with the rows.
        const groups = state.groups.map((candidate) =>
          candidate.id === groupId
            ? {
                ...candidate,
                updatedAt: timestamp,
                accessControls: permissions.filter(
                  (entry) => entry.viewerGroupId === groupId,
                ),
              }
            : candidate,
        );
        set({ permissions, groups });
        return permission;
      }),

    inviteGroupMember: (groupId, _email) =>
      mutate(() => {
        const group = get().groups.find((candidate) => candidate.id === groupId);
        if (!group) {
          return null;
        }
        // Member emails are not modeled in the mock layer; the invite is
        // reflected by bumping `_count.members` like the upstream viewer list.
        const updated: DataroomGroup = {
          ...group,
          updatedAt: nowIso(),
          _count: { ...group._count, members: group._count.members + 1 },
        };
        set((state) => ({
          groups: state.groups.map((candidate) => (candidate.id === groupId ? updated : candidate)),
        }));
        return updated;
      }),

    duplicateGroup: (groupId) =>
      mutate(() => {
        const group = get().groups.find((candidate) => candidate.id === groupId);
        if (!group) {
          return null;
        }
        const timestamp = nowIso();
        const sourceAccess = get().groupAccess[groupId];
        const duplicate: DataroomGroup = {
          ...group,
          id: `dg_${generateId()}`,
          name: `${group.name} (copy)`,
          priority:
            get()
              .groups.filter((candidate) => candidate.dataroomId === group.dataroomId)
              .reduce((max, candidate) => Math.max(max, candidate.priority ?? 0), 0) + 1,
          createdAt: timestamp,
          updatedAt: timestamp,
          accessControls: [],
          _count: { members: sourceAccess?.members.length ?? 0, views: 0 },
        };
        const permissions = get().permissions
          .filter((permission) => permission.viewerGroupId === groupId)
          .map((permission) => ({
            ...permission,
            id: `dp_${generateId()}`,
            viewerGroupId: duplicate.id,
            createdAt: timestamp,
            updatedAt: timestamp,
          }));
        const groupAccess = { ...get().groupAccess };
        if (sourceAccess) {
          groupAccess[duplicate.id] = {
            allowAll: sourceAccess.allowAll,
            domains: [...sourceAccess.domains],
            members: sourceAccess.members.map((member, index) => ({
              ...member,
              id: `${duplicate.id}_member_${index + 1}`,
            })),
          };
        }
        set((state) => ({
          groups: [...state.groups, { ...duplicate, accessControls: permissions }],
          permissions: [...state.permissions, ...permissions],
          groupAccess,
          datarooms: state.datarooms.map((candidate) =>
            candidate.id === duplicate.dataroomId
              ? {
                  ...candidate,
                  _count: { ...candidate._count, viewerGroups: candidate._count.viewerGroups + 1 },
                }
              : candidate,
          ),
        }));
        return duplicate;
      }),

    setGroupAllowAll: (groupId, allowAll) =>
      mutate(() => {
        const group = get().groups.find((candidate) => candidate.id === groupId);
        const access = get().groupAccess[groupId];
        if (!group || !access) {
          return null;
        }
        set((state) => ({
          groupAccess: {
            ...state.groupAccess,
            [groupId]: { ...access, allowAll },
          },
          groups: state.groups.map((candidate) =>
            candidate.id === groupId
              ? { ...candidate, updatedAt: nowIso() }
              : candidate,
          ),
        }));
        return get().groups.find((candidate) => candidate.id === groupId) ?? null;
      }),

    addGroupMembers: (groupId, emails, domains) =>
      mutate(() => {
        const group = get().groups.find((candidate) => candidate.id === groupId);
        const access = get().groupAccess[groupId];
        if (!group || !access) {
          return null;
        }
        const timestamp = nowIso();
        const knownEmails = new Set(access.members.map((member) => member.email.toLowerCase()));
        const knownDomains = new Set(access.domains.map((entry) => entry.toLowerCase()));
        const newMembers: GroupMemberRow[] = emails
          .filter((email) => !knownEmails.has(email.toLowerCase()))
          .map((email, index) => ({
            id: `${groupId}_member_${generateId()}_${index}`,
            email,
            addedAt: timestamp,
          }));
        const newDomains = domains.filter(
          (domain) => !knownDomains.has(domain.toLowerCase()),
        );
        set((state) => ({
          groupAccess: {
            ...state.groupAccess,
            [groupId]: {
              ...access,
              domains: [...access.domains, ...newDomains],
              members: [...access.members, ...newMembers],
            },
          },
          groups: state.groups.map((candidate) =>
            candidate.id === groupId
              ? {
                  ...candidate,
                  updatedAt: timestamp,
                  _count: {
                    ...candidate._count,
                    members: candidate._count.members + newMembers.length,
                  },
                }
              : candidate,
          ),
        }));
        return get().groups.find((candidate) => candidate.id === groupId) ?? null;
      }),

    removeGroupMember: (groupId, memberId) =>
      mutate(() => {
        const group = get().groups.find((candidate) => candidate.id === groupId);
        const access = get().groupAccess[groupId];
        if (!group || !access) {
          return null;
        }
        const timestamp = nowIso();
        set((state) => ({
          groupAccess: {
            ...state.groupAccess,
            [groupId]: {
              ...access,
              members: access.members.filter((member) => member.id !== memberId),
            },
          },
          groups: state.groups.map((candidate) =>
            candidate.id === groupId
              ? {
                  ...candidate,
                  updatedAt: timestamp,
                  _count: {
                    ...candidate._count,
                    members: Math.max(0, candidate._count.members - 1),
                  },
                }
              : candidate,
          ),
        }));
        return get().groups.find((candidate) => candidate.id === groupId) ?? null;
      }),

    removeGroupDomain: (groupId, domain) =>
      mutate(() => {
        const group = get().groups.find((candidate) => candidate.id === groupId);
        const access = get().groupAccess[groupId];
        if (!group || !access) {
          return null;
        }
        set((state) => ({
          groupAccess: {
            ...state.groupAccess,
            [groupId]: {
              ...access,
              domains: access.domains.filter(
                (entry) => entry.toLowerCase() !== domain.toLowerCase(),
              ),
            },
          },
          groups: state.groups.map((candidate) =>
            candidate.id === groupId
              ? { ...candidate, updatedAt: nowIso() }
              : candidate,
          ),
        }));
        return get().groups.find((candidate) => candidate.id === groupId) ?? null;
      }),

    applyGroupPermissionChanges: (dataroomId, groupId, changes) =>
      mutate(() => {
        const group = get().groups.find(
          (candidate) => candidate.id === groupId && candidate.dataroomId === dataroomId,
        );
        if (!group) {
          return 0;
        }
        const state = get();
        const timestamp = nowIso();
        const documentRowIds = new Set(state.dataroomDocuments.map((row) => row.id));
        const folderIds = new Set(state.dataroomFolders.map((folder) => folder.id));
        let nextPermissions = [...state.permissions];
        let applied = 0;
        for (const [itemId, change] of Object.entries(changes)) {
          // Resolve the tree node id to a permission scope: document nodes key
          // on the dataroom-document row id (the underlying document id rides
          // the row), folder nodes key on the folder id itself.
          const documentRow = documentRowIds.has(itemId)
            ? state.dataroomDocuments.find((row) => row.id === itemId)
            : undefined;
          const scope: DataroomPermissionScope = documentRow
            ? { documentId: documentRow.documentId, folderId: null }
            : folderIds.has(itemId)
              ? { folderId: itemId, documentId: null }
              : { folderId: null, documentId: null };
          const existing = nextPermissions.find((permission) =>
            matchesPermissionScope(permission, groupId, scope),
          );
          if (!change.view && !change.download) {
            // "No row = cannot see" — drop the row instead of persisting falses.
            if (existing) {
              nextPermissions = nextPermissions.filter(
                (permission) => permission.id !== existing.id,
              );
              applied += 1;
            }
            continue;
          }
          if (existing) {
            nextPermissions = nextPermissions.map((permission) =>
              permission.id === existing.id
                ? {
                    ...permission,
                    canViewDocument: change.view,
                    canDownloadDocument: change.download,
                    updatedAt: timestamp,
                  }
                : permission,
            );
          } else {
            nextPermissions = [
              ...nextPermissions,
              {
                id: `dp_${generateId()}`,
                dataroomId,
                folderId: scope.folderId ?? null,
                documentId: scope.documentId ?? null,
                viewerGroupId: groupId,
                permissionGroupId: null,
                canViewDocument: change.view,
                canDownloadDocument: change.download,
                canUploadDocument: false,
                canComment: false,
                createdAt: timestamp,
                updatedAt: timestamp,
              },
            ];
          }
          applied += 1;
        }
        const groups = state.groups.map((candidate) =>
          candidate.id === groupId
            ? {
                ...candidate,
                updatedAt: timestamp,
                accessControls: nextPermissions.filter(
                  (entry) => entry.viewerGroupId === groupId,
                ),
              }
            : candidate,
        );
        set({ permissions: nextPermissions, groups });
        return applied;
      }),

    createDataroomFolder: (dataroomId, name, parentId) =>
      mutate(() => {
        const dataroom = findActiveDataroom(get().datarooms, dataroomId);
        if (!dataroom || !name.trim()) {
          return null;
        }
        const parent = parentId ? get().dataroomFolders.find((row) => row.id === parentId) : null;
        const siblings = get().dataroomFolders.filter(
          (row) => row.dataroomId === dataroomId && row.parentId === (parent?.id ?? null),
        );
        const timestamp = nowIso();
        const folderId = `df_${generateId()}`;
        const created: DataroomFolderRow = {
          id: folderId,
          name: name.trim(),
          dataroomId,
          parentId: parent?.id ?? null,
          path: `${parent?.path ?? ""}/${folderId}`,
          hierarchicalIndex: null,
          orderIndex: siblings.length,
          icon: null,
          color: null,
          createdAt: timestamp,
          updatedAt: timestamp,
        };
        set((state) => ({ dataroomFolders: [...state.dataroomFolders, created] }));
        return created;
      }),

    renameDataroomFolder: (folderId, name) =>
      mutate(() => {
        const current = get().dataroomFolders.find((row) => row.id === folderId);
        if (!current || !name.trim()) {
          return null;
        }
        const updated: DataroomFolderRow = { ...current, name: name.trim(), updatedAt: nowIso() };
        set((state) => ({
          dataroomFolders: state.dataroomFolders.map((row) => (row.id === folderId ? updated : row)),
        }));
        return updated;
      }),

    deleteDataroomFolder: (folderId) =>
      mutate(() => {
        const current = get().dataroomFolders.find((row) => row.id === folderId);
        if (!current) {
          return false;
        }
        // Cascade: every descendant folder detaches to the removed folder's parent,
        // and the folder's documents return to the dataroom root (upstream bulk
        // "manage delete" semantics without the hard document delete).
        const descendantIds = new Set<string>();
        const collect = (parentId: string): void => {
          for (const row of get().dataroomFolders) {
            if (row.parentId === parentId && !descendantIds.has(row.id)) {
              descendantIds.add(row.id);
              collect(row.id);
            }
          }
        };
        descendantIds.add(folderId);
        collect(folderId);
        set((state) => ({
          dataroomFolders: state.dataroomFolders
            .filter((row) => !descendantIds.has(row.id))
            .map((row) =>
              row.parentId !== null && descendantIds.has(row.parentId)
                ? { ...row, parentId: null, path: `/${row.id}`, updatedAt: nowIso() }
                : row,
            ),
          dataroomDocuments: state.dataroomDocuments.map((row) =>
            row.folderId !== null && descendantIds.has(row.folderId)
              ? { ...row, folderId: null, updatedAt: nowIso() }
              : row,
          ),
        }));
        return true;
      }),

    moveDataroomDocumentsToFolder: (dataroomId, documentIds, folderId) =>
      mutate(() => {
        const ids = new Set(documentIds);
        let moved = 0;
        set((state) => ({
          dataroomDocuments: state.dataroomDocuments.map((row) => {
            if (row.dataroomId === dataroomId && ids.has(row.id)) {
              moved += 1;
              return { ...row, folderId, updatedAt: nowIso() };
            }
            return row;
          }),
        }));
        return moved;
      }),

    moveDataroomFoldersToFolder: (dataroomId, folderIds, targetFolderId) =>
      mutate(() => {
        const moving = new Set(folderIds);
        const target = get().dataroomFolders.find(
          (row) => row.id === targetFolderId && row.dataroomId === dataroomId,
        );
        if (!target) {
          return 0;
        }
        // Cycle guard: never move a folder into itself or one of its descendants.
        const invalid = new Set<string>([target.id]);
        const collect = (parentId: string): void => {
          for (const row of get().dataroomFolders) {
            if (row.parentId === parentId && !invalid.has(row.id)) {
              invalid.add(row.id);
              collect(row.id);
            }
          }
        };
        collect(target.id);
        let moved = 0;
        set((state) => ({
          dataroomFolders: state.dataroomFolders.map((row) => {
            if (row.dataroomId === dataroomId && moving.has(row.id) && !invalid.has(row.id)) {
              moved += 1;
              return { ...row, parentId: target.id, path: `${target.path}/${row.id}`, updatedAt: nowIso() };
            }
            return row;
          }),
        }));
        return moved;
      }),

    reorderDataroomItems: (dataroomId, order) =>
      mutate(() => {
        const timestamp = nowIso();
        let updated = 0;
        set((state) => ({
          dataroomFolders: state.dataroomFolders.map((row) => {
            if (row.dataroomId !== dataroomId) return row;
            const entry = order.find(
              (candidate) => candidate.category === "folder" && candidate.id === row.id,
            );
            if (!entry || entry.orderIndex === row.orderIndex) return row;
            updated += 1;
            return { ...row, orderIndex: entry.orderIndex, updatedAt: timestamp };
          }),
          dataroomDocuments: state.dataroomDocuments.map((row) => {
            if (row.dataroomId !== dataroomId) return row;
            const entry = order.find(
              (candidate) => candidate.category === "document" && candidate.id === row.id,
            );
            if (!entry || entry.orderIndex === row.orderIndex) return row;
            updated += 1;
            return { ...row, orderIndex: entry.orderIndex, updatedAt: timestamp };
          }),
        }));
        return updated;
      }),
  };
});

/* ------------------------------------------------------------------ */
/* Selectors (pure reads over the live snapshot)                       */
/* ------------------------------------------------------------------ */

/** Single dataroom by id; soft-deleted datarooms resolve to `undefined`. */
export function getDataroom(dataroomId: string): Dataroom | undefined {
  return findActiveDataroom(useDataroomsStore.getState().datarooms, dataroomId);
}

/** Documents attached to a dataroom, in dataroom order. */
export function getDataroomDocuments(dataroomId: string): DataroomDocument[] {
  return sortByOrderIndex(
    useDataroomsStore.getState().dataroomDocuments.filter((row) => row.dataroomId === dataroomId),
  );
}

/** Viewer groups of a dataroom, priority-first. */
export function getDataroomGroups(dataroomId: string): DataroomGroup[] {
  return sortByPriority(
    useDataroomsStore.getState().groups.filter((group) => group.dataroomId === dataroomId),
  );
}

/** Permission rows of a viewer group, oldest first. */
export function getGroupPermissions(groupId: string): DataroomPermission[] {
  return useDataroomsStore
    .getState()
    .permissions.filter((permission) => permission.viewerGroupId === groupId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** Imperative read of a group's access columns (server-component fold norm). */
export function getGroupAccess(groupId: string): GroupAccessState {
  return (
    useDataroomsStore.getState().groupAccess[groupId] ?? {
      allowAll: false,
      domains: [],
      members: [],
    }
  );
}

/**
 * Visitor rollup for a dataroom, computed from the analytics seed
 * (`SEED_VISITS` rows carrying the dataroom id). Resolves `null` when the
 * dataroom is unknown or soft-deleted.
 */
export function getDataroomStats(dataroomId: string): DataroomStats | null {
  if (!getDataroom(dataroomId)) {
    return null;
  }
  const visits = SEED_VISITS.filter((visit) => visit.dataroomId === dataroomId);
  const humanVisits = visits.filter((visit) => !visit.isBot);
  const lastViewedAt = visits.map((visit) => visit.viewedAt).sort().at(-1) ?? null;
  return {
    dataroomId,
    totalVisits: visits.length,
    totalViews: humanVisits.length,
    uniqueVisitors: new Set(
      humanVisits
        .map((visit) => visit.viewerId)
        .filter((viewerId) => viewerId !== null),
    ).size,
    totalDuration: visits.reduce((sum, visit) => sum + visit.duration, 0),
    lastViewedAt,
  };
}

/** Derived busy flag for write actions (upstream mutate-in-flight parity). */
export function isMutating(state: DataroomsState = useDataroomsStore.getState()): boolean {
  return state.pendingMutations > 0;
}

/* ------------------------------------------------------------------ */
/* Dataroom-folder kernels (PAGE-1002/1003 items + search + trees)     */
/* ------------------------------------------------------------------ */

const folderSnapshot = (): DataroomFolderRow[] => useDataroomsStore.getState().dataroomFolders;
const documentSnapshot = (): DataroomDocument[] => useDataroomsStore.getState().dataroomDocuments;

/** Folders of a dataroom in display order (`orderIndex` asc, nulls last, then name). */
export function getDataroomFolders(dataroomId: string): DataroomFolderRow[] {
  return folderSnapshot()
    .filter((row) => row.dataroomId === dataroomId)
    .sort(
      (a, b) =>
        (a.orderIndex ?? Number.MAX_SAFE_INTEGER) - (b.orderIndex ?? Number.MAX_SAFE_INTEGER) ||
        a.name.localeCompare(b.name),
    );
}

function withCounts(row: DataroomFolderRow): DataroomFolderWithCounts {
  const state = useDataroomsStore.getState();
  return {
    ...row,
    _count: {
      documents: state.dataroomDocuments.filter((doc) => doc.folderId === row.id).length,
      childFolders: state.dataroomFolders.filter((folder) => folder.parentId === row.id).length,
    },
  };
}

function folderChildIds(folderId: string): Set<string> {
  const ids = new Set<string>([folderId]);
  const collect = (parentId: string): void => {
    for (const row of folderSnapshot()) {
      if (row.parentId === parentId && !ids.has(row.id)) {
        ids.add(row.id);
        collect(row.id);
      }
    }
  };
  collect(folderId);
  return ids;
}

function documentsJoin(dataroomId: string): DataroomFolderDocumentRow[] {
  const documents = useDocumentsStore.getState().documents;
  return documentSnapshot()
    .filter((row) => row.dataroomId === dataroomId)
    .map((row) => {
      const source = documents.find((candidate) => candidate.id === row.documentId);
      return {
        id: row.id,
        dataroomId: row.dataroomId,
        documentId: row.documentId,
        folderId: row.folderId,
        orderIndex: row.orderIndex,
        hierarchicalIndex: row.hierarchicalIndex,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        document: {
          id: source?.id ?? row.documentId,
          name: source?.name ?? "Untitled document",
          type: (source?.type as string | undefined) ?? "other",
          advancedExcelEnabled: false,
          versions: [{ id: source?.id ?? row.documentId, hasPages: true }],
          isExternalUpload: false,
          _count: { views: source?._count?.views ?? 0, versions: 1 },
        },
      };
    });
}

/**
 * The mixed folder/document items list for the dataroom documents surface
 * (upstream `useDataroomItems`): `{root: true}` reads the dataroom root,
 * `{name: ["a","b"]}` resolves the folder path by name segments.
 */
export function buildDataroomItems(
  dataroomId: string,
  options: { root?: boolean; name?: string[] } = {},
): {
  items: (
    | (DataroomFolderWithCounts & { itemType: "folder" })
    | (DataroomFolderDocumentRow & { itemType: "document" })
  )[];
  folders: (DataroomFolderWithCounts & { itemType: "folder" })[];
  documents: (DataroomFolderDocumentRow & { itemType: "document" })[];
  folderCount: number;
  documentCount: number;
} {
  const allFolders = getDataroomFolders(dataroomId);
  const allDocuments = documentsJoin(dataroomId);

  let scopedFolders: DataroomFolderRow[];
  let scopedDocuments: DataroomFolderDocumentRow[];
  if (options.root || !options.name || options.name.length === 0) {
    scopedFolders = allFolders.filter((row) => row.parentId === null);
    scopedDocuments = allDocuments.filter((row) => row.folderId === null);
  } else {
    const target = resolveFolderByNamePath(dataroomId, options.name);
    scopedFolders = target
      ? allFolders.filter((row) => row.parentId === target.id)
      : [];
    scopedDocuments = target
      ? allDocuments.filter((row) => row.folderId === target.id)
      : [];
  }

  const folderItems = scopedFolders
    .map(withCounts)
    .map((row) => ({ ...row, itemType: "folder" as const }));
  const documentItems = scopedDocuments.map((row) => ({
    ...row,
    itemType: "document" as const,
  }));
  const items = sortByIndexThenNameMixed([...folderItems, ...documentItems]);
  return {
    items,
    folders: folderItems,
    documents: documentItems,
    folderCount: folderItems.length,
    documentCount: documentItems.length,
  };
}

/** Folder-path resolver by name segments (upstream `/folders/<path>` lookups). */
export function resolveFolderByNamePath(
  dataroomId: string,
  name: string[],
): DataroomFolderRow | null {
  let current: DataroomFolderRow | null = null;
  for (const segment of name) {
    const candidates = folderSnapshot().filter((row) => row.dataroomId === dataroomId);
    const match = candidates.find(
      (row) => row.name === segment && (current ? row.parentId === current.id : row.parentId === null),
    );
    if (!match) return null;
    current = match;
  }
  return current;
}

export interface DataroomFolderDocumentRow {
  id: string;
  dataroomId: string;
  documentId: string;
  folderId: string | null;
  orderIndex: number | null;
  hierarchicalIndex: string | null;
  createdAt: ISODateString;
  updatedAt: ISODateString;
  document: {
    id: string;
    name: string;
    type: string;
    advancedExcelEnabled?: boolean;
    versions?: { id: string; hasPages: boolean }[];
    isExternalUpload?: boolean;
    _count: {
      views: number;
      versions: number;
    };
  };
}

/** Mixed items sorter mirroring upstream `sortByIndexThenName` over both kinds. */
function sortByIndexThenNameMixed<
  T extends { orderIndex: number | null; itemType: string; name?: string; document?: { name: string } },
>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    if (a.orderIndex !== null && b.orderIndex !== null && a.orderIndex !== b.orderIndex) {
      return a.orderIndex - b.orderIndex;
    }
    const nameA = a.itemType === "folder" ? (a.name ?? "") : (a.document?.name ?? "");
    const nameB = b.itemType === "folder" ? (b.name ?? "") : (b.document?.name ?? "");
    return nameA.localeCompare(nameB);
  });
}

/** Search kernel (upstream `useDataroomSearch`): name match + folder-path join. */
export function buildDataroomSearchResults(
  dataroomId: string,
  query: string,
): {
  documents: (DataroomFolderDocumentRow & { folderPath: string[] })[];
  folders: (DataroomFolderWithCounts & { folderPath: string[] })[];
} {
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return { documents: [], folders: [] };
  }
  const folderPath = (folderId: string | null): string[] => {
    if (!folderId) return [];
    const chain: string[] = [];
    let current = folderSnapshot().find((row) => row.id === folderId);
    while (current) {
      chain.unshift(current.name);
      current = current.parentId
        ? folderSnapshot().find((row) => row.id === current?.parentId)
        : undefined;
    }
    return chain;
  };

  const folders = getDataroomFolders(dataroomId)
    .filter((row) => row.name.toLowerCase().includes(needle))
    .map((row) => ({ ...withCounts(row), folderPath: folderPath(row.parentId) }));

  const documents = documentsJoin(dataroomId)
    .filter((row) => row.document.name.toLowerCase().includes(needle))
    .map((row) => ({ ...row, folderPath: folderPath(row.folderId) }));

  return { documents, folders };
}

/**
 * Nested folder tree with documents (upstream `useDataroomFoldersTree` +
 * `buildNestedFolderStructure`): feeds the sidebar/selection FileTree views.
 */
export function buildDataroomFoldersTree(
  dataroomId: string,
): (DataroomFolderRow & {
  childFolders: ReturnType<typeof buildDataroomFoldersTree>;
  documents: { id: string; documentId: string; name: string; orderIndex: number | null; hierarchicalIndex: string | null; path: string }[];
})[] {
  const folders = getDataroomFolders(dataroomId);
  const documentsByFolder = new Map<string | null, DataroomFolderDocumentRow[]>();
  for (const row of documentsJoin(dataroomId)) {
    const bucket = documentsByFolder.get(row.folderId) ?? [];
    bucket.push(row);
    documentsByFolder.set(row.folderId, bucket);
  }
  const build = (parentId: string | null): ReturnType<typeof buildDataroomFoldersTree> =>
    folders
      .filter((row) => row.parentId === parentId)
      .map((row) => ({
        ...row,
        childFolders: build(row.id),
        documents: (documentsByFolder.get(row.id) ?? []).map((doc) => ({
          id: doc.id,
          documentId: doc.documentId,
          name: doc.document.name,
          orderIndex: doc.orderIndex,
          hierarchicalIndex: doc.hierarchicalIndex,
          path: row.path,
        })),
      }));
  return build(null);
}

/** Ancestor chain of a folder path by name segments (upstream parents lookup). */
export function buildDataroomFolderParents(
  dataroomId: string,
  name: string[],
): { name: string; path: string; hierarchicalIndex: string | null }[] {
  const chain: { name: string; path: string; hierarchicalIndex: string | null }[] = [];
  let current: DataroomFolderRow | null = null;
  for (const segment of name) {
    const match = folderSnapshot().find(
      (row) =>
        row.dataroomId === dataroomId &&
        row.name === segment &&
        (current ? row.parentId === current.id : row.parentId === null),
    );
    if (!match) break;
    current = match;
    chain.push({ name: match.name, path: match.path, hierarchicalIndex: match.hierarchicalIndex });
  }
  return chain;
}
