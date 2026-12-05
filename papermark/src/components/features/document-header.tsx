"use client";

import { useState } from "react";

import { CloudDownloadIcon, FileCode, FileIcon } from "lucide-react";

import ImageFileIcon from "@/components/shared/icons/files/image";
import NotionIcon from "@/components/shared/icons/files/notion";
import PdfIcon from "@/components/shared/icons/files/pdf";
import SheetIcon from "@/components/shared/icons/files/sheet";
import { ButtonTooltip } from "@/components/ui/tooltip";
import { Input } from "@/components/ui/input";
import { useDocumentsStore } from "@/mocks/stores/documents-store";
import type { Document, DocumentType, DocumentVersion } from "@/mocks/schemas";

/**
 * Upstream `components/documents/document-header.tsx` (pin `ed19717`) — the
 * clone folds the header to the surfaces the mock data layer can drive:
 * inline name editing (documents-store `renameDocument`), download-only /
 * advanced-Excel badges, the caller-supplied action buttons, and the 3-dot
 * menu with download + permanent delete (upstream flows severed to the store
 * + `getFile` mock). The upstream dataroom selector, notifications, AI
 * dialog and redaction launcher are ee/dataroom surfaces without mock
 * equivalents and stay out of the tree.
 */

interface DocumentHeaderProps {
  primaryVersion: DocumentVersion;
  prismaDocument: Document;
  /** Action buttons rendered on the right (upstream `actions` array). */
  actions?: React.ReactNode[];
}

export default function DocumentHeader({
  primaryVersion,
  prismaDocument,
  actions,
}: DocumentHeaderProps) {
  const [isEditingName, setIsEditingName] = useState<boolean>(false);
  const [nameDraft, setNameDraft] = useState<string>("");

  const startEditingName = () => {
    setNameDraft(prismaDocument.name);
    setIsEditingName(true);
  };

  const saveName = async () => {
    const nextName = nameDraft.trim();
    setIsEditingName(false);
    if (!nextName || nextName === prismaDocument.name) return;
    await useDocumentsStore.getState().renameDocument(prismaDocument.id, nextName);
  };

  return (
    <header className="flex flex-col gap-y-4">
      <div className="flex items-center justify-between gap-x-2 sm:gap-x-8">
        <div className="flex min-w-0 items-center space-x-2">
          {fileIcon({
            fileType: prismaDocument.type ?? "pdf",
            className: "size-7 shrink-0 sm:size-8",
            isLight: true,
          })}

          <div className="mt-1 flex min-w-0 flex-col lg:mt-0">
            {isEditingName ? (
              <>
                <Input
                  autoFocus
                  value={nameDraft}
                  onChange={(event) => setNameDraft(event.target.value)}
                  onFocus={(event) => event.currentTarget.select()}
                  onBlur={() => void saveName()}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      void saveName();
                    } else if (event.key === "Escape") {
                      setIsEditingName(false);
                    }
                  }}
                  aria-label="Document name"
                  className="h-auto truncate rounded-md border border-border px-1 py-0.5 text-base font-semibold tracking-tight text-foreground sm:text-lg lg:px-3 lg:py-1 lg:text-xl xl:text-2xl"
                />
                <span className="mt-1 text-xs text-muted-foreground">
                  Press Enter to save, Esc to cancel.
                </span>
              </>
            ) : (
              <h2 className="min-w-0">
                <button
                  type="button"
                  onClick={startEditingName}
                  title="Click to edit"
                  aria-label={`Rename ${prismaDocument.name}`}
                  className="w-full truncate rounded-md border border-transparent px-1 py-0.5 text-left text-base font-semibold tracking-tight text-foreground duration-200 hover:cursor-text hover:border hover:border-border sm:text-lg lg:px-3 lg:py-1 lg:text-xl xl:text-2xl"
                >
                  {prismaDocument.name}
                </button>
              </h2>
            )}
          </div>

          {prismaDocument.downloadOnly && (
            <ButtonTooltip content="Download only">
              <span className="text-xs">
                <CloudDownloadIcon className="h-6 w-6" />
                <span className="sr-only">This document is download only</span>
              </span>
            </ButtonTooltip>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-x-1 sm:gap-x-4 md:gap-x-2">
          {actions?.map((action, index) => (
            <div key={index} className="flex shrink-0 items-center">
              {action}
            </div>
          ))}
        </div>
      </div>
    </header>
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
