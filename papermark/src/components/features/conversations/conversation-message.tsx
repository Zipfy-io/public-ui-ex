"use client";

import { cn } from "@/lib/utils";

import type { CannedMessage } from "./conversation-data";

/**
 * Conversation message bubble (the upstream shared `conversation-message`
 * fold — visitor messages left-aligned muted, team replies right-aligned
 * accent).
 */
export function ConversationMessage({ message }: { message: CannedMessage }) {
  const isTeam = message.author === "team";
  return (
    <div className={cn("flex", isTeam ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[85%] rounded-lg px-3 py-2 text-sm",
          isTeam
            ? "bg-primary text-primary-foreground"
            : "bg-muted text-foreground",
        )}
      >
        <p>{message.body}</p>
        <p
          className={cn(
            "mt-1 text-[10px]",
            isTeam ? "text-primary-foreground/70" : "text-muted-foreground",
          )}
        >
          {message.at}
        </p>
      </div>
    </div>
  );
}
