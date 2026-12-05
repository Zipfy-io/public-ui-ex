"use client";

import { useParams } from "next/navigation";

import { Suspense, useMemo, useState } from "react";

import DocumentHeader from "@/components/features/document-header";
import DocumentLinksTable from "@/components/features/document-links-table";
import { DocumentLinksSheet } from "@/components/features/document-links-sheet";
import DocumentStatsPlaceholder from "@/components/features/document-stats-placeholder";
import { DocumentPreviewButton } from "@/components/features/document-preview-button";
import DocumentVisitorsTable from "@/components/features/document-visitors-table";
import { ExportVisitsModal } from "@/components/features/export-visits-modal";
import { StatsComponent } from "@/components/features/document-stats";
import { UpgradePlanModal } from "@/components/features/upgrade-plan-modal";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { Button } from "@/components/ui/button";
import { useDocument, useDocumentLinks } from "@/mocks/hooks/use-mock-documents";
import { useUsageLimits } from "@/mocks/hooks/use-mock-billing";
import type { DocumentLink } from "@/mocks/schemas";

/**
 * PAGE-0701 (pin `ed19717`): upstream `pages/documents/[id]/index.tsx`
 * folded into the App Router. Loading + missing-document states render the
 * upstream spinner surface; the composition mounts DocumentHeader (preview,
 * export-visits and Create Link actions with the usage-limit upgrade gate),
 * the stats surface (placeholder on empty, live kernel stats otherwise), the
 * links table + link settings sheet, and the document-scoped visitors table.
 */

export default function DocumentPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center">
          <LoadingSpinner className="mr-1 h-20 w-20" />
        </div>
      }
    >
      <DocumentDetailContent />
    </Suspense>
  );
}

function DocumentDetailContent() {
  // App Router dynamic segment: /documents/[id]
  const params = useParams<{ id: string }>();
  const documentId = params.id;

  const { document, primaryVersion, loading } = useDocument(documentId);
  const { links } = useDocumentLinks(documentId);
  const { usageLimits } = useUsageLimits();

  const [isLinkSheetOpen, setIsLinkSheetOpen] = useState<boolean>(false);
  const [editingLink, setEditingLink] = useState<DocumentLink | null>(null);
  const [isExportOpen, setIsExportOpen] = useState<boolean>(false);
  const [isUpgradeOpen, setIsUpgradeOpen] = useState<boolean>(false);

  const teamId = useMemo(
    () => document?.teamId ?? null,
    [document],
  );

  // The clone's DocumentType space has no "video" member yet; the comparison
  // stays for parity with the upstream composition (string-widened).
  const documentType: string = primaryVersion?.type ?? "pdf";

  const isEmpty = links.length === 0 && (document?._count.views ?? 0) === 0;
  const canAddLinks =
    usageLimits.links === null || links.length < usageLimits.links;

  if (loading) {
    return (
      <main className="relative mx-2 mb-10 mt-4 space-y-8 px-1 sm:mx-3 md:mx-5 md:mt-5 lg:mx-7 lg:mt-8 xl:mx-10">
        <div className="flex h-screen items-center justify-center">
          <LoadingSpinner className="mr-1 h-20 w-20" />
        </div>
      </main>
    );
  }

  if (!document || !primaryVersion || !teamId) {
    return (
      <main className="relative mx-2 mb-10 mt-4 space-y-8 px-1 sm:mx-3 md:mx-5 md:mt-5 lg:mx-7 lg:mt-8 xl:mx-10">
        <div className="flex h-screen items-center justify-center">
          <LoadingSpinner className="mr-1 h-20 w-20" />
        </div>
      </main>
    );
  }

  const openLinkSheet = () => {
    setEditingLink(null);
    setIsLinkSheetOpen(true);
  };

  return (
    <main className="relative mx-2 mb-10 mt-4 space-y-8 px-1 sm:mx-3 md:mx-5 md:mt-5 lg:mx-7 lg:mt-8 xl:mx-10">
      {/* Action Header - Shows immediately */}
      <DocumentHeader
        primaryVersion={primaryVersion}
        prismaDocument={document}
        actions={[
          <DocumentPreviewButton
            key={"preview"}
            documentId={document.id}
            primaryVersion={primaryVersion}
            variant="outline"
            size="default"
            showTooltip
            className="h-8 whitespace-nowrap text-xs lg:h-9 lg:text-sm"
          />,
          <Button
            key={"export-visits"}
            variant="outline"
            size="sm"
            className="h-8 whitespace-nowrap text-xs lg:h-9 lg:text-sm"
            onClick={() => setIsExportOpen(true)}
          >
            Export Visits
          </Button>,
          canAddLinks ? (
            <Button
              key={"create-link"}
              className="flex h-8 whitespace-nowrap text-xs lg:h-9 lg:text-sm"
              onClick={openLinkSheet}
            >
              Create Link
            </Button>
          ) : (
            <Button
              key={"upgrade-create-link"}
              className="flex h-8 whitespace-nowrap text-xs lg:h-9 lg:text-sm"
              onClick={() => setIsUpgradeOpen(true)}
            >
              Upgrade to Create Link
            </Button>
          ),
        ]}
      />

      {/* Progressive Loading: Always show components, but optimize for empty states */}
      <Suspense
        fallback={
          <div className="h-48 animate-pulse rounded-lg bg-gray-100" />
        }
      >
        <>
          {/* Document Analytics - Always show, lazy loaded if not empty */}
          {isEmpty ? (
            <DocumentStatsPlaceholder
              numPages={primaryVersion.numPages || 1}
              onCreateLink={openLinkSheet}
            />
          ) : (
            <StatsComponent
              documentId={document.id}
              numPages={primaryVersion.numPages ?? 1}
            />
          )}

          {/* Links - Always show */}
          <DocumentLinksTable
            documentId={document.id}
            onEditLink={(link) => {
              setEditingLink(link);
              setIsLinkSheetOpen(true);
            }}
          />

          {/* Visitors - Always show */}
          <DocumentVisitorsTable
            documentId={document.id}
            isVideo={documentType === "video"}
          />
        </>
      </Suspense>

      <DocumentLinksSheet
        isOpen={isLinkSheetOpen}
        setIsOpen={setIsLinkSheetOpen}
        documentId={document.id}
        link={editingLink}
      />

      <ExportVisitsModal
        document={document}
        teamId={teamId}
        onClose={() => setIsExportOpen(false)}
      />

      <UpgradePlanModal
        open={isUpgradeOpen}
        setOpen={setIsUpgradeOpen}
        clickedPlan="pro"
        trigger="limit_add_link"
      />
    </main>
  );
}
