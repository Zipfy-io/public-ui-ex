import { z } from "zod";

/**
 * @file src/lib/notifications-schemas.ts
 * @description 1:1 port of upstream `lib/zod/schemas/notifications.ts` (pin
 * `ed19717`) — the viewer/team notification preference schemas the
 * notification-preferences surface consumes.
 */

// --- Viewer notification preferences (external viewers for dataroom change notifications) ---

export const ViewerNotificationFrequency = z.enum([
  "instant",
  "daily",
  "weekly",
]);
export type ViewerNotificationFrequency = z.infer<
  typeof ViewerNotificationFrequency
>;

/** @deprecated Use ViewerNotificationFrequency instead */
export const NotificationFrequency = ViewerNotificationFrequency;
/** @deprecated Use ViewerNotificationFrequency instead */
export type NotificationFrequency = ViewerNotificationFrequency;

export const ZViewerNotificationPreferencesSchema = z
  .object({
    dataroom: z.record(
      z.object({
        enabled: z.boolean(),
        frequency: ViewerNotificationFrequency.optional().default("instant"),
      }),
    ),
  })
  .optional()
  .default({ dataroom: {} });

export const ZUserNotificationPreferencesSchema = z
  .object({
    yearInReview: z.object({
      enabled: z.boolean(),
    }),
  })
  .optional()
  .default({ yearInReview: { enabled: true } });

// --- Team member notification preferences ---

export const TeamNotificationType = z.enum([
  "DOCUMENT_VIEW",
  "DATAROOM_VIEW",
  "BLOCKED_ACCESS",
  "DATAROOM_UPLOAD",
  "CONVERSATION_MESSAGE",
  "DATAROOM_TASK",
]);
export type TeamNotificationType = z.infer<typeof TeamNotificationType>;
export const TEAM_NOTIFICATION_TYPES = TeamNotificationType.options;

export const TeamNotificationFrequency = z.enum(["IMMEDIATE", "NEVER"]);
export type TeamNotificationFrequency = z.infer<
  typeof TeamNotificationFrequency
>;

export const TeamNotificationScope = z.enum(["ALL", "MINE_ONLY"]);
export type TeamNotificationScope = z.infer<typeof TeamNotificationScope>;
