"use client";

import { useEffect, useState } from "react";
import { MessageSquareIcon, XIcon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

/**
 * Dismissible conversations-enablement banner (the upstream
 * `conversations-not-enabled-banner` fold): localStorage dismissal + the
 * enable action resolving through the canned-AI surface with a toast.
 */
export function ConversationsNotEnabledBanner({
  dataroomId,
  onEnabled,
}: {
  dataroomId: string;
  onEnabled?: () => void;
}) {
  const storageKey = `pm-conversations-banner-${dataroomId}`;
  const [dismissed, setDismissed] = useState(true);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    setDismissed(
      window.localStorage.getItem(storageKey) === "dismissed" || enabled,
    );
  }, [storageKey, enabled]);

  if (dismissed) return null;

  return (
    <div className="flex items-start justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50/50 p-4 dark:border-blue-900/40 dark:bg-blue-950/20">
      <div className="flex items-start gap-3">
        <MessageSquareIcon className="mt-0.5 h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400" />
        <div>
          <p className="text-sm font-medium">Enable conversations</p>
          <p className="text-sm text-muted-foreground">
            Let dataroom visitors ask questions about documents. Your team can
            reply from this Q&amp;A panel.
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          onClick={() => {
            setEnabled(true);
            onEnabled?.();
            toast.success("Conversations enabled");
          }}
        >
          Enable
        </Button>
        <Button
          size="icon"
          variant="ghost"
          aria-label="Dismiss banner"
          onClick={() => {
            window.localStorage.setItem(storageKey, "dismissed");
            setDismissed(true);
          }}
        >
          <XIcon className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
