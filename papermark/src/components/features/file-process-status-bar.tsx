"use client";

/**
 * House fold of upstream `components/documents/file-process-status-bar.tsx`
 * (pin `ed19717`) — the compact processing banner under document cards whose
 * primary version has no pages yet (pdf/docs/slides/cad conversions). The
 * upstream polling (`/api/jobs/:versionId/status`) severs to a deterministic
 * staged simulation that completes after ~900ms; the callback contract
 * (`mutateDocument`, `onProcessingChange`) is preserved.
 */

import { useEffect, useState } from "react";

import { LoaderCircleIcon } from "lucide-react";

import { cn } from "@/lib/utils";

interface FileProcessStatusBarProps {
  documentVersionId: string;
  className?: string;
  mutateDocument?: () => void;
  onProcessingChange?: (processing: boolean) => void;
}

const STAGES = ["Uploading", "Processing", "Generating previews"];

export default function FileProcessStatusBar({
  documentVersionId,
  className,
  mutateDocument,
  onProcessingChange,
}: FileProcessStatusBarProps) {
  const [stageIndex, setStageIndex] = useState(0);

  useEffect(() => {
    onProcessingChange?.(true);
    const timers = [
      setTimeout(() => setStageIndex(1), 300),
      setTimeout(() => setStageIndex(2), 600),
      setTimeout(() => {
        onProcessingChange?.(false);
        mutateDocument?.();
      }, 900),
    ];
    return () => {
      timers.forEach(clearTimeout);
      onProcessingChange?.(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentVersionId]);

  return (
    <div
      className={cn(
        "flex items-center justify-center gap-x-2 bg-gray-50 px-3 py-2 text-xs text-gray-600 dark:bg-gray-900 dark:text-gray-400",
        className,
      )}
    >
      <LoaderCircleIcon className="h-3 w-3 animate-spin" />
      <span>{STAGES[stageIndex]}…</span>
    </div>
  );
}
