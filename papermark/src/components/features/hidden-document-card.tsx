"use client";

import Link from "next/link";

import { useEffect, useRef, useState } from "react";

import { useTheme } from "next-themes";
import { toast } from "sonner";
import {
  EyeIcon,
  FileCode,
  FileIcon,
  MoreVertical,
  ServerIcon,
  TrashIcon,
} from "lucide-react";

import { timeAgo } from "@/components/features/documents-table";
import BarChart from "@/components/shared/icons/bar-chart";
import ImageFileIcon from "@/components/shared/icons/files/image";
import NotionIcon from "@/components/shared/icons/files/notion";
import PdfIcon from "@/components/shared/icons/files/pdf";
import SheetIcon from "@/components/shared/icons/files/sheet";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BadgeTooltip } from "@/components/ui/tooltip";
import { cn, formatNumber } from "@/lib/utils";
import { useDocumentsStore } from "@/mocks/stores/documents-store";
import type { Document, DocumentType } from "@/mocks/schemas";

/**
 * Upstream `components/documents/hidden-document-card.tsx` (pin `ed19717`).
 * Server mutations are severed to the documents store: `Show in All
 * Documents` → `unhideDocument`, the two-click permanent delete →
 * `deleteDocumentForever` (both wrapped in the upstream `toast.promise`
 * wording). `nFormatter` maps to the house `formatNumber`; `fileIcon` is the
 * clone's shared file-icon set limited to the schema's `DocumentType` space.
 */

type HiddenDocumentCardProps = {
  document: Document;
  isSelected?: boolean;
  onSelect?: () => void;
};

export function HiddenDocumentCard({
  document: prismaDocument,
  isSelected,
  onSelect,
}: HiddenDocumentCardProps) {
  const { theme, systemTheme } = useTheme();
  const isLight =
    theme === "light" || (theme === "system" && systemTheme === "light");

  const [isFirstClick, setIsFirstClick] = useState<boolean>(false);
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [isHovered, setIsHovered] = useState<boolean>(false);

  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
        setIsFirstClick(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleDeleteDocument = async (documentId: string) => {
    if (!isFirstClick) {
      setIsFirstClick(true);
      return;
    }

    toast.promise(
      useDocumentsStore.getState().deleteDocumentForever(documentId).then((deleted) => {
        if (!deleted) {
          throw new Error("Failed to delete document");
        }
      }),
      {
        loading: "Deleting document...",
        success: "Document deleted successfully.",
        error: (err: Error) => err.message || "Failed to delete document. Try again.",
      },
    );
  };

  const handleButtonClick = (
    event: { stopPropagation: () => void; preventDefault: () => void },
    documentId: string,
  ) => {
    event.stopPropagation();
    event.preventDefault();

    if (isFirstClick) {
      void handleDeleteDocument(documentId);
      setIsFirstClick(false);
      setMenuOpen(false);
    } else {
      setIsFirstClick(true);
    }
  };

  const handleMenuStateChange = (open: boolean) => {
    if (isSelected) return;

    if (isFirstClick) {
      setMenuOpen(true);
      return;
    }

    if (!open) {
      setIsFirstClick(false);
      setMenuOpen(false);
    } else {
      setMenuOpen(true);
    }
  };

  const handleUnhideDocument = async (
    event: { stopPropagation: () => void; preventDefault: () => void },
  ) => {
    event.stopPropagation();
    event.preventDefault();

    toast.promise(
      useDocumentsStore.getState().unhideDocument(prismaDocument.id).then((unhidden) => {
        if (!unhidden) {
          throw new Error("Failed to unhide document");
        }
        setMenuOpen(false);
      }),
      {
        loading: "Unhiding document...",
        success: "Document is now visible in All Documents.",
        error: (err: Error) => err.message || "Failed to unhide document. Try again.",
      },
    );
  };

  return (
    <div
      className={cn(
        "group/row relative flex items-center justify-between gap-x-2 rounded-lg border-0 bg-white p-3 ring-1 ring-gray-200 transition-all hover:bg-secondary hover:ring-gray-300 dark:bg-secondary dark:ring-gray-700 hover:dark:ring-gray-500 sm:p-4",
        isHovered && "bg-secondary ring-gray-300 dark:ring-gray-500",
        isSelected && "ring-2 ring-primary",
      )}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="flex min-w-0 flex-1 shrink items-center space-x-2 sm:space-x-4">
        {isSelected || isHovered ? (
          <div
            className="mx-0.5 flex w-8 shrink-0 items-center justify-center sm:mx-1"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onSelect?.();
            }}
          >
            <Checkbox
              checked={isSelected}
              className="h-5 w-5"
              aria-label={isSelected ? "Deselect document" : "Select document"}
            />
          </div>
        ) : (
          <div className="mx-0.5 flex w-8 shrink-0 items-center justify-center text-center sm:mx-1">
            {fileIcon({
              fileType: prismaDocument.type ?? "pdf",
              className: "h-8 w-8",
              isLight,
            })}
          </div>
        )}

        <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
          <div className="flex min-w-0 items-center gap-1">
            <h2 className="min-w-0 flex-1 truncate text-sm font-semibold leading-6 text-foreground sm:max-w-none">
              <Link
                href={`/documents/${prismaDocument.id}`}
                className="relative block w-full min-w-0 truncate"
              >
                <span className="block truncate">{prismaDocument.name}</span>
                <span className="absolute inset-0 z-0" aria-hidden />
              </Link>
            </h2>
            {prismaDocument._count.datarooms > 0 && (
              <div className="z-20 shrink-0">
                <BadgeTooltip
                  content={`In ${prismaDocument._count.datarooms} dataroom${prismaDocument._count.datarooms > 1 ? "s" : ""}`}
                  key="dataroom"
                >
                  <ServerIcon className="ml-2 h-4 w-4 text-[#fb7a00] hover:text-[#fb7a00]/90" />
                </BadgeTooltip>
              </div>
            )}
          </div>
          <div className="mt-1 flex min-w-0 items-center space-x-1 overflow-hidden text-xs leading-5 text-muted-foreground">
            <p className="truncate">{timeAgo(prismaDocument.createdAt)}</p>
            <p>•</p>
            <p className="truncate">
              {prismaDocument._count.links}{" "}
              {prismaDocument._count.links === 1 ? "Link" : "Links"}
            </p>
            {prismaDocument._count.versions > 1 ? (
              <>
                <p>•</p>
                <p className="truncate">{`${prismaDocument._count.versions} Versions`}</p>
              </>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 flex-row space-x-2">
        <Link
          onClick={(e) => {
            e.stopPropagation();
          }}
          href={`/documents/${prismaDocument.id}`}
          className="z-20 flex shrink-0 items-center space-x-1 rounded-md bg-gray-200 px-1.5 py-0.5 transition-all duration-75 hover:scale-105 active:scale-100 dark:bg-gray-700 sm:px-2"
        >
          <BarChart className="h-3 w-3 text-muted-foreground sm:h-4 sm:w-4" />
          <p className="whitespace-nowrap text-xs text-muted-foreground sm:text-sm">
            {formatNumber(prismaDocument._count.views)}
            <span className="ml-1 hidden sm:inline-block">views</span>
          </p>
        </Link>

        <DropdownMenu open={menuOpen} onOpenChange={handleMenuStateChange}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              className="z-20 h-8 w-8 shrink-0 border-gray-200 bg-transparent p-0 hover:bg-gray-200 dark:border-gray-700 hover:dark:bg-gray-700 lg:h-9 lg:w-9"
            >
              <span className="sr-only">Open menu</span>
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" ref={dropdownRef}>
            <DropdownMenuLabel>Actions</DropdownMenuLabel>
            <DropdownMenuItem onClick={(event) => void handleUnhideDocument(event)}>
              <EyeIcon className="mr-2 h-4 w-4" />
              Show in All Documents
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={(event) => handleButtonClick(event, prismaDocument.id)}
              className="text-destructive duration-200 focus:bg-destructive focus:text-destructive-foreground"
            >
              {isFirstClick ? (
                "Really delete?"
              ) : (
                <>
                  <TrashIcon className="mr-2 h-4 w-4" /> Delete document
                </>
              )}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

/** Clone `fileIcon` over the shared file-icon set (schema `DocumentType` space). */
function fileIcon({
  fileType,
  className = "mx-auto h-6 w-6",
  isLight = true,
}: {
  fileType: string;
  className?: string;
  isLight?: boolean;
}) {
  switch (fileType as DocumentType) {
    case "pdf":
      return <PdfIcon className={className} isLight={isLight} />;
    case "image":
      return <ImageFileIcon className={className} isLight={isLight} />;
    case "excel":
      return <SheetIcon className={className} isLight={isLight} />;
    case "notion":
      return <NotionIcon className={className} />;
    case "html":
      return <FileCode className={className} />;
    case "programmatic":
    default:
      return <FileIcon className={className} />;
  }
}
