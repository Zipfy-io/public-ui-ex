"use client";

/**
 * @file src/components/features/account/update-subscription.tsx
 * @description 1:1 port of upstream
 * `components/account/update-subscription.tsx` (pin `ed19717`). The
 * `/api/user/subscribe` round-trip severs to the optimistic-update fold's
 * mock exchange (~300ms; the toggle persists in the hook cache like the
 * SWR key would).
 */
import { Switch } from "@/components/ui/switch";
import { useOptimisticUpdate } from "@/components/hooks/use-optimistic-update";

export const UpdateMailSubscribe = () => {
  const { data, isLoading, update } = useOptimisticUpdate<{
    subscribed: boolean;
  }>("/api/user/subscribe", {
    loading: "Updating email preferences...",
    success: "Your email preferences have been updated!",
    error: "Failed to update email preferences. Please try again.",
  });

  const subscribe = async (checked: boolean) => {
    // The severed subscribe endpoint resolves ok for both directions.
    return { subscribed: checked };
  };

  return (
    <div className="flex items-center gap-x-2">
      <Switch
        checked={data?.subscribed ?? true}
        disabled={isLoading}
        onCheckedChange={(checked: boolean) => {
          update(() => subscribe(checked), { subscribed: checked });
        }}
      />
      <p className="text-sm text-muted-foreground transition-colors">
        Subscribed to product updates
      </p>
    </div>
  );
};

export default UpdateMailSubscribe;
