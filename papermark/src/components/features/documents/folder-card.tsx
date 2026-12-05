"use client";

/**
 * 1:1 port of upstream `components/documents/folder-card.tsx` (pin
 * `ed19717`). Folds: `next/router` → App Router; the hide/create-dataroom/
 * bulk-download fetches sever to the documents-store `hideFolder` +
 * datarooms-store `createDataroom` + the deterministic DownloadProgressModal
 * job machine; `getBreadcrumbPath` folds module-local over the store's
 * `folderList` segments; `timeAgo` from the documents-table helper; the
 * commented-out views-chip block is dropped. The dataroom-scoped modals are
 * the house folds of the upstream family.
 */

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { useEffect, useRef, useState } from "react";

import {
  BetweenHorizontalStartIcon,
  ChevronRight,
  CopyIcon,
  DownloadIcon,
  EyeOffIcon,
  FileSlidersIcon,
  FolderIcon,
  FolderInputIcon,
  FolderPenIcon,
  MoreVertical,
  PackagePlusIcon,
  TrashIcon,
} from "lucide-react";
import { toast } from "sonner";

import { getFolderColorClasses, getFolderIcon } from "@/lib/folder-constants";
import { timeAgo } from "@/components/features/documents-table";
import {
  HIERARCHICAL_DISPLAY_STYLE,
  useHierarchicalDisplayName,
} from "@/lib/utils/hierarchical-display";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { DownloadProgressModal } from "@/components/features/datarooms/download-progress-modal";
import {
  SetUnifiedPermissionsModal,
  type UnifiedPermissionItem,
} from "@/components/features/datarooms/groups/set-unified-permissions-modal";
import { MoveToDataroomFolderModal } from "@/components/features/datarooms/move-dataroom-folder-modal";
import { EditFolderModal } from "@/components/features/folders/edit-folder-modal";
import { AddFolderToDataroomModal } from "@/components/features/documents/add-folder-to-dataroom-modal";
import { MoveToFolderModal } from "@/components/features/documents/move-folder-modal";
import { useMockDatarooms } from "@/mocks/hooks/use-mock-datarooms";
import { useMockDocuments } from "@/mocks/hooks/use-mock-documents";
import type { DataroomFolderWithCount } from "@/mocks/hooks/use-mock-dataroom-items";
import type { FolderWithCount } from "@/mocks/schemas";

/** Upstream `getBreadcrumbPath` (lib/utils) — the search-result trail. */
const getBreadcrumbPath = (path: string[]) => {
  const segments = path?.filter(Boolean);
  if (!Array.isArray(path) || path.length === 0) {
    return [{ name: "Home", pathLink: "/dashboard" }];
  }
  let currentPath = "dashboard?folder=";

  return [
    { name: "Home", pathLink: "/dashboard" },
    ...segments.map((segment, index) => {
      currentPath += `${index > 0 ? "/" : ""}${segment}`;
      return {
        name: segment,
        pathLink: currentPath,
      };
    }),
  ];
};

type FolderCardProps = {
  folder: FolderWithCount | DataroomFolderWithCount;
  teamInfo: unknown;
  isDataroom?: boolean;
  dataroomId?: string;
  isDragging?: boolean;
  isOver?: boolean;
  isHovered?: boolean;
  isSelected?: boolean;
  onDelete?: (folderId: string) => void;
};

export default function FolderCard({
  folder,
  teamInfo,
  isDataroom,
  dataroomId,
  isDragging,
  isOver,
  isSelected,
  isHovered,
  onDelete,
}: FolderCardProps) {
  void teamInfo;
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchQuery = searchParams.get("search");
  const folderList = "folderList" in folder ? folder.folderList : undefined;
  const { hideFolder } = useMockDocuments();
  const { createDataroom } = useMockDatarooms();
  const [moveFolderOpen, setMoveFolderOpen] = useState<boolean>(false);
  const [openFolder, setOpenFolder] = useState<boolean>(false);
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [addDataroomOpen, setAddDataroomOpen] = useState<boolean>(false);
  const [groupPermissionOpen, setGroupPermissionOpen] = useState<boolean>(false);
  const [downloadJobId, setDownloadJobId] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  // Get hierarchical display name for dataroom folders
  const displayName = useHierarchicalDisplayName(
    folder.name,
    isDataroom && "hierarchicalIndex" in folder ? folder.hierarchicalIndex : undefined,
  );

  const folderPath =
    isDataroom && dataroomId
      ? `/datarooms/${dataroomId}/documents?name=${folder.path.replace(/^\//, "")}`
      : `/dashboard?folder=${folder.path.replace(/^\//, "")}`;
  void folderPath;

  // https://github.com/radix-ui/primitives/issues/1241#issuecomment-1888232392
  useEffect(() => {
    if (!openFolder || !addDataroomOpen) {
      setTimeout(() => {
        document.body.style.pointerEvents = "";
      });
    }
  }, [openFolder, addDataroomOpen]);

  const handleCreateDataroom = (e: React.MouseEvent, folderId: string) => {
    e.stopPropagation();
    e.preventDefault();

    toast.promise(
      createDataroom({ name: folder.name }).then((dataroom) => {
        setMenuOpen(false);
        return dataroom;
      }),
      {
        loading: "Creating dataroom...",
        success: (data) => {
          toast.dismiss();
          toast.success(`Successfully created!`, {
            description: `${folder.name} → ${data.name}`,
            action: {
              label: "Open Dataroom",
              onClick: () => router.push(`/datarooms/${data.id}/documents`),
            },
            duration: 10000,
          });
          return null;
        },
        error: () => "An error occurred while creating dataroom.",
      },
    );
  };

  const handleDownloadFolder = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setMenuOpen(false);

    // The job is created before the modal opens, so an empty folder surfaces
    // as a toast instead of a modal that immediately shows an error.
    toast.promise(
      (async () => {
        await new Promise((resolve) => setTimeout(resolve, 300));
        const jobId = `job_${folder.id}`;
        setDownloadJobId(jobId);
        return jobId;
      })(),
      {
        loading: "Preparing download...",
        success: "Download started.",
        error: () => "Failed to download folder. Try again.",
      },
    );
  };

  const handleCardClick = (e: React.MouseEvent) => {
    if (isDragging || menuOpen) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    router.push(folderPath);
  };

  const handleHideFolder = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    toast.promise(hideFolder(folder.id), {
      loading: "Hiding folder from All Documents...",
      success: "Folder hidden from All Documents.",
      error: () => "Failed to hide folder. Try again.",
    });
    setMenuOpen(false);
  };

  return (
    <>
      <div
        onClick={handleCardClick}
        className="group/row relative flex items-center justify-between rounded-lg border-0 bg-white p-3 ring-1 ring-gray-400 transition-all hover:bg-secondary hover:ring-gray-500 dark:bg-secondary dark:ring-gray-500 hover:dark:ring-gray-400 sm:p-4"
      >
        <div className="flex min-w-0 shrink items-center space-x-2 sm:space-x-4">
          {!isSelected && !isHovered ? (
            <div className="mx-0.5 flex w-8 items-center justify-center text-center sm:mx-1">
              {(() => {
                const folderIconId = "icon" in folder ? folder.icon : null;
                const FolderIconComponent = getFolderIcon(folderIconId);
                const colorClasses = getFolderColorClasses(
                  "color" in folder ? folder.color : null,
                );
                return (
                  <FolderIconComponent
                    className={`h-8 w-8 ${colorClasses.iconClass}`}
                    strokeWidth={1}
                  />
                );
              })()}
            </div>
          ) : (
            <div className="mx-0.5 w-8 sm:mx-1"></div>
          )}

          <div className="flex-col">
            <div className="flex items-center">
              <h2
                className="min-w-0 max-w-[150px] truncate text-sm font-semibold leading-6 text-foreground sm:max-w-md"
                style={HIERARCHICAL_DISPLAY_STYLE}
              >
                {displayName}
              </h2>
            </div>
            <div className="mt-1 flex items-center space-x-1 text-xs leading-5 text-muted-foreground">
              <p className="truncate">{timeAgo(folder.createdAt)}</p>
              <p>•</p>
              <p className="truncate">
                {folder._count.documents}{" "}
                {folder._count.documents === 1 ? "Document" : "Documents"}
              </p>
              <p>•</p>
              <p className="truncate">
                {folder._count.childFolders}{" "}
                {folder._count.childFolders === 1 ? "Folder" : "Folders"}
              </p>
            </div>
            {searchQuery && folderList !== undefined ? (
              <div className="relative z-10 mt-1 flex flex-wrap items-center space-x-1 text-xs leading-5 text-muted-foreground">
                {getBreadcrumbPath(folderList).map((segment, index) => (
                  <p
                    className="inset-2 flex items-center gap-x-1 truncate"
                    key={segment.pathLink}
                  >
                    {index !== 0 && <ChevronRight className="h-3 w-3" />}
                    <FolderIcon className="h-3 w-3" />
                    <Link
                      href={segment.pathLink}
                      onClick={(e) => e.stopPropagation()}
                      className="relative z-10 hover:underline"
                    >
                      {segment.name}
                    </Link>
                  </p>
                ))}
                <p className="inset-2 flex items-center gap-x-1 truncate">
                  <ChevronRight className="h-3 w-3" />
                  <FolderIcon className="h-3 w-3" />
                  <Link
                    href={folderPath}
                    onClick={(e) => e.stopPropagation()}
                    className="relative z-10 hover:underline"
                  >
                    {folder.name}
                  </Link>
                </p>
              </div>
            ) : null}
          </div>
        </div>

        <div className="flex flex-row space-x-2">
          <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
            <DropdownMenuTrigger asChild>
              <Button
                onClick={(e) => e.stopPropagation()}
                variant="outline"
                className="z-10 h-8 w-8 border-gray-200 bg-transparent p-0 hover:bg-gray-200 dark:border-gray-700 hover:dark:bg-gray-700 lg:h-9 lg:w-9"
              >
                <span className="sr-only">Open menu</span>
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" ref={dropdownRef} className="w-64">
              <DropdownMenuLabel>Actions</DropdownMenuLabel>
              <DropdownMenuItem
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setOpenFolder(true);
                }}
              >
                <FolderPenIcon className="mr-2 h-4 w-4" />
                Rename
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setMoveFolderOpen(true);
                }}
              >
                <FolderInputIcon className="mr-2 h-4 w-4" />
                Move to Folder
              </DropdownMenuItem>
              {!isDataroom ? (
                <DropdownMenuItem onClick={(e) => handleCreateDataroom(e, folder.id)}>
                  <PackagePlusIcon className="mr-2 h-4 w-4" />
                  Create dataroom from folder
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuItem
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setAddDataroomOpen(true);
                }}
              >
                <BetweenHorizontalStartIcon className="mr-2 h-4 w-4" />
                {isDataroom ? "Copy folder to other dataroom" : "Add folder to dataroom"}
              </DropdownMenuItem>
              {isDataroom && dataroomId ? (
                <>
                  <DropdownMenuItem onClick={handleDownloadFolder}>
                    <DownloadIcon className="mr-2 h-4 w-4" />
                    Download folder
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setGroupPermissionOpen(true);
                    }}
                  >
                    <FileSlidersIcon className="mr-2 h-4 w-4" />
                    Set Group Permissions
                  </DropdownMenuItem>
                </>
              ) : null}
              <DropdownMenuItem
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  navigator.clipboard.writeText(folder.id);
                  toast.success("Folder ID copied to clipboard");
                }}
                className="group/folderid"
              >
                <CopyIcon className="mr-2 h-4 w-4" />
                <span className="inline group-hover/folderid:hidden">Copy Folder ID</span>
                <span className="hidden group-hover/folderid:inline group-hover/folderid:cursor-copy">
                  {folder.id}
                </span>
              </DropdownMenuItem>
              {!isDataroom && (
                <DropdownMenuItem onClick={(e) => void handleHideFolder(e)}>
                  <EyeOffIcon className="mr-2 h-4 w-4" />
                  Hide from All Documents
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />

              <DropdownMenuItem
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  onDelete?.(folder.id);
                  setMenuOpen(false);
                }}
                className="text-destructive duration-200 focus:bg-destructive focus:text-destructive-foreground"
              >
                <TrashIcon className="mr-2 h-4 w-4" />{" "}
                {isDataroom ? "Remove Folder" : "Delete Folder"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {/* only used for drag and drop */}
        {isOver && !isDragging && (
          <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-black bg-opacity-20 dark:bg-white dark:bg-opacity-20">
            <span className="font-semibold text-black dark:text-gray-100">Drop to move</span>
          </div>
        )}
      </div>

      {openFolder ? (
        <EditFolderModal
          open={openFolder}
          setOpen={setOpenFolder}
          folderId={folder.id}
          name={folder.name}
          icon={"icon" in folder ? folder.icon : null}
          color={"color" in folder ? folder.color : null}
          isDataroom={isDataroom}
          dataroomId={dataroomId}
        />
      ) : null}
      {addDataroomOpen ? (
        <AddFolderToDataroomModal
          open={addDataroomOpen}
          setOpen={setAddDataroomOpen}
          folderId={folder.id}
          folderName={folder.name}
          dataroomId={dataroomId}
        />
      ) : null}
      {moveFolderOpen && !isDataroom ? (
        <MoveToFolderModal
          open={moveFolderOpen}
          setOpen={setMoveFolderOpen}
          folderIds={[folder.id]}
          itemName={folder.name}
          documentIds={[]}
          folderParentId={folder.parentId ?? undefined}
        />
      ) : null}
      {moveFolderOpen && isDataroom && dataroomId ? (
        <MoveToDataroomFolderModal
          open={moveFolderOpen}
          setOpen={setMoveFolderOpen}
          dataroomId={dataroomId}
          documentIds={[]}
          folderIds={[folder.id]}
          folderParentId={folder.parentId ?? undefined}
          itemName={folder.name}
        />
      ) : null}
      {groupPermissionOpen && isDataroom && dataroomId ? (
        <SetUnifiedPermissionsModal
          open={groupPermissionOpen}
          setOpen={setGroupPermissionOpen}
          dataroomId={dataroomId}
          uploadedFiles={
            [
              {
                dataroomFolderId: folder.id,
                fileName: folder.name,
                itemType: "folder",
              },
            ] satisfies UnifiedPermissionItem[]
          }
        />
      ) : null}
      {downloadJobId && dataroomId ? (
        <DownloadProgressModal
          isOpen
          onClose={() => setDownloadJobId(null)}
          jobId={downloadJobId}
          folderName={folder.name}
          teamId={"team_acme"}
          dataroomId={dataroomId}
        />
      ) : null}
    </>
  );
}
