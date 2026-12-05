"use client";

import { useRef, useState } from "react";

import { Check, Copy, FileUp, Link2, LoaderCircle } from "lucide-react";
import { toast } from "sonner";

import { runMockUpload } from "@/mocks/api/upload-engine";
import type { UploadProgressTick } from "@/mocks/api/upload-engine";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { APP_DOMAIN } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { useDocumentsStore } from "@/mocks/stores/documents-store";
import type { Document, FolderWithCount } from "@/mocks/schemas";

/**
 * New-document onboarding stepper (upstream `pages/documents/new.tsx` composes
 * the welcome upload components; the clone folds the flow into a three-step
 * stepper — Upload → Details → Done — styled with the same upstream tokens).
 * Upload actions run the full mock engine lifecycle: `runMockUpload` chunk
 * progress ticks → documents-store `uploadDocument` commit → first access
 * link via `createLink`; the Done step surfaces the minted link with a copy
 * interaction (upstream `DEFAULT_LINK_PROPS` document-link behavior).
 */

export type NewDocumentStep = "upload" | "details" | "done";

export interface NewDocumentStepperProps {
  /** Folders offered in the destination picker (flat, non-deleted). */
  folders: FolderWithCount[];
  /** Seed team id for the mock upload engine. */
  teamId: string;
}

export function NewDocumentStepper({ folders, teamId }: NewDocumentStepperProps) {
  const [step, setStep] = useState<NewDocumentStep>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState("");
  const [folderId, setFolderId] = useState<string>("");
  const [dragActive, setDragActive] = useState(false);
  const [progress, setProgress] = useState<UploadProgressTick | null>(null);
  const [created, setCreated] = useState<{ document: Document; linkUrl: string } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const acceptFile = (candidate: File | null | undefined) => {
    if (!candidate) return;
    setFile(candidate);
    setName(candidate.name);
    setProgress(null);
    setStep("details");
  };

  if (step === "upload") {
    return (
      <div className="w-full max-w-xl">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => {
            event.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragActive(false);
            acceptFile(event.dataTransfer.files?.[0]);
          }}
          className={cn(
            "flex w-full flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-10 transition-colors",
            dragActive
              ? "border-primary bg-secondary"
              : "border-gray-300 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-900",
          )}
        >
          <div className="rounded-full border border-white bg-gradient-to-t from-gray-100 p-3">
            <FileUp className="size-6 text-muted-foreground" />
          </div>
          <div className="text-center">
            <p className="text-sm font-medium text-foreground">
              Click to upload or drag and drop
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              PDF, XLSX, PPTX up to 30MB
            </p>
          </div>
        </button>
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          accept=".pdf,.xlsx,.xls,.pptx,.doc,.docx"
          onChange={(event) => {
            acceptFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </div>
    );
  }

  if (step === "details") {
    return (
      <div className="w-full max-w-xl space-y-4">
        <div className="space-y-2">
          <label
            htmlFor="document-name"
            className="text-sm font-medium leading-none text-foreground"
          >
            Document name
          </label>
          <Input
            id="document-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Name of your document"
            autoFocus
          />
        </div>
        <div className="space-y-2">
          <label
            htmlFor="document-folder"
            className="text-sm font-medium leading-none text-foreground"
          >
            Folder (optional)
          </label>
          <select
            id="document-folder"
            value={folderId}
            onChange={(event) => setFolderId(event.target.value)}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">No folder</option>
            {folders.map((folder) => (
              <option key={folder.id} value={folder.id}>
                {folder.path}
              </option>
            ))}
          </select>
        </div>
        {progress !== null && (
          <div className="space-y-1">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
              <div
                className="h-full rounded-full bg-[#111827] transition-all duration-200"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Uploading {file?.name} — {progress.percent}% (
              {progress.strategy === "multipart" ? "multipart" : "single"} upload)
            </p>
          </div>
        )}
        <div className="flex items-center justify-between">
          <Button
            variant="ghost"
            disabled={progress !== null}
            onClick={() => {
              setFile(null);
              setName("");
              setFolderId("");
              setProgress(null);
              setStep("upload");
            }}
          >
            Back
          </Button>
          <CreateDocumentButton
            disabled={!name.trim() || progress !== null}
            file={file}
            name={name}
            folderId={folderId || null}
            teamId={teamId}
            onProgress={setProgress}
            onCreated={setCreated}
            onDone={() => setStep("done")}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-xl space-y-4 text-center">
      <div className="mx-auto flex items-center justify-center rounded-full border border-white bg-gradient-to-t from-gray-100 p-3">
        <Link2 className="size-6 text-muted-foreground" />
      </div>
      <div>
        <h3 className="text-lg font-medium text-foreground">
          Document created
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {created?.document.name ?? name} is ready. Share the access link
          below or open it from the dashboard.
        </p>
      </div>
      {created && <CopyLinkRow url={created.linkUrl} />}
      <Button
        onClick={() => {
          setFile(null);
          setName("");
          setFolderId("");
          setProgress(null);
          setCreated(null);
          setStep("upload");
        }}
      >
        Upload another document
      </Button>
    </div>
  );
}

/** Runs the mock upload engine, then commits document + link to the store. */
function CreateDocumentButton({
  disabled,
  file,
  name,
  folderId,
  teamId,
  onProgress,
  onCreated,
  onDone,
}: {
  disabled: boolean;
  file: File | null;
  name: string;
  folderId: string | null;
  teamId: string;
  onProgress: (tick: UploadProgressTick | null) => void;
  onCreated: (created: { document: Document; linkUrl: string }) => void;
  onDone: () => void;
}) {
  const [creating, setCreating] = useState(false);

  const createDocument = async () => {
    if (!file) {
      toast.error("Please select a file to upload.");
      return;
    }
    const store = useDocumentsStore.getState();
    setCreating(true);
    try {
      const upload = await runMockUpload(file, {
        teamId,
        onProgress: (tick) => onProgress(tick),
      });
      if (upload.type === null || upload.data === null) {
        toast.error("Unsupported file format. Please upload a PDF or Excel file.");
        onProgress(null);
        return;
      }

      const document = await store.uploadDocument({
        name: name.trim(),
        contentType: file.type,
        folderId,
        numPages: upload.numPages ?? null,
        fileSize: upload.fileSize ?? file.size,
      });
      const link = await store.createLink(document.id);
      onCreated({
        document,
        linkUrl: `${APP_DOMAIN}/view/${link.slug}`,
      });
      toast.success("Document created");
      onDone();
    } catch {
      toast.error("Failed to create the document. Please try again.");
    } finally {
      setCreating(false);
      onProgress(null);
    }
  };

  return (
    <Button disabled={disabled || creating} onClick={() => void createDocument()}>
      {creating ? (
        <LoaderCircle className="mr-2 size-4 animate-spin" />
      ) : null}
      {creating ? "Creating document..." : "Create document"}
    </Button>
  );
}

/** Upstream link-row pattern: minted URL + copy-to-clipboard interaction. */
function CopyLinkRow({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  const copy = () => {
    navigator.clipboard.writeText(url);
    setCopied(true);
    toast.success("Link copied to clipboard");
  };

  return (
    <div className="mx-auto flex w-full max-w-md items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 p-2 dark:border-gray-700 dark:bg-gray-900">
      <p className="min-w-0 flex-1 truncate text-left text-sm text-muted-foreground">
        {url}
      </p>
      <Button
        variant="outline"
        size="sm"
        className="shrink-0"
        onClick={copy}
      >
        {copied ? (
          <Check className="!size-4 text-emerald-500" />
        ) : (
          <Copy className="!size-4" />
        )}
        {copied ? "Copied" : "Copy"}
      </Button>
    </div>
  );
}
