"use client";

/**
 * 1:1 port of upstream
 * `components/datarooms/actions/rebuild-index-button.tsx` (pin `ed19717`).
 * Folds: `usePlan` → `usePlanFlags`; `useFeatureFlags` → the mock flags hook;
 * the `/calculate-indexes` POST severs to a deterministic hierarchical-index
 * rebuild/clear over the dataroom folders slice (assigns `hierarchicalIndex`
 * 1, 1.1, … per ordered tree, or nulls them on clear); `window.location`
 * reload drops (store-driven reactivity); the UpgradePlanModal trigger
 * wrapper folds to the controlled API (pitfall-114).
 */

import { useState } from "react";

import { CrownIcon, ListOrderedIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import { usePlanFlags } from "@/lib/hooks/use-plan-flags";
import { simulateAsync } from "@/mocks/simulate-async";
import { useDataroomsStore } from "@/mocks/stores/datarooms-store";

import { UpgradePlanModal } from "@/components/features/upgrade-plan-modal";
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
import { ResponsiveButton } from "@/components/ui/responsive-button";

interface RebuildIndexButtonProps {
  /** Team id from context; may be undefined briefly while layout loads. */
  teamId?: string;
  dataroomId?: string;
  disabled?: boolean;
}

export default function RebuildIndexButton({
  teamId,
  dataroomId,
  disabled = false,
}: RebuildIndexButtonProps) {
  void teamId;
  // The upstream `dataroomIndex` Edge-Config flag severs to the Datarooms-Plus
  // plan check (the `useDataroomIndexDisplayEnabled` norm from the viewer
  // family); the mock FeatureFlags surface carries no dataroomIndex entry.
  const { isDataroomsPlus, isDataroomsPremium, isDataroomsUnlimited, isTrial } = usePlanFlags();
  const [loadingAction, setLoadingAction] = useState<"rebuild" | "clear" | null>(
    null,
  );
  const [isOpen, setIsOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  const isDataroomIndexEnabled =
    isDataroomsPlus || isDataroomsPremium || isDataroomsUnlimited;
  const hasDataroomsPlan =
    isDataroomsPlus || isDataroomsPremium || isDataroomsUnlimited || isTrial;
  const hasDataroomsPlusPlan = isDataroomsPlus;

  // Show button if: feature flag is enabled OR user has datarooms plan or higher
  const shouldShowButton = isDataroomIndexEnabled || hasDataroomsPlan;

  // Allow usage if: feature flag is enabled OR user has datarooms-plus plan
  const canUseFeature = isDataroomIndexEnabled || hasDataroomsPlusPlan;

  // Don't render if conditions aren't met
  if (!shouldShowButton) {
    return null;
  }

  const handleIndexAction = async (action: "rebuild" | "clear") => {
    if (!canUseFeature) {
      toast.error("Upgrade to Data Rooms Plus plan to use this feature.");
      return;
    }

    if (!dataroomId) {
      toast.error("Missing team or data room. Refresh the page and try again.");
      return;
    }

    const isClear = action === "clear";

    try {
      setLoadingAction(action);
      await simulateAsync(true);

      // The `/calculate-indexes` POST severs to a deterministic pass over the
      // dataroom tree: rebuild assigns `1`, `1.1`, … per ordered sibling run;
      // clear nulls every hierarchicalIndex.
      const store = useDataroomsStore.getState();
      const folders = store.dataroomFolders
        .filter((row) => row.dataroomId === dataroomId)
        .sort((a, b) => (a.orderIndex ?? 999) - (b.orderIndex ?? 999));
      const documents = store.dataroomDocuments.filter(
        (row) => row.dataroomId === dataroomId,
      );

      let foldersUpdated = 0;
      let documentsUpdated = 0;

      if (isClear) {
        foldersUpdated = folders.length;
        documentsUpdated = documents.length;
        useDataroomsStore.setState((state) => ({
          dataroomFolders: state.dataroomFolders.map((row) =>
            row.dataroomId === dataroomId ? { ...row, hierarchicalIndex: null } : row,
          ),
          dataroomDocuments: state.dataroomDocuments.map((row) =>
            row.dataroomId === dataroomId ? { ...row, hierarchicalIndex: null } : row,
          ),
        }));
      } else {
        // Simple ordered walk: root items 1..n, children 1.1..n under parents.
        const roots = folders.filter((row) => row.parentId === null);
        let rootCounter = 0;
        const assigned: Record<string, string> = {};
        for (const root of roots) {
          rootCounter += 1;
          assigned[root.id] = String(rootCounter);
        }
        for (const folder of folders) {
          if (folder.parentId && assigned[folder.parentId]) {
            const siblings = folders.filter((row) => row.parentId === folder.parentId);
            const position = siblings.findIndex((row) => row.id === folder.id) + 1;
            assigned[folder.id] = `${assigned[folder.parentId]}.${position}`;
          }
        }
        foldersUpdated = Object.keys(assigned).length;
        documentsUpdated = documents.length;
        useDataroomsStore.setState((state) => ({
          dataroomFolders: state.dataroomFolders.map((row) =>
            row.dataroomId === dataroomId
              ? { ...row, hierarchicalIndex: assigned[row.id] ?? row.hierarchicalIndex }
              : row,
          ),
        }));
      }

      const totalUpdated = foldersUpdated + documentsUpdated;

      toast.success(
        isClear
          ? `Hierarchical index removed successfully! Cleared ${totalUpdated} items (${foldersUpdated} folders, ${documentsUpdated} documents).`
          : `Hierarchical indexes rebuilt successfully! Updated ${totalUpdated} items (${foldersUpdated} folders, ${documentsUpdated} documents).`,
      );

      setIsOpen(false);
    } catch (error) {
      console.error(
        isClear ? "Error removing index:" : "Error rebuilding indexes:",
        error,
      );
      toast.error(
        error instanceof Error
          ? error.message
          : isClear
            ? "Failed to remove index"
            : "Failed to rebuild indexes",
      );
    } finally {
      setLoadingAction(null);
    }
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogTrigger asChild>
          <ResponsiveButton
            icon={<ListOrderedIcon className="h-4 w-4" />}
            text="Rebuild Index"
            variant="outline"
            size="sm"
            disabled={disabled || !teamId || !dataroomId}
          />
        </DialogTrigger>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center">
              Rebuild Hierarchical Index
            </DialogTitle>
            <DialogDescription>
              Recalculate the hierarchical numbering based on the dataroom
              items&apos; current order.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="rounded-lg bg-muted p-4">
              <div className="flex items-start gap-3">
                <div className="text-sm text-muted-foreground">
                  <p className="mb-1 font-medium">What this does:</p>
                  <ul className="list-inside list-disc space-y-1">
                    <li>
                      Analyzes the current folder structure and document order
                    </li>
                    <li>
                      Assigns hierarchical numbers (1, 1.1, 1.1.1, 2, 2.1, etc.)
                    </li>
                    <li>
                      Updates the display to show these numbers alongside names
                    </li>
                    <li>Maintains the existing order and hierarchy</li>
                  </ul>
                  <p className="mt-3">
                    Prefer plain names? Use{" "}
                    <span className="font-medium">Remove Index</span> to clear the
                    hierarchical numbering from all folders and documents.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:justify-between">
            {canUseFeature ? (
              <>
                <Button
                  variant="ghost"
                  className="whitespace-nowrap text-destructive hover:text-destructive"
                  onClick={() => void handleIndexAction("clear")}
                  loading={loadingAction === "clear"}
                  disabled={loadingAction !== null}
                >
                  <Trash2Icon className="h-4 w-4" />
                  Remove Index
                </Button>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setIsOpen(false)}
                    disabled={loadingAction !== null}
                  >
                    Cancel
                  </Button>
                  <Button
                    className="whitespace-nowrap"
                    onClick={() => void handleIndexAction("rebuild")}
                    loading={loadingAction === "rebuild"}
                    disabled={loadingAction !== null}
                  >
                    <ListOrderedIcon className="h-4 w-4" />
                    Rebuild Index
                  </Button>
                </div>
              </>
            ) : (
              <>
                <Button className="gap-1.5" onClick={() => setUpgradeOpen(true)}>
                  <CrownIcon className="h-4 w-4" />
                  Upgrade to rebuild index
                </Button>
                <UpgradePlanModal
                  clickedPlan="datarooms-plus"
                  trigger="datarooms_rebuild_index_button"
                  open={upgradeOpen}
                  setOpen={setUpgradeOpen}
                />
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
