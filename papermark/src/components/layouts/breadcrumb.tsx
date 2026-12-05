"use client";

/**
 * Port of upstream `components/layouts/breadcrumb.tsx` (pin `ed19717`) — the
 * shell header breadcrumb. The Pages Router template-path switch folds to
 * real App Router pathnames + search-param folds (`?section=` on the folded
 * settings route, `?tab=` on the folded dataroom detail, `?type=` on the
 * dashboard), and the data hooks resolve from the mock stores.
 *
 * `TruncatedBreadcrumbLink` stays single-sourced at
 * `@/components/features/truncated-breadcrumb-link` (the ZIP-4225 port of
 * this very export) and `BreadcrumbComponent` (the dataroom folder trail)
 * at `@/components/features/datarooms/dataroom-breadcrumb`.
 */

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

import React, { useMemo } from "react";

import { BreadcrumbComponent as DataroomBreadcrumb } from "@/components/features/datarooms/dataroom-breadcrumb";
import { TruncatedBreadcrumbLink } from "@/components/features/truncated-breadcrumb-link";
import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useDataroomDocumentOverview } from "@/mocks/hooks/use-mock-dataroom-items";
import { useDataroom } from "@/mocks/hooks/use-mock-datarooms";
import { useDocument } from "@/mocks/hooks/use-mock-documents";
import { useVisitor } from "@/mocks/hooks/use-mock-analytics";
import { useDocumentsStore } from "@/mocks/stores/documents-store";
import type { FolderWithCount } from "@/mocks/schemas";

const FOLDERS_TO_DISPLAY = 1; // Only show the last folder in the path

/** Path helpers over real App Router pathnames (the template-path folds). */
function pathSegments(pathname: string): string[] {
  return pathname.split("/").filter(Boolean);
}

/** The dataroom id on any `/datarooms/<id>...` pathname, else empty. */
function dataroomIdFromPathname(pathname: string): string {
  const segments = pathSegments(pathname);
  const dataroomsIndex = segments.findIndex((segment) => segment === "datarooms");
  return dataroomsIndex >= 0 ? (segments[dataroomsIndex + 1] ?? "") : "";
}

/**
 * Documents-tree folder chain for a document's `folderId` — the upstream
 * `folder.path` join folds to a parentId walk over the documents store.
 */
function useDocumentsFolderChain(folderId: string | null | undefined): FolderWithCount[] {
  const folders = useDocumentsStore((state) => state.folders);

  return useMemo(() => {
    if (!folderId) return [];
    const chain: FolderWithCount[] = [];
    let current: FolderWithCount | undefined = folders.find(
      (folder) => folder.id === folderId,
    );
    while (current) {
      chain.unshift(current);
      current = current.parentId
        ? folders.find((folder) => folder.id === current?.parentId)
        : undefined;
    }
    return chain;
  }, [folders, folderId]);
}

/**
 * Documents-tree folder chain resolved from a name-path (the upstream
 * `useFolderWithParents({name})` fold): each segment matches a child of the
 * previous match, stopping at the first unknown segment.
 */
function useDocumentsFoldersByPath(segments: string[]): FolderWithCount[] {
  const folders = useDocumentsStore((state) => state.folders);

  return useMemo(() => {
    const chain: FolderWithCount[] = [];
    let parentId: string | null = null;
    for (const segment of segments) {
      const match = folders.find(
        (folder) =>
          folder.parentId === parentId &&
          folder.name === segment &&
          folder.deletedAt === null,
      );
      if (!match) break;
      chain.push(match);
      parentId = match.id;
    }
    return chain;
  }, [folders, segments]);
}

const SingleDocumentBreadcrumb = () => {
  const pathname = usePathname();
  const documentId = pathSegments(pathname)[1];
  const { document } = useDocument(documentId);
  const folders = useDocumentsFolderChain(document?.folderId ?? null);

  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <Link href="/documents">Documents</Link>
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        {folders && folders.length > FOLDERS_TO_DISPLAY ? (
          <>
            <BreadcrumbItem>
              <DropdownMenu>
                <DropdownMenuTrigger className="flex items-center gap-1">
                  <BreadcrumbEllipsis className="h-4 w-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  {folders.slice(0, -1).map((folder, index) => (
                    <DropdownMenuItem key={`${folder.id}-${index}`}>
                      <Link
                        href={`/documents/tree/${folders
                          .slice(0, index + 1)
                          .map((ancestor) => ancestor.name)
                          .join("/")}`}
                        className="w-full"
                      >
                        {folder.name}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link
                  href={`/documents/tree/${folders
                    .map((ancestor) => ancestor.name)
                    .join("/")}`}
                  className="max-w-[200px] truncate"
                >
                  {folders[folders.length - 1].name}
                </Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator key={`sep-last`} />
          </>
        ) : (
          folders?.map((folder, index) => (
            <React.Fragment key={`${folder.id}-${index}`}>
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link
                    href={`/documents/tree/${folders
                      .slice(0, index + 1)
                      .map((ancestor) => ancestor.name)
                      .join("/")}`}
                    className="max-w-[200px] truncate"
                  >
                    {folder.name}
                  </Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
            </React.Fragment>
          ))
        )}
        {document && (
          <BreadcrumbItem>
            <BreadcrumbPage className="max-w-[200px] truncate">
              {document.name}
            </BreadcrumbPage>
          </BreadcrumbItem>
        )}
      </BreadcrumbList>
    </Breadcrumb>
  );
};

const SingleDataroomBreadcrumb = ({
  dataroomId,
  subPath,
}: {
  dataroomId: string;
  subPath: string;
}) => {
  const searchParams = useSearchParams();
  const section = searchParams.get("section") ?? "";
  const tab = searchParams.get("tab") ?? "";
  const { dataroom } = useDataroom(dataroomId);

  // The template-path title switch folds to the real sub-path plus the
  // `?section=` (settings fold) and `?tab=` (detail fold) search params.
  const title = useMemo(() => {
    if (subPath === "/documents") {
      return "Documents";
    }
    if (subPath === "/settings") {
      switch (section) {
        case "branding":
          return "Branding";
        case "notifications":
          return "Notifications";
        case "file-permissions":
          return "File Permissions";
        default:
          return "Settings";
      }
    }
    if (
      subPath === "/groups" ||
      subPath.startsWith("/groups/") ||
      tab === "permissions"
    ) {
      return "Permissions";
    }
    if (subPath === "/participants") {
      return "Participants";
    }
    if (tab === "analytics") {
      return "Analytics";
    }
    if (tab === "conversations") {
      return "Conversations";
    }
    return dataroom?.name || "Loading...";
  }, [subPath, section, tab, dataroom]);

  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <Link href="/datarooms">Datarooms</Link>
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <TruncatedBreadcrumbLink
            href={`/datarooms/${dataroom?.id}/documents`}
            text={dataroom?.name}
          />
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbPage>{title}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
};

const SingleDataroomDocumentBreadcrumb = ({
  dataroomId,
  dataroomDocumentId,
}: {
  dataroomId: string;
  dataroomDocumentId: string;
}) => {
  const { dataroom, document } = useDataroomDocumentOverview({
    dataroomId,
    dataroomDocumentId,
  });

  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <Link href="/datarooms">Datarooms</Link>
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <TruncatedBreadcrumbLink
            href={`/datarooms/${dataroom?.id}/documents`}
            text={dataroom?.name}
          />
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <Link href={`/datarooms/${dataroom?.id}/documents`}>Documents</Link>
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbPage className="max-w-[200px] truncate">
            {document?.name || "Loading..."}
          </BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
};

const SettingsBreadcrumb = () => {
  const searchParams = useSearchParams();
  const section = searchParams.get("section") ?? "general";

  // The upstream per-route switch folds onto the single settings route's
  // `?section=` param (Presets/Agreements stay out of mock scope → default).
  const settingsTitle = useMemo(() => {
    switch (section) {
      case "general":
        return "General";
      case "people":
        return "Team";
      case "domains":
        return "Domains";
      case "billing":
        return "Billing";
      case "invoices":
        return "Invoices";
      case "tokens":
        return "API Tokens";
      case "webhooks":
        return "Webhooks";
      case "slack":
        return "Slack";
      case "incoming-webhooks":
        return "Incoming Webhooks";
      default:
        return "Settings";
    }
  }, [section]);

  const isInvoicesPage = section === "invoices";

  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <Link href="/settings">Settings</Link>
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        {isInvoicesPage ? (
          <>
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link href="/settings?section=billing">Billing</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Invoices</BreadcrumbPage>
            </BreadcrumbItem>
          </>
        ) : (
          <BreadcrumbItem>
            <BreadcrumbPage>{settingsTitle}</BreadcrumbPage>
          </BreadcrumbItem>
        )}
      </BreadcrumbList>
    </Breadcrumb>
  );
};

const AccountBreadcrumb = () => {
  const pathname = usePathname();

  const accountTitle = useMemo(() => {
    switch (pathname) {
      case "/account/general":
        return "General";
      case "/account/security":
        return "Security";
      default:
        return "Account";
    }
  }, [pathname]);

  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <Link href="/account/general">Account</Link>
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbPage>{accountTitle}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
};

const DocumentsBreadcrumb = () => {
  const pathname = usePathname();
  const name = useMemo(() => {
    const prefix = "/documents/tree";
    return pathname.startsWith(prefix)
      ? pathname.slice(prefix.length).split("/").filter(Boolean)
      : [];
  }, [pathname]);

  const folders = useDocumentsFoldersByPath(name);

  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <Link href="/documents">Documents</Link>
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        {folders && folders.length > 2 ? (
          <>
            <BreadcrumbItem>
              <DropdownMenu>
                <DropdownMenuTrigger className="flex items-center gap-1">
                  <BreadcrumbEllipsis className="h-4 w-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  {folders.slice(0, -2).map((folder, index) => (
                    <DropdownMenuItem key={`${folder.id}-${index}`}>
                      <Link
                        href={`/documents/tree/${folders
                          .slice(0, index + 1)
                          .map((ancestor) => ancestor.name)
                          .join("/")}`}
                        className="w-full"
                      >
                        {folder.name}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link
                  href={`/documents/tree/${folders
                    .slice(0, folders.length - 1)
                    .map((ancestor) => ancestor.name)
                    .join("/")}`}
                  className="max-w-[200px] truncate"
                >
                  {folders[folders.length - 2].name}
                </Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage className="max-w-[200px] truncate">
                {folders[folders.length - 1].name}
              </BreadcrumbPage>
            </BreadcrumbItem>
          </>
        ) : (
          folders?.map((folder, index) => (
            <React.Fragment key={`${folder.id}-${index}`}>
              <BreadcrumbItem key={`item-${index}`}>
                {index === folders.length - 1 ? (
                  <BreadcrumbPage className="max-w-[200px] truncate">
                    {folder.name}
                  </BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild>
                    <Link
                      href={`/documents/tree/${folders
                        .slice(0, index + 1)
                        .map((ancestor) => ancestor.name)
                        .join("/")}`}
                      className="max-w-[200px] truncate"
                    >
                      {folder.name}
                    </Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
              {index < folders.length - 1 && <BreadcrumbSeparator />}
            </React.Fragment>
          ))
        )}
      </BreadcrumbList>
    </Breadcrumb>
  );
};

const VisitorsBreadcrumb = () => {
  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <Link href="/visitors">Visitors</Link>
          </BreadcrumbLink>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
};

const SingleVisitorBreadcrumb = ({ visitorId }: { visitorId: string }) => {
  const { visitor } = useVisitor(visitorId);

  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <Link href="/visitors">Visitors</Link>
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbPage className="max-w-[200px] truncate">
            {visitor?.email || "Loading..."}
          </BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
};

const AnalyticsBreadcrumb = () => {
  const searchParams = useSearchParams();
  const type = searchParams.get("type") ?? "links";

  const title = useMemo(() => {
    switch (type) {
      case "links":
        return "Links";
      case "documents":
        return "Documents";
      case "visitors":
        return "Visitors";
      case "views":
        return "Recent Views";
      default:
        return "Analytics";
    }
  }, [type]);

  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <Link href="/dashboard?interval=7d&type=links">Dashboard</Link>
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbPage>{title}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
};

export const AppBreadcrumb = () => {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const breadcrumb = useMemo(() => {
    const segments = pathSegments(pathname);
    const dataroomsIndex = segments.findIndex(
      (segment) => segment === "datarooms",
    );
    const dataroomId =
      dataroomsIndex >= 0 ? (segments[dataroomsIndex + 1] ?? "") : "";
    const dataroomSub =
      dataroomId && dataroomsIndex >= 0
        ? pathname.slice(`/datarooms/${dataroomId}`.length)
        : "";

    // Analytics routes
    if (pathname === "/dashboard") {
      return <AnalyticsBreadcrumb />;
    }

    // Settings routes (the folded `?section=` surface)
    if (pathname === "/settings") {
      return <SettingsBreadcrumb />;
    }

    // Account routes
    if (pathname.startsWith("/account")) {
      return <AccountBreadcrumb />;
    }

    // Partner program route
    if (pathname === "/partners") {
      return (
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbPage>Partner program</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      );
    }

    // Global branding route
    if (pathname === "/branding") {
      return (
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbPage>Branding</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      );
    }

    // Root documents route
    if (pathname === "/documents") {
      return (
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbPage>Documents</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      );
    }

    // Document tree routes
    if (pathname.startsWith("/documents/tree/")) {
      return <DocumentsBreadcrumb />;
    }

    // Single document route (`/documents/hidden` is its own route — the
    // upstream switch has no case for it, so it renders no breadcrumb)
    if (
      segments[0] === "documents" &&
      segments.length === 2 &&
      pathname !== "/documents/hidden"
    ) {
      return <SingleDocumentBreadcrumb />;
    }

    if (dataroomId) {
      // Dataroom document folder routes (the [...name] fold → folder trail)
      if (
        dataroomSub === "/documents" ||
        dataroomSub.startsWith("/documents/folder")
      ) {
        return <DataroomBreadcrumb />;
      }

      // Dataroom document routes (the plural dynamic document detail)
      if (dataroomSub.startsWith("/documents/")) {
        return <DataroomBreadcrumb />;
      }

      // Single dataroom document route (the singular shim)
      if (dataroomSub.startsWith("/document/")) {
        return (
          <SingleDataroomDocumentBreadcrumb
            dataroomId={dataroomId}
            dataroomDocumentId={dataroomSub.slice("/document/".length)}
          />
        );
      }

      // Single dataroom route
      return (
        <SingleDataroomBreadcrumb
          dataroomId={dataroomId}
          subPath={dataroomSub}
        />
      );
    }

    // Root datarooms route
    if (pathname === "/datarooms") {
      return (
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbPage>Datarooms</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      );
    }

    // Root visitors route
    if (pathname === "/visitors") {
      return <VisitorsBreadcrumb />;
    }

    // Single visitor route
    if (segments[0] === "visitors" && segments.length === 2) {
      return <SingleVisitorBreadcrumb visitorId={segments[1]} />;
    }

    return null;
  }, [pathname, searchParams]);

  return breadcrumb;
};
