"use client";

/**
 * 1:1 port of upstream `components/documents/drag-and-drop/droppable-folder.tsx`
 * (pin `ed19717`) — dnd-kit droppable wrapper that injects `isOver` into the
 * child card and renders the selection ring unless the folder is part of the
 * current selection (disabled target).
 */

import React from "react";

import { useDroppable } from "@dnd-kit/core";

import { cn } from "@/lib/utils";

/** Card props the wrapper injects into its child via cloneElement. */
interface InjectedCardProps {
  isOver?: boolean;
}

interface DroppableFolderProps {
  id: string;
  disabledFolder: string[];
  children: React.ReactElement<InjectedCardProps>;
  path: string;
}

export function DroppableFolder({
  id,
  disabledFolder,
  children,
  path,
}: DroppableFolderProps) {
  const { isOver, setNodeRef } = useDroppable({
    id: id,
    data: { type: "folder", id, path },
  });

  const childWithProps = React.cloneElement(children, {
    isOver,
  } satisfies Partial<InjectedCardProps>);

  return (
    <div
      ref={setNodeRef}
      className={cn(
        isOver &&
          !disabledFolder.includes(id) &&
          "rounded-lg ring-2 ring-black dark:ring-gray-100",
      )}
    >
      {childWithProps}
    </div>
  );
}
