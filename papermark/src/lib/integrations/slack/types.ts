/**
 * The Slack integration types (upstream `lib/integrations/slack/types.ts`,
 * pin `ed19717`). The prisma `InstalledIntegration` base severs to the
 * client-facing fields the settings surface renders; credentials fold to the
 * public team shape.
 */

export type SlackCredentialPublic = {
  team: { id: string; name: string };
};

export interface SlackChannelConfig {
  id: string;
  name: string;
  enabled: boolean;
  notificationTypes: string[];
}

export type SlackConfiguration = {
  enabledChannels: Record<string, SlackChannelConfig>;
};

export type SlackIntegrationStatus = "active" | "inactive";

export interface SlackIntegration {
  status: SlackIntegrationStatus;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
  credentials: SlackCredentialPublic;
  configuration: SlackConfiguration | null;
}

// from lib/types/slack.ts
export interface SlackChannel {
  id: string;
  name: string;
  is_archived: boolean;
  is_private: boolean;
  is_member?: boolean;
}
