"use client";

import { SettingsHeader } from "@/components/settings/settings-header";
import {
  NotificationPreferences,
  NotificationsMemberAlert,
} from "@/components/settings/notifications/notification-preferences";

/**
 * 1:1 port of upstream `pages/settings/notifications.tsx` (pin `ed19717`)
 * as the `?section=notifications` section body. The swr loading skeleton
 * branch stays verbatim-but-unreachable over the synchronous store read.
 */
export function NotificationsSection() {
  const isLoading = false;

  return (
    <main className="relative mx-2 mb-10 mt-4 space-y-8 overflow-hidden px-1 sm:mx-3 md:mx-5 md:mt-5 lg:mx-7 lg:mt-8 xl:mx-10">
      <SettingsHeader />

      <div className="space-y-2">
        <h3 className="text-lg font-semibold tracking-tight text-foreground">
          Notifications
        </h3>
        <p className="text-sm text-muted-foreground">
          Choose which email notifications you want to receive for this team.
        </p>
      </div>

      <NotificationsMemberAlert />

      {isLoading ? (
        <div className="space-y-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="space-y-4">
              <div className="h-5 w-32 animate-pulse rounded bg-muted" />
              <div className="h-16 w-full animate-pulse rounded-lg bg-muted" />
            </div>
          ))}
        </div>
      ) : (
        <NotificationPreferences />
      )}
    </main>
  );
}
