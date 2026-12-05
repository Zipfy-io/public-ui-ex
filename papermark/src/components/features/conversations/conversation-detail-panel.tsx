"use client";

import { useMemo, useRef, useState } from "react";
import { MessageSquare, SendIcon } from "lucide-react";

import { useViewerStore } from "@/mocks/stores/viewer-store";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

import { ConversationMessage } from "./conversation-message";
import {
  CANNED_THREADS,
  type CannedConversation,
  type CannedMessage,
} from "./conversation-data";

/**
 * Conversation detail panel (the upstream `conversation-detail` fold): the
 * selected conversation's thread with the team reply box. Replies resolve
 * through the viewer-store `simulateAiResponse` canned-AI seam — the reply
 * posts immediately and the canned answer follows it.
 */
export function ConversationDetailPanel({
  conversation,
}: {
  conversation: CannedConversation;
}) {
  const baseThread = useMemo<CannedMessage[]>(
    () => CANNED_THREADS[conversation.id] ?? [],
    [conversation.id],
  );
  const [thread, setThread] = useState<CannedMessage[]>(baseThread);
  const [reply, setReply] = useState("");
  const [replying, setReplying] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const { simulateAiResponse } = useViewerStore();

  const threadKey = `${conversation.id}:${baseThread.length}`;

  if (thread.length === 0 && baseThread.length > 0) {
    setThread(baseThread);
  }
  void threadKey;

  const sendReply = async () => {
    const body = reply.trim();
    if (!body || replying) return;
    setReplying(true);
    setReply("");
    setThread((previous) => [
      ...previous,
      { id: `reply_${previous.length}`, author: "team", body, at: "just now" },
    ]);
    try {
      const answer = await simulateAiResponse(body);
      setThread((previous) => [
        ...previous,
        {
          id: `ai_${previous.length}`,
          author: "team",
          body: answer,
          at: "just now",
        },
      ]);
      listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
    } finally {
      setReplying(false);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="border-b px-4 py-3">
        <p className="text-sm font-medium">{conversation.email}</p>
        <p className="text-xs text-muted-foreground">
          Re: {conversation.document}
        </p>
      </div>
      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {thread.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <MessageSquare className="mx-auto h-10 w-10 text-muted-foreground" />
            <p className="mt-2 text-sm font-medium">No messages yet</p>
            <p className="text-xs text-muted-foreground">
              Reply below to start the conversation
            </p>
          </div>
        ) : (
          thread.map((message) => (
            <ConversationMessage key={message.id} message={message} />
          ))
        )}
      </div>
      <div className="space-y-2 border-t px-4 py-3">
        <Textarea
          value={reply}
          onChange={(event) => setReply(event.target.value)}
          placeholder="Write a reply..."
          rows={2}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void sendReply();
            }
          }}
        />
        <div className="flex justify-end">
          <Button
            size="sm"
            onClick={() => void sendReply()}
            loading={replying}
            disabled={!reply.trim()}
            className="gap-1.5"
          >
            <SendIcon className="h-3.5 w-3.5" />
            Send reply
          </Button>
        </div>
      </div>
    </div>
  );
}
