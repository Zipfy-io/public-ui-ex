"use client";

import { useParams, useRouter } from "next/navigation";

import { useEffect } from "react";

import LoadingSpinner from "@/components/ui/loading-spinner";

/**
 * Route shim (PAGE-1004, pin `ed19717`): the upstream dataroom document
 * detail URL is `/datarooms/[id]/document/[documentId]` (singular), while
 * the catalog/contract destination places the page at the plural
 * `documents/[documentId]` route. Every verbatim internal link (the items
 * list cards, the sidebar tree) keeps pushing the singular URL, so this
 * shim redirects it to the real route — the `/documents` → `/dashboard`
 * redirect precedent.
 */

export default function DataroomDocumentRedirectPage() {
  const params = useParams<{ id: string; documentId: string }>();
  const router = useRouter();

  useEffect(() => {
    router.replace(`/datarooms/${params.id}/documents/${params.documentId}`);
  }, [router, params.id, params.documentId]);

  return (
    <div className="flex h-[60vh] items-center justify-center">
      <LoadingSpinner className="h-6 w-6 text-muted-foreground" />
    </div>
  );
}
