"use client";

/**
 * House fold of upstream `components/documents/add-document-modal.tsx`
 * (pin `ed19717`, ~1.1k lines). The tabbed modal (Document / Notion tabs ×
 * file / web-link upload modes with the paused-subscription banner and
 * template/gallery rails) folds to the core dialog: tab + mode switcher,
 * drag-and-drop file area over the MOCK-008 upload engine, web-link and
 * Notion URL forms, dataroom targeting (`isDataroom` + `dataroomId`) and the
 * verbatim dialog chrome. The doc-type mosaic and template gallery are out
 * of the dataroom items surface's mock scope (documented in the registry).
 */

import { useCallback, useRef, useState } from "react";

import { FileSlidersIcon, GlobeIcon, LinkIcon, UploadIcon } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";

import NotionIcon from "@/components/shared/icons/files/notion";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { runMockUpload } from "@/mocks/api/upload-engine";
import { useMockDocuments } from "@/mocks/hooks/use-mock-documents";
import { useMockDatarooms } from "@/mocks/hooks/use-mock-datarooms";
import { useTeamContext } from "@/mocks/providers/team-provider";

interface AddDocumentModalProps {
  openModal: boolean;
  setAddDocumentModalOpen: (open: boolean) => void;
  defaultTab?: "document" | "notion";
  defaultUploadMode?: "file" | "link";
  isDataroom?: boolean;
  dataroomId?: string;
}

export function AddDocumentModal({
  openModal,
  setAddDocumentModalOpen,
  defaultTab = "document",
  defaultUploadMode = "file",
  isDataroom,
  dataroomId,
}: AddDocumentModalProps) {
  const [tab, setTab] = useState<"document" | "notion">(defaultTab);
  const [uploadMode, setUploadMode] = useState<"file" | "link">(defaultUploadMode);
  const [isDragging, setIsDragging] = useState(false);
  const [webLinkUrl, setWebLinkUrl] = useState("");
  const [notionUrl, setNotionUrl] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const { uploadDocument } = useMockDocuments();
  const { addDocumentToDataroom, dataroomFolders, createDataroomFolder } = useMockDatarooms();
  const teamInfo = useTeamContext();

  const commitFile = useCallback(
    async (file: File) => {
      const relativePath = "webkitRelativePath" in file ? file.webkitRelativePath : "";
      const segments = relativePath ? relativePath.split("/").slice(0, -1) : [];
      let folderId: string | null = null;
      if (isDataroom && dataroomId && segments.length > 0) {
        const rootName = segments[0];
        const existing = dataroomFolders.find(
          (row) => row.dataroomId === dataroomId && row.name === rootName,
        );
        const folder = existing ?? (await createDataroomFolder(dataroomId, rootName, null));
        folderId = folder?.id ?? null;
      }
      await runMockUpload(file, { teamId: teamInfo.currentTeam?.id ?? "" });
      const created = await uploadDocument({
        name: file.name,
        contentType: file.type || "application/octet-stream",
        folderId,
        fileSize: file.size,
      });
      if (isDataroom && dataroomId) {
        await addDocumentToDataroom(dataroomId, created.id);
      }
    },
    [
      addDocumentToDataroom,
      createDataroomFolder,
      dataroomFolders,
      dataroomId,
      isDataroom,
      teamInfo.currentTeam?.id,
      uploadDocument,
    ],
  );

  const handleFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;
      setIsUploading(true);
      const toastId = toast.loading(`Uploading ${files.length} file${files.length > 1 ? "s" : ""}...`);
      try {
        for (const file of files) {
          await commitFile(file);
        }
        toast.success(`Successfully uploaded ${files.length} file${files.length > 1 ? "s" : ""}`, {
          id: toastId,
        });
        setAddDocumentModalOpen(false);
      } catch {
        toast.error("Failed to upload. Try again.", { id: toastId });
      } finally {
        setIsUploading(false);
      }
    },
    [commitFile, setAddDocumentModalOpen],
  );

  const handleWebLink = async () => {
    if (!webLinkUrl.trim()) {
      toast.error("Please enter a link URL.");
      return;
    }
    setIsUploading(true);
    try {
      const created = await uploadDocument({
        name: webLinkUrl.trim(),
        contentType: "text/uri-list",
        folderId: null,
      });
      if (isDataroom && dataroomId) {
        await addDocumentToDataroom(dataroomId, created.id);
      }
      toast.success("Link document created.");
      setWebLinkUrl("");
      setAddDocumentModalOpen(false);
    } finally {
      setIsUploading(false);
    }
  };

  const handleNotion = async () => {
    if (!notionUrl.includes("notion.so")) {
      toast.error("Please enter a valid Notion page URL.");
      return;
    }
    setIsUploading(true);
    try {
      const pageName = notionUrl.split("/").at(-1)?.split("-").slice(-1)[0] ?? "Notion page";
      const created = await uploadDocument({
        name: decodeURIComponent(pageName).replace(/-/g, " "),
        contentType: "application/notion",
        folderId: null,
      });
      if (isDataroom && dataroomId) {
        await addDocumentToDataroom(dataroomId, created.id);
      }
      toast.success("Notion page added.");
      setNotionUrl("");
      setAddDocumentModalOpen(false);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Dialog open={openModal} onOpenChange={setAddDocumentModalOpen}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader className="text-start">
          <DialogTitle>Add document</DialogTitle>
          <DialogDescription>
            {isDataroom
              ? "Upload files or add links to this data room."
              : "Upload files or add links to your workspace."}
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={tab}
          onValueChange={(value) => setTab(value as "document" | "notion")}
          className="w-full"
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="document">Document</TabsTrigger>
            <TabsTrigger value="notion">Notion</TabsTrigger>
          </TabsList>

          <TabsContent value="document" className="mt-2 space-y-3">
            <div className="flex items-center gap-x-2 text-xs text-muted-foreground">
              <button
                type="button"
                onClick={() => setUploadMode("file")}
                className={cn(
                  "rounded-md px-2 py-1",
                  uploadMode === "file" ? "bg-gray-100 font-semibold dark:bg-muted" : "",
                )}
              >
                <UploadIcon className="mr-1 inline h-3 w-3" />
                Upload file
              </button>
              <button
                type="button"
                onClick={() => setUploadMode("link")}
                className={cn(
                  "rounded-md px-2 py-1",
                  uploadMode === "link" ? "bg-gray-100 font-semibold dark:bg-muted" : "",
                )}
              >
                <LinkIcon className="mr-1 inline h-3 w-3" />
                Add web link
              </button>
            </div>

            {uploadMode === "file" ? (
              <div
                onClick={() => inputRef.current?.click()}
                onDragEnter={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  void handleFiles(e.dataTransfer.files);
                }}
                className={cn(
                  "flex cursor-pointer flex-col items-center justify-center gap-y-2 rounded-lg border border-dashed py-10 text-center",
                  isDragging && "border-gray-900 bg-gray-50 dark:border-gray-100 dark:bg-gray-900",
                )}
              >
                <FileSlidersIcon className="h-8 w-8 text-gray-500" />
                <p className="text-sm font-medium text-foreground">
                  Drag and drop or click to upload
                </p>
                <p className="text-xs text-muted-foreground">PDF, PPTX, XLSX, DOCX and images</p>
                <input
                  ref={inputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) void handleFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center gap-x-2 rounded-lg border px-3 py-2">
                  <GlobeIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <Input
                    value={webLinkUrl}
                    onChange={(e) => setWebLinkUrl(e.target.value)}
                    placeholder="https://example.com/article"
                    className="border-0 p-0 focus-visible:ring-0"
                  />
                </div>
                <Button
                  onClick={() => void handleWebLink()}
                  loading={isUploading}
                  disabled={isUploading || !webLinkUrl.trim()}
                  className="w-full"
                >
                  Add link document
                </Button>
              </div>
            )}
          </TabsContent>

          <TabsContent value="notion" className="mt-2 space-y-3">
            <div className="space-y-2">
              <div className="flex items-center gap-x-2 rounded-lg border px-3 py-2">
                <NotionIcon className="h-4 w-4 shrink-0" />
                <Input
                  value={notionUrl}
                  onChange={(e) => setNotionUrl(e.target.value)}
                  placeholder="https://notion.so/workspace/Page-Title-xxxxxxxx"
                  className="border-0 p-0 focus-visible:ring-0"
                />
              </div>
              <Button
                onClick={() => void handleNotion()}
                loading={isUploading}
                disabled={isUploading || !notionUrl.trim()}
                className="w-full"
              >
                Add Notion page
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
