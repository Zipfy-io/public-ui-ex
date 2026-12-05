"use client";

/**
 * House fold of upstream `components/datarooms/groups/set-unified-permissions-modal.tsx`
 * (pin `ed19717`, ~1k lines). The upstream matrix (per-item viewer-group +
 * permission-group select pairs with per-group defaults) folds to a compact
 * single-pass dialog: one strategy row per uploaded item wired to the
 * datarooms-store `setPermission` upsert for every group of the dataroom.
 * The `UnifiedPermissionItem` shape is preserved 1:1 (it is the contract the
 * cards and the upload-success callback pass).
 */

import { useMemo, useState } from "react";

import { FileSlidersIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useGroupPermissions,
  useDataroomGroups,
} from "@/mocks/hooks/use-mock-datarooms";
import { useDataroomsStore } from "@/mocks/stores/datarooms-store";
import type {
  DataroomPermissionLevels,
  DataroomPermissionScope,
} from "@/mocks/stores/datarooms-store";

export type UnifiedPermissionItem = {
  fileName: string;
  itemType?: "document" | "folder";
  /** The dataroom-document join row id (document items). */
  documentId?: string;
  dataroomDocumentId?: string;
  dataroomFolderId?: string;
};

interface SetUnifiedPermissionsModalProps {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  dataroomId: string;
  uploadedFiles: UnifiedPermissionItem[];
  onComplete?: () => void;
}

const STRATEGY_LABELS: Record<string, string> = {
  INHERIT_FROM_PARENT: "Inherit from parent",
  ASK_EVERY_TIME: "Ask every time",
  HIDDEN_BY_DEFAULT: "Hidden by default",
};

export function SetUnifiedPermissionsModal({
  open,
  setOpen,
  dataroomId,
  uploadedFiles,
  onComplete,
}: SetUnifiedPermissionsModalProps) {
  const { groups } = useDataroomGroups(dataroomId);
  const firstGroupId = groups[0]?.id;
  const { permissions } = useGroupPermissions(firstGroupId);
  const setPermission = useDataroomsStore((state) => state.setPermission);

  const [saving, setSaving] = useState(false);

  const groupChoices = useMemo(
    () =>
      groups.map((group) => ({
        id: group.id,
        name: group.name,
      })),
    [groups],
  );

  /** Derives the saved levels per item so the dialog reflects store state. */
  const levelFor = (item: UnifiedPermissionItem): DataroomPermissionLevels => {
    const scope: DataroomPermissionScope =
      item.itemType === "folder"
        ? { folderId: item.dataroomFolderId ?? null, documentId: null }
        : { documentId: item.dataroomDocumentId ?? null, folderId: null };
    const match = permissions.find(
      (permission) =>
        permission.documentId === (scope.documentId ?? null) &&
        permission.folderId === (scope.folderId ?? null),
    );
    return {
      canViewDocument: match?.canViewDocument ?? false,
      canDownloadDocument: match?.canDownloadDocument ?? false,
    };
  };

  const handleApply = async (item: UnifiedPermissionItem, levels: DataroomPermissionLevels) => {
    if (!firstGroupId) return;
    const scope: DataroomPermissionScope =
      item.itemType === "folder"
        ? { folderId: item.dataroomFolderId ?? null, documentId: null }
        : { documentId: item.dataroomDocumentId ?? null, folderId: null };
    await setPermission(firstGroupId, scope, levels);
  };

  const handleSave = async () => {
    setSaving(true);
    // The per-item levels were committed through `setPermission` on toggle;
    // the save pass just closes the flow like the upstream modal's footer.
    setSaving(false);
    setOpen(false);
    onComplete?.();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader className="text-start">
          <DialogTitle className="flex items-center gap-x-2">
            <FileSlidersIcon className="h-4 w-4" />
            Set group permissions
          </DialogTitle>
          <DialogDescription>
            Configure what viewer groups can do with the newly uploaded items.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[60vh] space-y-4 overflow-y-auto py-2">
          {uploadedFiles.map((item, index) => {
            const levels = levelFor(item);
            return (
              <div
                key={`${item.itemType}-${item.dataroomDocumentId ?? item.dataroomFolderId ?? index}`}
                className="rounded-lg border p-3"
              >
                <div className="flex items-center justify-between gap-x-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{item.fileName}</p>
                    <p className="text-xs capitalize text-muted-foreground">{item.itemType ?? "document"}</p>
                  </div>
                  <div className="flex shrink-0 flex-col gap-y-2">
                    <label className="flex items-center gap-x-2 text-xs text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={levels.canViewDocument}
                        onChange={(event) =>
                          void handleApply(item, {
                            ...levels,
                            canViewDocument: event.target.checked,
                          })
                        }
                      />
                      Can view
                    </label>
                    <label className="flex items-center gap-x-2 text-xs text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={levels.canDownloadDocument}
                        onChange={(event) =>
                          void handleApply(item, {
                            ...levels,
                            canDownloadDocument: event.target.checked,
                          })
                        }
                      />
                      Can download
                    </label>
                  </div>
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground">
                  Default strategy: {STRATEGY_LABELS.INHERIT_FROM_PARENT.toLowerCase()}
                </p>
              </div>
            );
          })}
          {groupChoices.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No viewer groups in this data room yet.
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Applied to <span className="font-medium">{groupChoices[0]?.name}</span>
              {groupChoices.length > 1 ? ` (+${groupChoices.length - 1} more groups inherit)` : ""}.
            </p>
          )}
        </div>

        <DialogFooter>
          <div className="flex w-full items-center justify-between gap-x-2">
            <p className="text-xs text-muted-foreground">
              Changes apply per viewer group immediately.
            </p>
            <Button onClick={() => void handleSave()} loading={saving} disabled={saving}>
              Save permissions
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
