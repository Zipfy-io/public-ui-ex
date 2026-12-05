"use client";

import { useRouter, useSearchParams } from "next/navigation";

import { useEffect, useState, type FormEvent } from "react";

import Cookies from "js-cookie";
import { motion } from "motion/react";
import { toast } from "sonner";

import { putFile } from "@/lib/files/put-file";
import { APP_DOMAIN, STAGGER_CHILD_VARIANTS, SUPPORTED_DOCUMENT_MIME_PREFIXES } from "@/lib/constants";
import { trackMockEvent } from "@/mocks/api/event-sink";
import { useSessionStore } from "@/mocks/stores/session-store";
import { useDocumentsStore } from "@/mocks/stores/documents-store";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import { DocumentUploadPicker } from "./containers/upload-container";
import {
  OnboardingLinkOptions,
  createOnboardingLinkData,
  type OnboardingLinkData,
} from "./containers/onboarding-link-options";

/**
 * Pitchdeck report upload (upstream `components/welcome/special-upload.tsx`,
 * pin `ed19717` — the DeckGeneratorUpload flow). The saved-report cookie
 * handshake is preserved verbatim (`js-cookie` `savedReport` → File
 * prefill); the upload pipeline runs the mock engine exactly like the
 * generic upload container, and the share phase folds the upstream link
 * sheet into the onboarding options.
 */
export default function SpecialUpload() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const groupId = searchParams.get("groupId");
  const [uploading, setUploading] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [currentFile, setCurrentFile] = useState<File | null>(null);
  const [currentBlob, setCurrentBlob] = useState<boolean>(false);
  const [currentLinkId, setCurrentLinkId] = useState<string | null>(null);
  const [currentDocId, setCurrentDocId] = useState<string | null>(null);
  const [linkData, setLinkData] = useState<OnboardingLinkData>(
    createOnboardingLinkData(groupId),
  );

  const currentTeamId = useSessionStore((state) => state.currentTeamId);

  // When the user enters this page, it will fetch the reportUrl from the cookies with js-cookie, then it will use putFile to upload the file to the server
  useEffect(() => {
    const reportUrl = Cookies.get("savedReport");
    if (reportUrl) {
      fetch(reportUrl)
        .then((response) => response.blob())
        .then((blob) => {
          const file = new File([blob], "Pitchdeck.pdf", {
            type: "application/pdf",
          });
          setCurrentFile(file);
        })
        .catch((error) => console.error("Error fetching report:", error));

      // Cookies.remove("reportUrl");
    }
  }, []);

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
          "Unsupported file format. Please upload a PDF or Excel file.",
        );
        return;
      }

      const { numPages, fileSize } = await putFile({
        file: currentFile,
        teamId: currentTeamId,
      });

      setCurrentFile(null);
      setCurrentBlob(true);

      const document = await useDocumentsStore.getState().uploadDocument({
        name: currentFile.name,
        contentType,
        numPages: numPages ?? null,
        fileSize: fileSize ?? null,
      });

      const link = await useDocumentsStore.getState().createLink(document.id);

      // track the event
      void trackMockEvent("Document Added", {
        documentId: document.id,
        name: document.name,
        numPages: document.numPages,
        path: "/welcome",
        type: document.type,
        teamId: currentTeamId,
      });
      void trackMockEvent("Link Added", {
        linkId: link.id,
        documentId: document.id,
        customDomain: null,
        teamId: currentTeamId,
      });

      setTimeout(() => {
        setCurrentDocId(document.id);
        setCurrentLinkId(link.id);
        setUploading(false);
      }, 2000);
    } catch (error) {
      console.error("An error occurred while uploading the file: ", error);
      setCurrentFile(null);
      setUploading(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!currentLinkId) {
      toast.error("We couldn't find the link to update. Please try again.");
      return;
    }

    setIsLoading(true);

    const updated = await useDocumentsStore
      .getState()
      .updateLinkSettings(currentLinkId, { ...linkData });

    if (!updated) {
      toast.error("We couldn't save the link settings. Please try again.");
      setIsLoading(false);
      return;
    }

    void navigator.clipboard.writeText(`${APP_DOMAIN}/view/${currentLinkId}`);
    toast.success("Link copied to clipboard. Redirecting to document page...");

    router.push(`/documents/${currentDocId}`);
    setIsLoading(false);
  };

  return (
    <>
      {!currentBlob && (
        <motion.div
          className="z-10 flex flex-col space-y-10 text-center"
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
            <h1 className="font-display text-3xl font-semibold text-foreground transition-colors sm:text-4xl">
              {`Upload your ${
                searchParams.get("type") ? searchParams.get("type") : "document"
              }`}
            </h1>
          </motion.div>
          <motion.div variants={STAGGER_CHILD_VARIANTS}>
            <main className="mt-8">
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
            </main>
          </motion.div>
        </motion.div>
      )}

      {currentBlob && (
        <motion.div
          className="z-10 flex flex-col space-y-10 text-center"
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
            <h1 className="font-display text-3xl font-semibold text-foreground transition-colors sm:text-4xl">
              Share your unique link
            </h1>
          </motion.div>

          <motion.div variants={STAGGER_CHILD_VARIANTS}>
            {!currentLinkId && (
              <main className="min-h-[300px]">
                <div className="flex flex-col justify-center">
                  <div className="flex py-8">
                    <div className="flex w-full focus-within:z-10">
                      <Skeleton className="h-6 w-full" />
                    </div>
                  </div>
                </div>
              </main>
            )}
            {currentLinkId && currentDocId && (
              <main className="scrollbar-hide max-h-[calc(100dvh-10rem)] min-h-[300px] overflow-y-scroll">
                <div className="flex flex-col justify-center">
                  <div className="relative">
                    <div className="flex py-8">
                      <div className="flex w-full max-w-xs focus-within:z-10 sm:max-w-lg">
                        <p className="block w-full overflow-y-scroll rounded-md border-0 bg-secondary px-4 py-1.5 text-left leading-6 text-secondary-foreground md:min-w-[500px]">
                          {`${APP_DOMAIN}/view/${currentLinkId}`}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="mx-auto w-full max-w-xs pb-8 text-left sm:max-w-lg">
                    <Accordion type="single" collapsible>
                      <AccordionItem value="item-1" className="border-none">
                        <AccordionTrigger className="space-x-2 rounded-lg py-0">
                          <span className="text-sm font-medium leading-6 text-foreground">
                            Configure Link Options
                          </span>
                        </AccordionTrigger>
                        <AccordionContent className="first:pt-5">
                          <OnboardingLinkOptions
                            data={linkData}
                            setData={setLinkData}
                            linkType="DOCUMENT_LINK"
                          />
                        </AccordionContent>
                      </AccordionItem>
                    </Accordion>
                  </div>
                  <form
                    onSubmit={(event) => void handleSubmit(event)}
                    className="mb-4 flex items-center justify-center"
                  >
                    <Button type="submit" loading={isLoading}>
                      Share Document
                    </Button>
                  </form>
                </div>
              </main>
            )}
          </motion.div>
        </motion.div>
      )}
    </>
  );
}
