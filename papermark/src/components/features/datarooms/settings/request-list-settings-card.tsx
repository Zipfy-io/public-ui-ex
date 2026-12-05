"use client";

import { CircleHelpIcon, ListChecksIcon } from "lucide-react";

import {
  BadgeTooltip,
} from "@/components/ui/tooltip";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";

import { useDataroomsStore } from "@/mocks/stores/datarooms-store";

/**
 * House placeholder for upstream `ee/features/request-lists/components/request-list-settings-card.tsx`
 * (absent from the checkout — catalog FEAT-1040 norm): the dataroom
 * request-list feature toggle rendered with the general-tab card chrome and
 * bound to the datarooms-store `dataroomSettings` slice
 * (`requestListEnabled`). The full request-list CRUD surface remains a
 * static placeholder (PAGE-1019.1).
 */

interface RequestListSettingsCardProps {
  dataroomId: string;
  requestListEnabled: boolean;
}

export default function RequestListSettingsCard({
  dataroomId,
  requestListEnabled,
}: RequestListSettingsCardProps) {
  const handleToggle = async (checked: boolean) => {
    toast.promise(
      useDataroomsStore
        .getState()
        .updateDataroomSettings(dataroomId, { requestListEnabled: checked }),
      {
        loading: "Updating request list settings...",
        success: "Request list settings updated successfully",
        error: "Failed to update request list settings",
      },
    );
  };

  return (
    <Card className="bg-transparent">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ListChecksIcon className="h-5 w-5 text-primary" />
          Request List
          <BadgeTooltip content="Let viewers submit and track document requests">
            <CircleHelpIcon className="h-4 w-4 shrink-0 text-muted-foreground hover:text-foreground" />
          </BadgeTooltip>
        </CardTitle>
        <CardDescription>
          Let viewers request specific documents and track completion.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-sm font-medium">Enable request list</p>
            <p className="text-xs text-muted-foreground">
              Visitors see a Request tab where they can ask for missing
              documents.
            </p>
          </div>
          <Switch
            id="request-list-toggle"
            checked={requestListEnabled}
            onCheckedChange={handleToggle}
          />
        </div>
      </CardContent>
      <CardFooter className="flex items-center justify-between rounded-b-lg border-t bg-muted px-6 py-6">
        <p className="text-sm text-muted-foreground transition-colors">
          Requests appear in the dataroom&apos;s Request List tab for your team
          to triage.
        </p>
      </CardFooter>
    </Card>
  );
}
