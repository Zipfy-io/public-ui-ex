"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

/**
 * The webhook event checkbox groups (upstream `pages/settings/webhooks/new.tsx`
 * exports, pin `ed19717`) extracted so the create form and the detail
 * settings tab share one source. The disabled-event pattern matches the
 * upstream demo gating (only `document.created`/`link.created` selectable in
 * the create form; `link.downloaded` disabled everywhere it appears).
 */

export interface WebhookEvent {
  id: string;
  label: string;
  value: string;
}

export const teamEvents: WebhookEvent[] = [
  {
    id: "document-created",
    label: "Document Created",
    value: "document.created",
  },
  {
    id: "document-updated",
    label: "Document Updated",
    value: "document.updated",
  },
  {
    id: "document-deleted",
    label: "Document Deleted",
    value: "document.deleted",
  },
  {
    id: "dataroom-created",
    label: "Dataroom Created",
    value: "dataroom.created",
  },
];

export const documentEvents: WebhookEvent[] = [
  { id: "link-created", label: "Link Created", value: "link.created" },
  { id: "link-updated", label: "Link Updated", value: "link.updated" },
];

export const linkEvents: WebhookEvent[] = [
  { id: "link-viewed", label: "Link Viewed", value: "link.viewed" },
  { id: "link-downloaded", label: "Link Downloaded", value: "link.downloaded" },
];

export function WebhookTriggerGroups({
  triggers,
  onToggle,
  isEventDisabled,
}: {
  triggers: string[];
  onToggle: (value: string, checked: boolean) => void;
  /** Upstream per-group disabled gates (create vs detail settings differ). */
  isEventDisabled?: (event: WebhookEvent) => boolean;
}) {
  const groups: { heading: string; events: WebhookEvent[] }[] = [
    { heading: "Team Events", events: teamEvents },
    { heading: "Document Events", events: documentEvents },
    { heading: "Link Events", events: linkEvents },
  ];

  return (
    <div className="grid grid-cols-3 gap-8">
      {groups.map((group) => (
        <div key={group.heading} className="space-y-4">
          <h4 className="text-sm font-light">{group.heading}</h4>
          <div className="space-y-4">
            {group.events.map((event) => (
              <div key={event.id} className="flex items-center space-x-2">
                <Checkbox
                  id={event.id}
                  checked={triggers.includes(event.value)}
                  disabled={isEventDisabled?.(event) ?? false}
                  onCheckedChange={(checked) => {
                    onToggle(event.value, checked === true);
                  }}
                />
                <Label htmlFor={event.id}>{event.label}</Label>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
