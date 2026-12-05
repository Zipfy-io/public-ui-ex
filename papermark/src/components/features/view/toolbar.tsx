/**
 * @file src/components/features/view/toolbar.tsx
 * @description Port of upstream `components/view/toolbar.tsx` (pin `ed19717`).
 * `react-draggable` is not in the clone dependency set — the bounded-drag
 * behavior folds to a typed pointer-events drag over the `.moveable-icon`
 * handle with the same portal DOM and reaction set (`REACTIONS`); the
 * `/api/record_reaction` POST severs to the event sink.
 */
"use client";

import { useEffect, useRef, useState } from "react";

import { createPortal } from "react-dom";

import { trackMockEvent } from "@/mocks/api/event-sink";
import { REACTIONS } from "@/lib/constants";

import GripVertical from "@/components/shared/icons/grip-vertical";

export default function Toolbar({
  viewId,
  pageNumber,
  isPreview,
}: {
  viewId?: string;
  pageNumber: number;
  isPreview?: boolean;
}) {
  const [currentEmoji, setCurrentEmoji] = useState<{
    emoji: string;
    id: number;
  } | null>(null);
  const clearEmojiTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Bounded-drag state (react-draggable fold): pointer offset + position.
  const dragRef = useRef<HTMLDivElement>(null);
  const dragState = useRef<{ pointerX: number; pointerY: number; x: number; y: number } | null>(
    null,
  );
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });

  useEffect(() => {
    setCurrentEmoji(null);
  }, [pageNumber]);

  useEffect(() => {
    return () => {
      if (clearEmojiTimeout.current) {
        clearTimeout(clearEmojiTimeout.current);
      }
    };
  }, []);

  const handleEmojiClick = async (emoji: string, label: string) => {
    // Clear any existing timeout
    if (clearEmojiTimeout.current) {
      clearTimeout(clearEmojiTimeout.current);
    }

    // Set the current emoji with a unique identifier
    setCurrentEmoji({ emoji, id: Date.now() });

    // Remove the emoji after the animation duration
    clearEmojiTimeout.current = setTimeout(() => {
      setCurrentEmoji(null);
    }, 3000); // Adjust this duration to match your animation

    // skip recording reactions if in preview mode
    if (isPreview) return;

    await trackMockEvent("Record Reaction", {
      viewId: viewId ?? null,
      type: label,
      pageNumber: pageNumber,
    });
  };

  const onPointerDown = (event: React.PointerEvent) => {
    const container = dragRef.current;
    if (!container) return;
    event.preventDefault();
    dragState.current = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      x: dragOffset.x,
      y: dragOffset.y,
    };
    const onPointerMove = (move: PointerEvent) => {
      const start = dragState.current;
      if (!start) return;
      setDragOffset({
        x: start.x + (move.clientX - start.pointerX),
        y: start.y + (move.clientY - start.pointerY),
      });
    };
    const onPointerUp = () => {
      dragState.current = null;
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
  };

  const Emoji = ({ label, emoji }: { label: string; emoji: string }) => (
    <div className="relative w-fit">
      <button
        className="font-emoji transition-bg-color duration-600 relative inline-flex items-center justify-center rounded-full bg-transparent px-1.5 py-1 align-middle text-xl leading-6 ease-in-out hover:bg-gray-200 active:bg-gray-400 active:duration-0"
        role="img"
        aria-label={label ? label : ""}
        aria-hidden={label ? "false" : "true"}
        onClick={() => handleEmojiClick(emoji, label)}
      >
        {emoji}
        {currentEmoji && currentEmoji.emoji === emoji && (
          <span
            key={currentEmoji.id}
            className="font-emoji duration-3000 absolute -top-10 left-0 right-0 mx-auto animate-flyEmoji"
          >
            {currentEmoji.emoji}
          </span>
        )}
      </button>
    </div>
  );

  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-50">
      <div
        ref={dragRef}
        style={{ transform: `translate(${dragOffset.x}px, ${dragOffset.y}px)` }}
        className="pointer-events-auto absolute bottom-4 left-[45%] w-max -translate-x-1/2 transform rounded-full bg-gray-950/40"
      >
        <div className="grid items-center justify-start">
          <div className="px-2 py-1">
            <div className="grid grid-flow-col items-center justify-start">
              {REACTIONS.map((reaction) => (
                <Emoji
                  key={reaction.emoji}
                  emoji={reaction.emoji}
                  label={reaction.label}
                />
              ))}
              {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions */}
              <div
                className="moveable-icon cursor-grab touch-none"
                onPointerDown={onPointerDown}
              >
                <GripVertical className="h-5 w-5 text-gray-100 active:text-gray-300" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
