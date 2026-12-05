"use client";

/**
 * @file src/app/unsubscribe/page.tsx
 * @description /unsubscribe — public unsubscribe confirmation (1:1 port of
 * upstream `pages/unsubscribe.tsx`, pin `ed19717`; standalone chrome, NOT in
 * the `(dash)` group). The `/api/unsubscribe/${type}` POST severs to the
 * mock preference engines: `dataroom` disables the token's dataroom entry in
 * the settings-store viewer-preferences slice, `yir` resolves the mock
 * acknowledgment; `router.query` folds to the App Router search params
 * (Suspense-wrapped).
 */
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

import { Button } from "@/components/ui/button";
import { simulateAsync } from "@/mocks/simulate-async";
import { useSettingsStore } from "@/mocks/stores/settings-store";
import { verifyUnsubscribeToken } from "@/lib/utils/unsubscribe";

function UnsubscribePageInner() {
  const searchParams = useSearchParams();
  const { type, token } = {
    type: searchParams.get("type") ?? "",
    token: searchParams.get("token") ?? "",
  };
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const handleUnsubscribe = async () => {
    try {
      if (!token) {
        setStatus("error");
        setMessage("Token is required");
        return;
      }
      setLoading(true);
      // The severed `/api/unsubscribe/${type}` POST — dataroom unsubscribes
      // flip the token's dataroom entry in the viewer-preferences slice;
      // year-in-review resolves the mock acknowledgment.
      if (type !== "yir" && type !== "dataroom") {
        throw new Error("Invalid unsubscribe type");
      }
      const payload = verifyUnsubscribeToken(token);
      if (!payload) {
        throw new Error("Invalid or expired token");
      }
      await simulateAsync(true);
      if (type === "dataroom" && payload.dataroomId) {
        await useSettingsStore
          .getState()
          .updateViewerDataroomPreference(
            payload.dataroomId,
            { enabled: false, frequency: "instant" },
            payload.viewerId,
          );
      }
      setStatus("success");
      setMessage(
        type === "yir"
          ? "You have been unsubscribed from Year in Review emails."
          : "You have been unsubscribed from dataroom notifications.",
      );
    } catch (error) {
      setStatus("error");
      setMessage((error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50 p-4">
      <div className="w-full max-w-md rounded-lg bg-white p-8 shadow-md">
        <h1 className="mb-6 text-center text-2xl font-bold">
          Unsubscribe from {type === "yir" ? "Year in Review" : "Dataroom "}
          Notifications
        </h1>

        {status === "error" ? (
          <div className="mb-4 text-center text-red-500">{message}</div>
        ) : status === "success" ? (
          <div className="mb-4 text-center text-green-500">{message}</div>
        ) : (
          <p className="mb-6 text-center text-gray-600">
            Click the button below to unsubscribe from notifications for this
            {type === "yir" ? " year in review" : " dataroom"}.
          </p>
        )}

        {status === "idle" && (
          <Button
            onClick={handleUnsubscribe}
            variant="destructive"
            className="w-full"
            loading={loading}
          >
            {loading ? "Unsubscribing..." : "Unsubscribe"}
          </Button>
        )}

        {status === "success" && (
          <p className="mt-4 text-center text-sm text-gray-500">
            You can close this window now.
          </p>
        )}
      </div>
    </div>
  );
}

export default function UnsubscribePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4">
          <p className="text-sm text-muted-foreground">Loading...</p>
        </div>
      }
    >
      <UnsubscribePageInner />
    </Suspense>
  );
}
