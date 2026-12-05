"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CrownIcon, EyeIcon } from "lucide-react";
import { toast } from "sonner";

import type { JSONContent } from "@tiptap/react";

import { cn, uploadImage } from "@/lib/utils";
import { usePlanFlags } from "@/lib/hooks/use-plan-flags";
import { useDataroomsStore } from "@/mocks/stores/datarooms-store";
import { useSessionStore } from "@/mocks/stores/session-store";
import { useCurrentUser } from "@/mocks/hooks/use-mock-session";
import { useDataroomDocuments } from "@/mocks/hooks/use-mock-datarooms";
import { useDocumentsStore } from "@/mocks/stores/documents-store";
import type { TiptapIntroductionContent, TiptapIntroductionNode } from "@/mocks/stores/datarooms-store";

import { UpgradePlanModal } from "@/components/features/upgrade-plan-modal";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { ButtonTooltip } from "@/components/ui/tooltip";

/**
 * 1:1 port of upstream `components/datarooms/settings/introduction-settings.tsx`
 * (pin `ed19717`) with the data hooks severed to the mock stores: the swr
 * dataroom fetch → the datarooms-store `dataroomSettings` slice
 * (`introductionEnabled` / `introductionContent` Tiptap doc columns), the
 * folders fetch → the dataroom documents rows (auto-generated introduction
 * over the dataroom's document names), `uploadImage` → the lib/utils putFile
 * sever, and the trigger-wrapped `UpgradePlanModal` → the clone's controlled
 * API (pitfall-114 norm). The debounced 1s auto-save keeps the upstream
 * ref-guard shape (initial-load + skip-next passes).
 */

interface IntroductionSettingsProps {
  dataroomId: string;
}

const EMPTY_CONTENT: TiptapIntroductionContent = { type: "doc", content: [] };

/** Auto-generates an introduction over the dataroom's document names. */
function generateIntroductionContent(documents: string[]): TiptapIntroductionContent {
  const content: TiptapIntroductionNode[] = [
    {
      type: "heading",
      attrs: { level: 2 },
      content: [{ type: "text", text: "Welcome to our data room" }],
    },
    {
      type: "paragraph",
      content: [
        {
          type: "text",
          text: "Here you'll find all the documents for this data room. Use the navigation on the left to browse the folders, or start with the documents below.",
        },
      ],
    },
  ];
  if (documents.length > 0) {
    content.push({
      type: "heading",
      attrs: { level: 3 },
      content: [{ type: "text", text: "Getting started" }],
    });
    content.push({
      type: "bulletList",
      content: documents.slice(0, 5).map((name) => ({
        type: "listItem",
        content: [{ type: "paragraph", content: [{ type: "text", text: name }] }],
      })),
    });
    if (documents.length > 5) {
      content.push({
        type: "paragraph",
        content: [
          {
            type: "text",
            text: `…and ${documents.length - 5} more documents. Use the search function to find specific documents quickly.`,
          },
        ],
      });
    }
  }
  return { type: "doc", content };
}

/** Typed Tiptap-JSON renderer for the preview dialog (upstream `renderContent`). */
function renderInlineContent(nodes: TiptapIntroductionNode[] | undefined): ReactNode {
  if (!nodes) return null;
  return nodes.map((node, index) => {
    if (node.type === "hardBreak") {
      return <br key={index} />;
    }
    if (node.type === "image") {
      return (
        <img
          key={index}
          src={typeof node.attrs?.src === "string" ? node.attrs.src : ""}
          alt={typeof node.attrs?.alt === "string" ? node.attrs.alt : ""}
          className="max-w-full rounded-lg border border-gray-200 dark:border-gray-800"
        />
      );
    }
    let rendered: ReactNode = node.text ?? renderInlineContent(node.content);
    if (node.marks) {
      for (const mark of node.marks) {
        if (mark.type === "bold") {
          rendered = <strong key={`${index}-bold`}>{rendered}</strong>;
        } else if (mark.type === "italic") {
          rendered = <em key={`${index}-italic`}>{rendered}</em>;
        } else if (mark.type === "code") {
          rendered = (
            <code
              key={`${index}-code`}
              className="rounded bg-gray-100 px-1 py-0.5 font-mono text-xs dark:bg-gray-800"
            >
              {rendered}
            </code>
          );
        }
      }
    }
    return <Fragment key={index}>{rendered}</Fragment>;
  });
}

function renderContent(content: TiptapIntroductionContent | JSONContent): ReactNode {
  const nodes: TiptapIntroductionNode[] = (content.content ?? []) as TiptapIntroductionNode[];
  return nodes.map((node, index) => {
    const key = `${node.type}-${index}`;
    switch (node.type) {
      case "heading": {
        const level = typeof node.attrs?.level === "number" ? node.attrs.level : 2;
        if (level <= 1) {
          return (
            <h1 key={key} className="mt-4 text-2xl font-bold first:mt-0">
              {renderInlineContent(node.content)}
            </h1>
          );
        }
        if (level === 2) {
          return (
            <h2 key={key} className="mt-4 text-xl font-bold first:mt-0">
              {renderInlineContent(node.content)}
            </h2>
          );
        }
        return (
          <h3 key={key} className="mt-3 text-lg font-semibold first:mt-0">
            {renderInlineContent(node.content)}
          </h3>
        );
      }
      case "paragraph":
        return <p key={key}>{renderInlineContent(node.content)}</p>;
      case "bulletList":
        return (
          <ul key={key} className="ml-5 list-disc space-y-1">
            {renderInlineContent(node.content)}
          </ul>
        );
      case "orderedList":
        return (
          <ol key={key} className="ml-5 list-decimal space-y-1">
            {renderInlineContent(node.content)}
          </ol>
        );
      case "listItem":
        return <li key={key}>{renderContent({ type: "doc", content: node.content ?? [] })}</li>;
      case "blockquote":
        return (
          <blockquote
            key={key}
            className="border-l-2 border-gray-300 pl-3 text-gray-600 dark:border-gray-700 dark:text-gray-400"
          >
            {renderInlineContent(node.content)}
          </blockquote>
        );
      case "codeBlock":
        return (
          <pre
            key={key}
            className="overflow-x-auto rounded-lg bg-gray-100 p-3 font-mono text-xs dark:bg-gray-800"
          >
            {renderInlineContent(node.content)}
          </pre>
        );
      case "image":
        return (
          <img
            key={key}
            src={typeof node.attrs?.src === "string" ? node.attrs.src : ""}
            alt={typeof node.attrs?.alt === "string" ? node.attrs.alt : ""}
            className="max-w-full rounded-lg border border-gray-200 dark:border-gray-800"
          />
        );
      default:
        return <p key={key}>{renderInlineContent(node.content)}</p>;
    }
  });
}

/** Bridges the editor's `JSONContent` to the slice's typed doc shape. */
function toIntroductionContent(json: JSONContent): TiptapIntroductionContent {
  return {
    type: "doc",
    content: Array.isArray(json.content) ? (json.content as TiptapIntroductionNode[]) : [],
  };
}

export default function IntroductionSettings({
  dataroomId,
}: IntroductionSettingsProps) {
  const { isDataroomsPlus, isTrial } = usePlanFlags();
  const teamMembers = useSessionStore((state) => state.teamMembers);
  const currentTeamId = useSessionStore((state) => state.currentTeamId);
  const currentUser = useCurrentUser();
  const isTeamAdmin = useMemo(
    () =>
      teamMembers.some(
        (member) =>
          member.teamId === currentTeamId &&
          member.userId === currentUser?.id &&
          member.role === "ADMIN",
      ),
    [teamMembers, currentTeamId, currentUser?.id],
  );
  const dataroom = useDataroomsStore((state) =>
    state.datarooms.find((candidate) => candidate.id === dataroomId),
  );
  const slice = useDataroomsStore((state) => state.dataroomSettings[dataroomId]);
  const dataroomDocuments = useDataroomDocuments(dataroomId);
  const documents = useDocumentsStore((state) => state.documents);

  const [isFetching, setIsFetching] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [introductionEnabled, setIntroductionEnabled] = useState(false);
  const [introductionContent, setIntroductionContent] =
    useState<TiptapIntroductionContent>(EMPTY_CONTENT);
  const [showPreview, setShowPreview] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const dataroomName = dataroom?.name ?? "Data Room";

  const isFeatureAvailable = isDataroomsPlus || isTrial;
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasInitialLoadRef = useRef(false);
  const skipNextAutosaveRef = useRef(false);

  const documentNames = useMemo(
    () =>
      dataroomDocuments.documents
        .map((row) => documents.find((document) => document.id === row.documentId)?.name)
        .filter((name): name is string => Boolean(name)),
    [dataroomDocuments.documents, documents],
  );

  // Initial load: seed the editor from the slice, auto-generating when empty
  // (the upstream folders?include_documents=true fetch folds to the local
  // dataroom document rows).
  useEffect(() => {
    const timer = setTimeout(() => {
      const existing = slice?.introductionContent;
      if (existing && existing.content.length > 0) {
        setIntroductionContent(existing);
      } else {
        setIntroductionContent(generateIntroductionContent(documentNames));
        skipNextAutosaveRef.current = true;
        if (slice && !slice.introductionEnabled) {
          void useDataroomsStore.getState().updateDataroomSettings(dataroomId, {
            introductionContent: generateIntroductionContent(documentNames),
          });
        }
      }
      setIntroductionEnabled(slice?.introductionEnabled ?? false);
      setIsFetching(false);
      // The one-shot initialization must not re-run on every slice write.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, 300);
    return () => clearTimeout(timer);
  }, [dataroomId]);

  const saveSettings = useCallback(
    async (enabled: boolean, content: TiptapIntroductionContent) => {
      if (!isFeatureAvailable) return;

      setIsSaving(true);
      try {
        await useDataroomsStore.getState().updateDataroomSettings(dataroomId, {
          introductionEnabled: enabled,
          introductionContent: content,
        });
      } catch {
        toast.error("Failed to save introduction settings");
      } finally {
        setIsSaving(false);
      }
    },
    [dataroomId, isFeatureAvailable],
  );

  // Debounced auto-save on content change (upstream 1s debounce + guards).
  useEffect(() => {
    if (!hasInitialLoadRef.current) return;

    if (skipNextAutosaveRef.current) {
      skipNextAutosaveRef.current = false;
      return;
    }

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    saveTimeoutRef.current = setTimeout(() => {
      void saveSettings(introductionEnabled, introductionContent);
    }, 1000);

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [introductionContent, introductionEnabled, saveSettings]);

  // Arm the autosave guards once the initial load pass completes.
  useEffect(() => {
    if (!isFetching) {
      hasInitialLoadRef.current = true;
    }
  }, [isFetching]);

  const handleImageUpload = async (file: File): Promise<string> => {
    return uploadImage(file, "assets");
  };

  const handleToggle = (checked: boolean) => {
    if (!isFeatureAvailable) {
      toast.error("This feature is only available on Data Rooms Plus plan");
      return;
    }
    setIntroductionEnabled(checked);
  };

  const hasContent =
    introductionContent.content && introductionContent.content.length > 0;

  if (isFetching) {
    return (
      <div className="flex items-center justify-center py-10">
        <LoadingSpinner className="h-6 w-6" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div
        className={cn(
          "flex flex-col gap-4 rounded-lg border p-4 transition-colors sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-5",
          introductionEnabled && isFeatureAvailable
            ? "border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/40 dark:bg-emerald-950/20"
            : "border-gray-200 dark:border-gray-800",
        )}
      >
        <div className="flex items-start gap-3">
          <BookOpenGlyph />
          <div className="space-y-1">
            <p className="text-sm font-medium">Introduction page</p>
            <p className="text-sm text-muted-foreground">
              Show a customized introduction page before visitors access the
              documents.
              {isSaving ? " Saving…" : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowPreview(true)}
            disabled={!hasContent}
          >
            <EyeIcon className="mr-1.5 h-4 w-4" />
            Preview
          </Button>
          {isFeatureAvailable ? (
            <Switch
              id="introduction-toggle"
              checked={introductionEnabled}
              onCheckedChange={handleToggle}
              aria-label={
                introductionEnabled
                  ? "Disable introduction page"
                  : "Enable introduction page"
              }
            />
          ) : !isTeamAdmin ? (
            <ButtonTooltip content="Only team admins can upgrade the plan. Contact a team admin to enable this feature.">
              <span tabIndex={0}>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  disabled
                >
                  <CrownIcon className="h-4 w-4" />
                  Upgrade to enable
                </Button>
              </span>
            </ButtonTooltip>
          ) : (
            <>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => setUpgradeOpen(true)}
              >
                <CrownIcon className="h-4 w-4" />
                Upgrade to enable
              </Button>
              <UpgradePlanModal
                open={upgradeOpen}
                setOpen={setUpgradeOpen}
                clickedPlan="datarooms-plus"
                trigger="dataroom_introduction_settings"
              />
            </>
          )}
        </div>
      </div>

      {/* Rich Text Editor */}
      <div className="space-y-2">
        <RichTextEditor
          content={introductionContent}
          onChange={(json) => setIntroductionContent(toIntroductionContent(json))}
          placeholder="Welcome to our data room! Here you'll find..."
          onImageUpload={handleImageUpload}
        />
      </div>

      {/* Preview Dialog */}
      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-hidden border-0 p-0 shadow-2xl sm:max-w-xl sm:rounded-2xl md:max-w-2xl">
          <DialogHeader className="border-b border-gray-100 bg-gray-50 px-4 py-6 dark:border-gray-800 dark:bg-gray-900 sm:px-6">
            <p className="mb-1 text-xs text-muted-foreground">
              This is a preview
            </p>
            <DialogTitle className="text-xl font-semibold">
              Welcome to {dataroomName}
            </DialogTitle>
          </DialogHeader>
          <ScrollArea className="max-h-[55vh] px-4 py-5 sm:px-6">
            <div className="prose prose-sm max-w-none dark:prose-invert">
              {renderContent(introductionContent)}
            </div>
          </ScrollArea>
          <div className="flex justify-end border-t border-gray-100 bg-gray-50 px-4 py-3 dark:border-gray-800 dark:bg-gray-900 sm:px-6 sm:py-4">
            <Button onClick={() => setShowPreview(false)}>
              Continue to Data Room
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function BookOpenGlyph(): ReactNode {
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-emerald-100 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-400">
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 7v14" />
        <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
      </svg>
    </span>
  );
}
