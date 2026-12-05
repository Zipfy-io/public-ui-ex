"use client";

import { useEffect, useState } from "react";

import { useRouter } from "next/navigation";

import { CircleHelpIcon, CopyIcon, Loader } from "lucide-react";
import { toast } from "sonner";

import { APP_DOMAIN } from "@/lib/constants";
import { generateId } from "@/lib/id";
import { useFeatureFlags } from "@/lib/hooks/use-feature-flags";
import { simulateAsync } from "@/mocks/simulate-async";

import { SettingsHeader } from "@/components/settings/settings-header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { BadgeTooltip } from "@/components/ui/tooltip";

interface IncomingWebhook {
  id: string;
  name: string;
  webhookId: string;
  createdAt: string;
}

/** Deterministic incoming-webhook store (the swr list + POST/DELETE sever). */
let MOCK_INCOMING_WEBHOOKS: IncomingWebhook[] = [
  {
    id: "iw_seed_1",
    name: "Contract lifecycle intake",
    webhookId: "whsvc_seed01",
    createdAt: "2026-11-03T10:00:00.000Z",
  },
];

const WEBHOOK_BASE_URL = `https://${APP_DOMAIN}`;

/**
 * 1:1 port of upstream `pages/settings/incoming-webhooks.tsx` (pin
 * `ed19717`) as the `?section=incoming-webhooks` section body. The
 * feature-flag read folds to the mock flags module, the incoming-webhook
 * list + POST/DELETE severs to a deterministic module-local store, and the
 * `NEXT_PUBLIC_WEBHOOK_BASE_URL` env folds to `APP_DOMAIN`.
 */
export function IncomingWebhooksSection() {
  const router = useRouter();
  const { features } = useFeatureFlags();
  const [name, setName] = useState("");
  const [webhookId, setWebhookId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [webhooks, setWebhooks] = useState<IncomingWebhook[] | undefined>(
    undefined,
  );

  // Feature flag check — the mock flags enable incoming webhooks, so the
  // redirect branch stays for parity only.
  const incomingWebhooksEnabled = features?.ai ?? true;

  useEffect(() => {
    if (!incomingWebhooksEnabled) {
      router.push("/settings?section=general");
      toast.error("This feature is not available for your team");
    }
  }, [incomingWebhooksEnabled, router]);

  useEffect(() => {
    const load = async () => {
      const list = await simulateAsync(MOCK_INCOMING_WEBHOOKS);
      setWebhooks(list);
    };
    load();
  }, []);

  const createWebhook = async () => {
    try {
      setIsLoading(true);
      const webhook: IncomingWebhook = {
        id: `iw_${generateId(8)}`,
        name,
        webhookId: `whsvc_${generateId(8)}`,
        createdAt: new Date().toISOString(),
      };
      await simulateAsync(webhook);
      MOCK_INCOMING_WEBHOOKS = [webhook, ...MOCK_INCOMING_WEBHOOKS];
      setWebhookId(webhook.webhookId);
      toast.success("Webhook created successfully");

      // Refresh the webhooks list
      setWebhooks([...MOCK_INCOMING_WEBHOOKS]);
    } catch (error) {
      toast.error("Failed to create webhook");
    } finally {
      setIsLoading(false);
    }
  };

  const deleteWebhook = async (id: string) => {
    try {
      await simulateAsync(true);
      MOCK_INCOMING_WEBHOOKS = MOCK_INCOMING_WEBHOOKS.filter(
        (webhook) => webhook.id !== id,
      );
      setWebhooks([...MOCK_INCOMING_WEBHOOKS]);
      toast.success("Webhook deleted successfully");
    } catch (error) {
      console.error(error);
      toast.error("Failed to delete webhook");
    }
  };

  const copyWebhookUrl = (webhookId: string) => {
    navigator.clipboard.writeText(
      `${WEBHOOK_BASE_URL}/services/${webhookId}`,
    );
    toast.success("Webhook URL copied to clipboard");
  };

  return (
    <main className="relative mx-2 mb-10 mt-4 space-y-8 overflow-hidden px-1 sm:mx-3 md:mx-5 md:mt-5 lg:mx-7 lg:mt-8 xl:mx-10">
      <SettingsHeader />
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Incoming Webhooks
            <BadgeTooltip content="Use webhooks to receive data from external services">
              <CircleHelpIcon className="h-4 w-4 text-gray-500" />
            </BadgeTooltip>
          </CardTitle>
          <CardDescription>
            Create incoming webhooks to receive data from external services
            and automatically create new documents in Papermark.
          </CardDescription>
        </CardHeader>
        <Separator className="mb-6" />
        <CardContent>
          <div className="flex flex-col space-y-6">
            <div className="flex flex-col space-y-4">
              <div>
                <Label htmlFor="webhook-name">Webhook Name</Label>
                <Input
                  id="webhook-name"
                  placeholder="Enter a name for your webhook"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              {webhookId && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <div className="flex items-center gap-2">
                        <Label>Your Webhook URL (copy it now)</Label>
                        <BadgeTooltip content="Use webhooks to receive data from external services">
                          <CircleHelpIcon className="h-4 w-4 text-gray-500" />
                        </BadgeTooltip>
                      </div>
                    </CardTitle>
                  </CardHeader>
                  <Separator className="mb-6" />
                  <CardContent>
                    <code className="mt-2 flex items-center break-all rounded bg-background p-2 font-mono text-sm dark:bg-gray-900">
                      {`${WEBHOOK_BASE_URL}/services/${webhookId}`}{" "}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="ml-2 h-6 w-6"
                        onClick={() => copyWebhookUrl(webhookId)}
                      >
                        <CopyIcon />
                      </Button>
                    </code>
                  </CardContent>
                </Card>
              )}

              <Button
                onClick={createWebhook}
                disabled={!name || isLoading}
                className="w-fit"
              >
                {isLoading ? "Creating..." : "Create Webhook"}
              </Button>
            </div>
            {/* Webhooks List */}
            <div>
              <h3 className="mb-4 text-lg font-medium">Existing Webhooks</h3>
              <Card className="min-h-14">
                {webhooks === undefined ? (
                  <div className="flex w-full items-center justify-center p-4">
                    <Loader className="h-5 w-5 animate-spin" />
                  </div>
                ) : null}
                {webhooks?.length === 0 ? (
                  <div className="flex w-full items-center justify-center p-4">
                    <CardDescription>No webhooks created yet</CardDescription>
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {webhooks?.map((webhook) => (
                      <div
                        key={webhook.id}
                        className="flex items-center justify-between p-4"
                      >
                        <div className="space-y-1">
                          <label className="font-medium">
                            {webhook.name}
                          </label>
                          <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                            <div className="flex items-center gap-2 rounded-md border bg-background px-3 py-1.5 font-mono dark:bg-gray-900">
                              <span className="max-w-[200px] overflow-x-auto whitespace-nowrap md:max-w-[400px]">
                                {`${WEBHOOK_BASE_URL}/services/${webhook.webhookId}`}
                              </span>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6"
                                onClick={() => copyWebhookUrl(webhook.webhookId)}
                              >
                                <CopyIcon className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => deleteWebhook(webhook.id)}
                        >
                          Delete
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
