"use client";

/**
 * Port of upstream `components/sidebar-folders.tsx` (pin `ed19717`) — the
 * documents sidebar file tree plus the folder-picker variant. Folds: the
 * mock `useFolders` returns the tree already nested (the upstream flat-list
 * structure builder folds away), folder `path` derives from a parent walk
 * over the store nodes, the tree route links keep the
 * `/documents/tree<path>` shape (the clone route is the redirect shim
 * carrying `?folder=` onto the dashboard), the active-path probe reads the
 * real pathname, and the selection variant's virtual "Home" folder is fully
 * typed (the upstream loose casts fold).
 *
 * Both exports are structural surfaces at the pin: the clone's tree page
 * renders folder cards instead of the file-tree sidebar, and the
 * move-folder modal landed with its own selection tree — documented seams
 * for future callers.
 */

import { usePathname, useRouter } from "next/navigation";

import { memo, useMemo } from "react";

import { FileTree } from "@/components/ui/nextra-filetree";
import { cn } from "@/lib/utils";
import { useFolders } from "@/mocks/hooks/use-mock-documents";
import type { FolderTreeNode } from "@/mocks/stores/documents-store";
import type { TSelectedFolder } from "@/components/features/documents/move-folder-modal";

/** Structural selection folder (the virtual "Home" node widens the type). */
interface SelectionFolder {
  id: string | null;
  name: string;
  path: string;
  childFolders: SelectionFolder[];
  documents: unknown[];
}

/** The `/documents/tree/<a>/<b>` pathname folds to the upstream path shape. */
function currentTreePath(pathname: string): string {
  const prefix = "/documents/tree";
  if (!pathname.startsWith(prefix)) return "/";
  const rest = pathname.slice(prefix.length);
  return rest === "" ? "/" : rest;
}

/**
 * Derives each node's display path by walking the nested tree — the
 * upstream `folder.path` column fold.
 */
function buildPathMap(rootFolders: FolderTreeNode[]): Map<string, string> {
  const paths = new Map<string, string>();
  const walk = (nodes: FolderTreeNode[], parentPath: string) => {
    for (const node of nodes) {
      const path = `${parentPath}/${node.name}`;
      paths.set(node.id, path);
      walk(node.childFolders, path);
    }
  };
  walk(rootFolders, "");
  return paths;
}

function toSelectionFolders(
  nodes: FolderTreeNode[],
  parentPath: string,
): SelectionFolder[] {
  return nodes.map((node) => {
    const path = `${parentPath}/${node.name}`;
    return {
      id: node.id,
      name: node.name,
      path,
      childFolders: toSelectionFolders(node.childFolders, path),
      documents: node.documents,
    };
  });
}

const FolderComponent = memo(
  ({
    folder,
    folderPath,
    treePath,
  }: {
    folder: FolderTreeNode;
    folderPath: string;
    treePath: string;
  }) => {
    const router = useRouter();

    // Memoize the rendering of the current folder's documents
    const documents = useMemo(
      () =>
        folder.documents.map((doc) => (
          <FileTree.File
            key={doc.id}
            name={doc.name}
            onToggle={() => router.push(`/documents/${doc.id}`)}
          />
        )),
      [folder.documents, router],
    );

    // Recursively render child folders if they exist
    const childFolders = useMemo(
      () =>
        folder.childFolders.map((childFolder) => (
          <FolderComponent
            key={childFolder.id}
            folder={childFolder}
            folderPath={`${folderPath}/${childFolder.name}`}
            treePath={treePath}
          />
        )),
      [folder.childFolders, folderPath, treePath],
    );

    const isActive = folderPath === treePath;
    const isChildActive = folder.childFolders.some(
      (childFolder) => `${folderPath}/${childFolder.name}` === treePath,
    );

    const handleFolderClick = () => {
      router.push(`/documents/tree${folderPath}`, { scroll: false });
    };

    return (
      <FileTree.Folder
        name={folder.name}
        key={folder.id}
        active={isActive}
        childActive={isChildActive}
        onToggle={handleFolderClick}
        className={cn("hover:bg-gray-200", isActive && "bg-gray-200")}
      >
        {childFolders}
        {documents}
      </FileTree.Folder>
    );
  },
);
FolderComponent.displayName = "FolderComponent";

const SidebarFolders = ({ folders }: { folders: FolderTreeNode[] }) => {
  const pathname = usePathname();
  const treePath = currentTreePath(pathname);
  const pathMap = useMemo(() => buildPathMap(folders), [folders]);

  return (
    <FileTree>
      {folders.map((folder) => (
        <FolderComponent
          key={folder.id}
          folder={folder}
          folderPath={pathMap.get(folder.id) ?? `/${folder.name}`}
          treePath={treePath}
        />
      ))}
    </FileTree>
  );
};

export default function SidebarFolderTree() {
  const { folders, error } = useFolders();

  if (!folders || error) return null;

  return <SidebarFolders folders={folders} />;
}

const SidebarFoldersSelection = ({
  folders,
  selectedFolder,
  setSelectedFolder,
  disableId,
}: {
  disableId?: string[];
  folders: FolderTreeNode[];
  selectedFolder: TSelectedFolder;
  setSelectedFolder: React.Dispatch<React.SetStateAction<TSelectedFolder>>;
}) => {
  // The mock `useFolders` nests on boot — the tree feeds straight in.
  const nestedFolders = folders;

  // Create a virtual "Home" folder
  const homeFolder: SelectionFolder = {
    id: null,
    name: "Home",
    path: "/",
    childFolders: toSelectionFolders(nestedFolders, ""),
    documents: [],
  };

  return (
    <FileTree>
      <FolderComponentSelection
        folder={homeFolder}
        selectedFolder={selectedFolder}
        setSelectedFolder={setSelectedFolder}
        disableId={disableId}
      />
    </FileTree>
  );
};

const FolderComponentSelection = memo(
  ({
    folder,
    selectedFolder,
    setSelectedFolder,
    disableId,
  }: {
    disableId?: string[];
    folder: SelectionFolder;
    selectedFolder: TSelectedFolder;
    setSelectedFolder: React.Dispatch<React.SetStateAction<TSelectedFolder>>;
  }) => {
    // Recursively render child folders if they exist
    const childFolders = useMemo(
      () =>
        folder.childFolders.map((childFolder) => (
          <FolderComponentSelection
            key={childFolder.id}
            folder={childFolder}
            selectedFolder={selectedFolder}
            setSelectedFolder={setSelectedFolder}
            disableId={disableId}
          />
        )),
      [folder.childFolders, selectedFolder, setSelectedFolder, disableId],
    );

    const isActive = folder.id === selectedFolder?.id;
    const isChildActive = folder.childFolders.some(
      (childFolder) => childFolder.id === selectedFolder?.id,
    );
    const isDisabled = folder.id !== null && disableId?.includes(folder.id);
    return (
      <div
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (isDisabled) return;
          setSelectedFolder({
            id: folder.id,
            name: folder.name,
            path: folder.path,
          });
        }}
      >
        <FileTree.Folder
          disable={isDisabled}
          name={folder.name}
          active={isActive}
          childActive={isChildActive}
          onToggle={() => {
            if (isDisabled) return;
            setSelectedFolder({
              id: folder.id,
              name: folder.name,
              path: folder.path,
            });
          }}
        >
          {childFolders}
        </FileTree.Folder>
      </div>
    );
  },
);
FolderComponentSelection.displayName = "FolderComponentSelection";

export function SidebarFolderTreeSelection({
  selectedFolder,
  setSelectedFolder,
  disableId,
}: {
  selectedFolder: TSelectedFolder;
  disableId?: string[];
  setSelectedFolder: React.Dispatch<React.SetStateAction<TSelectedFolder>>;
}) {
  const { folders, error } = useFolders();

  if (!folders || error) return null;

  return (
    <SidebarFoldersSelection
      folders={folders}
      selectedFolder={selectedFolder}
      setSelectedFolder={setSelectedFolder}
      disableId={disableId}
    />
  );
}
