"use client";

import { useRouter, useSearchParams } from "next/navigation";

import { Suspense, useMemo } from "react";

import { ArrowLeft as ArrowLeftIcon } from "lucide-react";
import { AnimatePresence } from "motion/react";

import { NewDocumentStepper } from "@/components/features/new-document-stepper";
import { Button } from "@/components/ui/button";
import { useFolders } from "@/mocks/hooks/use-mock-documents";
import { useSessionStore } from "@/mocks/stores/session-store";

/**
 * PAGE-0603 (pin `ed19717`): upstream `pages/documents/new.tsx` — the
 * new-document onboarding surface with the blurred gradient blob backdrop.
 * The clone folds the flow into the App Router at
 * `/(dash)/dashboard/documents/new`; the welcome-component composition tree
 * becomes the `NewDocumentStepper` (Upload → Details → Done). The verbatim
 * `AnimatePresence` shell branches on the `?type=` query: launched for a
 * specific upload kind it shows the back + skip chrome, otherwise it renders
 * the plain stepper (the upstream `DeckGeneratorUpload` default branch).
 */

export default function DocumentNewPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex h-screen max-w-3xl flex-col items-center justify-center overflow-x-hidden" />
      }
    >
      <DocumentNewContent />
    </Suspense>
  );
}

function DocumentNewContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const typeParam = searchParams.get("type");
  const { folders, loading } = useFolders();
  const currentTeamId = useSessionStore((state) => state.currentTeamId);

  const flatFolders = useMemo(() => {
    const flat: FolderTreeFlatNode[] = [];
    const walk = (nodes: ReturnType<typeof useFolders>["folders"]) => {
      for (const node of nodes) {
        flat.push(node);
        walk(node.childFolders);
      }
    };
    walk(folders);
    return flat;
  }, [folders]);

  return (
    <div className="mx-auto flex h-screen max-w-3xl flex-col items-center justify-center overflow-x-hidden">
      <div
        className="absolute inset-x-0 top-10 -z-10 flex transform-gpu justify-center overflow-hidden blur-3xl"
        aria-hidden="true"
      >
        <div
          className="aspect-[1108/632] w-[69.25rem] flex-none bg-gradient-to-r from-[#80caff] to-[#4f46e5] opacity-20"
          style={{
            clipPath:
              "polygon(73.6% 51.7%, 91.7% 11.8%, 100% 46.4%, 97.4% 82.2%, 92.5% 84.9%, 75.7% 64%, 55.3% 47.5%, 46.5% 49.4%, 45% 62.9%, 50.3% 87.2%, 21.3% 64.1%, 0.1% 100%, 5.4% 51.1%, 21.4% 63.9%, 58.9% 0.2%, 73.6% 51.7%)",
          }}
        />
      </div>
      <AnimatePresence mode="wait">
        {typeParam ? (
          <>
            <button
              className="group absolute left-2 top-10 z-40 rounded-full p-2 transition-all hover:bg-gray-400 sm:left-10"
              onClick={() => router.back()}
            >
              <ArrowLeftIcon className="h-8 w-8 text-gray-500 group-hover:text-gray-800 group-active:scale-90" />
            </button>

            <Button
              variant={"link"}
              onClick={() => router.push("/dashboard")}
              className="absolute right-2 top-10 z-40 p-2 text-muted-foreground sm:right-10"
            >
              Skip to dashboard
            </Button>
          </>
        ) : null}
      </AnimatePresence>
      {loading ? (
        <div className="h-24 w-full max-w-xl animate-pulse rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-700" />
      ) : (
        <NewDocumentStepper folders={flatFolders} teamId={currentTeamId} />
      )}
    </div>
  );
}

/** Flat folder entry for the destination picker (tree node shape). */
type FolderTreeFlatNode = ReturnType<typeof useFolders>["folders"][number];
