/**
 * @file src/components/features/view/conversations/conversation-sidebar-provider.tsx
 * @description Clone noop fold of upstream
 * `ee/features/conversations/components/viewer/conversation-sidebar-provider`
 * (**NOT IN CHECKOUT** — catalog §6 PAGE-0801 sever note). The provider is a
 * passthrough, the layout renders children verbatim, and the safe hook yields
 * null so consumer call-shapes survive.
 */
"use client";

import { type ReactNode, createContext, useContext } from "react";

interface ConversationSidebarContextValue {
  isOpen: boolean;
}

const ConversationSidebarContext =
  createContext<ConversationSidebarContextValue | null>(null);

export function ConversationSidebarProvider({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <ConversationSidebarContext.Provider value={{ isOpen: false }}>
      {children}
    </ConversationSidebarContext.Provider>
  );
}

/**
 * Safe hook — always null under the noop provider; consumers (nav, dataroom
 * viewer) keep their `useConversationSidebarSafe()` call-shape.
 */
export function useConversationSidebarSafe() {
  return useContext(ConversationSidebarContext);
}

/**
 * Layout wrapper — renders children verbatim (the upstream slide-out padding
 * is inert while conversations are descoped from the mock surfaces).
 */
export function ConversationSidebarLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <>{children}</>;
}
