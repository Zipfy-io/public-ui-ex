/**
 * @file src/components/features/view/conversations/sidebar.tsx
 * @description Clone fold of upstream `components/view/conversations/sidebar.tsx`
 * (a re-export of the ee `conversation-view-sidebar`, whose SWR +
 * `conversation-message` internals are absent from the clone). Keeps the
 * consumer contract — a slide-over `Sheet` listing the dataroom's conversation
 * surface; conversations are descoped from the mock domain, so the sheet
 * renders the verbatim header chrome over a typed empty state.
 */
"use client";

import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent } from "@/components/ui/sheet";

export interface ConversationSidebarProps {
  open: boolean;
  setOpen: (open: boolean) => void;
  /** The dataroom/document the conversations belong to. */
  contextLabel?: string;
}

export function ConversationSidebar({
  open,
  setOpen,
  contextLabel,
}: ConversationSidebarProps) {
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent className="p-0 sm:max-w-sm">
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between px-4 pt-4">
            <h3 className="text-sm font-medium">Conversations</h3>
            <Button variant="outline" size="sm" disabled>
              <Plus className="size-4" />
              New conversation
            </Button>
          </div>
          <Separator className="mt-3" />
          <ScrollArea className="flex-1">
            <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
              <p className="text-sm font-medium">No conversations yet</p>
              <p className="text-xs text-muted-foreground">
                {contextLabel
                  ? `Conversations about ${contextLabel} will appear here.`
                  : "Conversations will appear here."}
              </p>
            </div>
          </ScrollArea>
        </div>
      </SheetContent>
    </Sheet>
  );
}
