"use client";

/**
 * 1:1 port of upstream `components/datarooms/folders/sidebar-tree.tsx`
 * (pin `ed19717`) — the admin dataroom documents sidebar (nextra FileTree,
 * Home link + recursive folders with hierarchical display names). Folds:
 * `next/router` → App Router `useRouter`/`usePathname` + `useSearchParams`
 * (the `?name=` query fold, pitfall-139 norm), `useDataroomFoldersTree` →
 * the mock hook.
 */

import { useRouter, usePathname, useSearchParams } from "next/navigation";

import { memo, useMemo } from "react";

import { HomeIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  HIERARCHICAL_DISPLAY_STYLE,
  useHierarchicalDisplayName,
} from "@/lib/utils/hierarchical-display";
import { sortByIndexThenName } from "@/lib/utils/sort-items-by-index-name";

import { FileTree } from "@/components/ui/nextra-filetree";
import { useDataroomFoldersTree } from "@/mocks/hooks/use-mock-dataroom-items";
import type { DataroomFolderWithDocuments } from "@/mocks/hooks/use-mock-dataroom-items";

type MixedItem =
  | (DataroomFolderWithDocuments & { itemType: "folder" })
  | (DataroomFolderWithDocuments["documents"][0] & { itemType: "document" });

const DocumentFileItem = memo(
  ({
    document,
    dataroomId,
  }: {
    document: MixedItem & { itemType: "document" };
    dataroomId: string;
  }) => {
    const router = useRouter();
    const documentDisplayName = useHierarchicalDisplayName(
      document.name,
      document.hierarchicalIndex,
    );

    return (
      <FileTree.File
        name={documentDisplayName}
        onToggle={() => router.push(`/datarooms/${dataroomId}/document/${document.documentId}`)}
      />
    );
  },
);
DocumentFileItem.displayName = "DocumentFileItem";

const FolderComponent = memo(
  ({
    dataroomId,
    folder,
    activePath,
  }: {
    dataroomId: string;
    folder: DataroomFolderWithDocuments;
    activePath: string;
  }) => {
    const router = useRouter();

    // Get hierarchical display names
    const folderDisplayName = useHierarchicalDisplayName(
      folder.name,
      folder.hierarchicalIndex,
    );

    const mixedItems = useMemo(() => {
      const allItems: MixedItem[] = [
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
        mixedItems.map((item: MixedItem) => {
          if (item.itemType === "folder") {
            return (
              <FolderComponent
                key={item.id}
                dataroomId={dataroomId}
                folder={item as DataroomFolderWithDocuments}
                activePath={activePath}
              />
            );
          }
          return (
            <DocumentFileItem
              key={item.id}
              document={item as MixedItem & { itemType: "document" }}
              dataroomId={dataroomId}
            />
          );
        }),
      [mixedItems, dataroomId, activePath],
    );

    const isActive = folder.path === activePath;
    const isChildActive = folder.childFolders.some(
      (childFolder) => childFolder.path === activePath,
    );

    const handleFolderClick = () => {
      router.push(`/datarooms/${dataroomId}/documents?name=${folder.path.replace(/^\//, "")}`);
    };

    return (
      <FileTree.Folder
        name={folderDisplayName}
        key={folder.id}
        active={isActive}
        childActive={isChildActive}
        onToggle={handleFolderClick}
      >
        {renderedItems}
      </FileTree.Folder>
    );
  },
);
FolderComponent.displayName = "FolderComponent";

const SidebarFolders = ({
  dataroomId,
  folders,
  activePath,
}: {
  dataroomId: string;
  folders: DataroomFolderWithDocuments[];
  activePath: string;
}) => {
  // The mock tree hook returns the nested structure directly (the upstream
  // `buildNestedFolderStructure(folders)` fold happens in the kernel).
  const nestedFolders = folders;

  return (
    <FileTree>
      <SidebarLink href={`/datarooms/${dataroomId}/documents`} label={"Home"} />
      {nestedFolders.map((folder) => (
        <FolderComponent
          key={folder.id}
          dataroomId={dataroomId}
          folder={folder}
          activePath={activePath}
        />
      ))}
    </FileTree>
  );
};

export function SidebarFolderTree({ dataroomId }: { dataroomId: string }) {
  const searchParams = useSearchParams();
  const { folders, error } = useDataroomFoldersTree({ dataroomId });

  const nameParam = searchParams.get("name") ?? "";
  const activePath =
    nameParam.length > 0 ? `/${nameParam.split("/").filter(Boolean).join("/")}` : "/";

  if (!folders || error) return null;

  return <SidebarFolders dataroomId={dataroomId} folders={folders} activePath={activePath} />;
}

export const SidebarLink = memo(({ href, label }: { href: string; label: string }) => {
  const router = useRouter();
  const pathname = usePathname();
  const isActive = pathname === href;

  return (
    <li
      className={cn(
        "flex list-none rounded-md",
        "text-foreground transition-all duration-200 ease-in-out",
        "hover:bg-gray-100 hover:shadow-sm hover:dark:bg-muted",
        "px-3 py-1.5 leading-6",
        isActive && "bg-gray-100 font-semibold dark:bg-muted",
      )}
    >
      <span
        className="inline-flex w-full cursor-pointer items-center"
        onClick={() => router.push(href)}
      >
        <HomeIcon className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span className="ml-2 w-fit truncate" title={label}>
          {label}
        </span>
      </span>
    </li>
  );
});

SidebarLink.displayName = "SidebarLink";
