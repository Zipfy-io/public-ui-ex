"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";

import { Suspense, useEffect, useState } from "react";

import { ContactsDocumentsTable } from "@/components/features/contacts-documents-table";
import { VisitorAccessCard } from "@/components/features/visitor-access-card";
import { VisitorAvatar } from "@/components/features/visitor-avatar";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { useViewerDetail } from "@/mocks/hooks/use-mock-analytics";
import { usePlan } from "@/mocks/hooks/use-mock-billing";

/**
 * PAGE-1502 (pin `ed19717`): upstream `pages/visitors/[id]/index.tsx` — the
 * visitor profile detail, folded into the App Router under the `(dash)` group
 * alongside the `/visitors` index (PAGE-1501). The upstream `AppLayout` folds
 * away (the clone's standalone pages own their own chrome); `useViewer` severs
 * to the analytics-store visitor-detail kernel (`useViewerDetail` — the
 * `withDuration` companion fetch keeps its own ~300ms window so the table's
 * Time Spent skeletons fire), and the free-plan guard redirects to
 * `/documents` verbatim. Upstream `next/error` 404s fold to the module-local
 * not-found surface (unknown visitor ids resolve empty in the mock).
 */

export default function VisitorDetailPage() {
  return (
    <Suspense
      fallback={
        <main className="p-4 pb-0 sm:m-4 sm:py-4">
          <div className="h-48 animate-pulse rounded-lg bg-gray-100" />
        </main>
      }
    >
      <VisitorDetailContent />
    </Suspense>
  );
}

function VisitorDetailContent() {
  const router = useRouter();
  // App Router dynamic segment: /visitors/[id]
  const params = useParams<{ id: string }>();
  const visitorId = params.id;
  const { plan, trialInfo } = usePlan();
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortBy, setSortBy] = useState("lastViewed");
  const [sortOrder, setSortOrder] = useState("desc");

  const { viewer, durations, loadingDurations, loading, error } = useViewerDetail(
    visitorId,
    {
      currentPage,
      pageSize,
      sortBy,
      sortOrder,
    },
  );
  const views = viewer?.views;
  const pagination = viewer?.pagination;
  const sorting = viewer?.sorting;

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  const handlePageSizeChange = (size: number) => {
    setPageSize(size);
    setCurrentPage(1);
  };

  const handleSortChange = (newSortBy: string, newSortOrder: string) => {
    setSortBy(newSortBy);
    setSortOrder(newSortOrder);
    setCurrentPage(1);
  };

  useEffect(() => {
    const isFree = plan.plan === "free";
    const isTrial = trialInfo.isTrial && trialInfo.daysRemaining > 0;
    if (isFree && !isTrial) router.push("/documents");
  }, [trialInfo, plan, router]);

  if (error) {
    return <VisitorDetailNotFound />;
  }

  // The mock layer never errors; an unknown visitor id is the upstream 404.
  if (!loading && viewer === null) {
    return <VisitorDetailNotFound />;
  }

  return (
    <>
      <div className="p-4 pb-0 sm:m-4 sm:py-4">
        {viewer ? (
          <section className="mb-4 flex flex-col justify-between md:mb-8 lg:mb-12">
            <div className="mt-2 flex items-center gap-x-2">
              <VisitorAvatar viewerEmail={viewer.email} />

              <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                {viewer.email}
              </h2>
            </div>

            {viewer.access ? (
              <VisitorAccessCard access={viewer.access} />
            ) : null}
          </section>
        ) : (
          <VisitorDetailHeaderSkeleton />
        )}

        <Separator className="bg-gray-200 dark:bg-gray-800" />
      </div>

      <div className="relative p-4 pt-0 sm:mx-4 sm:mt-4">
        <ContactsDocumentsTable
          views={views}
          durations={durations}
          loadingDurations={loadingDurations}
          pagination={pagination}
          sorting={sorting}
          onPageChange={handlePageChange}
          onPageSizeChange={handlePageSizeChange}
          onSortChange={handleSortChange}
        />
      </div>
    </>
  );
}

const VisitorDetailHeaderSkeleton = () => {
  return (
    <section className="mb-4 flex flex-col justify-between md:mb-8 lg:mb-12">
      <Breadcrumb className="hidden md:flex">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href="/visitors">All Visitors</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <Skeleton className="h-6 w-24 rounded-md" />
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <div className="mt-2 flex items-center gap-x-2">
        <Skeleton className="hidden h-10 w-10 flex-shrink-0 rounded-full sm:inline-flex" />
        <Skeleton className="h-8 w-48 rounded-md sm:w-64" />
      </div>
    </section>
  );
};

/** Upstream `next/error` 404 surface (App Router fold — the mock's unknown-id branch). */
function VisitorDetailNotFound() {
  return (
    <main className="flex h-screen flex-col items-center justify-center gap-y-2">
      <h1 className="text-2xl font-semibold tracking-tight text-foreground">
        404
      </h1>
      <p className="text-sm text-muted-foreground">
        This page could not be found.
      </p>
    </main>
  );
}
