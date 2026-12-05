"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { useDataroomsStore } from "@/mocks/stores/datarooms-store";
import { useDatarooms } from "@/mocks/hooks/use-mock-datarooms";
import { usePlanFlags } from "@/lib/hooks/use-plan-flags";
import { useMockBilling } from "@/mocks/hooks/use-mock-billing";

import { UpgradePlanModal } from "@/components/features/upgrade-plan-modal";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/**
 * 1:1 port of upstream `components/datarooms/settings/duplicate-dataroom.tsx`
 * (pin `ed19717`): the Duplicate card. The duplicate POST severs to the
 * datarooms-store `duplicateDataroom` action (copy + document rows), the
 * `useLimits` datarooms cap reads the billing `usageLimits`, and the
 * trigger-wrapped `UpgradePlanModal` folds to the clone's controlled API.
 */
export default function DuplicateDataroom({
  dataroomId,
}: {
  dataroomId: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState<boolean>(false);
  const [planModalOpen, setPlanModalOpen] = useState<boolean>(false);
  const { usageLimits } = useMockBilling();
  const { isBusiness, isDatarooms, isDataroomsPlus, isTrial } = usePlanFlags();
  const { datarooms: dataRooms } = useDatarooms();
  const numDatarooms = dataRooms?.length ?? 0;
  const limitDatarooms = usageLimits?.datarooms ?? 1;

  const isTrialDatarooms = isTrial;
  const canCreateUnlimitedDatarooms =
    isDatarooms ||
    isDataroomsPlus ||
    (isBusiness && numDatarooms < limitDatarooms);

  const handleDuplicateDataroom = async (
    e: React.MouseEvent<HTMLButtonElement>,
  ) => {
    e.preventDefault();
    e.stopPropagation();

    setLoading(true);

    try {
      const dataroom = await useDataroomsStore
        .getState()
        .duplicateDataroom(dataroomId);
      if (dataroom) {
        toast.success("Dataroom copied successfully.");
        router.push(`/datarooms/${dataroom.id}/documents`);
      } else {
        toast.error("An error occurred while copying dataroom.");
      }
    } catch {
      toast.error("An error occurred while copying dataroom.");
    } finally {
      setLoading(false);
    }
  };

  const ButtonList = () => {
    if (
      (isBusiness && !canCreateUnlimitedDatarooms) ||
      (isTrialDatarooms &&
        dataRooms &&
        !isBusiness &&
        !isDatarooms &&
        !isDataroomsPlus)
    ) {
      return (
        <Button onClick={() => setPlanModalOpen(true)} loading={loading}>
          Upgrade to Duplicate Datarooms
        </Button>
      );
    } else {
      return (
        <Button onClick={(e) => handleDuplicateDataroom(e)} loading={loading}>
          Duplicate Dataroom
        </Button>
      );
    }
  };

  return (
    <div className="rounded-lg">
      <Card className="bg-transparent">
        <CardHeader>
          <CardTitle>Duplicate Dataroom</CardTitle>
          <CardDescription>
            Create a new data room with the same content (folders and files) as
            this data room.
          </CardDescription>
        </CardHeader>
        <CardContent></CardContent>
        <CardFooter className="flex items-center justify-end rounded-b-lg border-t px-6 py-3">
          <div className="shrink-0">{ButtonList()}</div>
        </CardFooter>
      </Card>
      {planModalOpen ? (
        <UpgradePlanModal
          clickedPlan="datarooms"
          trigger="datarooms"
          open={planModalOpen}
          setOpen={setPlanModalOpen}
        />
      ) : null}
    </div>
  );
}
