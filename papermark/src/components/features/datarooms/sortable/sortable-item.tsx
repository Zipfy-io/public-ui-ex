"use client";

/**
 * 1:1 port of upstream `components/datarooms/sortable/sortable-item.tsx`
 * (pin `ed19717`) — the dnd-kit sortable wrapper injecting `isDragging` into
 * the child card.
 */

import React from "react";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

export type ItemCategory = "folder" | "document";

/** Card props the wrapper injects into its child via cloneElement. */
interface InjectedCardProps {
  isDragging?: boolean;
}

interface SortableItemProps {
  id: string;
  category: ItemCategory;
  children: React.ReactElement<InjectedCardProps>;
}

export const SortableItem: React.FC<SortableItemProps> = ({
  id,
  category,
  children,
}) => {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useSortable({
      id: id,
      data: {
        category: category,
        id: id.replace(category, ""),
      },
    });

  const style = {
    transform: CSS.Transform.toString(transform),
    opacity: isDragging ? 0.5 : 1,
  };

  const childWithProps = React.cloneElement(children, {
    isDragging,
  } satisfies Partial<InjectedCardProps>);

  return (
    <li
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className="cursor-move *:pointer-events-none"
    >
      {childWithProps}
    </li>
  );
};
