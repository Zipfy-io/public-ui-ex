"use client";

/**
 * 1:1 port of upstream `components/datarooms/dataroom-breadcrumb.tsx`
 * (`BreadcrumbComponent`, pin `ed19717`). Folds: `next/router` query reads →
 * App Router `usePathname`/`useSearchParams` (`?name=` fold, pitfall-139);
 * `useDataroom`/`useDataroomFolderWithParents` → the mock hooks. The
 * ellipsis-dropdown trail (last two folders inline, the rest under the
 * `…` trigger) and hierarchical display names are verbatim.
 */

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import React, { useMemo } from "react";

import {
  HIERARCHICAL_DISPLAY_STYLE,
  useHierarchicalDisplayName,
} from "@/lib/utils/hierarchical-display";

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
import { TruncatedBreadcrumbLink } from "@/components/features/truncated-breadcrumb-link";
import { useDataroom } from "@/mocks/hooks/use-mock-datarooms";
import { useDataroomFolderWithParents } from "@/mocks/hooks/use-mock-dataroom-items";

interface TrailFolder {
  name: string;
  path: string;
  hierarchicalIndex: string | null;
}

const BreadcrumbFolderItem = ({
  folder,
  dataroomId,
  isLast,
}: {
  folder: TrailFolder;
  dataroomId: string;
  isLast: boolean;
}) => {
  const displayName = useHierarchicalDisplayName(folder.name, folder.hierarchicalIndex);

  if (isLast) {
    return (
      <BreadcrumbPage className="max-w-[200px] truncate" style={HIERARCHICAL_DISPLAY_STYLE}>
        {displayName}
      </BreadcrumbPage>
    );
  }

  return (
    <BreadcrumbLink asChild>
      <Link
        href={`/datarooms/${dataroomId}/documents?name=${folder.path.replace(/^\//, "")}`}
        className="max-w-[200px] truncate"
        style={HIERARCHICAL_DISPLAY_STYLE}
      >
        {displayName}
      </Link>
    </BreadcrumbLink>
  );
};

const BreadcrumbDropdownItem = ({
  folder,
  dataroomId,
}: {
  folder: TrailFolder;
  dataroomId: string;
}) => {
  const displayName = useHierarchicalDisplayName(folder.name, folder.hierarchicalIndex);

  return (
    <DropdownMenuItem>
      <Link
        href={`/datarooms/${dataroomId}/documents?name=${folder.path.replace(/^\//, "")}`}
        className="w-full"
        style={HIERARCHICAL_DISPLAY_STYLE}
      >
        {displayName}
      </Link>
    </DropdownMenuItem>
  );
};

function BreadcrumbComponentBase({
  name,
  dataroomId,
}: {
  name: string[];
  dataroomId: string;
}) {
  const { dataroom } = useDataroom(dataroomId);
  const { folders } = useDataroomFolderWithParents({
    name,
    dataroomId,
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
            href={`/datarooms/${dataroomId}/documents`}
            text={dataroom?.name}
          />
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <Link href={`/datarooms/${dataroomId}/documents`}>Documents</Link>
          </BreadcrumbLink>
        </BreadcrumbItem>
        {folders && folders.length > 0 && <BreadcrumbSeparator />}
        {folders && folders.length > 2 ? (
          <>
            <BreadcrumbItem>
              <DropdownMenu>
                <DropdownMenuTrigger className="flex items-center gap-1">
                  <BreadcrumbEllipsis className="h-4 w-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  {folders.slice(0, -2).map((folder, index) => (
                    <BreadcrumbDropdownItem
                      key={index}
                      folder={folder}
                      dataroomId={dataroomId}
                    />
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbFolderItem
                folder={folders[folders.length - 2]}
                dataroomId={dataroomId}
                isLast={false}
              />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbFolderItem
                folder={folders[folders.length - 1]}
                dataroomId={dataroomId}
                isLast={true}
              />
            </BreadcrumbItem>
          </>
        ) : (
          folders?.map((folder, index) => (
            <React.Fragment key={index}>
              <BreadcrumbItem>
                <BreadcrumbFolderItem
                  folder={folder}
                  dataroomId={dataroomId}
                  isLast={index === folders.length - 1}
                />
              </BreadcrumbItem>
              {index < folders.length - 1 && <BreadcrumbSeparator />}
            </React.Fragment>
          ))
        )}
      </BreadcrumbList>
    </Breadcrumb>
  );
}

const BreadcrumbComponent = () => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const nameParam = searchParams.get("name") ?? "";
  const name = useMemo(
    () => nameParam.split("/").filter(Boolean),
    [nameParam],
  );
  const dataroomId = useMemo(() => {
    const segments = pathname.split("/").filter(Boolean);
    const dataroomsIndex = segments.findIndex((segment) => segment === "datarooms");
    return dataroomsIndex >= 0 ? (segments[dataroomsIndex + 1] ?? "") : "";
  }, [pathname]);

  // Keep the router instance tied to navigation (the upstream memo keyed on
  // `router.query.name`); the memoized element below re-renders when the
  // `?name=` fold or the route changes.
  void router;

  // Use useMemo to memoize the base component with the current name value.
  // This way, BreadcrumbComponentBase is only re-rendered when name changes.
  const MemoizedBreadcrumbComponent = useMemo(() => {
    return <BreadcrumbComponentBase name={name} dataroomId={dataroomId} />;
  }, [name, dataroomId]);

  return MemoizedBreadcrumbComponent;
};

export { BreadcrumbComponent };
