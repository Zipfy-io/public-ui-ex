"use client";

import Link from "next/link";

import { useEffect, useState } from "react";

import { toast } from "sonner";

import { PLANS } from "@/lib/billing-plans";
import { usePlanFlags } from "@/lib/hooks/use-plan-flags";
import type { CheckoutSessionInput } from "@/mocks/api/checkout";
import { createCheckoutSession, confirmCheckout } from "@/mocks/api/checkout";
import { useMockBilling } from "@/mocks/hooks/use-mock-billing";

import { UnlimitedPlanModal } from "@/components/billing/unlimited-plan-modal";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * 1:1 port of upstream `components/billing/add-seat-modal.tsx` (pin
 * `ed19717`). The Stripe seat checkout POST severs to the mock checkout
 * engine; `getQuantityFromPriceId` folds to the plan catalog's
 * `minQuantity`.
 */
export function AddSeatModal({
  open,
  setOpen,
  children,
}: {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  children?: React.ReactNode;
}) {
  const { planId, isOldAccount: _isOldAccount } = usePlanFlags();
  void _isOldAccount;
  const { usageLimits, plan } = useMockBilling();

  const [quantity, setQuantity] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(false);

  const planData = PLANS.find((p) => p.name === planId.replace("datarooms", "Data Rooms")) ??
    PLANS.find((p) => p.slug === planId);
  // Get the minimum quantity for the current plan (upstream
  // `getQuantityFromPriceId` folds to the catalog `minQuantity`).
  const minQuantity = planData?.minQuantity ?? 1;
  const planName = plan.plan.charAt(0).toUpperCase() + plan.plan.slice(1);

  // Set initial quantity to 1 (adding one seat)
  useEffect(() => {
    if (open) {
      setQuantity(1);
    }
  }, [open]);

  // Calculate the total number of seats after the update
  const totalSeatsAfterUpdate =
    usageLimits.users && usageLimits.users !== Infinity
      ? usageLimits.users + quantity
      : quantity;

  const handleDecrement = () => {
    if (quantity > 1) {
      setQuantity(quantity - 1);
    }
  };

  const handleIncrement = () => {
    setQuantity(quantity + 1);
  };

  const handleSubmit = async () => {
    setLoading(true);

    try {
      const session = await createCheckoutSession({
        plan: planId as CheckoutSessionInput["plan"],
      });
      await confirmCheckout(session);
      toast.success("Seat checkout started");
    } catch (error) {
      toast.error("An error occurred while processing your request.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader className="text-start">
          <DialogTitle>Add more seats</DialogTitle>
          <DialogDescription>{planName}</DialogDescription>
        </DialogHeader>
        <div className="py-6">
          <div className="flex items-center justify-center space-x-4">
            <Button
              variant="outline"
              size="icon"
              onClick={handleDecrement}
              disabled={quantity <= 1}
              className="h-10 w-10 rounded-full"
            >
              <span className="text-xl">−</span>
            </Button>

            <div className="w-24">
              <Input
                type="number"
                value={quantity}
                onChange={(e) => {
                  const value = parseInt(e.target.value);
                  if (!isNaN(value) && value >= 1) {
                    setQuantity(value);
                  }
                }}
                className="text-center text-lg"
                min={1}
              />
            </div>

            <Button
              variant="outline"
              size="icon"
              onClick={handleIncrement}
              className="h-10 w-10 rounded-full"
            >
              <span className="text-xl">+</span>
            </Button>
          </div>

          {usageLimits && (
            <p className="mt-4 text-center text-sm text-muted-foreground">
              Current limit:{" "}
              {usageLimits.users === Infinity || usageLimits.users === null
                ? "Unlimited"
                : `${usageLimits.users} ${usageLimits.users === 1 ? "user" : "users"}`}
            </p>
          )}

          <p className="mt-2 text-center text-sm">
            Adding <span className="font-semibold">{quantity}</span>{" "}
            {quantity === 1 ? "seat" : "seats"}
          </p>

          <p className="mt-2 text-center text-sm font-medium">
            Total after update: {totalSeatsAfterUpdate}{" "}
            {totalSeatsAfterUpdate === 1 ? "user" : "users"}
          </p>

          {minQuantity > 1 && (
            <p className="mt-2 text-center text-sm text-muted-foreground">
              Your {planName} plan includes {minQuantity} seats
            </p>
          )}
        </div>

        <DialogFooter className="flex flex-col gap-2 sm:flex-col sm:justify-center">
          <Button onClick={handleSubmit} className="w-full" disabled={loading}>
            {loading ? "Redirecting..." : "Proceed to checkout"}
          </Button>
          <Link
            href="/settings?section=billing"
            className="block w-full text-center text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
            onClick={() => setOpen(false)}
          >
            or upgrade to higher plan
          </Link>
          <UnlimitedPlanModal>
            <p className="cursor-pointer text-center text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground">
              Interested in unlimited seats?
            </p>
          </UnlimitedPlanModal>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
