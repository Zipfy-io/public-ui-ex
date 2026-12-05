"use client";

/**
 * Mock upload-progress context (MOCK-009.1) — the state machine behind the
 * severed upstream `context/upload-progress-context` (repo pin `ed19717`).
 *
 * Each tracked upload owns a lifecycle (`uploading` → `processing` → `done` /
 * `error`) driven by the MOCK-008 upload engine's chunked progress ticks;
 * consumers (upload dialogs, the upload notification popover) render off the
 * context's snapshot.
 */

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { runMockUpload } from "@/mocks/api/upload-engine";
import type { UploadProgressTick } from "@/mocks/api/upload-engine";
import { simulateAsync } from "@/mocks/simulate-async";

export type MockUploadStatus = "uploading" | "processing" | "done" | "error";

export interface MockUploadProgressEntry {
  id: string;
  name: string;
  size: number;
  percent: number;
  status: MockUploadStatus;
}

export interface MockUploadProgressContextValue {
  uploads: MockUploadProgressEntry[];
  /** Starts a tracked upload; resolves with the storage result's data key. */
  startUpload: (file: File, teamId: string) => Promise<string | null>;
  dismissUpload: (id: string) => void;
  clearCompleted: () => void;
}

const MockUploadProgressContext =
  createContext<MockUploadProgressContextValue | null>(null);

let uploadCounter = 0;

export interface MockUploadProgressProviderProps {
  children: ReactNode;
}

export function MockUploadProgressProvider({
  children,
}: MockUploadProgressProviderProps) {
  const [uploads, setUploads] = useState<MockUploadProgressEntry[]>([]);
  const uploadsRef = useRef<MockUploadProgressEntry[]>([]);
  uploadsRef.current = uploads;

  const patchUpload = useCallback(
    (id: string, patch: Partial<MockUploadProgressEntry>) => {
      setUploads((prev) =>
        prev.map((upload) =>
          upload.id === id ? { ...upload, ...patch } : upload,
        ),
      );
    },
    [],
  );

  const startUpload = useCallback<MockUploadProgressContextValue["startUpload"]>(
    async (file, teamId) => {
      uploadCounter += 1;
      const id = `upload_${uploadCounter}`;
      setUploads((prev) => [
        ...prev,
        {
          id,
          name: file.name,
          size: file.size,
          percent: 0,
          status: "uploading",
        },
      ]);

      const onProgress = (tick: UploadProgressTick) => {
        patchUpload(id, { percent: tick.percent });
      };

      try {
        const result = await runMockUpload(file, { teamId, onProgress });
        if (result.type === null || result.data === null) {
          patchUpload(id, { status: "error", percent: 100 });
          return null;
        }
        // Upstream keeps a post-transfer processing window (page rendering);
        // the clone models it as a short simulated phase.
        patchUpload(id, { status: "processing", percent: 100 });
        await simulateAsync(true);
        patchUpload(id, { status: "done" });
        return result.data;
      } catch {
        patchUpload(id, { status: "error" });
        return null;
      }
    },
    [patchUpload],
  );

  const dismissUpload = useCallback((id: string) => {
    setUploads((prev) => prev.filter((upload) => upload.id !== id));
  }, []);

  const clearCompleted = useCallback(() => {
    setUploads((prev) =>
      prev.filter((upload) => upload.status !== "done"),
    );
  }, []);

  const value = useMemo<MockUploadProgressContextValue>(
    () => ({ uploads, startUpload, dismissUpload, clearCompleted }),
    [uploads, startUpload, dismissUpload, clearCompleted],
  );

  return (
    <MockUploadProgressContext.Provider value={value}>
      {children}
    </MockUploadProgressContext.Provider>
  );
}

/**
 * Returns the mock upload-progress context (active uploads + start/dismiss
 * actions). Throws when rendered outside the provider.
 */
export function useUploadProgressContext(): MockUploadProgressContextValue {
  const context = useContext(MockUploadProgressContext);
  if (context === null) {
    throw new Error(
      "useUploadProgressContext must be used within a <MockUploadProgressProvider>",
    );
  }
  return context;
}
