"use client";

/**
 * 1:1 port of upstream `components/documents/drag-and-drop/draggable-item.tsx`
 * (pin `ed19717`). The `next/draggable` dnd-kit wiring, selection ring,
 * hover checkbox overlay and child-prop injection (`isDragging`/
 * `isSelected`/`isHovered`) are verbatim; the commented-out transform line
 * and click handler are dropped.
 */

import React, { useCallback, useState } from "react";

import { useDraggable } from "@dnd-kit/core";

import { cn } from "@/lib/utils";

import { Checkbox } from "@/components/ui/checkbox";

/** Card props the wrapper injects into its child via cloneElement. */
interface InjectedCardProps {
  isDragging?: boolean;
  isSelected?: boolean;
  isHovered?: boolean;
}

interface DraggableItemProps {
  id: string;
  isSelected: boolean;
  onSelect: (id: string, type: "document" | "folder") => void;
  isDraggingSelected: boolean;
  children: React.ReactElement<InjectedCardProps>;
  type: "document" | "folder";
}

export function DraggableItem({
  id,
  isSelected,
  onSelect,
  isDraggingSelected,
  children,
  type,
}: DraggableItemProps) {
  const childProps = children.props as {
    folder?: { name?: string; type?: string; parentId?: string | null };
    document?: { name?: string; type?: string; folderId?: string | null };
  };

  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: id,
    data: {
      type: type,
      id: id,
      name: type === "folder" ? childProps.folder?.name : childProps.document?.name,
      contentType: type === "folder" ? childProps.folder?.type : childProps.document?.type,
      parentFolderId:
        type === "folder" ? childProps.folder?.parentId : childProps.document?.folderId,
    },
  });

  const [isHovered, setIsHovered] = useState(false);

  const handleClick = useCallback(() => {
    onSelect(id, type);
  }, [id, onSelect, type]);

  const style = {
    opacity: isSelected && isDraggingSelected ? 0.5 : 1,
  };

  const childWithProps = React.cloneElement(children, {
    isDragging,
    isSelected,
    isHovered,
  } satisfies Partial<InjectedCardProps>);

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={cn(
        "group relative transition-all duration-100",
        isSelected ? "rounded-lg ring-2 ring-black dark:ring-gray-100" : "",
      )}
    >
      <div
        className={cn(
          "absolute left-4 top-6 z-[49] hidden items-center justify-center group-hover:flex sm:left-6 sm:top-7",
          isSelected ? "flex" : "",
        )}
      >
        <Checkbox className="h-6 w-6" checked={isSelected} onCheckedChange={handleClick} />
      </div>
      {childWithProps}
    </div>
  );
}
