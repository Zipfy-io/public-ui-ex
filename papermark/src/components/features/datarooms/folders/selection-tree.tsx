"use client";

/**
 * 1:1 port of upstream `components/datarooms/folders/selection-tree.tsx`
 * (`SidebarFolderTreeSelection`, pin `ed19717`) — the folder picker used by
 * the Move-to-folder modal: single-select over the nested tree with disabled
 * subtrees (the move sources themselves) and a virtual "Home" root. The
 * upstream ignore-suppressions fold to the structural `VirtualHomeFolder` type.
 */

import { memo, useMemo } from "react";

import { useDataroomFoldersTree } from "@/mocks/hooks/use-mock-dataroom-items";
import type { DataroomFolderWithDocuments } from "@/mocks/hooks/use-mock-dataroom-items";

import { FileTree } from "@/components/ui/nextra-filetree";
import type { TSelectedFolder } from "@/components/features/documents/move-folder-modal";

/** The virtual "Home" root: `id: null` selects the dataroom root folder. */
interface VirtualHomeFolder {
  id: null;
  name: string;
  path: string;
  childFolders: DataroomFolderWithDocuments[];
  documents: DataroomFolderWithDocuments["documents"];
}

const FolderComponentSelection = memo(
  ({
    folder,
    selectedFolder,
    setSelectedFolder,
    disableId,
    ancestorDisabled,
  }: {
    folder: DataroomFolderWithDocuments | VirtualHomeFolder;
    disableId?: string[];
    selectedFolder: TSelectedFolder;
    setSelectedFolder: React.Dispatch<React.SetStateAction<TSelectedFolder>>;
    ancestorDisabled?: boolean;
  }) => {
    const isSelfDisabled = disableId?.includes(folder.id ?? "") ?? false;
    const isDisabled = (ancestorDisabled ?? false) || isSelfDisabled;

    const childFolders = useMemo(
      () =>
        (folder.childFolders ?? []).map((childFolder) => (
          <FolderComponentSelection
            key={childFolder.id}
            folder={childFolder}
            selectedFolder={selectedFolder}
            disableId={disableId}
            setSelectedFolder={setSelectedFolder}
            ancestorDisabled={isDisabled}
          />
        )),
      [folder.childFolders, selectedFolder, setSelectedFolder, disableId, isDisabled],
    );

    const isActive = folder.id !== null && folder.id === selectedFolder?.id;
    const isChildActive = (folder.childFolders ?? []).some(
      (childFolder) => childFolder.id === selectedFolder?.id,
    );

    const select = () => {
      if (isDisabled) return;
      setSelectedFolder({
        id: folder.id,
        name: folder.name,
        path: folder.path ?? "/",
      });
    };

    return (
      <div
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          select();
        }}
      >
        <FileTree.Folder
          disable={isDisabled}
          name={folder.name}
          key={folder.id ?? "home"}
          active={isActive}
          childActive={isChildActive}
          onToggle={select}
        >
          {childFolders}
        </FileTree.Folder>
      </div>
    );
  },
);
FolderComponentSelection.displayName = "FolderComponentSelection";

const SidebarFoldersSelection = ({
  folders,
  selectedFolder,
  setSelectedFolder,
  disableId,
}: {
  folders: DataroomFolderWithDocuments[];
  disableId?: string[];
  selectedFolder: TSelectedFolder;
  setSelectedFolder: React.Dispatch<React.SetStateAction<TSelectedFolder>>;
}) => {
  // The mock tree hook returns the nested structure directly (upstream
  // `buildNestedFolderStructure(folders)` fold happens in the kernel).

  // Create a virtual "Home" folder
  const homeFolder = {
    id: null,
    name: "Home",
    path: "/",
    childFolders: folders,
    documents: [],
  } satisfies VirtualHomeFolder;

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

export function SidebarFolderTreeSelection({
  dataroomId,
  selectedFolder,
  setSelectedFolder,
  disableId,
}: {
  dataroomId: string;
  disableId?: string[];
  selectedFolder: TSelectedFolder;
  setSelectedFolder: React.Dispatch<React.SetStateAction<TSelectedFolder>>;
}) {
  const { folders, error } = useDataroomFoldersTree({ dataroomId });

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
