"use client";

import { useState } from "react";
import { toast } from "sonner";

import { useDataroomsStore } from "@/mocks/stores/datarooms-store";

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

/**
 * 1:1 port of upstream `components/datarooms/settings/bulk-download-settings.tsx`
 * (pin `ed19717`); the swr dataroom fetch severs to the datarooms-store
 * `dataroomSettings` slice (`allowBulkDownload` column — see MOCK-005).
 */

interface BulkDownloadSettingsProps {
  dataroomId: string;
}

export default function BulkDownloadSettings({
  dataroomId,
}: BulkDownloadSettingsProps) {
  const settings = useDataroomsStore(
    (state) => state.dataroomSettings[dataroomId],
  );

  const [isUpdating, setIsUpdating] = useState(false);

  const handleBulkDownloadToggle = async (checked: boolean) => {
    if (!dataroomId || isUpdating) return;

    setIsUpdating(true);

    toast.promise(
      useDataroomsStore
        .getState()
        .updateDataroomSettings(dataroomId, { allowBulkDownload: checked }),
      {
        loading: "Updating bulk download settings...",
        success: "Bulk download settings updated successfully",
        error: "Failed to update bulk download settings",
      },
    );

    setIsUpdating(false);
  };

  return (
    <Card className="bg-transparent">
      <CardHeader>
        <CardTitle className="flex items-center">Dataroom Download</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <Label
              htmlFor="bulk-download-toggle"
              className="text-sm font-medium"
            >
              Allow bulk download of entire dataroom
            </Label>
          </div>
          <Switch
            id="bulk-download-toggle"
            checked={settings?.allowBulkDownload ?? true}
            onCheckedChange={handleBulkDownloadToggle}
            disabled={isUpdating}
          />
        </div>
      </CardContent>
      <CardFooter className="flex items-center justify-between rounded-b-lg border-t bg-muted px-6 py-6">
        <p className="text-sm text-muted-foreground transition-colors">
          When enabled, visitors can download all dataroom contents as a single
          ZIP file. Individual document and folder downloads will still work
          regardless of this setting.
        </p>
      </CardFooter>
    </Card>
  );
}
