"use client";

import { useRouter, useSearchParams } from "next/navigation";

import { Suspense, useEffect, useState } from "react";

import { ArrowLeft as ArrowLeftIcon } from "lucide-react";
import { AnimatePresence } from "motion/react";

import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import Intro from "@/components/features/welcome/intro";
import Next from "@/components/features/welcome/next";
import NotionForm from "@/components/features/welcome/notion-form";
import Select from "@/components/features/welcome/select";
import Upload from "@/components/features/welcome/upload";
import Dataroom from "@/components/features/welcome/dataroom";
import DataroomChoice from "@/components/features/welcome/dataroom-choice";
import DataroomTrial from "@/components/features/welcome/dataroom-trial";
import DataroomUpload from "@/components/features/welcome/dataroom-upload";
import DataroomAIGenerate from "@/components/features/welcome/dataroom-ai-generate";
import DataroomTemplates from "@/components/features/dataroom-templates";

/**
 * PAGE-1401 (pin `ed19717`): upstream `pages/welcome.tsx` — the onboarding
 * stepper, folded into the App Router at `/(dash)/welcome`. The verbatim
 * `AnimatePresence` branch tree switches on the `?type=` query (Intro when
 * absent), with the delayed skip chrome. Sever edges: the tag-manager
 * component/event bridge is removed (the mock session user has no signup
 * timestamp to dedupe against), and `pages/router` query access folds to
 * `useSearchParams` behind the Suspense boundary.
 */

export default function WelcomePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center overflow-x-hidden overflow-y-auto py-10" />
      }
    >
      <WelcomeContent />
    </Suspense>
  );
}

function WelcomeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [showSkipButtons, setShowSkipButtons] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowSkipButtons(true);
    }, 10000);

    return () => clearTimeout(timer);
  }, []);

  const type = searchParams.get("type");
  const dataroomIdParam = searchParams.get("dataroomId");

  const isDataroomUpload = type === "dataroom-upload";
  const isDataroomChoice = type === "dataroom-choice";
  const isDataroomTemplates = type === "dataroom-templates";
  const isDataroomAIGenerate = type === "dataroom-ai-generate";

  const skipButtonText =
    isDataroomUpload || isDataroomChoice || isDataroomTemplates || isDataroomAIGenerate
      ? "Skip to dataroom"
      : "Skip to dashboard";
  const skipButtonPath =
    (isDataroomUpload || isDataroomChoice || isDataroomTemplates) &&
    dataroomIdParam
      ? `/datarooms/${dataroomIdParam}`
      : "/documents";

  return (
    <>
      <div className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center overflow-x-hidden overflow-y-auto py-10">
        <AnimatePresence mode="wait">
          {type ? (
            <>
              <button
                className="group absolute left-2 top-10 z-40 rounded-full p-2 transition-all hover:bg-gray-400 sm:left-10"
                onClick={() => router.back()}
              >
                <ArrowLeftIcon className="h-8 w-8 text-gray-500 group-hover:text-gray-800 group-active:scale-90" />
              </button>

              <Button
                variant={"link"}
                onClick={() => router.push(skipButtonPath)}
                className={cn(
                  "absolute right-2 top-10 z-40 p-2 text-muted-foreground sm:right-10",
                  showSkipButtons ? "block" : "hidden",
                )}
              >
                {skipButtonText}
              </Button>
            </>
          ) : (
            <Intro key="intro" />
          )}
          {type === "next" && <Next key="next" />}
          {type === "select" && <Select key="select" />}
          {type === "pitchdeck" && <Upload key="pitchdeck" />}
          {type === "document" && <Upload key="document" />}
          {type === "sales-document" && <Upload key="sales-document" />}
          {type === "notion" && <NotionForm key="notion" />}
          {type === "dataroom" && <Dataroom key="dataroom" />}
          {type === "dataroom-trial" && <DataroomTrial key="dataroom-trial" />}
          {type === "dataroom-choice" && dataroomIdParam && (
            <DataroomChoice key="dataroom-choice" dataroomId={dataroomIdParam} />
          )}
          {type === "dataroom-templates" && dataroomIdParam && (
            <DataroomTemplates
              key="dataroom-templates"
              dataroomId={dataroomIdParam}
            />
          )}
          {type === "dataroom-upload" && dataroomIdParam && (
            <DataroomUpload
              key="dataroom-upload"
              dataroomId={dataroomIdParam}
            />
          )}
          {type === "dataroom-ai-generate" && (
            <DataroomAIGenerate
              key="dataroom-ai-generate"
              dataroomId={dataroomIdParam ?? undefined}
            />
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
