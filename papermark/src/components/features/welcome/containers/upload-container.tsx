"use client";

import { usePathname, useSearchParams } from "next/navigation";

import {
  useRef,
  useState,
  type Dispatch,
  type FormEvent,
  type SetStateAction,
} from "react";

import { FileUp } from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";

import { putFile } from "@/lib/files/put-file";
import { STAGGER_CHILD_VARIANTS, SUPPORTED_DOCUMENT_MIME_PREFIXES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { trackMockEvent } from "@/mocks/api/event-sink";
import { useSessionStore } from "@/mocks/stores/session-store";
import { useDocumentsStore } from "@/mocks/stores/documents-store";
import { useDataroomsStore } from "@/mocks/stores/datarooms-store";

import { Button } from "@/components/ui/button";

/**
 * Welcome upload container (upstream `components/welcome/containers/upload-container.tsx`,
 * pin `ed19717`). The browser-upload pipeline runs the full mock engine:
 * `putFile` storage mint → documents-store `uploadDocument` commit →
 * (`addDocumentToDataroom` when uploading into a dataroom) → first access
 * link via `createLink`. Upstream sever edges: the supported-type check folds
 * to the M2 MIME-prefix constant, and the dedicated dataroom link mint folds
 * to the attached document's first access link (the link settings flow then
 * patches it through `updateLinkSettings`). The upstream `DocumentUpload`
 * component folds to the module-local picker below (also consumed by the
 * pitchdeck report upload); the `_example` sample asset is constructed
 * client-side with the same filename/type contract.
 */

export function DocumentUploadPicker({
  currentFile,
  setCurrentFile,
}: {
  currentFile: File | null;
  setCurrentFile: Dispatch<SetStateAction<File | null>>;
}) {
  const [dragActive, setDragActive] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const acceptFile = (candidate: File | null | undefined) => {
    if (!candidate) return;
    setCurrentFile(candidate);
  };

  return (
    <div className="col-span-full">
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
          currentFile
            ? "border-primary bg-secondary"
            : dragActive
              ? "border-primary bg-secondary"
              : "border-gray-300 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-900",
        )}
      >
        <div className="rounded-full border border-white bg-gradient-to-t from-gray-100 p-3">
          <FileUp className="size-6 text-muted-foreground" />
        </div>
        <div className="text-center">
          <p className="text-sm font-medium text-foreground">
            {currentFile
              ? currentFile.name
              : "Click to upload or drag and drop"}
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

/** Minimal single-page PDF replacing the upstream `_example` sample asset. */
function buildSamplePdfFile(): File {
  const pdf = [
    "%PDF-1.4",
    "1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj",
    "2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj",
    "3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]>>endobj",
    "trailer<</Root 1 0 R>>",
    "%%EOF",
  ].join("\n");
  return new File([pdf], "papermark-example-document.pdf", {
    type: "application/pdf",
  });
}

export function UploadContainer({
  currentFile,
  setCurrentFile,
  setCurrentBlob,
  setCurrentLinkId,
  setCurrentDocId,
  dataroomId,
}: {
  currentFile: File | null;
  setCurrentFile: Dispatch<SetStateAction<File | null>>;
  setCurrentBlob: Dispatch<SetStateAction<boolean>>;
  setCurrentLinkId: Dispatch<SetStateAction<string | null>>;
  setCurrentDocId?: Dispatch<SetStateAction<string | null>>;
  dataroomId?: string;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [uploading, setUploading] = useState<boolean>(false);

  const currentTeamId = useSessionStore((state) => state.currentTeamId);

  const handleBrowserUpload = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    // Check if the file is chosen
    if (!currentFile) {
      toast.error("Please select a file to upload.");
      return; // prevent form from submitting
    }

    try {
      setUploading(true);

      const contentType = currentFile.type;
      const supportedFileType = SUPPORTED_DOCUMENT_MIME_PREFIXES.some((prefix) =>
        contentType.startsWith(prefix),
      );

      if (!supportedFileType) {
        setUploading(false);
        toast.error(
          "Unsupported file format. Please upload a PDF, Powerpoint, Excel, or Word file.",
        );
        return;
      }

      const { numPages, fileSize } = await putFile({
        file: currentFile,
        teamId: currentTeamId,
      });

      setCurrentFile(null);
      setCurrentBlob(true);

      const store = useDocumentsStore.getState();
      const document = await store.uploadDocument({
        name: currentFile.name,
        contentType,
        numPages: numPages ?? null,
        fileSize: fileSize ?? null,
      });

      if (dataroomId) {
        // add document to dataroom
        try {
          await useDataroomsStore
            .getState()
            .addDocumentToDataroom(dataroomId, document.id);

          void trackMockEvent("Document Added to Dataroom", {
            documentId: document.id,
            name: document.name,
            numPages: document.numPages,
            path: pathname,
            type: document.type,
            teamId: currentTeamId,
            dataroomId,
          });

          // create link to the attached document (dataroom link mint severed)
          const link = await store.createLink(document.id);
          setCurrentLinkId(link.id);

          void trackMockEvent("Link Added", {
            linkId: link.id,
            dataroomId,
            customDomain: null,
            teamId: currentTeamId,
          });

          setTimeout(() => {
            setUploading(false);
          }, 2000);
        } catch (error) {
          console.error("Error adding document to dataroom:", error);
          toast.error("Failed to add document to dataroom");
          setUploading(false);
          return;
        }
      } else {
        const link = await store.createLink(document.id);

        // track the event
        void trackMockEvent("Document Added", {
          documentId: document.id,
          name: document.name,
          numPages: document.numPages,
          path: pathname,
          type: document.type,
          contentType: document.contentType,
          teamId: currentTeamId,
        });
        void trackMockEvent("Link Added", {
          linkId: link.id,
          documentId: document.id,
          customDomain: null,
          teamId: currentTeamId,
        });

        setTimeout(() => {
          setCurrentDocId && setCurrentDocId(document.id);
          setCurrentLinkId(link.id);
          setUploading(false);
        }, 2000);
      }
    } catch (error) {
      console.error("An error occurred while uploading the file: ", error);
      setCurrentFile(null);
      setUploading(false);
    }
  };

  const uploadKind = searchParams.get("type") ?? "document";

  return (
    <motion.div
      className="z-10 flex flex-col space-y-10 px-5 text-center sm:px-0"
      variants={{
        hidden: { opacity: 0, scale: 0.95 },
        show: {
          opacity: 1,
          scale: 1,
          transition: {
            staggerChildren: 0.2,
          },
        },
      }}
      initial="hidden"
      animate="show"
      exit="hidden"
      transition={{ duration: 0.3, type: "spring" }}
    >
      <motion.div
        variants={STAGGER_CHILD_VARIANTS}
        className="flex flex-col items-center space-y-10 text-center"
      >
        <h1 className="font-display text-balance text-3xl font-semibold text-foreground transition-colors sm:text-4xl">
          {dataroomId
            ? `Upload your first document to your data room`
            : `Upload your ${
                uploadKind === "sales-document"
                  ? "document"
                  : `${uploadKind}`
              }`}
        </h1>
      </motion.div>
      <motion.div variants={STAGGER_CHILD_VARIANTS}>
        <main className="mx-auto mt-8 max-w-md">
          <form
            encType="multipart/form-data"
            onSubmit={(event) => void handleBrowserUpload(event)}
            className="flex flex-col"
          >
            <div className="space-y-12">
              <div className="pb-6">
                <div className="mt-10 grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-6">
                  <DocumentUploadPicker
                    currentFile={currentFile}
                    setCurrentFile={setCurrentFile}
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-center">
              <Button
                type="submit"
                className="w-full"
                loading={uploading}
                disabled={!currentFile}
              >
                {uploading ? "Uploading..." : "Upload Document"}
              </Button>
            </div>
          </form>

          <div className="text-xs text-muted-foreground">
            <span>Use our</span>{" "}
            <Button
              variant="link"
              className="px-0 text-xs font-normal text-muted-foreground underline hover:text-gray-700"
              onClick={() => setCurrentFile(buildSamplePdfFile())}
            >
              sample document
            </Button>
          </div>
        </main>
      </motion.div>
    </motion.div>
  );
}
