"use client";

import { WebhookIcon } from "lucide-react";

import { StatusBadge } from "@/components/ui/status-badge";

/**
 * Status badge for the webhooks list (ZIP-4274 "webhook list + status
 * badges"): derives an Active/Pending badge from the webhook's trigger set —
 * a configured webhook is active while it listens to at least one enabled
 * event (the mock domain delivers synchronously, so no failing state).
 */
export default function WebhookStatusBadge({
  triggers,
}: {
  triggers: string[];
}) {
  const active = triggers.length > 0;
  return (
    <StatusBadge variant={active ? "success" : "pending"}>
      {active ? "Active" : "Pending"}
      <span className="sr-only">
        {active
          ? `${triggers.length} events`
          : "No events"}
      </span>
      {active ? null : (
        <WebhookIcon className="ml-1 h-3 w-3" />
      )}
    </StatusBadge>
  );
}
