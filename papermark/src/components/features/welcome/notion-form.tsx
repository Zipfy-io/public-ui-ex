"use client";

import { useRouter } from "next/navigation";

import { useState, type FormEvent } from "react";

import { motion } from "motion/react";
import { toast } from "sonner";

import { APP_DOMAIN, STAGGER_CHILD_VARIANTS } from "@/lib/constants";
import { trackMockEvent } from "@/mocks/api/event-sink";
import { importNotionDocument } from "@/mocks/api/upload-engine";
import { useSessionStore } from "@/mocks/stores/session-store";
import { useDocumentsStore } from "@/mocks/stores/documents-store";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

import {
  OnboardingLinkOptions,
  createOnboardingLinkData,
  type OnboardingLinkData,
} from "./containers/onboarding-link-options";

/**
 * Notion import step (upstream `components/welcome/notion-form.tsx`, pin
 * `ed19717`). The importer runs through the MOCK-008
 * `importNotionDocument` engine; the document commit uses the documents
 * store with the notion content type, and the share phase folds the
 * upstream link sheet into the onboarding options. The server-side page-id
 * parser is replaced by the local URL guards below (validation regex
 * verbatim + the 32-hex page-id check).
 */

/** Checks the URL shape and extracts a Notion-style 32-hex page id. */
function parseNotionPageId(url: string | null): string | null {
  if (!url) return null;
  const match = url.match(
    /([a-f0-9]{32}|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})/i,
  );
  return match ? match[1] : null;
}

export default function NotionForm() {
  const router = useRouter();
  const [uploading, setUploading] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [currentLinkId, setCurrentLinkId] = useState<string | null>(null);
  const [currentDocId, setCurrentDocId] = useState<string | null>(null);
  const [notionLink, setNotionLink] = useState<string | null>(null);
  const [linkData, setLinkData] = useState<OnboardingLinkData>(
    createOnboardingLinkData(),
  );
  const currentTeamId = useSessionStore((state) => state.currentTeamId);

  const createNotionFileName = () => {
    // Extract Notion file name from the URL
    const urlSegments = (notionLink as string).split("/")[3];
    // Remove the last hyphen along with the Notion ID
    const extractName = urlSegments ? urlSegments.replace(/-([^/-]+)$/, "") : "";
    const notionFileName = extractName.replaceAll("-", " ") || "Notion Link";

    return notionFileName;
  };

  const handleNotionUpload = async (
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    event.preventDefault();
    const validateNotionPageURL = parseNotionPageId(notionLink);
    // Check if it's a valid URL or not by Regx
    const isValidURL =
      /^(https?:\/\/)?([a-zA-Z0-9-]+\.){1,}[a-zA-Z]{2,}([a-zA-Z0-9-._~:/?#[\]@!$&'()*+,;=]+)?$/;

    // Check if the field is empty or not
    if (!notionLink) {
      toast.error("Please enter a Notion link to proceed.");
      return; // prevent form from submitting
    }
    if (validateNotionPageURL === null || !isValidURL.test(notionLink)) {
      toast.error("Please enter a valid Notion link to proceed.");
      return;
    }

    try {
      setUploading(true);

      const imported = await importNotionDocument({
        notionPageUrl: notionLink,
        teamId: currentTeamId,
      });

      const document = await useDocumentsStore.getState().uploadDocument({
        name: imported.name,
        contentType: "application/notion",
        numPages: imported.pagesImported,
      });
      const link = await useDocumentsStore.getState().createLink(document.id);

      // track the event
      void trackMockEvent("Document Added", {
        documentId: document.id,
        name: document.name,
        fileSize: null,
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

      // redirect to the document page
      setTimeout(() => {
        setCurrentDocId(document.id);
        setCurrentLinkId(link.id);
        setUploading(false);
      }, 2000);
    } catch (error) {
      setUploading(false);
      toast.error(
        "Oops! Can't access the Notion page. Please double-check it's set to 'Public'.",
      );
      console.error(
        "An error occurred while processing the Notion link: ",
        error,
      );
    } finally {
      setNotionLink(null);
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

    // Sever note: the meta-image blob upload is removed; image URLs are kept
    // client-side exactly as entered.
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
      {!currentDocId && (
        <motion.div
          className="z-10 -mt-10 flex flex-col space-y-10"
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
              Share a Notion Page
            </h1>
          </motion.div>
          <motion.div variants={STAGGER_CHILD_VARIANTS}>
            <form
              encType="multipart/form-data"
              onSubmit={(event) => void handleNotionUpload(event)}
              className="flex flex-col"
            >
              <div className="space-y-1 pb-8">
                <Label htmlFor="notion-link">Add Notion Page Link</Label>
                <div className="mt-2">
                  <input
                    type="text"
                    name="notion-link"
                    id="notion-link"
                    placeholder="notion.site/..."
                    className="flex w-full rounded-md border-0 bg-background py-1.5 text-foreground shadow-sm ring-1 ring-inset ring-input placeholder:text-muted-foreground focus:ring-2 focus:ring-inset focus:ring-gray-400 sm:text-sm sm:leading-6"
                    value={notionLink || ""}
                    onChange={(e) => setNotionLink(e.target.value)}
                  />
                </div>
                <small className="text-xs text-muted-foreground">
                  Your Notion page needs to be shared publicly.
                </small>
              </div>
              <div className="flex justify-center">
                <Button
                  type="submit"
                  className="w-full lg:w-1/2"
                  disabled={uploading || !notionLink}
                  loading={uploading}
                >
                  {uploading ? "Saving..." : "Save Notion Link"}
                </Button>
              </div>
            </form>

            <div className="text-center text-xs text-muted-foreground">
              <span>Use our</span>{" "}
              <Button
                variant="link"
                className="px-0 text-xs font-normal text-muted-foreground underline hover:text-gray-700"
                onClick={async () => {
                  setNotionLink(
                    "https://mfts.notion.site/Papermark-7b582345016b42b6951396f6ee626121",
                  );
                }}
              >
                sample Notion link
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}

      {currentDocId && (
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
                      Share document link
                    </Button>
                  </form>
                  <div className="text-center text-xs text-muted-foreground">
                    <span>You can change configurations later</span>
                  </div>
                </div>
              </main>
            )}
          </motion.div>
        </motion.div>
      )}
    </>
  );
}
