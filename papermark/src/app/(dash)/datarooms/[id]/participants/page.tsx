"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { CircleHelpIcon, SendIcon } from "lucide-react";

import { BadgeTooltip, ButtonTooltip } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { VisitorStatusFilter } from "@/components/features/visitor-status-filter";
import { SearchBoxPersisted } from "@/components/features/search-box";
import DataroomTeamMembers from "@/components/features/datarooms/settings/dataroom-team-members";
import { DataroomParticipantsTable } from "@/components/features/datarooms/dataroom-participants-table";
import { InviteViewersModal } from "@/components/features/datarooms/invite-viewers-modal";
import { useDataroom } from "@/mocks/hooks/use-mock-datarooms";
import { useDataroomParticipants } from "@/mocks/hooks/use-mock-analytics";
import { usePlanFlags } from "@/lib/hooks/use-plan-flags";

/**
 * [PAGE-1017] /datarooms/[id]/participants — participant management
 * (upstream `pages/datarooms/[id]/participants/index.tsx`, pin `ed19717`).
 * Two-tab surface: the participants directory (DataroomParticipantsTable +
 * VisitorStatusFilter + search + the email-invite entry point) and the team
 * members tab (DataroomTeamMembers). Shares the `(dash)` route group per the
 * datarooms family norm (pitfall-28); the tab state folds onto `?tab=` (the
 * P-10 consolidation norm).
 */
export default function DataroomParticipantsPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <DataroomParticipantsContent />
    </Suspense>
  );
}

function DataroomParticipantsContent() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const { dataroom } = useDataroom(params.id);
  // Email invitations stay a Data Rooms Plus (and higher) capability for now.
  const { isDataroomsPlus } = usePlanFlags();

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortBy, setSortBy] = useState("lastViewed");
  const [sortOrder, setSortOrder] = useState("desc");
  const [activeTab, setActiveTab] = useState(
    searchParams.get("tab") || "participants",
  );
  const [status, setStatus] = useState("all");
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);

  const search = searchParams.get("search") ?? undefined;
  const {
    visitors,
    anonymous,
    pagination,
    sorting,
    isValidating,
    isFiltered,
    mutate: mutateParticipants,
  } = useDataroomParticipants({
    dataroomId: dataroom?.id ?? "",
    currentPage,
    pageSize,
    sortBy,
    sortOrder,
    status,
    searchQuery: search,
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [search, status]);

  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab) {
      setActiveTab(tab);
    }
  }, [searchParams]);

  const handleTabChange = (value: string) => {
    setActiveTab(value);
    const query = new URLSearchParams(searchParams.toString());
    query.set("tab", value);
    router.replace(`?${query.toString()}`, { scroll: false });
  };

  const handleSortChange = (newSortBy: string, newSortOrder: string) => {
    setSortBy(newSortBy);
    setSortOrder(newSortOrder);
    setCurrentPage(1);
  };

  if (!dataroom) {
    return <div>Loading...</div>;
  }

  return (
    <div className="relative mx-2 mb-10 mt-4 space-y-8 overflow-hidden px-1 sm:mx-3 md:mx-5 md:mt-5 lg:mx-7 lg:mt-8 xl:mx-10">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Participants
        </h1>
        <p className="flex flex-row items-center gap-2 text-sm text-muted-foreground">
          Everyone who visited this data room, was invited, or is on one of
          its link allow lists.
          <BadgeTooltip
            linkText="Learn more"
            content="Track who has accessed your data room."
            key="participants"
            link="https://www.papermark.com/help/article/viewer-analytics"
          >
            <CircleHelpIcon className="h-4 w-4 shrink-0 text-muted-foreground hover:text-foreground" />
          </BadgeTooltip>
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList>
            <TabsTrigger value="participants">Participants</TabsTrigger>
            <TabsTrigger value="team">Team Members</TabsTrigger>
          </TabsList>

          {activeTab === "participants" ? (
            <div className="flex items-center gap-x-2">
              <VisitorStatusFilter value={status} onChange={setStatus} />
              <div className="relative w-full sm:max-w-xs">
                <SearchBoxPersisted
                  loading={isValidating}
                  placeholder="Search participants..."
                  inputClassName="h-10"
                />
              </div>
              {isDataroomsPlus ? (
                <ButtonTooltip content="Invite via email">
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-10 w-10 shrink-0"
                    onClick={() => setIsInviteModalOpen(true)}
                  >
                    <SendIcon className="h-4 w-4" />
                    <span className="sr-only">Invite via email</span>
                  </Button>
                </ButtonTooltip>
              ) : null}
            </div>
          ) : null}
        </div>

        <TabsContent value="participants">
          <div className="relative">
            <DataroomParticipantsTable
              visitors={visitors}
              anonymous={anonymous}
              pagination={pagination}
              sorting={sorting ?? { sortBy, sortOrder }}
              isFiltered={isFiltered}
              onPageChange={setCurrentPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setCurrentPage(1);
              }}
              onSortChange={handleSortChange}
            />
          </div>
        </TabsContent>

        <TabsContent value="team">
          <DataroomTeamMembers
            dataroomId={dataroom.id}
            dataroomName={dataroom.name}
          />
        </TabsContent>
      </Tabs>

      {isDataroomsPlus ? (
        <InviteViewersModal
          open={isInviteModalOpen}
          setOpen={setIsInviteModalOpen}
          dataroomId={dataroom.id}
          dataroomName={dataroom.name}
          canSend
          onSuccess={() => mutateParticipants()}
        />
      ) : null}
    </div>
  );
}
