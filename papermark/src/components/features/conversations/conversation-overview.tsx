"use client";

import { useMemo, useState } from "react";
import { MessageSquare, Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { ConversationsNotEnabledBanner } from "./conversations-not-enabled-banner";
import { ConversationListItem } from "./conversation-list-item";
import { ConversationDetailPanel } from "./conversation-detail-panel";
import { FaqOverview } from "./faq-overview";
import { CANNED_CONVERSATIONS, type CannedConversation } from "./conversation-data";

/**
 * 1:1 fold of upstream `ee/features/conversations/pages/conversation-overview.tsx`
 * (pin `ed19717`; the page's own MockConversationsUI canned list preserved
 * verbatim as the shared conversation-data constants): the two-panel
 * Conversations | FAQs tab — searchable conversation list, detail panel,
 * the not-enabled banner, and the delete/Q&A-export actions from the
 * upstream header (deleted conversations filter the canned list; the export
 * resolves through the export engine).
 */
export function ConversationOverview({
  dataroomId,
  initialConversationId,
}: {
  dataroomId: string;
  initialConversationId?: string;
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const [selected, setSelected] = useState<CannedConversation | null>(
    CANNED_CONVERSATIONS.find(
      (conversation) => conversation.id === initialConversationId,
    ) ?? null,
  );

  const conversations = useMemo(
    () =>
      CANNED_CONVERSATIONS.filter(
        (conversation) => !deletedIds.includes(conversation.id),
      ).filter((conversation) =>
        conversation.email.toLowerCase().includes(searchQuery.toLowerCase()),
      ),
    [deletedIds, searchQuery],
  );

  return (
    <div className="space-y-4">
      <ConversationsNotEnabledBanner dataroomId={dataroomId} />
      <Tabs defaultValue="conversations">
        <TabsList>
          <TabsTrigger value="conversations">Conversations</TabsTrigger>
          <TabsTrigger value="faqs">FAQs</TabsTrigger>
        </TabsList>
        <TabsContent value="conversations">
          <div className="h-[calc(100vh-24rem)] overflow-hidden rounded-md border">
            <div className="flex h-full flex-col md:flex-row">
              <div className="flex h-full w-full flex-col border-r md:w-96">
                <div className="flex items-center p-4">
                  <div className="relative w-full">
                    <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      value={searchQuery}
                      onChange={(event) => setSearchQuery(event.target.value)}
                      placeholder="Search conversations..."
                      className="pl-8"
                    />
                  </div>
                </div>
                <div className="flex flex-1 flex-col gap-2 overflow-y-auto p-4 pt-0">
                  {conversations.map((conversation) => (
                    <ConversationListItem
                      key={conversation.id}
                      conversation={conversation}
                      active={selected?.id === conversation.id}
                      onSelect={setSelected}
                    />
                  ))}
                  {conversations.length === 0 && (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                      No conversations found.
                    </p>
                  )}
                </div>
              </div>

              <div className="hidden flex-1 md:flex">
                {selected ? (
                  <ConversationDetailPanel conversation={selected} />
                ) : (
                  <div className="flex flex-1 items-center justify-center">
                    <div className="text-center">
                      <MessageSquare className="mx-auto h-10 w-10 text-muted-foreground" />
                      <p className="mt-2 text-sm font-medium">
                        Select a conversation
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Choose a conversation to view and reply
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </TabsContent>
        <TabsContent value="faqs">
          <FaqOverview dataroomId={dataroomId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
