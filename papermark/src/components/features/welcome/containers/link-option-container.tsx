"use client";

import { useRouter } from "next/navigation";

import { useState, type FormEvent } from "react";

import { motion } from "motion/react";
import { toast } from "sonner";

import { APP_DOMAIN } from "@/lib/constants";
import { STAGGER_CHILD_VARIANTS } from "@/lib/constants";
import { useDocumentsStore } from "@/mocks/stores/documents-store";

import { OnboardingDataroomLinkOptions } from "./onboarding-dataroom-link-options";
import { OnboardingLinkOptions, type OnboardingLinkData } from "./onboarding-link-options";

import { Button } from "@/components/ui/button";

/**
 * Welcome link-option container (upstream
 * `components/welcome/containers/link-option-container.tsx`, pin `ed19717`).
 * The settings save runs through the documents store's `updateLinkSettings`;
 * the meta-image data-URL upload is severed (data URLs stay client-side).
 * The share URL uses the clone's `APP_DOMAIN` view base.
 */

/** Clipboard + toast pair standing in for the severed clipboard util. */
function copyLinkToClipboard(url: string, message: string) {
  void navigator.clipboard.writeText(url);
  toast.success(message);
}

export function LinkOptionContainer({
  currentLinkId,
  currentDocId,
  currentDataroomId,
  linkData,
  setLinkData,
}: {
  currentLinkId: string | null;
  currentDocId?: string | null;
  currentDataroomId?: string | null;
  linkData: OnboardingLinkData;
  setLinkData: React.Dispatch<React.SetStateAction<OnboardingLinkData>>;
}) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [showLinkSettings, setShowLinkSettings] = useState<boolean>(true);

  const saveAndShare = async () => {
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

    if (currentDataroomId) {
      copyLinkToClipboard(
        `${APP_DOMAIN}/view/${currentLinkId}`,
        `Link copied to clipboard. Redirecting to dataroom page...`,
      );
      router.push(`/datarooms/${currentDataroomId}/documents`);
    } else {
      copyLinkToClipboard(
        `${APP_DOMAIN}/view/${currentLinkId}`,
        `Link copied to clipboard. Redirecting to document page...`,
      );
      router.push(`/documents/${currentDocId}`);
    }
    setIsLoading(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await saveAndShare();
  };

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
        <h1
          className={
            `font-display mx-auto text-center text-3xl font-semibold text-foreground transition-colors sm:text-4xl ` +
            (showLinkSettings ? "" : "max-w-md")
          }
        >
          {showLinkSettings
            ? currentDataroomId
              ? "Configure your dataroom link"
              : "Configure your document link"
            : currentDataroomId
              ? "Securely share your unique dataroom link"
              : "Securely share your unique document link"}
        </h1>
      </motion.div>

      <motion.div variants={STAGGER_CHILD_VARIANTS}>
        {showLinkSettings && (
          <main className="scrollbar-hide max-h-[calc(100dvh-10rem)] min-h-[300px] overflow-y-scroll">
            <div className="flex flex-col justify-center">
              <div className="mx-auto w-full max-w-xs pb-8 text-left sm:max-w-lg">
                {currentDataroomId ? (
                  <OnboardingDataroomLinkOptions
                    data={linkData}
                    setData={setLinkData}
                  />
                ) : (
                  <OnboardingLinkOptions
                    data={linkData}
                    setData={setLinkData}
                    linkType="DOCUMENT_LINK"
                  />
                )}
              </div>
              <div className="mb-4 flex items-center justify-center">
                <Button onClick={() => setShowLinkSettings(false)}>
                  Share {currentDataroomId ? `Dataroom` : `Document`}
                </Button>
              </div>
              <div className="text-center text-xs text-muted-foreground">
                <span>You can always change settings later.</span>
              </div>
            </div>
          </main>
        )}
        {!showLinkSettings &&
          currentLinkId &&
          (currentDocId || currentDataroomId) && (
            <main className="scrollbar-hide max-h-[calc(100dvh-10rem)] min-h-[300px] overflow-y-scroll">
              <div className="flex flex-col justify-center">
                <div className="relative">
                  <div className="flex py-8">
                    <div className="flex w-fit focus-within:z-10">
                      <p className="block rounded-md border-0 bg-secondary px-4 py-1.5 text-left leading-6 text-secondary-foreground md:min-w-[500px]">
                        {`${APP_DOMAIN}/view/${currentLinkId}`}
                      </p>
                    </div>
                  </div>
                </div>
                <form
                  onSubmit={(event) => void handleSubmit(event)}
                  className="mb-4 flex items-center justify-center"
                >
                  <Button type="submit" loading={isLoading}>
                    Copy &amp; Share
                  </Button>
                </form>
                {!currentDataroomId && (
                  <div className="text-center text-xs text-muted-foreground">
                    <span>To see page by page analytics</span>
                  </div>
                )}
              </div>
            </main>
          )}
      </motion.div>
    </motion.div>
  );
}
