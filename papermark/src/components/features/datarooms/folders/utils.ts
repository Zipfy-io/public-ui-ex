/**
 * @file src/components/features/datarooms/folders/utils.ts
 * @description 1:1 port of upstream `components/datarooms/folders/utils.ts`
 * (pin `ed19717`) — nested-folder builders shared by the viewer folder tree
 * and the dataroom folder picker. The prisma row types fold to structural
 * mirrors (zero ORM imports).
 */

/** Structural mirror of the upstream prisma `DataroomFolder` row. */
export interface FolderRow {
  id: string;
  name: string;
  parentId: string | null;
  /** Materialized path (starts with "/") — unused by the viewer tree. */
  path?: string;
  hierarchicalIndex?: string | null;
  /** Manual ordering index (null = fall back to name ordering). */
  orderIndex: number | null;
  icon?: string | null;
  color?: string | null;
  updatedAt?: Date | string;
}

export interface FolderWithChildFolders extends FolderRow {
  childFolders: FolderWithChildFolders[];
}

/** Flat dataroom-document projection carried into the viewer tree. */
export interface DataroomDocumentWithVersion {
  dataroomDocumentId: string;
  folderId: string | null;
  id: string;
  name: string;
  orderIndex: number | null;
  hierarchicalIndex: string | null;
  versions: {
    id: string;
    versionNumber: number;
    hasPages: boolean;
  }[];
}

export type DataroomFolderWithDocumentsNew = FolderRow & {
  childFolders: DataroomFolderWithDocumentsNew[];
  documents: {
    dataroomDocumentId: string;
    folderId: string | null;
    id: string;
    name: string;
    orderIndex: number | null;
    hierarchicalIndex: string | null;
  }[];
};

/** Helper function to build nested folder structure */
export const buildNestedFolderStructure = (
  folders: FolderRow[],
): FolderWithChildFolders[] => {
  const folderMap = new Map<string, FolderWithChildFolders>();

  // Initialize every folder with an additional childFolders property
  folders.forEach((folder) => {
    folderMap.set(folder.id, { ...folder, childFolders: [] });
  });

  const rootFolders: FolderWithChildFolders[] = [];

  folderMap.forEach((folder, _id) => {
    if (folder.parentId) {
      const parent = folderMap.get(folder.parentId);
      parent?.childFolders.push(folder);
    } else {
      rootFolders.push(folder);
    }
  });

  return rootFolders;
};

export const buildNestedFolderStructureWithDocs = (
  folders: FolderRow[],
  documents: DataroomDocumentWithVersion[],
): DataroomFolderWithDocumentsNew[] => {
  const folderMap = new Map<string, DataroomFolderWithDocumentsNew>();

  // Initialize every folder with an additional childFolders property
  folders.forEach((folder) => {
    folderMap.set(folder.id, {
      ...folder,
      documents: documents.filter((doc) => doc.folderId === folder.id),
      childFolders: [],
    });
  });

  const rootFolders: DataroomFolderWithDocumentsNew[] = [];

  folderMap.forEach((folder, _id) => {
    if (folder.parentId) {
      const parent = folderMap.get(folder.parentId);
      parent?.childFolders.push(folder);
    } else {
      rootFolders.push(folder);
    }
  });

  return rootFolders;
};

export const itemsMessage = (
  documentsToMove: string[],
  foldersToMove: string[],
  action: "Moving" | "Successfully moved",
) => {
  const docCount = documentsToMove.length;
  const folderCount = foldersToMove.length;

  if (docCount && folderCount) {
    return `${action} ${docCount} document${docCount > 1 ? "s" : ""} and ${folderCount} folder${folderCount > 1 ? "s" : ""}...`;
  }
  if (docCount) {
    return `${action} ${docCount} document${docCount > 1 ? "s" : ""}...`;
  }
  if (folderCount) {
    return `${action} ${folderCount} folder${folderCount > 1 ? "s" : ""}...`;
  }
  return `${action} items...`;
};
