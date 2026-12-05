"use client";

import { useEffect, useState } from "react";

import { ArrowLeft, Check } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { useRouter } from "next/navigation";

import { generateId } from "@/lib/id";
import { usePlanFlags } from "@/lib/hooks/use-plan-flags";
import { useSettingsStore } from "@/mocks/stores/settings-store";
import type { WebhookTrigger } from "@/mocks/schemas";

import Copy from "@/components/shared/icons/copy";
import { SettingsHeader } from "@/components/settings/settings-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UpgradeButton } from "@/components/ui/upgrade-button";
import { WebhookTriggerGroups } from "@/components/webhooks/webhook-triggers-group";

const formSchema = z.object({
  name: z
    .string()
    .min(3, "Please provide a webhook name with at least 3 characters."),
  url: z.string().url("Please enter a valid URL."),
  secret: z.string(),
  triggers: z.array(z.string()),
});

/**
 * 1:1 port of upstream `pages/settings/webhooks/new.tsx` (pin `ed19717`) as
 * the `?section=webhooks-new` section body. The `newId("webhookSecret")`
 * fold generates the deterministic signing secret preview (`generateId`,
 * pitfall-123) — the store mints its own `whsec_` secret on create; the
 * POST severs to the settings-store `createWebhook`.
 */
export function WebhooksNewSection() {
  const router = useRouter();
  const { isFree, isPro, isTrial } = usePlanFlags();
  const createWebhook = useSettingsStore((s) => s.createWebhook);

  const [isLoading, setIsLoading] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    url: "",
    secret: "",
    triggers: [] as string[],
  });

  useEffect(() => {
    const generatedSecret = `webhookSecret_${generateId()}`;
    setFormData((prev) => ({ ...prev, secret: generatedSecret }));
  }, []);

  const submitWebhook = async () => {
    if ((isFree || isPro) && !isTrial) {
      return;
    }

    try {
      setIsLoading(true);
      const result = formSchema.safeParse(formData);
      if (!result.success) {
        const errors = result.error.flatten().fieldErrors;
        Object.values(errors).forEach((errorMessages) => {
          if (errorMessages) {
            toast.error(errorMessages[0]);
          }
        });
        return;
      }

      await createWebhook({
        name: formData.name,
        url: formData.url,
        triggers: formData.triggers as WebhookTrigger[],
      });

      toast.success("Webhook created successfully");
      router.push("/settings?section=webhooks");
    } catch (error) {
      toast.error("Failed to create webhook");
    } finally {
      setIsLoading(false);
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

      <div className="w-full max-w-3xl">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            e.stopPropagation();
            submitWebhook();
          }}
          className="space-y-8"
        >
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <p className="text-sm text-muted-foreground">
              This name will be used to identify the webhook in the dashboard.
            </p>
            <Input
              id="name"
              placeholder="My Webhook"
              value={formData.name}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, name: e.target.value }))
              }
              data-1p-ignore
              autoComplete="off"
              autoFocus
            />
          </div>

          <div className="space-y-4">
            <div className="space-y-1">
              <Label>Events</Label>
              <p className="text-sm text-muted-foreground">
                Select the events the webhook will listen to. At least one
                must be selected.
              </p>
            </div>

            <Card className="dark:bg-muted">
              <CardContent className="py-6">
                <div className="space-y-6">
                  <WebhookTriggerGroups
                    triggers={formData.triggers}
                    onToggle={toggleTrigger}
                    // Upstream create-form demo gates: only document.created /
                    // link.created selectable; link.downloaded disabled.
                    isEventDisabled={(event) =>
                      event.value === "link.downloaded"
                        ? true
                        : event.value !== "document.created" &&
                          event.value !== "link.created"
                    }
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-2">
            <Label htmlFor="url">Endpoint</Label>
            <p className="text-sm text-muted-foreground">
              Webhooks events will be sent as{" "}
              <span className="rounded-sm bg-muted px-1 font-mono ring-1 ring-muted-foreground/30">
                POST
              </span>{" "}
              request to this URL.
            </p>
            <Input
              id="url"
              placeholder="https://your-domain.com/webhooks"
              value={formData.url}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, url: e.target.value }))
              }
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="secret">Signing Secret</Label>
            <p className="text-sm text-muted-foreground">
              This secret will be used to sign the webhook payload.
            </p>
            <div className="relative">
              <Input
                id="secret"
                placeholder="whsec_1234567890abcdef"
                type="text"
                value={formData.secret}
                readOnly
                className="pr-10 font-mono"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-1 top-1/2 h-8 w-8 -translate-y-1/2"
                onClick={() => {
                  navigator.clipboard.writeText(formData.secret);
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

          <div className="flex space-x-4">
            {(isFree || isPro) && !isTrial ? (
              <UpgradeButton text="Save Webhook" type="submit" disabled={isLoading} />
            ) : (
              <Button type="submit" disabled={isLoading}>
                {isLoading ? "Creating..." : "Create Webhook"}
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              className="dark:bg-transparent dark:hover:bg-muted"
              onClick={() => router.push("/settings?section=webhooks")}
            >
              Cancel
            </Button>
          </div>
        </form>
      </div>
    </main>
  );
}
