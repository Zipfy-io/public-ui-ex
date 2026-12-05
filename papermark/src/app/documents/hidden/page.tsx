"use client";

import Link from "next/link";

import { useCallback, useEffect, useMemo, useState } from "react";

import { ArrowLeftIcon, EyeIcon, EyeOffIcon, FileIcon, FolderIcon, Trash2Icon, XIcon } from "lucide-react";
import { toast } from "sonner";

import { HiddenDocumentCard } from "@/components/features/hidden-document-card";
import { HiddenFolderCard } from "@/components/features/hidden-folder-card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { ButtonTooltip } from "@/components/ui/tooltip";
import { Portal } from "@/components/ui/portal";
import { useDocumentsStore } from "@/mocks/stores/documents-store";
import { simulateAsync } from "@/mocks/simulate-async";
import type { Document, FolderWithCount } from "@/mocks/schemas";

/**
 * PAGE-0604 (pin `ed19717`): upstream `pages/documents/hidden.tsx` +
 * `components/documents/hidden-documents-list.tsx` folded into one route —
 * the selection toolbar stays portal-ed into `#documents-header-count`, the
 * folder/document grids render the shared hidden cards, and the upstream
 * `delete-documents-modal` / `delete-folder-modal` action flows ship as the
 * module-local confirm dialogs below (permanent document delete via the
 * documents store, folder delete via the soft-delete action). Hidden
 * documents carry the clone's `hiddenFromToolbox` marker; hidden folders
 * come from the store's `hiddenFolderIds` slice.
 */

export default function HiddenDocumentsPage() {
  const documents = useDocumentsStore((state) => state.documents);
  const folders = useDocumentsStore((state) => state.folders);
  const hiddenFolderIds = useDocumentsStore((state) => state.hiddenFolderIds);

  const [selectedDocuments, setSelectedDocuments] = useState<string[]>([]);
  const [selectedFolders, setSelectedFolders] = useState<string[]>([]);
  const [isUnhiding, setIsUnhiding] = useState(false);
  const [loading, setLoading] = useState(true);

  const [folderToDelete, setFolderToDelete] = useState<FolderWithCount | null>(null);
  const [deleteFolderOpen, setDeleteFolderOpen] = useState(false);
  const [deleteItemsOpen, setDeleteItemsOpen] = useState(false);

  const visible = useMemo<{
    documents: Document[];
    folders: FolderWithCount[];
  }>(() => {
    return {
      documents: documents.filter(
        (doc) => doc.hiddenFromToolbox && doc.deletedAt === null,
      ),
      folders: folders.filter(
        (folder) => hiddenFolderIds.includes(folder.id) && folder.deletedAt === null,
      ),
    };
  }, [documents, folders, hiddenFolderIds]);

  // Pace the initial paint like the upstream SWR fetch (~300ms).
  useEffect(() => {
    let cancelled = false;
    void simulateAsync(true).then(() => {
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleDeleteFolder = useCallback(
    (folderId: string) => {
      const folderToDelete = visible.folders.find((folder) => folder.id === folderId);
      if (folderToDelete) {
        setFolderToDelete(folderToDelete);
        setDeleteFolderOpen(true);
        setSelectedFolders((prev) => prev.filter((id) => id !== folderId));
      }
    },
    [visible.folders],
  );

  const handleSelect = useCallback((id: string, type: "document" | "folder") => {
    if (type === "folder") {
      setSelectedFolders((prev) =>
        prev.includes(id) ? prev.filter((docId) => docId !== id) : [...prev, id],
      );
    } else {
      setSelectedDocuments((prev) =>
        prev.includes(id) ? prev.filter((docId) => docId !== id) : [...prev, id],
      );
    }
  }, []);

  const resetSelection = () => {
    setSelectedDocuments([]);
    setSelectedFolders([]);
  };

  const handleBulkUnhide = useCallback(async () => {
    if (selectedDocuments.length === 0 && selectedFolders.length === 0) return;

    setIsUnhiding(true);

    try {
      const store = useDocumentsStore.getState();
      const promises: Promise<unknown>[] = [];

      // Unhide documents
      if (selectedDocuments.length > 0) {
        promises.push(store.unhideDocuments(selectedDocuments));
      }

      // Unhide folders (cascades to children upstream)
      if (selectedFolders.length > 0) {
        promises.push(store.unhideFolders(selectedFolders));
      }

      await Promise.all(promises);

      // Reset selection
      setSelectedDocuments([]);
      setSelectedFolders([]);

      toast.success(
        `Successfully unhidden ${selectedDocuments.length > 0 ? `${selectedDocuments.length} document${selectedDocuments.length > 1 ? "s" : ""}` : ""}${selectedDocuments.length > 0 && selectedFolders.length > 0 ? " and " : ""}${selectedFolders.length > 0 ? `${selectedFolders.length} folder${selectedFolders.length > 1 ? "s" : ""}` : ""}`,
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to unhide items",
      );
    } finally {
      setIsUnhiding(false);
    }
  }, [selectedDocuments, selectedFolders]);

  const handleBulkDelete = useCallback(async () => {
    const store = useDocumentsStore.getState();
    const promises: Promise<unknown>[] = [];

    // Documents are removed permanently (upstream hidden-context delete).
    for (const documentId of selectedDocuments) {
      promises.push(
        store.deleteDocumentForever(documentId).then((deleted) => {
          if (!deleted) throw new Error("Failed to delete items");
        }),
      );
    }
    // Folders follow the upstream soft-delete flow (trash their contents).
    for (const folderId of selectedFolders) {
      promises.push(store.deleteFolder(folderId));
    }

    await Promise.all(promises);
    resetSelection();
  }, [selectedDocuments, selectedFolders]);

  const confirmDeleteFolder = useCallback(async () => {
    if (!folderToDelete) return;
    await useDocumentsStore.getState().deleteFolder(folderToDelete.id);
    setDeleteFolderOpen(false);
    setFolderToDelete(null);
  }, [folderToDelete]);

  const selectedDocumentsLength = selectedDocuments.length;
  const selectedFoldersLength = selectedFolders.length;
  const totalSelectedItem = selectedDocumentsLength + selectedFoldersLength;

  const isEmpty =
    !loading && visible.documents.length === 0 && visible.folders.length === 0;

  const headerContent =
    selectedDocumentsLength > 0 || selectedFoldersLength > 0 ? (
      <div className="mb-2 flex items-center gap-x-1 rounded-3xl bg-gray-100 text-sm text-foreground dark:bg-gray-800">
        <div className="ml-5 flex h-8 w-8 items-center justify-center rounded-full hover:bg-gray-200 hover:dark:bg-gray-700">
          <ButtonTooltip content={
            visible.documents.length + visible.folders.length === totalSelectedItem &&
            totalSelectedItem > 0
              ? "Deselect all"
              : "Select all"
          }>
            <Checkbox
              id="select-all"
              checked={
                totalSelectedItem > 0 &&
                visible.documents.length + visible.folders.length === totalSelectedItem
              }
              onCheckedChange={() => {
                const isAllSelected =
                  visible.documents.length + visible.folders.length ===
                  totalSelectedItem;
                if (isAllSelected) {
                  setSelectedDocuments([]);
                  setSelectedFolders([]);
                } else {
                  setSelectedDocuments(visible.documents.map((doc) => doc.id));
                  setSelectedFolders(visible.folders.map((folder) => folder.id));
                }
              }}
              className="h-5 w-5"
              aria-label={
                visible.documents.length + visible.folders.length === totalSelectedItem
                  ? "Deselect all"
                  : "Select all"
              }
            />
          </ButtonTooltip>
        </div>
        <ButtonTooltip content="Clear selection">
          <Button
            onClick={resetSelection}
            className="mx-1.5 my-1 size-8 rounded-full hover:bg-gray-200 hover:dark:bg-gray-700"
            variant="ghost"
            size="icon"
          >
            <XIcon className="h-5 w-5" />
          </Button>
        </ButtonTooltip>
        {selectedDocumentsLength ? (
          <div className="mr-2 tabular-nums">
            {selectedDocumentsLength} document
            {selectedDocumentsLength > 1 ? "s" : ""} selected
          </div>
        ) : null}
        {selectedFoldersLength ? (
          <div className="mr-2 tabular-nums">
            {selectedFoldersLength} folder
            {selectedFoldersLength > 1 ? "s" : ""} selected
          </div>
        ) : null}
        <ButtonTooltip content="Unhide (Show in All Documents)">
          <Button
            onClick={() => void handleBulkUnhide()}
            disabled={isUnhiding}
            className="mx-1.5 my-1 size-8 rounded-full hover:bg-gray-200 hover:dark:bg-gray-700"
            variant="ghost"
            size="icon"
          >
            <EyeIcon className="h-5 w-5" />
          </Button>
        </ButtonTooltip>
        <ButtonTooltip content="Delete">
          <Button
            onClick={() => setDeleteItemsOpen(true)}
            className="mx-1.5 my-1 size-8 rounded-full hover:bg-destructive hover:text-destructive-foreground"
            variant="ghost"
            size="icon"
          >
            <Trash2Icon className="h-5 w-5" />
          </Button>
        </ButtonTooltip>
      </div>
    ) : (
      <div className="mb-2 flex items-center gap-x-2 pt-5">
        {visible.folders.length > 0 && (
          <p className="flex items-center gap-x-1 text-sm text-gray-400">
            <FolderIcon className="h-5 w-5" />
            <span>
              {visible.folders.length} folder
              {visible.folders.length > 1 ? "s" : ""}
            </span>
          </p>
        )}
        {visible.documents.length > 0 && (
          <p className="flex items-center gap-x-1 text-sm text-gray-400">
            <FileIcon className="h-5 w-5" />
            <span>
              {visible.documents.length} document
              {visible.documents.length > 1 ? "s" : ""}
            </span>
          </p>
        )}
      </div>
    );

  return (
    <div className="mb-4 min-h-[calc(100vh-72px)] rounded-lg bg-white p-3 dark:bg-gray-900 sm:mx-4 sm:p-4 sm:pt-8">
      <section className="mb-4 flex items-center justify-between space-x-2 sm:space-x-0">
        <div className="space-y-0 sm:space-y-1">
          <div className="flex items-center gap-x-2">
            <Link href="/documents">
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <ArrowLeftIcon className="h-4 w-4" />
              </Button>
            </Link>
            <div className="flex items-center gap-x-2">
              <EyeOffIcon className="h-6 w-6 text-muted-foreground" />
              <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                Hidden Documents
              </h2>
            </div>
          </div>
          <p className="ml-10 text-xs leading-4 text-muted-foreground sm:text-sm sm:leading-none">
            Documents and folders hidden from All Documents. You can unhide
            them to show them again.
          </p>
        </div>
      </section>

      <section id="documents-header-count" />

      <Separator className="mb-5 bg-gray-200 dark:bg-gray-800" />

      <div className="space-y-4">
        {/* Folders list */}
        <ul role="list" className="space-y-4">
          {!loading
            ? visible.folders.map((folder) => {
                const isSelected = selectedFolders.includes(folder.id);
                return (
                  <li key={folder.id}>
                    <HiddenFolderCard
                      folder={folder}
                      isSelected={isSelected}
                      onSelect={() => handleSelect(folder.id, "folder")}
                      onDelete={handleDeleteFolder}
                    />
                  </li>
                );
              })
            : loading &&
              Array.from({ length: 2 }).map((_, i) => (
                <li
                  key={i}
                  className="relative flex w-full items-center space-x-3 rounded-lg border px-4 py-5 sm:px-6 lg:px-6"
                >
                  <Skeleton className="h-9 w-9" />
                  <div>
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="mt-2 h-3 w-12" />
                  </div>
                  <Skeleton className="absolute right-5 top-[50%] h-5 w-20 -translate-y-[50%] transform" />
                </li>
              ))}
        </ul>

        {/* Documents list */}
        <ul role="list" className="space-y-4">
          {!loading
            ? visible.documents.map((document) => {
                const isSelected = selectedDocuments.includes(document.id);
                return (
                  <li key={document.id}>
                    <HiddenDocumentCard
                      document={document}
                      isSelected={isSelected}
                      onSelect={() => handleSelect(document.id, "document")}
                    />
                  </li>
                );
              })
            : loading &&
              Array.from({ length: 3 }).map((_, i) => (
                <li
                  key={i}
                  className="relative flex w-full items-center space-x-3 rounded-lg border px-4 py-5 sm:px-6 lg:px-6"
                >
                  <Skeleton className="h-9 w-9" />
                  <div>
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="mt-2 h-3 w-12" />
                  </div>
                  <Skeleton className="absolute right-5 top-[50%] h-5 w-20 -translate-y-[50%] transform" />
                </li>
              ))}
        </ul>

        <Portal containerId={"documents-header-count"}>{headerContent}</Portal>

        {isEmpty && (
          <div className="flex flex-col items-center justify-center py-12">
            <EyeIcon className="mb-4 h-12 w-12 text-gray-400" strokeWidth={1} />
            <h3 className="mb-2 text-lg font-medium text-gray-900 dark:text-gray-100">
              No hidden documents or folders
            </h3>
            <p className="text-sm text-muted-foreground">
              Documents and folders you hide from All Documents will appear
              here.
            </p>
          </div>
        )}
      </div>

      {/* Upstream delete-folder-modal (module-local confirm dialog) */}
      <Dialog open={deleteFolderOpen} onOpenChange={setDeleteFolderOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete folder</DialogTitle>
            <DialogDescription>
              {folderToDelete
                ? `This will permanently delete the folder "${folderToDelete.name}", its subfolders and every document inside it.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteFolderOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => void confirmDeleteFolder()}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Upstream delete-documents-modal (module-local confirm dialog) */}
      <Dialog open={deleteItemsOpen} onOpenChange={setDeleteItemsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete selected items</DialogTitle>
            <DialogDescription>
              This will permanently delete{" "}
              {[
                selectedDocumentsLength > 0
                  ? `${selectedDocumentsLength} document${selectedDocumentsLength > 1 ? "s" : ""}`
                  : null,
                selectedFoldersLength > 0
                  ? `${selectedFoldersLength} folder${selectedFoldersLength > 1 ? "s" : ""}`
                  : null,
              ]
                .filter(Boolean)
                .join(" and ")}
              . This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteItemsOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                void handleBulkDelete().then(() => {
                  setDeleteItemsOpen(false);
                  toast.success("Selected items deleted successfully.");
                });
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
