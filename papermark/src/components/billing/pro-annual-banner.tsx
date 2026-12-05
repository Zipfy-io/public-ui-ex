"use client";

import { Dispatch, SetStateAction, useState } from "react";

import Cookies from "js-cookie";
import { toast } from "sonner";

import { usePlanFlags } from "@/lib/hooks/use-plan-flags";
import { simulateAsync } from "@/mocks/simulate-async";

import X from "@/components/shared/icons/x";
import { Button } from "@/components/ui/button";

/**
 * 1:1 port of upstream `components/billing/pro-annual-banner.tsx` (pin
 * `ed19717`). The Stripe price checkout POST severs to the mock checkout
 * engine (bound in the wiring pass); the hide cookie handshake stays
 * verbatim.
 */
export default function ProAnnualBanner({
  setShowProAnnualBanner,
}: {
  setShowProAnnualBanner: Dispatch<SetStateAction<boolean | null>>;
}) {
  const { planId, isCustomer } = usePlanFlags();

  const [isLoading, setIsLoading] = useState(false);

  const handleHideBanner = () => {
    setShowProAnnualBanner(false);
    Cookies.set("hideProAnnualBanner", "pro-annual-banner", {
      expires: 7,
    });
  };

  return (
    <aside className="relative mb-2 flex w-full flex-col justify-center rounded-lg border border-gray-700 bg-background p-4 text-foreground">
      <button
        type="button"
        onClick={handleHideBanner}
        className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-accent data-[state=open]:text-muted-foreground"
      >
        <X className="h-4 w-4" />
        <span className="sr-only">Close</span>
      </button>
      <div className="flex space-x-2">
        <span className="text-sm font-bold">Papermark Pro Annual ✨</span>
      </div>
      <p className="my-4 text-sm">
        Lock in a better price and get 2 months free.
      </p>
      <div className="flex">
        <Button
          type="button"
          className="grow"
          loading={isLoading}
          onClick={() => {
            if (isCustomer && planId === "pro") {
              setIsLoading(true);
              simulateAsync({ url: "/settings?section=billing" })
                .then(() => {
                  toast.success("Pro Annual checkout started");
                })
                .catch((err: Error) => {
                  alert(err);
                  toast.error("Something went wrong");
                })
                .finally(() => {
                  setIsLoading(false);
                });
            }
          }}
        >
          {isLoading ? "Redirecting..." : "Upgrade"}
        </Button>
      </div>
    </aside>
  );
}
