"use client";

import Link from "next/link";
import { usePathname, useParams } from "next/navigation";

import { Suspense, useMemo } from "react";

import { ExternalLinkIcon } from "lucide-react";

import { useSelfMembership } from "@/lib/hooks/use-self-membership";
import {
  useDataroomDocumentOverview,
} from "@/mocks/hooks/use-mock-dataroom-items";
import { useDocumentLinks } from "@/mocks/hooks/use-mock-documents";
import { useTeamContext } from "@/mocks/providers/team-provider";

import DocumentHeader from "@/components/features/document-header";
import { DocumentPreviewButton } from "@/components/features/document-preview-button";
import { StatsComponent } from "@/components/features/document-stats";
import DocumentVisitorsTable from "@/components/features/document-visitors-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import LoadingSpinner from "@/components/ui/loading-spinner";

/**
 * PAGE-1004 (pin `ed19717`): `/datarooms/[id]/document/[documentId]` — the
 * dataroom document detail. The route lives at the contract path under
 * `documents/` (catalog P-10); the upstream singular `/document/…` URL keeps
 * working through the sibling redirect shim. Folds: `useDataroomDocumentOverview`
 * → the datarooms/documents store overview hook; `useDocumentLinks` mutate →
 * store reactivity; `useTeam` → the mock team context; `useSelfMembership` →
 * the session-store fold; `next/dynamic` lazy blocks → direct imports (no
 * heavy severed deps remain); `ErrorPage(400)` → a module-local error
 * surface; `LinkDocumentIndicator`/`NotionAccessibilityIndicator` (dead in
 * the clone — the ZIP-3830 norm) and the `VideoAnalytics` branch (the clone
 * `DocumentType` carries no `video`) drop from the actions/array.
 */

export default function DataroomDocumentPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <DataroomDocumentContent />
    </Suspense>
  );
}

function DataroomDocumentContent() {
  const params = useParams<{ id: string; documentId: string }>();
  const pathname = usePathname();
  const routeDataroomId = useMemo(() => {
    const segments = pathname.split("/").filter(Boolean);
    const dataroomsIndex = segments.findIndex((segment) => segment === "datarooms");
    return dataroomsIndex >= 0 ? (segments[dataroomsIndex + 1] ?? "") : "";
  }, [pathname]);
  const dataroomId = routeDataroomId;
  const dataroomDocumentId = params.documentId;

  const {
    documentId,
    document: prismaDocument,
    primaryVersion,
    dataroom,
    counts,
    error,
  } = useDataroomDocumentOverview({ dataroomId, dataroomDocumentId });

  // Reuse the existing (scope-guarded) document endpoints by threading the
  // resolved underlying document id, since the route param is the dataroom id.
  useDocumentLinks(documentId);
  const teamInfo = useTeamContext();
  const teamId = teamInfo.currentTeam?.id;

  // Dataroom-scoped members only ever see the room's own visits. Full team
  // members additionally get a small count of the document's direct-link
  // visits, with a shortcut to the team-wide document page for the details.
  const { isDataroomMember } = useSelfMembership();
  const otherViewCount = counts?.otherViewCount ?? 0;

  if (error && error.status === 400) {
    return (
      <main className="relative mx-2 mb-10 mt-4 space-y-8 px-1 sm:mx-3 md:mx-5 md:mt-5 lg:mx-7 lg:mt-8 xl:mx-10">
        <div className="flex h-screen flex-col items-center justify-center gap-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            400 — Bad Request
          </h1>
          <p className="text-sm text-muted-foreground">
            This document is not part of the data room.
          </p>
          <Link
            href={`/datarooms/${dataroomId}/documents`}
            className="text-sm font-medium text-foreground underline-offset-4 hover:underline"
          >
            Back to the data room documents
          </Link>
        </div>
      </main>
    );
  }

  if (!prismaDocument || !primaryVersion || !teamId) {
    return (
      <main className="relative mx-2 mb-10 mt-4 space-y-8 px-1 sm:mx-3 md:mx-5 md:mt-5 lg:mx-7 lg:mt-8 xl:mx-10">
        <div className="flex h-screen items-center justify-center">
          <LoadingSpinner className="mr-1 h-20 w-20" />
        </div>
      </main>
    );
  }

  return (
    <main className="relative mx-2 mb-10 mt-4 space-y-8 px-1 sm:mx-3 md:mx-5 md:mt-5 lg:mx-7 lg:mt-8 xl:mx-10">
      {/* Action Header - Shows immediately */}
      <DocumentHeader
        primaryVersion={primaryVersion}
        prismaDocument={prismaDocument}
        actions={[
          // Jump to the team-wide document page. Hidden from data room
          // members (who have no access to the team-wide document surface).
          ...(!isDataroomMember
            ? [
                <Button
                  key={"open-in-documents"}
                  asChild
                  variant="outline"
                  size="default"
                  className="h-8 whitespace-nowrap text-xs lg:h-9 lg:text-sm"
                >
                  <Link href={`/documents/${prismaDocument.id}`} target="_blank">
                    <ExternalLinkIcon className="size-4" />
                    Open in All Documents
                  </Link>
                </Button>,
              ]
            : []),
          <DocumentPreviewButton
            key={"preview"}
            documentId={prismaDocument.id}
            primaryVersion={primaryVersion}
            advancedExcelEnabled={false}
            variant="outline"
            size="default"
            showTooltip
            className="h-8 whitespace-nowrap text-xs lg:h-9 lg:text-sm"
          />,
        ]}
      />

      <Suspense
        fallback={
          <div className="h-48 animate-pulse rounded-lg bg-gray-100" />
        }
      >
        <>
          {/* Document Analytics — scoped to this data room's visits. The
              upstream VideoAnalytics branch drops: the clone DocumentType
              carries no `video` (the ZIP-3830 widened-comparison norm). */}
          {(() => {
            const versionType: string = primaryVersion.type;
            return versionType !== "video" ? (
              <StatsComponent
                documentId={prismaDocument.id}
                numPages={primaryVersion.numPages ?? 1}
                dataroomId={dataroom?.id}
              />
            ) : null;
          })()}

          {/* Data room visitors — the primary list for this page */}
          <DocumentVisitorsTable
            isVideo={(() => {
              const versionType: string = primaryVersion.type;
              return versionType === "video";
            })()}
            documentId={prismaDocument.id}
            dataroomId={dataroom?.id}
            title="Data room visitors"
            emptyMessage="No data room visits yet. Try sharing this data room."
          />

          {/* A small count of direct document-link visits. Shown to full team
              members only; the "Open in documents" button above is the path
              to the full breakdown. Hidden from data room-scoped members. */}
          {!isDataroomMember && otherViewCount > 0 ? (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
              <Badge variant="outline" className="text-muted-foreground">
                {otherViewCount}
              </Badge>
              <span>
                other {otherViewCount === 1 ? "visit" : "visits"} came from
                the document&apos;s direct link.{" "}
                <Link
                  href={`/documents/${prismaDocument.id}`}
                  className="font-medium text-foreground underline-offset-4 hover:underline"
                  target="_blank"
                >
                  Open in All Documents
                </Link>{" "}
                to view {otherViewCount === 1 ? "it" : "them"}.
              </span>
            </div>
          ) : null}
        </>
      </Suspense>
    </main>
  );
}
