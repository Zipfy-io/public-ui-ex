"use client";

/**
 * 1:1 port of upstream `components/datarooms/sortable/sortable-list.tsx`
 * (pin `ed19717`). Folds: the reorder POST severs to datarooms-store
 * `reorderDataroomItems`; the SWR `mutate` revalidations drop (store-driven
 * reactivity); `teamInfo` rides prop parity and the mock team id.
 */

import { useCallback, useState } from "react";

import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CheckIcon } from "lucide-react";
import { toast } from "sonner";

import DataroomDocumentCard from "@/components/features/datarooms/dataroom-document-card";
import { useDeleteFolderModal } from "@/components/features/documents/actions/delete-folder-modal";
import FolderCard from "@/components/features/documents/folder-card";
import { useMockDatarooms } from "@/mocks/hooks/use-mock-datarooms";
import type {
  DataroomFolderDocument,
  DataroomFolderWithCount,
} from "@/mocks/hooks/use-mock-dataroom-items";
import { Button } from "@/components/ui/button";
import { Portal } from "@/components/ui/portal";

import { SortableItem } from "./sortable-item";

type FolderOrDocument =
  | (DataroomFolderWithCount & { itemType: "folder" })
  | (DataroomFolderDocument & { itemType: "document" });

export function DataroomSortableList({
  mixedItems,
  teamInfo,
  dataroomId,
  folderPathName,
  setIsReordering,
}: {
  mixedItems: FolderOrDocument[] | undefined;
  teamInfo: unknown;
  dataroomId: string;
  folderPathName?: string[];
  setIsReordering: (isReordering: boolean) => void;
}) {
  void teamInfo;
  void folderPathName;
  const [activeId, setActiveId] = useState<string | null>(null);
  const [items, setItems] = useState<FolderOrDocument[]>(mixedItems ?? []);
  const { reorderDataroomItems } = useMockDatarooms();

  const { setDeleteModalOpen, setFolderToDelete, DeleteFolderModal } =
    useDeleteFolderModal(undefined, true, dataroomId);

  const handleDeleteFolder = useCallback(
    (folderId: string) => {
      const folderToDelete = items.find(
        (f) => f.id === folderId && f.itemType === "folder",
      );
      if (folderToDelete && folderToDelete.itemType === "folder") {
        const { itemType, ...folder } = folderToDelete;
        setFolderToDelete(folder);
        setDeleteModalOpen(true);
        setItems((prevItems) => prevItems.filter((item) => item.id !== folderId));
        void itemType;
      }
      setItems((prevItems) => prevItems.filter((item) => item.id !== folderId));
    },
    [items, setFolderToDelete, setDeleteModalOpen, setItems],
  );

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    setActiveId(active.id as string);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    setActiveId(null);

    if (!over) {
      return;
    }

    const dragActiveId = active.id as string;
    const overId = over.id as string;

    if (dragActiveId !== overId) {
      setItems((prevItems) => {
        const oldIndex = prevItems.findIndex(
          (item) => `${item.itemType}-${item.id}` === dragActiveId,
        );
        const newIndex = prevItems.findIndex(
          (item) => `${item.itemType}-${item.id}` === overId,
        );
        const newOrder = arrayMove(prevItems, oldIndex, newIndex);
        return newOrder;
      });
    }

    setActiveId(null);
  };

  const handleSave = async () => {
    // if nothing changed just return
    if (items.every((item, index) => item.id === mixedItems?.[index].id)) {
      setIsReordering(false);
      return;
    }

    const newOrder = items.map((item, index) => ({
      category: item.itemType,
      id: item.id,
      orderIndex: index,
    }));

    try {
      await reorderDataroomItems(dataroomId, newOrder);
      setIsReordering(false);
      toast.success("Folder order saved successfully");
    } catch (error) {
      console.error("Failed to save new order:", error);
      toast.error("Failed to save order");
    } finally {
      setIsReordering(false);
    }
  };

  const renderItem = (item: FolderOrDocument) => {
    const itemId = `${item.itemType}-${item.id}`;

    return (
      <SortableItem key={itemId} id={itemId} category={item.itemType}>
        {item.itemType === "folder" ? (
          <FolderCard
            folder={item}
            teamInfo={undefined}
            isDataroom
            dataroomId={dataroomId}
            onDelete={handleDeleteFolder}
          />
        ) : (
          <DataroomDocumentCard
            document={item as DataroomFolderDocument}
            teamInfo={undefined}
            dataroomId={dataroomId}
          />
        )}
      </SortableItem>
    );
  };

  const activeItem = activeId
    ? items.find((item) => `${item.itemType}-${item.id}` === activeId)
    : null;

  return (
    <div className="rounded-lg border-2 border-dashed border-gray-400 p-2">
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
        onDragStart={handleDragStart}
      >
        <SortableContext
          items={items.map((item) => `${item.itemType}-${item.id}`)}
          strategy={verticalListSortingStrategy}
        >
          <ul role="list" className="relative space-y-4">
            {items.map(renderItem)}
          </ul>
        </SortableContext>
        <DragOverlay>
          {activeItem ? (
            <div
              style={{
                transform: "scale(0.7)",
                opacity: 1,
                pointerEvents: "none",
                boxShadow: "0 0 10px rgba(0, 0, 0, 0.2)",
              }}
            >
              {activeItem.itemType === "folder" ? (
                <FolderCard
                  folder={activeItem}
                  teamInfo={undefined}
                  isDataroom
                  dataroomId={dataroomId}
                  onDelete={handleDeleteFolder}
                />
              ) : (
                <DataroomDocumentCard
                  document={activeItem as DataroomFolderDocument}
                  teamInfo={undefined}
                  dataroomId={dataroomId}
                />
              )}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      <Portal containerId="dataroom-reordering-action">
        <Button
          onClick={() => void handleSave()}
          variant={"outline"}
          size="sm"
          className="gap-x-1"
        >
          <CheckIcon className="size-4" />
          Save order
        </Button>
      </Portal>
      <DeleteFolderModal />
    </div>
  );
}
