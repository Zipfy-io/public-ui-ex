"use client";

import { Suspense } from "react";

import { useParams, useSearchParams } from "next/navigation";
import { toast } from "sonner";

import { useDataroom, useDataroomGroup } from "@/mocks/hooks/use-mock-datarooms";
import { useDataroomsStore } from "@/mocks/stores/datarooms-store";

import DeleteGroup from "@/components/features/datarooms/groups/delete-group";
import { GroupHeader } from "@/components/features/datarooms/groups/group-header";
import { GroupNavigation } from "@/components/features/datarooms/groups/group-navigation";
import GroupMemberTable from "@/components/features/datarooms/groups/group-member-table";
import ExpandableTable from "@/components/features/datarooms/groups/group-permissions";
import DataroomLinksTable from "@/components/features/dataroom-links-table";
import DataroomVisitorsTable from "@/components/features/dataroom-visitors-table";
import { Form } from "@/components/ui/form";

/**
 * [PAGE-1012] /datarooms/[id]/groups/[groupId] — group detail (upstream
 * `pages/datarooms/[id]/groups/[groupId]/index.tsx`, pin `ed19717`). The
 * upstream members/links/permissions/group-analytics sibling routes fold
 * onto this route's `?tab=` query param (the PAGE-1001/PAGE-1101
 * single-route norm, pitfall-139; unknown tabs → the general fallback),
 * sharing the `(dash)` group (pitfall-28). Composition stays verbatim:
 * GroupHeader, the 180/250px GroupNavigation sidebar, and the general
 * panel's Group Name Form (the rename PATCH severs to the store
 * `updateGroup` action; the upstream `mutate` ladder drops for the
 * reactive slice). The members/links/permissions/analytics panels land
 * with their PAGE-1013..1016 commits.
 */
export default function DataroomGroupDetailPage() {
  return (
    <Suspense fallback={<GroupDetailLoading />}>
      <GroupDetailContent />
    </Suspense>
  );
}

function GroupDetailLoading() {
  return (
    <div className="relative mx-2 mb-10 mt-4 space-y-8 overflow-hidden px-1 sm:mx-3 md:mx-5 md:mt-5 lg:mx-7 lg:mt-8 xl:mx-10">
      <GroupHeader dataroomId="" groupName="Loading..." />
    </div>
  );
}

function GroupDetailContent() {
  const params = useParams<{ id: string; groupId: string }>();
  const dataroomId = params.id;
  const groupId = params.groupId;
  const searchParams = useSearchParams();
  const tab = searchParams.get("tab") ?? "general";

  const { dataroom, loading: dataroomLoading } = useDataroom(dataroomId);
  const { viewerGroup, loading } = useDataroomGroup(dataroomId, groupId);
  const updateGroup = useDataroomsStore((state) => state.updateGroup);

  if (dataroomLoading || loading || !dataroom || !viewerGroup) {
    return (
      <div className="relative mx-2 mb-10 mt-4 space-y-8 overflow-hidden px-1 sm:mx-3 md:mx-5 md:mt-5 lg:mx-7 lg:mt-8 xl:mx-10">
        <GroupHeader dataroomId={dataroomId} groupName="Loading..." />
        <div className="mx-auto grid w-full items-start gap-6 md:grid-cols-[180px_1fr] lg:grid-cols-[250px_1fr]">
          <div className="grid space-y-1 text-sm">
            <div className="rounded-md p-2 text-primary opacity-60">General</div>
            <div className="rounded-md p-2 text-primary opacity-60">Members</div>
          </div>
          <div className="grid gap-6">
            <p className="text-sm text-muted-foreground">Loading...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative mx-2 mb-10 mt-4 space-y-8 overflow-hidden px-1 sm:mx-3 md:mx-5 md:mt-5 lg:mx-7 lg:mt-8 xl:mx-10">
      <GroupHeader dataroomId={dataroom.id} groupName={viewerGroup.name} />
      <div className="mx-auto grid w-full items-start gap-6 md:grid-cols-[180px_1fr] lg:grid-cols-[250px_1fr]">
        <GroupNavigation
          dataroomId={dataroom.id}
          viewerGroupId={viewerGroup.id}
        />
        <div className="grid gap-6">
          {tab === "general" && (
            <>
              <Form
                title="Group Name"
                description="This is the name of your data room group on Papermark."
                inputAttrs={{
                  name: "name",
                  placeholder: "e.g. Management Team",
                  maxLength: 32,
                }}
                defaultValue={viewerGroup?.name ?? ""}
                helpText="Max 32 characters"
                handleSubmit={async (updateData) => {
                  const { name } = updateData as { name?: string };
                  if (!name || name.trim().length === 0) {
                    toast.error("Please provide a group name.");
                    return;
                  }
                  const updated = await updateGroup(viewerGroup.id, {
                    name: name.trim(),
                  });
                  if (!updated) {
                    toast.error("Failed to update group name.");
                    return;
                  }
                  toast.success("Successfully updated group name!");
                }}
              />
              <DeleteGroup
                dataroomId={dataroom.id}
                groupId={viewerGroup.id}
                groupName={viewerGroup.name.trim()}
              />
            </>
          )}

          {tab === "members" && (
            <GroupMemberTable
              dataroomId={dataroom.id}
              groupId={viewerGroup.id}
            />
          )}

          {tab === "permissions" && (
            <ExpandableTable
              dataroomId={dataroom.id}
              permissions={viewerGroup.accessControls}
              groupId={viewerGroup.id}
            />
          )}

          {tab === "links" && (
            <DataroomLinksTable
              dataroomId={dataroom.id}
              groupId={viewerGroup.id}
            />
          )}

          {tab === "group-analytics" && (
            <DataroomVisitorsTable
              dataroomId={dataroom.id}
              groupId={viewerGroup.id}
              name={viewerGroup.name}
            />
          )}
        </div>
      </div>
    </div>
  );
}
