"use client";

import { useState } from "react";

import { LinkIcon, PencilIcon, UsersIcon } from "lucide-react";
import { toast } from "sonner";

import { DocumentLinksSheet } from "@/components/features/document-links-sheet";
import { VisitorStatusBadge } from "@/components/features/visitor-status-badge";
import { simulateAsync } from "@/mocks/simulate-async";
import { useDocumentsStore } from "@/mocks/stores/documents-store";
import type { VisitorAccessRecord } from "@/mocks/stores/analytics-store";
import type { DocumentLink } from "@/mocks/schemas";

const LINK_SOURCES = ["ALLOW_LIST", "INVITATION", "DENY_LIST"] as const;
const GROUP_SOURCES = ["GROUP", "VISITOR_GROUP"] as const;

const SOURCE_PREFIX: Record<string, string> = {
  ALLOW_LIST: "Allow list of",
  INVITATION: "Invited on",
  DENY_LIST: "Denied on",
};

type AccessSource = VisitorAccessRecord["accessSources"][number];

/**
 * Where a visitor's access comes from — the detail the participants table only
 * hints at on the status tooltip. Data room links open for editing in place
 * (the upstream `DataroomLinkSheet` opens through the clone's folded
 * `DocumentLinksSheet` in edit mode; the sheet's create branch is unreachable
 * because a resolved link is always passed).
 */
export function VisitorAccessCard({ access }: { access: VisitorAccessRecord }) {
  const [editing, setEditing] = useState<{
    dataroomId: string;
    link: DocumentLink;
  } | null>(null);
  // Only resolve a room's link once someone asks to edit one of them.
  const [pendingLinkId, setPendingLinkId] = useState<string | null>(null);

  const openLink = (source: AccessSource) => {
    if (!source.id || !source.dataroomId) return;
    const linkId = source.id;
    const dataroomId = source.dataroomId;
    setPendingLinkId(linkId);
    void simulateAsync(() => {
      const resolved = useDocumentsStore.getState().getLink(linkId);
      if (!resolved || resolved.dataroomId !== dataroomId) {
        toast.error("That link is no longer available.");
        return null;
      }
      return resolved;
    }).then((link) => {
      if (link) {
        setEditing({ dataroomId, link });
      }
      setPendingLinkId(null);
    });
  };

  const groups = Array.from(
    new Set(
      access.accessSources
        .filter((source) =>
          GROUP_SOURCES.includes(source.type as (typeof GROUP_SOURCES)[number]),
        )
        .map((source) => source.name),
    ),
  );

  const links = access.accessSources.filter((source) =>
    LINK_SOURCES.includes(source.type as (typeof LINK_SOURCES)[number]),
  );

  const assignments = access.accessSources.filter(
    (source) => source.type === "ASSIGNMENT",
  );

  return (
    <>
      <div className="mt-4 rounded-lg border border-gray-200 p-4 dark:border-gray-800">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Access
          </span>
          <VisitorStatusBadge
            status={access.status}
            invitedAt={access.invitedAt}
            invitationStatus={access.invitationStatus}
            accessSources={access.accessSources}
          />
          {access.agreement ? (
            <span className="text-xs text-muted-foreground">
              {access.agreement.signed ? "Signed" : "Agreed to"}{" "}
              {access.agreement.name}
            </span>
          ) : null}
        </div>

        {groups.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {groups.map((group) => (
              <span
                key={`access-group-${group}`}
                className="inline-flex items-center gap-1 rounded-full border border-gray-200 px-2 py-0.5 text-xs text-muted-foreground dark:border-gray-700"
              >
                <UsersIcon className="h-3 w-3 shrink-0" />
                {group}
              </span>
            ))}
          </div>
        )}

        {links.length > 0 && (
          <ul className="mt-3 space-y-1">
            {links.map((source) => {
              const editable = !!source.id && !!source.dataroomId;
              const busy = pendingLinkId === source.id;

              return (
                <li
                  key={`access-link-${source.type}-${source.id ?? source.name}`}
                  className="flex items-center gap-2 text-xs text-muted-foreground"
                >
                  <LinkIcon className="h-3 w-3 shrink-0" />
                  <span>
                    {SOURCE_PREFIX[source.type] ?? "Via"} {source.name}
                  </span>
                  {editable ? (
                    <button
                      type="button"
                      onClick={() => openLink(source)}
                      disabled={busy}
                      className="inline-flex items-center gap-1 rounded px-1 py-0.5 text-xs font-medium text-foreground underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50"
                    >
                      <PencilIcon className="h-3 w-3" />
                      {busy ? "Opening..." : "Edit link"}
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}

        {assignments.length > 0 && (
          <p className="mt-3 text-xs text-muted-foreground">
            Assigned in {assignments.map((source) => source.name).join(", ")}
          </p>
        )}

        {groups.length === 0 &&
          links.length === 0 &&
          assignments.length === 0 && (
            <p className="mt-3 text-xs text-muted-foreground">
              No group or allow-list grant recorded — access came from an open
              link.
            </p>
          )}
      </div>

      {editing ? (
        <DocumentLinksSheet
          isOpen
          setIsOpen={(open: boolean) => {
            if (!open) setEditing(null);
          }}
          documentId={editing.link.documentId ?? editing.dataroomId}
          link={editing.link}
        />
      ) : null}
    </>
  );
}
