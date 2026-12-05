"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { CircleHelpIcon, FileSpreadsheetIcon, MoreHorizontalIcon, PlusIcon, SendIcon } from "lucide-react";

import { BadgeTooltip } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TabMenu } from "@/components/features/tab-menu";
import StatsCard from "@/components/features/datarooms/stats-card";
import DataroomLinksTable from "@/components/features/dataroom-links-table";
import { DataroomLinkSheet } from "@/components/features/dataroom-link-sheet";
import DataroomVisitorsTable from "@/components/features/dataroom-visitors-table";
import DataroomAnalyticsTab from "@/components/features/dataroom-analytics-tab";
import RequestListView from "@/components/features/datarooms/settings/request-list-view";
import { ConversationOverview } from "@/components/features/conversations/conversation-overview";
import { useDataroom } from "@/mocks/hooks/use-mock-datarooms";
import type { DocumentLink } from "@/mocks/schemas";

/**
 * [PAGE-1001] /datarooms/[id] — the dataroom detail surface (upstream
 * `pages/datarooms/[id]/index.tsx` overview + the catalog P-10 tab
 * fold-ins: analytics [PAGE-1005], audit-log [PAGE-1006], conversations +
 * FAQs + detail [PAGE-1008..1010], access links [PAGE-1018], request list
 * [PAGE-1019]). The upstream per-route tab URLs fold onto `?tab=` (the
 * PAGE-1101 `/settings?section=` single-route norm, pitfall-136); the
 * overview keeps the upstream composition verbatim (StatsCard +
 * LinksTable(targetType DATAROOM) + DataroomVisitorsTable). Shares the
 * `(dash)` route group per the datarooms family norm (pitfall-28).
 */
export default function DataroomDetailPage() {
  return (
    <Suspense fallback={<DataroomLoading />}>
      <DataroomDetailContent />
    </Suspense>
  );
}

function DataroomLoading() {
  return (
    <div className="relative mx-2 mb-10 mt-4 space-y-8 overflow-hidden px-1 sm:mx-3 md:mx-5 md:mt-5 lg:mx-7 lg:mt-8 xl:mx-10">
      <div className="space-y-1">
        <h3 className="text-2xl font-semibold tracking-tight text-foreground">
          Loading...
        </h3>
      </div>
    </div>
  );
}

function DataroomDetailContent() {
  const params = useParams<{ id: string }>();
  const dataroomId = params.id;
  const searchParams = useSearchParams();
  const tab = searchParams.get("tab") ?? "overview";
  const conversationId = searchParams.get("conversationId") ?? undefined;

  const { dataroom, loading } = useDataroom(dataroomId);

  const [isLinkSheetOpen, setIsLinkSheetOpen] = useState(false);
  const [editingLink, setEditingLink] = useState<DocumentLink | null>(null);

  const tabNav = useMemo(
    () => [
      { label: "Overview", href: `/datarooms/${dataroomId}?tab=overview`, value: "overview", currentValue: tab },
      { label: "Analytics", href: `/datarooms/${dataroomId}?tab=analytics`, value: "analytics", currentValue: tab },
      { label: "Audit Log", href: `/datarooms/${dataroomId}?tab=audit-log`, value: "audit-log", currentValue: tab },
      { label: "Conversations", href: `/datarooms/${dataroomId}?tab=conversations`, value: "conversations", currentValue: tab },
      { label: "Access links", href: `/datarooms/${dataroomId}?tab=permissions`, value: "permissions", currentValue: tab },
      { label: "Request List", href: `/datarooms/${dataroomId}?tab=tasks`, value: "tasks", currentValue: tab },
      { label: "Settings", href: `/datarooms/${dataroomId}/settings`, value: "settings", currentValue: tab },
    ],
    [dataroomId, tab],
  );

  if (loading && !dataroom) {
    return <DataroomLoading />;
  }

  if (!dataroom) {
    return (
      <div className="relative mx-2 mb-10 mt-4 space-y-8 overflow-hidden px-1 sm:mx-3 md:mx-5 md:mt-5 lg:mx-7 lg:mt-8 xl:mx-10">
        <div className="space-y-1">
          <h3 className="text-2xl font-semibold tracking-tight text-foreground">
            Data room not found
          </h3>
          <p className="text-sm text-muted-foreground">
            This data room does not exist or has been deleted.{" "}
            <Link href="/datarooms" className="underline underline-offset-2">
              Back to data rooms
            </Link>
          </p>
        </div>
      </div>
    );
  }

  const openEditLink = (link: DocumentLink) => {
    setEditingLink(link);
    setIsLinkSheetOpen(true);
  };
  const openCreateLink = () => {
    setEditingLink(null);
    setIsLinkSheetOpen(true);
  };

  return (
    <div className="relative mx-2 mb-10 mt-4 space-y-8 overflow-hidden px-1 sm:mx-3 md:mx-5 md:mt-5 lg:mx-7 lg:mt-8 xl:mx-10">
      <div className="space-y-1">
        <h3 className="text-2xl font-semibold tracking-tight text-foreground">
          {tab === "overview"
            ? "Overview"
            : tab === "analytics"
              ? "Analytics"
              : tab === "audit-log"
                ? "Audit Log"
                : tab === "conversations"
                  ? "Conversations"
                  : tab === "permissions"
                    ? "Access links"
                    : tab === "tasks"
                      ? "Request List"
                      : "Overview"}
        </h3>
        {tab === "audit-log" && (
          <p className="flex flex-row items-center gap-2 text-sm text-muted-foreground">
            View all data room activity.
            <BadgeTooltip
              linkText="Learn more"
              content="Track all document access and activity."
              key="audit-log"
              link="https://www.papermark.com/help/article/audit-logs"
            >
              <CircleHelpIcon className="h-4 w-4 shrink-0 text-muted-foreground hover:text-foreground" />
            </BadgeTooltip>
          </p>
        )}
      </div>

      <TabMenu navigation={tabNav} />

      {tab === "overview" && (
        <div className="space-y-4">
          <StatsCard dataroomId={dataroomId} />
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-medium">Dataroom links</h4>
            <Button size="sm" onClick={openCreateLink} className="gap-1.5">
              <PlusIcon className="h-4 w-4" />
              Create link
            </Button>
          </div>
          <DataroomLinksTable
            dataroomId={dataroomId}
            onEditLink={openEditLink}
          />
          <DataroomVisitorsTable dataroomId={dataroomId} />
        </div>
      )}

      {tab === "analytics" && <DataroomAnalyticsTab dataroomId={dataroomId} />}

      {tab === "audit-log" && <DataroomVisitorsTable dataroomId={dataroomId} />}

      {tab === "conversations" && (
        <ConversationOverview
          dataroomId={dataroomId}
          initialConversationId={conversationId}
        />
      )}

      {tab === "permissions" && (
        <div className="space-y-6">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <p className="flex flex-row items-center gap-2 text-sm text-muted-foreground">
                Share your data room with access controls.
                <BadgeTooltip
                  linkText="Learn more"
                  content="Configure access controls for data room links."
                  key="links"
                  link="https://www.papermark.com/help/category/links"
                >
                  <CircleHelpIcon className="h-4 w-4 shrink-0 text-muted-foreground hover:text-foreground" />
                </BadgeTooltip>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" className="gap-1.5">
                <SendIcon className="h-4 w-4" />
                Invite via email
              </Button>
              <Button onClick={openCreateLink} className="gap-1.5">
                <PlusIcon className="h-4 w-4" />
                Create link
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="More link actions"
                  >
                    <MoreHorizontalIcon className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem>
                    <FileSpreadsheetIcon className="mr-2 h-4 w-4" />
                    Bulk import from CSV
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
          <DataroomLinksTable
            dataroomId={dataroomId}
            onEditLink={openEditLink}
          />
        </div>
      )}

      {tab === "tasks" && <RequestListView dataroomId={dataroomId} />}

      <DataroomLinkSheet
        isOpen={isLinkSheetOpen}
        setIsOpen={setIsLinkSheetOpen}
        dataroomId={dataroomId}
        link={editingLink}
      />
    </div>
  );
}
