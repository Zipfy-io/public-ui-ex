"use client";

import { useEffect, useState } from "react";

import { useSearchParams } from "next/navigation";

import { CircleHelpIcon, TagIcon } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import type { TagColorProps } from "@/lib/types";
import { trackMockEvent } from "@/mocks/api/event-sink";
import { useTagsQuery } from "@/mocks/hooks/use-mock-settings";
import { useSettingsStore } from "@/mocks/stores/settings-store";

import { Pagination } from "@/components/features/pagination";
import { SearchBoxPersisted } from "@/components/features/search-box";
import { SettingsHeader } from "@/components/settings/settings-header";
import { TagsTable } from "@/components/settings/tags/tags-table";
import { AddTagsModal, type TagFormState } from "@/components/tags/add-tag-modal";
import { randomBadgeColor } from "@/components/tags/tag-badge";
import { Button } from "@/components/ui/button";
import { BadgeTooltip } from "@/components/ui/tooltip";

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(3)
    .max(50)
    .describe("The name of the tag to create."),
  description: z
    .string()
    .trim()
    .max(120)
    .nullish()
    .describe("The description of the tag to create."),
  color: z.enum(["red", "yellow", "green", "blue", "purple", "slate", "fuchsia"], {
    required_error: "Please select a color for the tag",
  }),
});

const defaultValue: TagFormState = {
  name: "",
  description: "",
  color: "red",
  loading: false,
};

/**
 * 1:1 port of upstream `pages/settings/tags.tsx` (pin `ed19717`) as the
 * `?section=tags` section body. The swr `useTags` fold resolves through the
 * settings store with client-side sort/search/pagination (the `?search=`
 * query rides the section route's search params); the tag CRUD binds to the
 * settings-store mutations.
 */
export function TagsSection() {
  const [open, setOpen] = useState(false);
  const searchParams = useSearchParams();
  const searchQuery = searchParams.get("search");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [tagForm, setTagForm] = useState<TagFormState>(defaultValue);

  const { tags: availableTags, tagCount, isValidating } = useTagsQuery({
    sortBy: "createdAt",
    sortOrder: "desc",
    page: currentPage,
    pageSize,
    search: searchQuery ?? undefined,
  });
  const createTag = useSettingsStore((s) => s.createTag);
  const updateTag = useSettingsStore((s) => s.updateTag);
  const deleteTag = useSettingsStore((s) => s.deleteTag);

  useEffect(() => {
    if (open && !tagForm.id) {
      setTagForm((prev) => ({ ...prev, color: randomBadgeColor() }));
    }
  }, [open]);

  const loadingTags = false;

  const handleDeleteTag = async (tagId: string) => {
    toast.promise(deleteTag(tagId), {
      loading: "Deleting tag...",
      success: "Tag deleted successfully!",
      error: "Failed to delete Tag. Try again.",
    });
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    event.stopPropagation();

    const validation = schema.safeParse({
      name: tagForm.name,
      description: tagForm.description,
      color: tagForm.color,
    });

    if (!validation.success) {
      return toast.error(validation.error.errors[0].message);
    }

    setTagForm((prev) => ({
      ...prev,
      loading: true,
    }));

    try {
      if (tagForm.id) {
        await updateTag(tagForm.id, {
          name: validation.data.name,
          color: validation.data.color,
          description: validation.data.description ?? null,
        });
        trackMockEvent("Tag Updated", { name: validation.data.name });
        toast.success("Tag updated successfully!");
      } else {
        await createTag({
          name: validation.data.name,
          color: validation.data.color,
          description: validation.data.description ?? null,
        });
        trackMockEvent("Tag Created", { name: validation.data.name });
        toast.success("Tag created successfully!");
      }

      setOpen(false);
    } catch (error) {
      toast.error((error as Error).message || "Failed to save tag");
      setTagForm((prev) => ({
        ...prev,
        name: "",
        loading: false,
      }));
      return;
    } finally {
      setTagForm((prev) => ({ ...prev, loading: false }));
    }
  };

  const setMenuOpen = (menuOpen: boolean) => {
    setOpen(menuOpen);
    setTagForm(defaultValue);
  };

  const hasTags = (tagCount ?? 0) > 0;
  const isSearching = !!searchQuery;

  return (
    <main className="relative mx-2 mb-10 mt-4 space-y-8 overflow-hidden px-1 sm:mx-3 md:mx-5 md:mt-5 lg:mx-7 lg:mt-8 xl:mx-10">
      <SettingsHeader />

      <div className="rounded-lg border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
        <div className="flex flex-col items-start justify-between gap-3 border-b border-gray-200 p-5 dark:border-gray-800 sm:flex-row sm:items-center sm:p-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">
                Tags
              </h2>
              <BadgeTooltip
                content="Organize and categorize your links and documents with tags."
                className="max-w-80 text-left leading-5 text-gray-600"
              >
                <CircleHelpIcon className="h-4 w-4 text-gray-400" />
              </BadgeTooltip>
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Manage and categorize your tags here.
            </p>
          </div>
          <AddTagsModal
            open={open}
            setMenuOpen={setMenuOpen}
            tagForm={tagForm}
            setTagForm={setTagForm}
            handleSubmit={handleSubmit}
            tagCount={tagCount}
          >
            <Button className="bg-gray-900 text-gray-50 hover:bg-gray-900/90">
              Create Tag
            </Button>
          </AddTagsModal>
        </div>

        <div className="border-b border-gray-200 p-5 dark:border-gray-800 sm:p-6">
          <SearchBoxPersisted loading={isValidating} inputClassName="h-10" />
        </div>

        {loadingTags ? (
          <div className="p-6">
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className="h-12 animate-pulse rounded-md bg-gray-100 dark:bg-gray-800"
                />
              ))}
            </div>
          </div>
        ) : !hasTags ? (
          <EmptyState isSearching={isSearching} />
        ) : (
          <TagsTable
            tags={availableTags}
            onEdit={(tag) => {
              setTagForm({
                color: tag.color as TagColorProps,
                name: tag.name,
                description: tag.description,
                id: tag.id,
                loading: false,
              });
              setOpen(true);
            }}
            onDelete={handleDeleteTag}
          />
        )}
      </div>

      {/* Pagination Controls */}
      {hasTags && (
        <Pagination
          currentPage={currentPage}
          pageSize={pageSize}
          totalItems={tagCount ?? 0}
          totalShownItems={availableTags.length || 0}
          totalPages={Math.ceil((tagCount ?? 0) / pageSize)}
          onPageChange={setCurrentPage}
          onPageSizeChange={(size: number) => {
            setPageSize(size);
            setCurrentPage(1);
          }}
          itemName="tags"
        />
      )}
    </main>
  );
}

function EmptyState({ isSearching }: { isSearching: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-full border border-gray-200 bg-gray-50 text-gray-500 dark:border-gray-700 dark:bg-gray-800">
        <TagIcon className="h-5 w-5" />
      </div>
      <div className="space-y-1">
        <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
          {isSearching ? "No tags found" : "No tags yet"}
        </p>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {isSearching
            ? "Try a different search term to find your tags."
            : "Create your first tag to organize your links and documents."}
        </p>
      </div>
    </div>
  );
}
