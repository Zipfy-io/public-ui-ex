"use client";

import { usePathname, useSearchParams } from "next/navigation";

import { Suspense, useMemo, useState } from "react";

import { ArrowUpDownIcon, CircleHelpIcon } from "lucide-react";

import { useTeamContext } from "@/mocks/providers/team-provider";
import {
  useDataroomItems,
  useDataroomSearch,
} from "@/mocks/hooks/use-mock-dataroom-items";
import { useDataroom } from "@/mocks/hooks/use-mock-datarooms";

import DownloadDataroomButton from "@/components/features/datarooms/actions/download-dataroom";
import GenerateIndexButton from "@/components/features/datarooms/actions/generate-index-button";
import RebuildIndexButton from "@/components/features/datarooms/actions/rebuild-index-button";
import { DataroomItemsList } from "@/components/features/datarooms/dataroom-items-list";
import { DataroomSearchResults } from "@/components/features/datarooms/dataroom-search-results";
import { SidebarFolderTree } from "@/components/features/datarooms/folders";
import { DataroomSortableList } from "@/components/features/datarooms/sortable/sortable-list";
import { AddDocumentDropdown } from "@/components/features/documents/add-document-dropdown";
import { LoadingDocuments } from "@/components/features/documents/loading-document";
import { SearchBoxPersisted } from "@/components/features/search-box";
import { ResponsiveButton } from "@/components/ui/responsive-button";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { BadgeTooltip } from "@/components/ui/tooltip";

/**
 * PAGE-1002 (pin `ed19717`): `/datarooms/[id]/documents` — the dataroom
 * items list. Folds: the `/datarooms/[id]` App Router param + `?search=`
 * query read through `useSearchParams`/`usePathname`; `AppLayout` folds to
 * the (dash) shell mount (SHELL-002 owns the chrome); the toolbar, sidebar
 * tree, search branch and reorder state machine are verbatim.
 */

export default function DocumentsPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <DocumentsContent />
    </Suspense>
  );
}

function DocumentsContent() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const dataroomId = useMemo(() => {
    const segments = pathname.split("/").filter(Boolean);
    const dataroomsIndex = segments.findIndex((segment) => segment === "datarooms");
    return dataroomsIndex >= 0 ? (segments[dataroomsIndex + 1] ?? "") : "";
  }, [pathname]);

  const searchQuery = searchParams.get("search") ?? "";

  const teamInfo = useTeamContext();
  const { dataroom } = useDataroom(dataroomId);
  const { items, folderCount, documentCount, isLoading } = useDataroomItems({
    root: true,
    dataroomId,
  });
  const {
    documents: searchDocuments,
    folders: searchFolders,
    isLoading: isSearching,
    error: searchError,
  } = useDataroomSearch({ query: searchQuery, dataroomId });

  const [isReordering, setIsReordering] = useState<boolean>(false);
  const isSearchActive = searchQuery.trim().length > 0;

  return (
    <div className="relative mx-2 mb-10 mt-4 space-y-4 overflow-hidden px-1 sm:mx-3 md:mx-5 md:mt-5 lg:mx-7 lg:mt-8 xl:mx-10">
      <div className="space-y-1">
        <h3 className="text-2xl font-semibold tracking-tight text-foreground">
          Documents
        </h3>
        <p className="flex flex-row items-center gap-2 text-sm text-muted-foreground">
          Manage files and folders in your data room.
          <BadgeTooltip
            linkText="Learn more"
            content="Learn how to add and organize documents."
            key="documents"
            link="https://www.papermark.com/help/article/create-data-room"
          >
            <CircleHelpIcon className="h-4 w-4 shrink-0 text-muted-foreground hover:text-foreground" />
          </BadgeTooltip>
        </p>
      </div>

      <div className="min-w-0 max-md:-mx-1 max-md:px-1">
        <div
          className="max-md:overflow-x-auto max-md:pb-1 max-md:[-webkit-overflow-scrolling:touch] max-md:[scrollbar-width:thin] md:overflow-visible md:pb-0"
          role="toolbar"
          aria-label="Data room documents actions"
        >
          <div className="flex w-max items-center gap-x-2 md:w-full md:justify-between">
            <div className="flex shrink-0 items-center gap-x-2">
              <GenerateIndexButton
                teamId={teamInfo.currentTeam?.id ?? ""}
                dataroomId={dataroom?.id ?? ""}
                disabled={dataroom?.frozenAt != null}
              />
              <RebuildIndexButton
                teamId={teamInfo.currentTeam?.id}
                dataroomId={dataroom?.id}
                disabled={dataroom?.frozenAt != null}
              />
              <DownloadDataroomButton
                teamId={teamInfo.currentTeam?.id ?? ""}
                dataroomId={dataroom?.id ?? ""}
                dataroomName={dataroom?.name}
              />
            </div>
            <div className="flex shrink-0 items-center gap-x-2">
              {dataroom?.frozenAt == null ? (
                <AddDocumentDropdown isDataroom={true} dataroomId={dataroom?.id} size="sm" />
              ) : null}
              <div id="dataroom-reordering-action" className="shrink-0">
                {!isReordering && dataroom?.frozenAt == null ? (
                  <ResponsiveButton
                    icon={<ArrowUpDownIcon className="h-4 w-4" />}
                    text="Reorder"
                    size="sm"
                    variant="outline"
                    onClick={() => setIsReordering(!isReordering)}
                  />
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid h-full gap-4 pb-2 md:grid-cols-4">
        <div className="hidden h-full min-h-0 truncate md:col-span-1 md:block">
          <ScrollArea showScrollbar>
            {dataroom?.id ? <SidebarFolderTree dataroomId={dataroom.id} /> : null}
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
        </div>
        <div className="min-w-0 space-y-4 md:col-span-3">
          <SearchBoxPersisted
            inputClassName="h-9"
            placeholder="Search documents and folders..."
          />

          {isSearchActive ? (
            <>
              {isSearching || !dataroom?.id ? (
                <LoadingDocuments count={3} />
              ) : searchError ? (
                <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12">
                  <p className="text-sm text-muted-foreground">
                    Something went wrong while searching. Please try again.
                  </p>
                </div>
              ) : (
                <DataroomSearchResults
                  documents={searchDocuments}
                  folders={searchFolders}
                  teamInfo={teamInfo}
                  dataroomId={dataroom.id}
                  searchQuery={searchQuery}
                />
              )}
            </>
          ) : (
            <>
              <section id="documents-header-count" className="min-h-8" />

              {isLoading || !dataroom?.id ? (
                <LoadingDocuments count={3} />
              ) : isReordering ? (
                <DataroomSortableList
                  mixedItems={items}
                  teamInfo={teamInfo}
                  dataroomId={dataroom.id}
                  setIsReordering={setIsReordering}
                />
              ) : (
                <DataroomItemsList
                  mixedItems={items}
                  teamInfo={teamInfo}
                  dataroomId={dataroom.id}
                  folderCount={folderCount}
                  documentCount={documentCount}
                />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
