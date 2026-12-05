"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CircleHelpIcon, Tag } from "lucide-react";
import { toast } from "sonner";

import { useDataroomsStore } from "@/mocks/stores/datarooms-store";
import { useSettingsStore } from "@/mocks/stores/settings-store";
import { useTagsQuery } from "@/mocks/hooks/use-mock-settings";
import { useBillingStore } from "@/mocks/stores/billing-store";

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
import type { TagColor } from "@/mocks/schemas";
import { Label } from "@/components/ui/label";
import { MultiSelect } from "@/components/ui/multi-select-v2";
import { BadgeTooltip } from "@/components/ui/tooltip";

/**
 * 1:1 port of upstream `components/datarooms/settings/dataroom-tag-section.tsx`
 * (pin `ed19717`) with the tag domain severed to the mock stores: the team
 * tag palette resolves through the settings store (`useTagsQuery`), the
 * dataroom's selected tags live in the datarooms-store `dataroomSettings`
 * slice `tagIds` column (the M2 `Dataroom` schema carries no tags relation —
 * the ZIP-3831 norm), tag creation routes through the settings store
 * `createTag`, and the free-plan 5-tag cap gates through the billing store.
 */

type TagProps = {
  id: string;
  name: string;
  color: string;
  description: string | null;
};

/** Deterministic palette pick for newly created tags (upstream default blue). */
function pickTagColor(existingCount: number): TagColor {
  const palette: TagColor[] = [
    "blue",
    "green",
    "purple",
    "pink",
    "slate",
    "yellow",
  ];
  return palette[existingCount % palette.length] ?? "blue";
}

function getTagOption(tag: TagProps) {
  return {
    value: tag.id,
    label: tag.name,
    icon: (
      <Tag
        size={20}
        className={`rounded-sm border border-gray-200 bg-${tag.color}-100 p-1 dark:text-primary-foreground`}
      />
    ),
    meta: { color: tag.color, description: tag.description },
  };
}

interface DataroomTagSectionProps {
  dataroomId: string;
  teamId: string;
  initialTags?: {
    tag: {
      id: string;
      name: string;
      color: string;
      description: string | null;
    };
  }[];
}

export default function DataroomTagSection({
  dataroomId,
  initialTags,
}: DataroomTagSectionProps) {
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const [selectedValues, setSelectedValues] = useState<string[]>(
    initialTags?.map((t) => t.tag.id) || [],
  );
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const { plan } = useBillingStore();
  const isFree = plan.plan === "free";

  const {
    tagCount,
    tags: availableTags,
    loading: loadingTags,
  } = useTagsQuery({
    sortBy: "createdAt",
    sortOrder: "desc",
  });

  const options = useMemo(
    () => availableTags.map((tag) => getTagOption(tag)),
    [availableTags],
  );

  // Check if there are unsaved changes
  const hasChanges = useMemo(() => {
    const initialTagIds = initialTags?.map((t) => t.tag.id) || [];
    if (selectedValues.length !== initialTagIds.length) return true;
    return !selectedValues.every((id) => initialTagIds.includes(id));
  }, [selectedValues, initialTags]);

  // Callback to handle value change
  const handleValueChange = (value: string[]) => {
    setSelectedValues(value);
  };

  // Save tags into the dataroom settings slice
  const handleSave = async () => {
    setIsSaving(true);

    try {
      await useDataroomsStore
        .getState()
        .updateDataroomSettings(dataroomId, { tagIds: selectedValues });
      toast.success("Successfully updated tags!");
    } catch {
      toast.error("Failed to update tags");
    } finally {
      setIsSaving(false);
    }
  };

  const createTag = async (tag: string) => {
    if (isFree && tagCount >= 5) {
      setShowUpgradeModal(true);
      toast.error("You have reached the maximum number of tags.");
      return false;
    }

    const newTag = await useSettingsStore.getState().createTag({
      name: tag,
      color: pickTagColor(tagCount),
    });
    if (!newTag) {
      toast.error("Failed to create tag");
      return false;
    }

    // Add to selected values - same pattern as link-sheet
    setSelectedValues([...selectedValues, newTag.id]);
    setIsPopoverOpen(false);
    toast.success("Successfully created tag!");
    return true;
  };

  return (
    <>
      <Card className="bg-transparent">
        <CardHeader>
          <CardTitle>Tags</CardTitle>
          <CardDescription>
            Organize your dataroom by adding tags for better categorization and
            filtering
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex justify-between">
            <div className="flex items-center gap-2">
              <Label htmlFor="dataroom-tags">Tags</Label>
              <BadgeTooltip content="Organize datarooms by tags to easily filter and find them">
                <CircleHelpIcon className="h-4 w-4 shrink-0 text-muted-foreground hover:text-foreground" />
              </BadgeTooltip>
            </div>
            <Link
              href={`/settings?section=tags`}
              className="text-xs text-muted-foreground hover:text-foreground hover:underline"
            >
              Manage
            </Link>
          </div>
          <div className="mt-2 flex gap-2">
            <MultiSelect
              loading={loadingTags}
              options={options}
              value={selectedValues}
              setIsPopoverOpen={setIsPopoverOpen}
              isPopoverOpen={isPopoverOpen}
              onValueChange={handleValueChange}
              placeholder="Select tags..."
              maxCount={3}
              searchPlaceholder="Search or add tags..."
              onCreate={(search) => createTag(search)}
              popoverClassName="sm:w-[400px]"
            />
            <Button
              onClick={handleSave}
              loading={isSaving}
              disabled={!hasChanges || isSaving}
              size="default"
            >
              Save
            </Button>
          </div>
        </CardContent>
        <CardFooter className="flex items-center justify-between rounded-b-lg border-t bg-muted px-6 py-3">
          <p className="text-sm text-muted-foreground transition-colors">
            Tags help you organize and filter datarooms across your workspace.
          </p>
        </CardFooter>
      </Card>
      {showUpgradeModal && (
        <UpgradePlanModal
          clickedPlan="pro"
          trigger="create_tag"
          open={showUpgradeModal}
          setOpen={setShowUpgradeModal}
        />
      )}
    </>
  );
}
