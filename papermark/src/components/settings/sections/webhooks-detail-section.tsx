"use client";

import { useEffect, useState } from "react";

import { useRouter, useSearchParams } from "next/navigation";

import { ArrowLeft, Check, Copy, WebhookIcon } from "lucide-react";
import { toast } from "sonner";

import { usePlanFlags } from "@/lib/hooks/use-plan-flags";
import { cn } from "@/lib/utils";
import { getMockEvents } from "@/mocks/api/event-sink";
import { getWebhook, useSettingsStore } from "@/mocks/stores/settings-store";
import type { WebhookDeliveryEvent } from "@/components/webhooks/webhook-events";
import type { WebhookTrigger } from "@/mocks/schemas";

import { SettingsHeader } from "@/components/settings/settings-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { WebhookEventList } from "@/components/webhooks/webhook-events";
import { WebhookTriggerGroups } from "@/components/webhooks/webhook-triggers-group";

/**
 * 1:1 port of upstream `pages/settings/webhooks/[id]/index.tsx` (pin
 * `ed19717`) as the `?section=webhooks-detail&id=` section body. The swr
 * webhook read severs to the `getWebhook` selector, the PATCH/DELETE to the
 * `updateWebhook`/`deleteWebhook` store actions, and the delivery-events read
 * to the event-sink snapshot mapped into the upstream delivery shape (the
 * upstream `webhook.pId` debug field folds to the store id).
 */
export function WebhooksDetailSection() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const { isFree, isPro, isTrial } = usePlanFlags();
  const updateWebhook = useSettingsStore((s) => s.updateWebhook);
  const deleteWebhook = useSettingsStore((s) => s.deleteWebhook);
  const webhook = id ? getWebhook(id) : undefined;

  const [isEditing, setIsEditing] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [formData, setFormData] = useState<{
    name: string;
    triggers: string[];
  }>({
    name: "",
    triggers: [],
  });

  useEffect(() => {
    if (webhook) {
      setFormData({
        name: webhook.name,
        triggers: webhook.triggers as string[],
      });
    }
  }, [webhook]);

  // The delivery-events read severs to the event-sink snapshot mapped into
  // the upstream delivery shape (Svix-style payload with a 200 OK ladder).
  const webhookEvents: WebhookDeliveryEvent[] = (webhook
    ? getMockEvents().slice(0, 6)
    : []
  ).map((mockEvent, index) => ({
    id: `${mockEvent.id}-${index}`,
    event_id: `evt_${mockEvent.id}`,
    event:
      typeof mockEvent.payload?.trigger === "string"
        ? mockEvent.payload.trigger
        : mockEvent.name,
    http_status: 200,
    timestamp: new Date(mockEvent.timestamp).toISOString(),
    request_body: {
      id: `evt_${mockEvent.id}`,
      type: mockEvent.name,
      timestamp: mockEvent.timestamp,
      data: mockEvent.payload ?? {},
    },
    response_body: { ok: true },
  }));

  const handleUpdate = async () => {
    if ((isFree || isPro) && !isTrial) {
      toast.error("This feature is not available on your plan");
      return;
    }

    try {
      if (!id) throw new Error("Missing webhook id");
      const updated = await updateWebhook(id, {
        name: formData.name,
        triggers: formData.triggers as WebhookTrigger[],
      });
      if (!updated) throw new Error("Failed to update webhook");
      setIsEditing(false);
      toast.success("Webhook updated successfully");
    } catch (error) {
      toast.error("Failed to update webhook");
    }
  };

  const handleDelete = async () => {
    if (
      confirm(
        "Are you sure you want to delete this webhook? This action cannot be undone.",
      )
    ) {
      try {
        if (!id) throw new Error("Missing webhook id");
        const removed = await deleteWebhook(id);
        if (!removed) throw new Error("Failed to delete webhook");
        toast.success("Webhook deleted successfully");
        router.push("/settings?section=webhooks");
      } catch (error) {
        toast.error("Failed to delete webhook");
      }
    }
  };

  const toggleTrigger = (value: string, checked: boolean) => {
    setFormData((prev) => ({
      ...prev,
      triggers: checked
        ? [...prev.triggers, value]
        : prev.triggers.filter((e) => e !== value),
    }));
  };

  return (
    <main className="relative mx-2 mb-10 mt-4 space-y-8 overflow-hidden px-1 sm:mx-3 md:mx-5 md:mt-5 lg:mx-7 lg:mt-8 xl:mx-10">
      <SettingsHeader />

      <Button
        variant="ghost"
        size="sm"
        className="mb-2 flex items-center gap-2 pl-0 text-muted-foreground"
        onClick={() => router.push("/settings?section=webhooks")}
      >
        <ArrowLeft className="h-4 w-4" />
        Back to webhooks
      </Button>

      <div>
        <div className="mb-4 flex items-center justify-between md:mb-8 lg:mb-12">
          <div className="space-y-1">
            <h3 className="text-lg font-semibold tracking-tight text-foreground">
              {webhook?.name}
            </h3>
            <p className="flex flex-row items-center gap-2 font-mono text-sm text-muted-foreground">
              {webhook?.url}
            </p>
          </div>
        </div>

        <Tabs defaultValue="events" className="space-y-4">
          <TabsList>
            <TabsTrigger value="events">Events</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
          </TabsList>

          <TabsContent value="events" className="space-y-4">
            {!webhookEvents || webhookEvents.length === 0 ? (
              <div className="flex flex-col items-center justify-center space-y-4 rounded-lg border border-dashed py-12">
                <div className="rounded-full bg-gray-100 p-3">
                  <WebhookIcon className="h-6 w-6 text-gray-600" />
                </div>
                <div className="text-center">
                  <h3 className="font-medium">No webhook events yet</h3>
                  <p className="mt-1 text-sm text-gray-500">
                    Events will appear here when they are triggered
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <WebhookEventList events={webhookEvents} />
              </div>
            )}
          </TabsContent>

          <TabsContent value="settings" className="space-y-4">
            <Card className="p-6 dark:bg-transparent">
              <div className="space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="name">Name</Label>
                  <Input
                    id="name"
                    value={isEditing ? formData.name : (webhook?.name ?? "")}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    disabled={!isEditing}
                    className={cn(
                      "disabled:cursor-not-allowed disabled:opacity-60",
                      isEditing && "cursor-text",
                    )}
                  />
                </div>

                <div className="space-y-4">
                  <div className="space-y-1">
                    <Label>Events</Label>
                    <p className="text-sm text-muted-foreground">
                      Select the events the webhook will listen to. At least
                      one must be selected.
                    </p>
                  </div>

                  <WebhookTriggerGroups
                    triggers={formData?.triggers ?? []}
                    onToggle={toggleTrigger}
                    isEventDisabled={(event) =>
                      !isEditing ||
                      event.value === "link.downloaded" ||
                      event.value !== "document.created"
                    }
                  />
                </div>

                <div className="space-y-2">
                  <div className="space-y-1">
                    <Label htmlFor="url">Endpoint</Label>
                    <p className="text-sm text-muted-foreground">
                      Webhooks events will be sent as{" "}
                      <span className="rounded-sm bg-muted px-1 font-mono ring-1 ring-muted-foreground/30">
                        POST
                      </span>{" "}
                      request to this URL. This cannot be changed after
                      creation.
                    </p>
                  </div>
                  <div className="rounded-md border border-input bg-muted px-3 py-2 font-mono text-sm text-muted-foreground">
                    {webhook?.url}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="space-y-1">
                    <Label htmlFor="secret">Signing Secret</Label>
                    <p className="text-sm text-muted-foreground">
                      This secret will be used to sign the webhook payload.
                      This cannot be changed after creation.
                    </p>
                  </div>
                  <div className="relative">
                    <div className="rounded-md border border-input bg-muted px-3 py-2 font-mono text-sm text-muted-foreground">
                      {webhook?.secret}
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-1 top-1/2 h-8 w-8 -translate-y-1/2"
                      onClick={() => {
                        navigator.clipboard.writeText(webhook?.secret || "");
                        toast.success("Copied to clipboard!");
                        setIsCopied(true);
                        setTimeout(() => setIsCopied(false), 2000);
                      }}
                    >
                      {isCopied ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="space-y-1">
                    <Label>Webhook ID</Label>
                    <p className="text-sm text-muted-foreground">
                      This ID can be used to identify the webhook or for
                      debugging purposes.
                    </p>
                  </div>
                  <p className="font-mono text-sm text-muted-foreground">
                    {webhook?.id}
                  </p>
                </div>

                <div className="pt-4">
                  {isEditing ? (
                    <div className="flex gap-2">
                      <Button
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          handleUpdate();
                        }}
                      >
                        Save Changes
                      </Button>
                      <Button
                        variant="outline"
                        className="dark:bg-transparent dark:hover:bg-muted"
                        onClick={() => setIsEditing(false)}
                      >
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <Button
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if ((isFree || isPro) && !isTrial) {
                          toast.error(
                            "This feature is not available on your plan",
                          );
                          return;
                        }
                        setIsEditing(true);
                      }}
                    >
                      Click to edit webhook
                    </Button>
                  )}
                </div>
              </div>
            </Card>

            <Card className="border-destructive p-6">
              <div className="space-y-4">
                <div>
                  <h4 className="text-lg font-medium text-destructive">
                    Delete Webhook
                  </h4>
                  <p className="text-sm text-muted-foreground">
                    Once you delete a webhook, there is no going back. This
                    action cannot be undone.
                  </p>
                </div>
                <Button variant="destructive" onClick={handleDelete}>
                  Delete Webhook
                </Button>
              </div>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}
