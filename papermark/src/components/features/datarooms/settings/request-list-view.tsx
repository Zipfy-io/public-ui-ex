"use client";

import { CircleHelpIcon, ListChecksIcon } from "lucide-react";

import { BadgeTooltip } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";

/**
 * House placeholder for upstream `ee/features/request-lists/components/request-list-view.tsx`
 * (absent from the checkout — catalog FEAT-1031 norm): the dataroom
 * Request List tab renders the empty checklist state with the upstream page
 * chrome. The request CRUD surface (assign to visitors, completion tracking)
 * is out of mock scope.
 */

interface RequestListViewProps {
  dataroomId: string;
}

export default function RequestListView({ dataroomId }: RequestListViewProps) {
  void dataroomId;
  return (
    <div className="rounded-lg border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
      <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
          <ListChecksIcon className="h-5 w-5 text-muted-foreground" />
        </span>
        <div className="space-y-1">
          <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
            No requests yet
          </p>
          <p className="max-w-md text-sm text-muted-foreground">
            Create a due-diligence checklist of requests, assign them to
            visitors or groups, and track completion. Requests submitted by
            dataroom visitors will appear here.
          </p>
        </div>
        <BadgeTooltip
          content="Requests are tracked per visitor and roll up into the dataroom activity feed."
          className="max-w-80 text-left leading-5 text-gray-600"
        >
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <CircleHelpIcon className="h-3.5 w-3.5" />
            About request lists
          </span>
        </BadgeTooltip>
        <Button variant="outline" size="sm" disabled title="Enable the request list in settings first">
          Create first request
        </Button>
      </div>
    </div>
  );
}
