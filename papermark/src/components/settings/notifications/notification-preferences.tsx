"use client";

import {
  EyeIcon,
  FileUpIcon,
  InfoIcon,
  ListChecksIcon,
  MessageSquareIcon,
  ServerIcon,
  ShieldAlertIcon,
} from "lucide-react";
import { toast } from "sonner";

import { useNotificationPreferences } from "@/mocks/hooks/use-mock-settings";
import { useSettingsStore } from "@/mocks/stores/settings-store";
import type {
  NotificationScope,
  NotificationType,
} from "@/mocks/schemas";

import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

const SCOPE_LABELS: Record<NotificationScope, string> = {
  ALL: "All activity",
  MINE_ONLY: "My links only",
};

type NotificationConfig = {
  type: NotificationType;
  title: string;
  description: string;
  icon: React.ElementType;
};

type NotificationCategory = {
  label: string;
  items: NotificationConfig[];
};

const NOTIFICATION_CATEGORIES: NotificationCategory[] = [
  {
    label: "Documents",
    items: [
      {
        type: "DOCUMENT_VIEW",
        title: "Document viewed",
        description: "When someone views a document link",
        icon: EyeIcon,
      },
    ],
  },
  {
    label: "Data rooms",
    items: [
      {
        type: "DATAROOM_VIEW",
        title: "Data room visited",
        description: "When someone visits a data room link",
        icon: ServerIcon,
      },
      {
        type: "DATAROOM_UPLOAD",
        title: "File uploaded",
        description: "When a viewer uploads files to a data room",
        icon: FileUpIcon,
      },
      {
        type: "CONVERSATION_MESSAGE",
        title: "New question",
        description: "When a new question is posted in a data room",
        icon: MessageSquareIcon,
      },
      {
        type: "DATAROOM_TASK",
        title: "Request list activity",
        description:
          "When a request is commented on, uploaded to, or has its status changed",
        icon: ListChecksIcon,
      },
    ],
  },
  {
    label: "Security",
    items: [
      {
        type: "BLOCKED_ACCESS",
        title: "Blocked access attempt",
        description: "When a viewer is denied access to a link",
        icon: ShieldAlertIcon,
      },
    ],
  },
];

/**
 * 1:1 port of the upstream `pages/settings/notifications.tsx` preference
 * matrix (pin `ed19717`). The swr `useNotificationPreferences` read severs to
 * the settings store; `updatePreferences` wraps the
 * `updateNotificationPreference` mock.
 */
export function NotificationPreferences() {
  const { notificationPreferences } = useNotificationPreferences();
  const preferences = notificationPreferences.preferences;
  const role = notificationPreferences.role;
  const updateNotificationPreference = useSettingsStore(
    (s) => s.updateNotificationPreference,
  );

  const isMember = role === "MEMBER";
  const isAdminOrManager = role === "ADMIN" || role === "MANAGER";

  const handleToggle = async (type: NotificationType, enabled: boolean) => {
    try {
      await updateNotificationPreference(type, {
        frequency: enabled ? "IMMEDIATE" : "NEVER",
        scope: preferences?.[type]?.scope ?? "ALL",
      });
      toast.success("Notification preference updated");
    } catch {
      toast.error("Failed to update notification preference");
    }
  };

  const handleScopeChange = async (
    type: NotificationType,
    scope: NotificationScope,
  ) => {
    try {
      await updateNotificationPreference(type, {
        frequency: "IMMEDIATE",
        scope,
      });
      toast.success("Notification scope updated");
    } catch {
      toast.error("Failed to update notification scope");
    }
  };

  return (
    <div className="space-y-8">
      {NOTIFICATION_CATEGORIES.map((category) => (
        <div key={category.label} className="space-y-3">
          <h4 className="text-sm font-medium text-muted-foreground">
            {category.label}
          </h4>
          <div className="divide-y rounded-lg border">
            {category.items.map((item) => {
              const pref = preferences?.[item.type];
              const enabled = (pref?.frequency ?? "IMMEDIATE") !== "NEVER";
              const scope = pref?.scope ?? "ALL";

              return (
                <NotificationRow
                  key={item.type}
                  item={item}
                  isAdminOrManager={isAdminOrManager}
                  enabled={enabled}
                  scope={scope}
                  onToggle={(val) => handleToggle(item.type, val)}
                  onScopeChange={(s) => handleScopeChange(item.type, s)}
                />
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function NotificationRow({
  item,
  isAdminOrManager,
  enabled,
  scope,
  onToggle,
  onScopeChange,
}: {
  item: NotificationConfig;
  isAdminOrManager: boolean;
  enabled: boolean;
  scope: NotificationScope;
  onToggle: (enabled: boolean) => void;
  onScopeChange: (scope: NotificationScope) => void;
}) {
  const Icon = item.icon;

  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted">
          <Icon className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground">{item.title}</p>
          <p className="text-xs text-muted-foreground">{item.description}</p>
        </div>
      </div>
      <div className="flex items-center gap-3">
        {isAdminOrManager && enabled ? (
          <Select
            value={scope}
            onValueChange={(value) =>
              onScopeChange(value as NotificationScope)
            }
          >
            <SelectTrigger className="w-[140px] shrink-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(SCOPE_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
        <Switch checked={enabled} onCheckedChange={onToggle} />
      </div>
    </div>
  );
}

/** The member-role explainer (rendered above the matrix by the section). */
export function NotificationsMemberAlert() {
  return (
    <Alert>
      <InfoIcon className="h-4 w-4" />
      <AlertDescription>
        As a team member, you&apos;ll only receive notifications for documents
        and links you own.
      </AlertDescription>
    </Alert>
  );
}
