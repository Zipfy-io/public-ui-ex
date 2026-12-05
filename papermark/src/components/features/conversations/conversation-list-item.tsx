"use client";

import { Badge } from "@/components/ui/badge";

import type { CannedConversation } from "./conversation-data";

/**
 * Conversation list row (1:1 the upstream `MockConversationsUI` row, pin
 * `ed19717`): email + relative time header, document caption, message
 * preview, and the unread "n new" notification badge.
 */
export function ConversationListItem({
  conversation,
  active,
  onSelect,
}: {
  conversation: CannedConversation;
  active?: boolean;
  onSelect?: (conversation: CannedConversation) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect?.(conversation)}
      className={
        active
          ? "flex w-full flex-col gap-1 rounded-lg border border-primary/50 bg-primary/5 p-3 text-left"
          : "flex w-full flex-col gap-1 rounded-lg border p-3 text-left hover:bg-muted/50"
      }
    >
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">{conversation.email}</span>
        <span className="text-xs text-muted-foreground">{conversation.time}</span>
      </div>
      <p className="truncate text-xs text-muted-foreground">
        {conversation.document}
      </p>
      <p className="truncate text-sm text-muted-foreground">
        {conversation.message}
      </p>
      {conversation.unread > 0 && (
        <Badge variant="notification" className="w-fit">
          {conversation.unread} new
        </Badge>
      )}
    </button>
  );
}
