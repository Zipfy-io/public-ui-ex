/**
 * @file src/components/features/view/ai-chat/viewer-chat-panel.tsx
 * @description Canned-AI fold of upstream
 * `ee/features/ai/components/viewer-chat-panel.tsx` (pin `ed19717`). The
 * upstream 745-line panel is an `ai-elements/*` + thread-selector SWR surface
 * absent from the clone dependency set; the canned fold keeps the same role
 * and chrome — a fixed 400px right panel over `ViewerChatProvider` state with
 * a message list, suggested questions and a deterministic assistant driven by
 * the viewer-store `simulateAiResponse` kernel.
 */
"use client";

import { useEffect, useRef, useState } from "react";

import { XIcon } from "lucide-react";

import { useMockViewer } from "@/mocks/hooks/use-mock-viewer";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useViewerChat } from "./viewer-chat-provider";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

const SUGGESTED_QUESTIONS = [
  "Summarize this document",
  "What are the pricing details?",
  "Who is on the team?",
  "What is the roadmap?",
] as const;

/** Deterministic message-id mint (panel-local counter — no nanoid churn). */
let cannedMessageCounter = 0;
const nextMessageId = () => `canned_msg_${++cannedMessageCounter}`;

export default function ViewerChatPanel() {
  const context = useViewerChat();
  const { simulateAiResponse } = useMockViewer();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const contextLabel =
    context.config.dataroomName ??
    context.config.documentName ??
    "this document";

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, isThinking]);

  if (!context.isEnabled || !context.isOpen) {
    return null;
  }

  const sendCannedMessage = async (raw: string) => {
    const question = raw.trim();
    if (!question || isThinking) return;

    setMessages((prev) => [
      ...prev,
      { id: nextMessageId(), role: "user", content: question },
    ]);
    setInput("");
    setIsThinking(true);
    const reply = await simulateAiResponse(question);
    setMessages((prev) => [
      ...prev,
      { id: nextMessageId(), role: "assistant", content: reply },
    ]);
    setIsThinking(false);
  };

  return (
    <div className="fixed inset-y-0 right-0 z-50 flex w-[400px] flex-col border-l bg-background shadow-lg">
      <div className="flex h-14 items-center justify-between border-b px-4">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">AI Chat</p>
          <p className="truncate text-xs text-muted-foreground">
            Ask about {contextLabel}
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={context.close}
          aria-label="Close chat"
        >
          <XIcon className="size-4" />
        </Button>
      </div>

      <ScrollArea className="flex-1" ref={scrollRef}>
        <div className="flex flex-col gap-3 p-4">
          {messages.length === 0 ? (
            <div className="flex flex-col gap-2 pt-6">
              <p className="text-center text-sm text-muted-foreground">
                Ask a question about {contextLabel} to get started.
              </p>
              <div className="mt-2 flex flex-col gap-2">
                {SUGGESTED_QUESTIONS.map((question) => (
                  <button
                    key={question}
                    onClick={() => void sendCannedMessage(question)}
                    className="rounded-md border border-border px-3 py-2 text-left text-sm transition-colors hover:bg-muted"
                  >
                    {question}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message) => (
              <div
                key={message.id}
                className={cn(
                  "max-w-[85%] rounded-lg px-3 py-2 text-sm",
                  message.role === "user"
                    ? "self-end bg-primary text-primary-foreground"
                    : "self-start bg-muted text-foreground",
                )}
              >
                {message.content}
              </div>
            ))
          )}

          {isThinking ? (
            <div className="self-start rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
              Thinking...
            </div>
          ) : null}
        </div>
      </ScrollArea>

      <form
        className="flex items-center gap-2 border-t p-3"
        onSubmit={(event) => {
          event.preventDefault();
          void sendCannedMessage(input);
        }}
      >
        <Input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Ask a question..."
          autoComplete="off"
        />
        <Button type="submit" size="sm" disabled={!input.trim() || isThinking}>
          Send
        </Button>
      </form>
    </div>
  );
}
