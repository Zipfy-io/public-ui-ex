"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  getExpandedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import {
  ArrowDownToLineIcon,
  ChevronDown,
  ChevronRight,
  EyeIcon,
  EyeOffIcon,
  File,
  Folder,
  HomeIcon,
  Loader2Icon,
} from "lucide-react";
import { toast } from "sonner";

import {
  VIRTUAL_ROOT_ID,
  aggregateFolderPermissions,
  collectChangesForItem,
  collectChangesForRoot,
  findItemAndParents,
  resolveToggleIntent,
  type DataroomItemType,
  type PermissionChanges,
} from "@/lib/dataroom/permissions-tree";
import { useDataroomFoldersTree } from "@/mocks/hooks/use-mock-dataroom-items";
import { useDataroomsStore } from "@/mocks/stores/datarooms-store";
import { useDocumentsStore } from "@/mocks/stores/documents-store";
import type { DataroomPermission } from "@/mocks/schemas";
import type { DataroomFolderWithDocuments } from "@/mocks/hooks/use-mock-dataroom-items";
import { cn } from "@/lib/utils";
import {
  HIERARCHICAL_DISPLAY_STYLE,
  getHierarchicalDisplayName,
  useDataroomIndexDisplayEnabled,
} from "@/lib/utils/hierarchical-display";

import CloudDownloadOff from "@/components/shared/icons/cloud-download-off";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Tooltip,
  TooltipContent,
  TooltipPortal,
  TooltipTrigger,
} from "@/components/ui/tooltip";

/**
 * 1:1 port of upstream `components/datarooms/groups/group-permissions.tsx`
 * (the permissions-tab `ExpandableTable`, pin `ed19717`) — the expandable
 * folder/document tree with per-item view/download ToggleGroups, the
 * ancestor-cascade toggle intents (`lib/dataroom/permissions-tree`), the
 * unsaved-changes status bar with discard/save, and the beforeunload guard.
 * Clone folds: the prisma `ItemType`/`ViewerGroupAccessControls` rows map to
 * the schemas `DataroomPermission` rows (folderId/documentId scopes +
 * `canViewDocument`/`canDownloadDocument`), the flat `useDataroomFoldersTree`
 * server shape folds to the clone's nested `DataroomFolderWithDocuments`
 * tree (root-level documents ride the datarooms-store slice), and the
 * permissions POST severs to the store `applyGroupPermissionChanges` action
 * (~300ms; both-false rows are removed per the no-row-is-invisible
 * contract).
 */

const PermissionItemName = ({ item }: { item: FileOrFolder }) => {
  const isDataroomIndexEnabled = useDataroomIndexDisplayEnabled();

  const displayName = getHierarchicalDisplayName(
    item.name,
    item.hierarchicalIndex,
    isDataroomIndexEnabled,
  );

  const isRoot = item.id === VIRTUAL_ROOT_ID;

  return (
    <div className="flex min-w-0 items-center text-foreground">
      {isRoot ? (
        <HomeIcon className="mr-2 h-5 w-5 shrink-0" />
      ) : item.itemType === "DATAROOM_FOLDER" ? (
        <Folder className="mr-2 h-5 w-5 shrink-0" />
      ) : (
        <File className="mr-2 h-5 w-5 shrink-0" />
      )}
      <Tooltip delayDuration={300}>
        <TooltipTrigger asChild>
          <span
            className="truncate"
            style={HIERARCHICAL_DISPLAY_STYLE}
          >
            {displayName}
          </span>
        </TooltipTrigger>
        <TooltipPortal>
          <TooltipContent className="max-w-sm break-words" side="top">
            {displayName}
          </TooltipContent>
        </TooltipPortal>
      </Tooltip>
    </div>
  );
};

// The tree row shape (upstream `FileOrFolder` — the dataroom-document join
// id keys permission rows; `documentId` carries the underlying document).
type FileOrFolder = {
  id: string;
  name: string;
  hierarchicalIndex?: string | null;
  subItems?: FileOrFolder[];
  permissions: {
    view: boolean;
    download: boolean;
    partialView?: boolean;
    partialDownload?: boolean;
  };
  itemType: DataroomItemType;
  documentId?: string;
};

type ItemPermission = PermissionChanges;

type ColumnExtra = {
  updatePermissions: (id: string, newPermissions: string[]) => void;
};

const createColumns = (extra: ColumnExtra): ColumnDef<FileOrFolder>[] => [
  {
    accessorKey: "name",
    header: "Name",
    cell: ({ row }) => {
      const isRoot = row.original.id === VIRTUAL_ROOT_ID;
      return (
        <div className="flex min-w-0 items-center text-foreground">
          {isRoot ? (
            <div className="h-6 w-6 shrink-0" />
          ) : row.getCanExpand() ? (
            <Button
              variant="ghost"
              onClick={row.getToggleExpandedHandler()}
              className="mr-1 h-6 w-6 shrink-0 p-0"
              disabled={isRoot}
            >
              {row.getIsExpanded() ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </Button>
          ) : (
            <div className="mr-1 h-6 w-6 shrink-0" />
          )}
          <PermissionItemName item={row.original} />
        </div>
      );
    },
  },
  {
    id: "actions",
    header: "Actions",
    cell: ({ row }) => {
      const item = row.original;

      const handleValueChange = (value: string[]) => {
        extra.updatePermissions(item.id, value);
      };

      const toggleValue: string[] = [];
      if (item.permissions.view) toggleValue.push("view");
      if (item.permissions.download) toggleValue.push("download");

      return (
        <ToggleGroup
          type="multiple"
          value={toggleValue}
          onValueChange={handleValueChange}
        >
          <ToggleGroupItem
            value="view"
            aria-label="Toggle view"
            size="sm"
            className={cn(
              "px-2 text-muted-foreground hover:ring-1 hover:ring-gray-400 data-[state=on]:bg-foreground data-[state=on]:text-background",
              item.permissions.view
                ? item.permissions.partialView
                  ? "data-[state=on]:bg-gray-400 data-[state=on]:text-background"
                  : "data-[state=on]:bg-foreground data-[state=on]:text-background"
                : "",
            )}
          >
            {item.permissions.view ||
            (item.permissions.view && item.permissions.partialView) ? (
              <EyeIcon className="h-5 w-5" />
            ) : (
              <EyeOffIcon className="h-5 w-5" />
            )}
          </ToggleGroupItem>
          <ToggleGroupItem
            value="download"
            aria-label="Toggle download"
            size="sm"
            className={cn(
              "px-2 text-muted-foreground hover:ring-1 hover:ring-gray-400 data-[state=on]:bg-foreground data-[state=on]:text-background",
              item.permissions.download
                ? item.permissions.partialDownload
                  ? "data-[state=on]:bg-gray-400 data-[state=on]:text-background"
                  : "data-[state=on]:bg-foreground data-[state=on]:text-background"
                : "",
            )}
          >
            {item.permissions.download ||
            (item.permissions.download && item.permissions.partialDownload) ? (
              <ArrowDownToLineIcon className="h-5 w-5" />
            ) : (
              <CloudDownloadOff className="h-5 w-5" />
            )}
          </ToggleGroupItem>
        </ToggleGroup>
      );
    },
  },
];

const permissionRowFor = (
  permissions: DataroomPermission[],
  id: string,
): {
  view: boolean;
  download: boolean;
  partialView: boolean;
  partialDownload: boolean;
} => {
  const permission = permissions.find(
    (p) => p.folderId === id || p.documentId === id,
  );

  // No row in the group's access controls means the viewer cannot see the
  // item. Default to false so the UI faithfully reflects the persisted
  // state (otherwise toggling one item silently changes the view of
  // unrelated items, which feels random to users).
  return {
    view: permission ? permission.canViewDocument : false,
    download: permission ? permission.canDownloadDocument : false,
    partialView: false,
    partialDownload: false,
  };
};

const documentNodeOf = (
  doc: { id: string; documentId: string; name: string; hierarchicalIndex: string | null },
  permissions: DataroomPermission[],
): FileOrFolder => ({
  id: doc.id,
  documentId: doc.documentId,
  name: doc.name,
  hierarchicalIndex: doc.hierarchicalIndex,
  permissions: permissionRowFor(permissions, doc.id),
  itemType: "DATAROOM_DOCUMENT",
});

/** Root-level document node input (the tree hook only nests under folders). */
type RootDocumentNode = {
  id: string;
  documentId: string;
  name: string;
  hierarchicalIndex: string | null;
};

// Build tree function to include permissions (over the clone's nested
// `DataroomFolderWithDocuments` tree — the upstream flat parentId walk).
const buildTree = (
  folders: DataroomFolderWithDocuments[],
  rootDocuments: RootDocumentNode[],
  permissions: DataroomPermission[],
): FileOrFolder[] => {
  const result: FileOrFolder[] = [];

  for (const folder of folders) {
    const subItems: FileOrFolder[] = [
      ...buildTree(folder.childFolders, [], permissions),
      ...folder.documents.map((doc) => documentNodeOf(doc, permissions)),
    ];

    const folderPermissions = permissionRowFor(permissions, folder.id);

    // Aggregate from direct children so the partial (indeterminate) state
    // propagates up the tree — a folder whose only-hidden descendant is
    // several levels deep must still render as partial. Empty folders fall
    // back to their own persisted permission row.
    const aggregated = aggregateFolderPermissions(
      subItems.map((sub) => sub.permissions),
    ) ?? {
      view: folderPermissions.view,
      download: folderPermissions.download,
      partialView: false,
      partialDownload: false,
    };

    result.push({
      id: folder.id,
      name: folder.name,
      hierarchicalIndex: folder.hierarchicalIndex,
      subItems,
      permissions: aggregated,
      itemType: "DATAROOM_FOLDER",
    });
  }

  // Documents at the current level.
  for (const doc of rootDocuments) {
    result.push(documentNodeOf(doc, permissions));
  }

  return result;
};

// Build tree with virtual root folder
const buildTreeWithRoot = (
  folders: DataroomFolderWithDocuments[],
  rootDocuments: RootDocumentNode[],
  permissions: DataroomPermission[],
  dataroomName: string = "Home",
): FileOrFolder[] => {
  const allItems = buildTree(folders, rootDocuments, permissions);

  // Calculate overall permissions for the virtual root
  const calculateRootPermissions = (items: FileOrFolder[]) => {
    const flattenItems = (items: FileOrFolder[]): FileOrFolder[] => {
      return items.reduce((acc, item) => {
        acc.push(item);
        if (item.subItems) {
          acc.push(...flattenItems(item.subItems));
        }
        return acc;
      }, [] as FileOrFolder[]);
    };

    const allFlatItems = flattenItems(items);
    const viewableItems = allFlatItems.filter((item) => item.permissions.view);
    const downloadableItems = allFlatItems.filter(
      (item) => item.permissions.download,
    );

    return {
      view: viewableItems.length > 0,
      download: downloadableItems.length > 0,
      partialView:
        viewableItems.length > 0 && viewableItems.length < allFlatItems.length,
      partialDownload:
        downloadableItems.length > 0 &&
        downloadableItems.length < allFlatItems.length,
    };
  };

  const rootPermissions = calculateRootPermissions(allItems);

  return [
    {
      id: VIRTUAL_ROOT_ID,
      name: dataroomName,
      subItems: allItems,
      permissions: rootPermissions,
      itemType: "DATAROOM_FOLDER",
    },
  ];
};

export default function ExpandableTable({
  dataroomId,
  groupId,
  permissions,
  onSaved,
}: {
  dataroomId: string;
  groupId: string;
  permissions: DataroomPermission[];
  onSaved?: () => void | Promise<unknown>;
}) {
  const { folders, loading } = useDataroomFoldersTree({ dataroomId });
  const dataroomDocuments = useDataroomsStore(
    (state) => state.dataroomDocuments,
  );
  const documents = useDocumentsStore((state) => state.documents);
  const applyGroupPermissionChanges = useDataroomsStore(
    (state) => state.applyGroupPermissionChanges,
  );

  // Root-level dataroom documents (folderId null) — the tree hook only
  // nests documents under folders; the display name joins the underlying
  // documents-store row.
  const documentNames = useMemo(
    () => Object.fromEntries(documents.map((document) => [document.id, document.name])),
    [documents],
  );
  const rootDocuments = useMemo(
    () =>
      dataroomDocuments
        .filter((row) => row.dataroomId === dataroomId && !row.folderId)
        .map((row) => ({
          id: row.id,
          documentId: row.documentId,
          name: documentNames[row.documentId] ?? "Untitled document",
          hierarchicalIndex: row.hierarchicalIndex,
        })),
    [dataroomDocuments, dataroomId, documentNames],
  );

  const [data, setData] = useState<FileOrFolder[]>([]);
  const [pendingChanges, setPendingChanges] = useState<ItemPermission>({});
  const [isSaving, setIsSaving] = useState(false);
  const hasPendingChanges = Object.keys(pendingChanges).length > 0;

  // Use ref to access current data without dependency
  const dataRef = useRef<FileOrFolder[]>([]);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  const updatePermissions = useCallback(
    (id: string, newPermissions: string[]) => {
      const isRoot = id === VIRTUAL_ROOT_ID;

      const rawPermissions = {
        view: newPermissions.includes("view"),
        download: newPermissions.includes("download"),
      };

      // Resolve user intent against the previous state so clicking the
      // download icon on a not-yet-visible item also flips view on (instead
      // of being silently dropped by the "download requires view" rule).
      let foundResult: ReturnType<typeof findItemAndParents> = null;
      let previous: { view: boolean; download: boolean };
      if (isRoot) {
        const root = dataRef.current[0];
        if (!root) return;
        previous = {
          view: root.permissions.view,
          download: root.permissions.download,
        };
      } else {
        foundResult = findItemAndParents(dataRef.current, id);
        if (!foundResult) return;
        previous = {
          view: foundResult.item.permissions.view,
          download: foundResult.item.permissions.download,
        };
      }
      const resolved = resolveToggleIntent(previous, rawPermissions);
      const normalized = resolved.view
        ? resolved
        : { view: false, download: false };

      if (isRoot) {
        setData((prevData) => {
          const updateAllItems = (items: FileOrFolder[]): FileOrFolder[] => {
            return items.map((currentItem) => ({
              ...currentItem,
              permissions: {
                view: normalized.view,
                download: normalized.download,
                partialView: false,
                partialDownload: false,
              },
              subItems: currentItem.subItems
                ? updateAllItems(currentItem.subItems)
                : undefined,
            }));
          };

          return updateAllItems(prevData);
        });

        const rootChanges = collectChangesForRoot(dataRef.current, normalized);
        setPendingChanges((prev) => ({ ...prev, ...rootChanges }));
        return;
      }

      const { item, parents } = foundResult!;

      setData((prevData) => {
        const updateSubItems = (
          items: FileOrFolder[],
          viewState: boolean,
          downloadState: boolean,
        ): FileOrFolder[] => {
          return items.map((subItem) => ({
            ...subItem,
            permissions: {
              ...subItem.permissions,
              view: viewState,
              partialView: false,
              partialDownload: false,
              download: downloadState,
            },
            subItems: subItem.subItems
              ? updateSubItems(subItem.subItems, viewState, downloadState)
              : undefined,
          }));
        };

        const recalculateParentPermissions = (
          parent: FileOrFolder,
          subItems: FileOrFolder[],
        ): FileOrFolder => {
          const isParentRoot = parent.id === VIRTUAL_ROOT_ID;

          if (isParentRoot) {
            const flattenItems = (items: FileOrFolder[]): FileOrFolder[] =>
              items.reduce((acc, current) => {
                if (current.id !== VIRTUAL_ROOT_ID) acc.push(current);
                if (current.subItems) acc.push(...flattenItems(current.subItems));
                return acc;
              }, [] as FileOrFolder[]);

            const allItems = flattenItems(subItems);
            const viewableItems = allItems.filter((i) => i.permissions.view);
            const downloadableItems = allItems.filter(
              (i) => i.permissions.download,
            );
            return {
              ...parent,
              permissions: {
                view: viewableItems.length > 0,
                partialView:
                  viewableItems.length > 0 &&
                  viewableItems.length < allItems.length,
                download: downloadableItems.length > 0,
                partialDownload:
                  downloadableItems.length > 0 &&
                  downloadableItems.length < allItems.length,
              },
              subItems,
            };
          }

          // Same aggregation rule as `buildTree` — propagate `partialView`
          // and `partialDownload` so an ancestor stays partial when any
          // descendant (not just an immediate child) is hidden.
          const aggregated = aggregateFolderPermissions(
            subItems.map((sub) => sub.permissions),
          ) ?? {
            view: parent.permissions.view,
            download: parent.permissions.download,
            partialView: false,
            partialDownload: false,
          };

          return {
            ...parent,
            permissions: aggregated,
            subItems,
          };
        };

        const updateItemInTree = (items: FileOrFolder[]): FileOrFolder[] => {
          return items.map((currentItem) => {
            if (currentItem.id === id) {
              const updatedItem = {
                ...currentItem,
                permissions: {
                  view: normalized.view,
                  download: normalized.download,
                  partialView: false,
                  partialDownload: false,
                },
              };

              if (updatedItem.itemType === "DATAROOM_FOLDER") {
                updatedItem.subItems = updateSubItems(
                  updatedItem.subItems || [],
                  normalized.view,
                  normalized.download,
                );
              }

              return updatedItem;
            }

            if (parents.some((parent) => parent.id === currentItem.id)) {
              const updatedSubItems = currentItem.subItems
                ? updateItemInTree(currentItem.subItems)
                : [];
              return recalculateParentPermissions(currentItem, updatedSubItems);
            }

            if (currentItem.subItems) {
              return {
                ...currentItem,
                subItems: updateItemInTree(currentItem.subItems),
              };
            }
            return currentItem;
          });
        };

        return updateItemInTree(prevData);
      });

      const changes = collectChangesForItem(item, parents, normalized);
      setPendingChanges((prev) => ({ ...prev, ...changes }));
    },
    [],
  );

  // Rebuild the tree from store state when the underlying permissions or
  // folder tree change. We intentionally only do this when there are no
  // pending edits so that an in-flight refresh never wipes out unsaved work
  // in this view.
  useEffect(() => {
    if (folders && !loading && !hasPendingChanges) {
      const treeData = buildTreeWithRoot(
        folders,
        rootDocuments,
        permissions,
        "Home",
      );
      setData(treeData);
    }
  }, [folders, loading, rootDocuments, permissions, hasPendingChanges]);

  const handleDiscardChanges = useCallback(() => {
    if (!folders) return;
    setPendingChanges({});
    setData(buildTreeWithRoot(folders, rootDocuments, permissions, "Home"));
  }, [folders, rootDocuments, permissions]);

  const handleSaveChanges = useCallback(async () => {
    if (!hasPendingChanges || isSaving) return;
    setIsSaving(true);
    const changesToSave = pendingChanges;
    try {
      const applied = await applyGroupPermissionChanges(
        dataroomId,
        groupId,
        changesToSave,
      );

      if (applied === 0) {
        throw new Error("Failed to save permissions");
      }

      toast.success("Permissions updated successfully.");
      await onSaved?.();
      setPendingChanges({});
    } catch (error) {
      console.error("Error saving permissions:", error);
      toast.error("Failed to update permissions", {
        description: "Please try again.",
      });
    } finally {
      setIsSaving(false);
    }
  }, [
    hasPendingChanges,
    isSaving,
    pendingChanges,
    dataroomId,
    groupId,
    onSaved,
    applyGroupPermissionChanges,
  ]);

  // Warn the user before they navigate away with unsaved permission changes.
  useEffect(() => {
    if (!hasPendingChanges) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [hasPendingChanges]);

  const columns = useMemo(
    () => createColumns({ updatePermissions }),
    [updatePermissions],
  );

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getExpandedRowModel: getExpandedRowModel(),
    getSubRows: (row) => row.subItems,
    initialState: {
      expanded: {
        "0": true, // Always expand the root folder (first row)
      },
    },
    getRowCanExpand: (row) => {
      // Root folder is always expanded and cannot be collapsed
      if (row.original.id === VIRTUAL_ROOT_ID) {
        return true;
      }
      return (row.subRows?.length ?? 0) > 0;
    },
  });

  if (loading) return <div>Loading...</div>;

  const changedItemCount = Object.keys(pendingChanges).length;

  return (
    <div className="space-y-3">
      <div
        role="status"
        aria-live="polite"
        className={cn(
          "flex flex-col gap-3 rounded-md border px-4 py-3 transition-colors sm:flex-row sm:items-center sm:justify-between",
          hasPendingChanges
            ? "border-amber-300 bg-amber-50 dark:border-amber-700/60 dark:bg-amber-950/40"
            : "border-border bg-muted/40",
        )}
      >
        <div className="flex items-center gap-2 text-sm">
          {hasPendingChanges ? (
            <>
              <span
                aria-hidden
                className="inline-block h-2 w-2 rounded-full bg-amber-500"
              />
              <span className="font-medium text-amber-900 dark:text-amber-100">
                {changedItemCount} unsaved{" "}
                {changedItemCount === 1 ? "change" : "changes"}
              </span>
              <span className="text-muted-foreground">
                Save to apply your updates to this group.
              </span>
            </>
          ) : (
            <span className="text-muted-foreground">
              All permission changes saved.
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 sm:justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleDiscardChanges}
            disabled={!hasPendingChanges || isSaving}
          >
            Discard
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleSaveChanges}
            disabled={!hasPendingChanges || isSaving}
          >
            {isSaving ? (
              <>
                <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
                Saving…
              </>
            ) : (
              "Save changes"
            )}
          </Button>
        </div>
      </div>

      <div
        className={cn(
          "rounded-md border",
          isSaving && "pointer-events-none opacity-60",
        )}
      >
        <Table className="table-fixed">
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header, index) => (
                  <TableHead
                    key={header.id}
                    className={cn(
                      "py-2",
                      index === 0
                        ? "w-auto"
                        : "w-[120px] whitespace-nowrap text-right",
                    )}
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => {
                const isRoot = row.original.id === VIRTUAL_ROOT_ID;
                return (
                  <TableRow
                    key={row.id}
                    data-state={row.getIsSelected() && "selected"}
                    className={cn(
                      isRoot && "bg-blue-50/50 dark:bg-blue-950/50",
                    )}
                  >
                    {row.getVisibleCells().map((cell, index) => (
                      <TableCell
                        key={cell.id}
                        style={
                          index === 0
                            ? {
                                paddingLeft: `${row.depth * 1.25}rem`,
                              }
                            : undefined
                        }
                        className={cn(
                          "py-2",
                          index === 0
                            ? "max-w-0"
                            : "w-[120px] whitespace-nowrap",
                        )}
                      >
                        <div
                          className={cn(
                            "min-w-0",
                            index !== 0 && "flex justify-end",
                          )}
                        >
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext(),
                          )}
                        </div>
                      </TableCell>
                    ))}
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-24 text-center"
                >
                  No results.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
