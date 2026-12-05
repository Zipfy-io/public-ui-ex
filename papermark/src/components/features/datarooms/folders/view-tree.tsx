"use client";

/**
 * @file src/components/features/datarooms/folders/view-tree.tsx
 * @description 1:1 port of upstream `components/datarooms/folders/view-tree.tsx`
 * (pin `ed19717`) — the viewer-side dataroom folder tree (nextra FileTree over
 * the nested folder/document structure, surface-theme aware). The upstream
 * `DataroomFolder` prisma row folds to the structural `FolderRow`; the
 * `next/router` import is dropped (the router instance was unused upstream).
 */
import { memo, useMemo } from "react";
import type { CSSProperties } from "react";

import { HomeIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  HIERARCHICAL_DISPLAY_STYLE,
  getHierarchicalDisplayName,
} from "@/lib/utils/hierarchical-display";
import { sortByIndexThenName } from "@/lib/utils/sort-items-by-index-name";
import { useViewerTranslation } from "@/lib/viewer-i18n";

import { FileTree } from "@/components/ui/nextra-filetree";
import { useViewerSurfaceTheme } from "@/components/features/view/viewer/viewer-surface-theme";

import {
  buildNestedFolderStructureWithDocs,
  type DataroomDocumentWithVersion,
  type FolderRow,
} from "./utils";

const ViewerDocumentFileItem = memo(
  ({
    document,
    dataroomIndexEnabled,
  }: {
    document: DataroomDocumentWithVersion;
    dataroomIndexEnabled?: boolean;
  }) => {
    const documentDisplayName = getHierarchicalDisplayName(
      document.name,
      document.hierarchicalIndex,
      dataroomIndexEnabled || false,
    );

    return (
      <FileTree.File
        name={documentDisplayName}
      // onToggle={() => router.push(`/documents/${document.id}`)}
      />
    );
  },
);
ViewerDocumentFileItem.displayName = "ViewerDocumentFileItem";

export type DataroomFolderWithDocuments = FolderRow & {
  childFolders: DataroomFolderWithDocuments[];
  documents: {
    dataroomDocumentId: string;
    folderId: string | null;
    id: string;
    name: string;
    orderIndex: number | null;
    hierarchicalIndex: string | null;
  }[];
};

type FolderPath = Set<string> | null;

function findFolderPath(
  folder: DataroomFolderWithDocuments,
  folderId: string,
  currentPath: Set<string> = new Set<string>(),
): FolderPath {
  if (folder.id === folderId) {
    return currentPath.add(folder.id);
  }

  for (const child of folder.childFolders) {
    const path = findFolderPath(child, folderId, currentPath.add(folder.id));
    if (path) {
      return path;
    }
  }

  return null;
}

type MixedViewItem =
  | (DataroomFolderWithDocuments & { itemType: "folder" })
  | (DataroomFolderWithDocuments["documents"][0] & { itemType: "document" });

const FolderComponent = memo(
  ({
    folder,
    folderId,
    setFolderId,
    folderPath,
    dataroomIndexEnabled,
  }: {
    folder: DataroomFolderWithDocuments;
    folderId: string | null;
    setFolderId: React.Dispatch<React.SetStateAction<string | null>>;
    folderPath: Set<string> | null;
    dataroomIndexEnabled?: boolean;
  }) => {
    const folderDisplayName = getHierarchicalDisplayName(
      folder.name,
      folder.hierarchicalIndex ?? null,
      dataroomIndexEnabled || false,
    );

    const mixedItems = useMemo(() => {
      const allItems: MixedViewItem[] = [
        ...(folder.childFolders || []).map((f) => ({
          ...f,
          itemType: "folder" as const,
        })),
        ...(folder.documents || []).map((d) => ({
          ...d,
          itemType: "document" as const,
        })),
      ];
      return sortByIndexThenName(allItems);
    }, [folder.childFolders, folder.documents]);

    const renderedItems = useMemo(
      () =>
        mixedItems.map((item: MixedViewItem) => {
          if (item.itemType === "folder") {
            return (
              <FolderComponent
                key={item.id}
                folder={item}
                folderId={folderId}
                setFolderId={setFolderId}
                folderPath={folderPath}
                dataroomIndexEnabled={dataroomIndexEnabled}
              />
            );
          }
          return (
            <ViewerDocumentFileItem
              key={item.id}
              document={{
                ...item,
                versions: [],
              }}
              dataroomIndexEnabled={dataroomIndexEnabled}
            />
          );
        }),
      [mixedItems, folderId, setFolderId, folderPath, dataroomIndexEnabled],
    );

    const isActive = folder.id === folderId;
    const isChildActive =
      folderPath?.has(folder.id) ||
      folder.childFolders.some((childFolder) => childFolder.id === folderId);

    return (
      <div
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setFolderId(folder.id);
        }}
      >
        <FileTree.Folder
          name={folderDisplayName}
          key={folder.id}
          active={isActive}
          childActive={isChildActive}
          onToggle={() => setFolderId(folder.id)}
        >
          {renderedItems}
        </FileTree.Folder>
      </div>
    );
  },
);
FolderComponent.displayName = "FolderComponent";

const HomeLink = memo(
  ({
    folderId,
    setFolderId,
  }: {
    folderId: string | null;
    setFolderId: React.Dispatch<React.SetStateAction<string | null>>;
  }) => {
    const { usesLightText, palette } = useViewerSurfaceTheme();
    const { t } = useViewerTranslation("dataroom");
    const homeLabel = t("breadcrumb.home", "Home");

    return (
      <li
        className={cn(
          "flex list-none rounded-md",
          "transition-all duration-200 ease-in-out",
          usesLightText
            ? "text-[var(--viewer-text)] hover:bg-[var(--viewer-control-bg)]"
            : "text-foreground hover:bg-gray-100 hover:shadow-sm hover:dark:bg-muted",
          "px-3 py-1.5 leading-6",
          folderId === null &&
            (usesLightText
              ? "bg-[var(--viewer-panel-active)] font-semibold"
              : "bg-gray-100 font-semibold dark:bg-muted"),
        )}
        style={
          usesLightText
            ? ({
                "--viewer-text": palette.textColor,
                "--viewer-control-bg": palette.controlBgColor,
                "--viewer-panel-active": palette.panelActiveBgColor,
              } as CSSProperties)
            : undefined
        }
      >
        <span
          className="flex w-full min-w-0 cursor-pointer items-center"
          onClick={(e) => {
            e.preventDefault();
            setFolderId(null);
          }}
        >
          <HomeIcon className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="ml-2 min-w-0 flex-1 truncate" title={homeLabel}>
            {homeLabel}
          </span>
        </span>
      </li>
    );
  },
);
HomeLink.displayName = "HomeLink";

const SidebarFolders = ({
  folders,
  documents,
  folderId,
  setFolderId,
  dataroomIndexEnabled,
}: {
  folders: FolderRow[];
  documents: DataroomDocumentWithVersion[];
  folderId: string | null;
  setFolderId: React.Dispatch<React.SetStateAction<string | null>>;
  dataroomIndexEnabled?: boolean;
}) => {
  const { usesLightText, palette } = useViewerSurfaceTheme();

  const nestedFolders = useMemo(() => {
    if (folders) {
      return buildNestedFolderStructureWithDocs(folders, documents);
    }
    return [];
  }, [folders, documents]);

  const folderPath = useMemo(() => {
    if (!folderId) {
      return null;
    }

    for (let i = 0; i < nestedFolders.length; i++) {
      const path = findFolderPath(nestedFolders[i]!, folderId);
      if (path) {
        return path;
      }
    }

    return null;
  }, [nestedFolders, folderId]);

  return (
    <FileTree
      prefersLightText={usesLightText}
      style={
        usesLightText
          ? ({
              "--viewer-text": palette.textColor,
              "--viewer-muted-text": palette.mutedTextColor,
              "--viewer-control-bg": palette.controlBgColor,
              "--viewer-panel-active": palette.panelActiveBgColor,
            } as CSSProperties)
          : undefined
      }
    >
      <HomeLink folderId={folderId} setFolderId={setFolderId} />
      {nestedFolders.map((folder) => (
        <FolderComponent
          key={folder.id}
          folder={folder}
          folderId={folderId}
          setFolderId={setFolderId}
          folderPath={folderPath}
          dataroomIndexEnabled={dataroomIndexEnabled}
        />
      ))}
    </FileTree>
  );
};

export function ViewFolderTree({
  folders,
  documents,
  setFolderId,
  folderId,
  dataroomIndexEnabled,
}: {
  folders: FolderRow[];
  documents: DataroomDocumentWithVersion[];
  setFolderId: React.Dispatch<React.SetStateAction<string | null>>;
  folderId: string | null;
  dataroomIndexEnabled?: boolean;
}) {
  if (!folders) return null;

  return (
    <SidebarFolders
      folders={folders}
      documents={documents}
      setFolderId={setFolderId}
      folderId={folderId}
      dataroomIndexEnabled={dataroomIndexEnabled}
    />
  );
}
