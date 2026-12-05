"use client";

import { useRouter, useSearchParams } from "next/navigation";

import { Suspense, useEffect, useState } from "react";

import { ContactsTable } from "@/components/features/contacts-table";
import { SearchBoxPersisted } from "@/components/features/search-box";
import { VisitorGroupsSection } from "@/components/features/visitor-groups-section";
import { VisitorStatusFilter } from "@/components/features/visitor-status-filter";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePlan } from "@/mocks/hooks/use-mock-billing";
import { useVisitorsDirectory } from "@/mocks/hooks/use-mock-analytics";

/**
 * PAGE-1501 (pin `ed19717`): upstream `pages/visitors/index.tsx` — the
 * visitor analytics index, folded into the App Router under the `(dash)`
 * group. The upstream `AppLayout` folds away (the clone's standalone pages
 * own their own chrome); `useViewers`/`useVisitorGroups` sever to the
 * analytics-store directory kernel, `?tab=`/`?search=` drive the persisted
 * filters behind the Suspense boundary, and the free-plan guard redirects
 * to `/documents` verbatim.
 */

export default function VisitorsPage() {
  return (
    <Suspense
      fallback={
        <main className="p-4 pb-0 sm:m-4 sm:py-4">
          <div className="h-48 animate-pulse rounded-lg bg-gray-100" />
        </main>
      }
    >
      <VisitorsContent />
    </Suspense>
  );
}

function VisitorsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { plan, trialInfo } = usePlan();
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortBy, setSortBy] = useState("lastViewed");
  const [sortOrder, setSortOrder] = useState("desc");
  const [activeTab, setActiveTab] = useState(searchParams.get("tab") || "visitors");
  const [status, setStatus] = useState("all");

  const searchQuery = searchParams.get("search") ?? undefined;

  const { viewers, anonymous, pagination, isValidating } = useVisitorsDirectory({
    currentPage,
    pageSize,
    sortBy,
    sortOrder,
    status,
    searchQuery,
  });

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
    setCurrentPage(1);
  }, [searchQuery, status]);

  useEffect(() => {
    const isFree = plan.plan === "free";
    const isTrial = trialInfo.isTrial && trialInfo.daysRemaining > 0;
    if (isFree && !isTrial) router.push("/documents");
  }, [trialInfo, plan, router]);

  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab) {
      setActiveTab(tab);
    }
  }, [searchParams]);

  const handleTabChange = (value: string) => {
    setActiveTab(value);
    const next = new URLSearchParams(searchParams.toString());
    next.set("tab", value);
    router.replace(`/visitors?${next.toString()}`, { scroll: false });
  };

  return (
    <div className="p-4 pb-0 sm:m-4 sm:py-4">
      <section className="mb-4 flex items-center justify-between md:mb-8 lg:mb-12">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            All visitors
          </h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            See everyone who visited, was invited, or is on a link allow list,
            and manage visitor groups.
          </p>
        </div>
      </section>

      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList>
            <TabsTrigger value="visitors">Visitors</TabsTrigger>
            <TabsTrigger value="groups">Visitor Groups</TabsTrigger>
          </TabsList>

          {activeTab === "visitors" ? (
            <div className="flex items-center gap-x-2">
              <VisitorStatusFilter value={status} onChange={setStatus} />
              <div className="relative w-full sm:max-w-xs">
                <SearchBoxPersisted
                  loading={isValidating}
                  placeholder="Search visitors..."
                  inputClassName="h-10"
                />
              </div>
            </div>
          ) : null}
        </div>

        <TabsContent value="visitors">
          <div className="relative">
            <ContactsTable
              viewers={viewers}
              anonymous={anonymous}
              pagination={pagination}
              sorting={{ sortBy, sortOrder }}
              isFiltered={Boolean(searchQuery) || status !== "all"}
              onPageChange={handlePageChange}
              onPageSizeChange={handlePageSizeChange}
              onSortChange={handleSortChange}
            />
          </div>
        </TabsContent>

        <TabsContent value="groups">
          <VisitorGroupsSection />
        </TabsContent>
      </Tabs>
    </div>
  );
}
