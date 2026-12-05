"use client";

import { useState } from "react";
import { BadgeCheckIcon, CrownIcon } from "lucide-react";
import { toast } from "sonner";

import { useFeatureFlags } from "@/lib/hooks/use-feature-flags";
import { usePlanFlags } from "@/lib/hooks/use-plan-flags";
import { useDataroomsStore } from "@/mocks/stores/datarooms-store";

import { UpgradePlanModal } from "@/components/features/upgrade-plan-modal";
import { Button } from "@/components/ui/button";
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
 * 1:1 port of upstream `components/datarooms/settings/notification-settings.tsx`
 * (pin `ed19717`) with the swr dataroom fetch severed to the datarooms-store
 * `dataroomSettings` slice (the upstream PATCH fields
 * `enableChangeNotifications` / `enableVisitorUploadChangeNotifications` are
 * slice columns; see MOCK-005 registry). The plan gate reads `usePlanFlags`
 * + `useFeatureFlags`; the trigger-wrapped `UpgradePlanModal` folds to the
 * clone's controlled API (pitfall-114 norm).
 */

interface NotificationSettingsProps {
  dataroomId: string;
}

type NotificationToggleField =
  | "enableChangeNotifications"
  | "enableVisitorUploadChangeNotifications";

export default function NotificationSettings({
  dataroomId,
}: NotificationSettingsProps) {
  const { isDataroomsPlus, isTrial } = usePlanFlags();
  const { features } = useFeatureFlags();
  const settings = useDataroomsStore(
    (state) => state.dataroomSettings[dataroomId],
  );
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  const handleNotificationToggle = async (
    field: NotificationToggleField,
    checked: boolean,
  ) => {
    if (!dataroomId) return;

    if (!isDataroomsPlus && !isTrial && !features?.roomChangeNotifications) {
      toast.error("This feature is not available in your plan");
      return;
    }

    toast.promise(
      useDataroomsStore.getState().updateDataroomSettings(dataroomId, {
        [field]: checked,
      }),
      {
        loading: "Updating notification settings...",
        success: "Notification settings updated successfully",
        error: "Failed to update notification settings",
      },
    );
  };

  return (
    <Card className="bg-transparent">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Notifications{" "}
          {!isDataroomsPlus && !isTrial && !features?.roomChangeNotifications ? (
            <>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => setUpgradeOpen(true)}
              >
                <CrownIcon className="h-4 w-4" />
                Upgrade to Enable
              </Button>
              <UpgradePlanModal
                open={upgradeOpen}
                setOpen={setUpgradeOpen}
                clickedPlan="datarooms-plus"
                trigger="dataroom_notification_settings"
              />
            </>
          ) : null}
        </CardTitle>
        <CardDescription>
          Configure change notifications for this dataroom.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex items-center justify-between">
          <Label htmlFor="notification-toggle">
            Notify visitors when new documents are added
          </Label>
          <Switch
            id="notification-toggle"
            checked={settings?.enableChangeNotifications ?? false}
            onCheckedChange={(checked) =>
              handleNotificationToggle("enableChangeNotifications", checked)
            }
          />
        </div>
        <div className="flex items-center justify-between">
          <Label htmlFor="visitor-upload-notification-toggle">
            Notify visitors when another visitor uploads a document
          </Label>
          <Switch
            id="visitor-upload-notification-toggle"
            checked={settings?.enableVisitorUploadChangeNotifications ?? false}
            onCheckedChange={(checked) =>
              handleNotificationToggle(
                "enableVisitorUploadChangeNotifications",
                checked,
              )
            }
          />
        </div>
      </CardContent>
      <CardFooter className="flex items-center justify-between rounded-b-lg border-t bg-muted px-6 py-6">
        <p className="text-sm text-muted-foreground transition-colors">
          When enabled,{" "}
          <span className="inline-flex items-center gap-x-1 font-bold">
            verified visitors <BadgeCheckIcon className="h-4 w-4 font-normal" />
          </span>{" "}
          will automatically receive an email notification when new documents
          are added to this dataroom.
        </p>
      </CardFooter>
    </Card>
  );
}
