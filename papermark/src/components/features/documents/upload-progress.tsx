"use client";

/**
 * Fold of upstream `context/upload-progress-context.tsx` (repo pin
 * `ed19717`) — the shared upload-batch / rejected-files / cancel surface the
 * dataroom items page wires `UploadZone` through. The upstream tus-transport
 * bookkeeping severs to a batch-state machine over the MOCK-008 upload
 * engine's ticked progress; the trigger registry (openFilesPicker /
 * openFolderPicker) keeps the "Add" dropdown working while no zone is
 * mounted (search-results view).
 */

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";

export interface RejectedFile {
  file: File;
  reason: string;
}

export interface UploadBatchItemState {
  itemId: string;
  name: string;
  type: "folder" | "file";
  totalEntries: number;
  completedEntries: number;
  failedEntries: number;
}

export interface UploadBatchState {
  batchId: string;
  items: UploadBatchItemState[];
  startedAt: number;
  totalEntries: number;
  completedEntries: number;
  failedEntries: number;
  cancelled?: boolean;
}

export interface UploadZoneTriggers {
  openFilesPicker: () => void;
  openFolderPicker: () => void;
}

interface UploadProgressContextType {
  uploadBatch: UploadBatchState | null;
  setUploadBatch: React.Dispatch<React.SetStateAction<UploadBatchState | null>>;
  rejectedFiles: RejectedFile[];
  setRejectedFiles: React.Dispatch<React.SetStateAction<RejectedFile[]>>;
  showDrawer: boolean;
  setShowDrawer: (show: boolean) => void;
  cancelUpload: (() => void) | null;
  addCancelFn: (fn: () => void) => void;
  cancelItem: (itemId: string) => void;
  cancelledItemIds: Set<string>;
  cancelledItemIdsRef: RefObject<Set<string>>;
  uploadTriggers: UploadZoneTriggers | null;
  registerUploadTriggers: (triggers: UploadZoneTriggers) => () => void;
}

const UploadProgressContext = createContext<UploadProgressContextType | null>(null);

export function UploadProgressProvider({ children }: { children: ReactNode }) {
  const [uploadBatch, setUploadBatch] = useState<UploadBatchState | null>(null);
  const [rejectedFiles, setRejectedFiles] = useState<RejectedFile[]>([]);
  const [showDrawer, setShowDrawer] = useState(false);
  const [cancelUpload, setCancelUpload] = useState<(() => void) | null>(null);
  const [cancelledItemIds, setCancelledItemIds] = useState<Set<string>>(new Set());
  const cancelledItemIdsRef = useRef(cancelledItemIds);
  cancelledItemIdsRef.current = cancelledItemIds;
  const [uploadTriggers, setUploadTriggers] = useState<UploadZoneTriggers | null>(null);

  const addCancelFn = useCallback((fn: () => void) => {
    setCancelUpload(() => fn);
  }, []);

  const cancelItem = useCallback((itemId: string) => {
    setCancelledItemIds((prev) => new Set(prev).add(itemId));
  }, []);

  const registerUploadTriggers = useCallback((triggers: UploadZoneTriggers) => {
    setUploadTriggers(triggers);
    return () => {
      setUploadTriggers((current) => (current === triggers ? null : current));
    };
  }, []);

  const value = useMemo<UploadProgressContextType>(
    () => ({
      uploadBatch,
      setUploadBatch,
      rejectedFiles,
      setRejectedFiles,
      showDrawer,
      setShowDrawer,
      cancelUpload,
      addCancelFn,
      cancelItem,
      cancelledItemIds,
      cancelledItemIdsRef,
      uploadTriggers,
      registerUploadTriggers,
    }),
    [
      uploadBatch,
      rejectedFiles,
      showDrawer,
      cancelUpload,
      addCancelFn,
      cancelItem,
      cancelledItemIds,
      uploadTriggers,
      registerUploadTriggers,
    ],
  );

  return <UploadProgressContext.Provider value={value}>{children}</UploadProgressContext.Provider>;
}

export function useUploadProgress(): UploadProgressContextType {
  const ctx = useContext(UploadProgressContext);
  if (!ctx) {
    throw new Error("useUploadProgress must be used within UploadProgressProvider");
  }
  return ctx;
}

/** Stable callbacks for wiring UploadZone to the shared upload-progress context. */
export function useUploadCallbacks(): {
  onTraversalStart: (preliminaryItems?: { name: string; isFolder: boolean }[]) => void;
  onUploadBatchStart: (totalEntries: number) => void;
  onUploadBatchUpdate: (completed: number, failed: number) => void;
  onUploadRejected: (rejected: { file: File; reason: string }[]) => void;
  onUploadAborted: () => void;
} {
  const { setUploadBatch, setRejectedFiles, setShowDrawer, addCancelFn } = useUploadProgress();

  const onTraversalStart = useCallback(
    (preliminaryItems?: { name: string; isFolder: boolean }[]) => {
      setUploadBatch((prev) => {
        const isDone =
          prev &&
          (prev.cancelled ||
            (prev.totalEntries > 0 &&
              prev.completedEntries + prev.failedEntries >= prev.totalEntries));
        const baseBatch = isDone ? null : prev;
        if (!preliminaryItems?.length) return baseBatch;
        const newItems: UploadBatchItemState[] = preliminaryItems.map((pi) => ({
          itemId: crypto.randomUUID(),
          name: pi.name,
          type: (pi.isFolder ? "folder" : "file") as "folder" | "file",
          totalEntries: 0,
          completedEntries: 0,
          failedEntries: 0,
        }));
        if (!baseBatch) {
          return {
            batchId: crypto.randomUUID(),
            items: newItems,
            startedAt: Date.now(),
            totalEntries: 0,
            completedEntries: 0,
            failedEntries: 0,
          };
        }
        return { ...baseBatch, items: [...baseBatch.items, ...newItems] };
      });
      setShowDrawer(true);
    },
    [setUploadBatch, setShowDrawer],
  );

  const onUploadBatchStart = useCallback(
    (totalEntries: number) => {
      addCancelFn(() => {
        setUploadBatch((prev) => (prev ? { ...prev, cancelled: true } : prev));
        setShowDrawer(false);
      });
      setUploadBatch((prev) => (prev ? { ...prev, totalEntries } : prev));
    },
    [addCancelFn, setUploadBatch],
  );

  const onUploadBatchUpdate = useCallback(
    (completed: number, failed: number) => {
      setUploadBatch((prev) => (prev ? { ...prev, completedEntries: completed, failedEntries: failed } : prev));
    },
    [setUploadBatch],
  );

  const onUploadRejected = useCallback(
    (rejected: { file: File; reason: string }[]) => {
      setRejectedFiles((prevRejected) => [...prevRejected, ...rejected]);
    },
    [setRejectedFiles],
  );

  const onUploadAborted = useCallback(() => {
    setShowDrawer(false);
    setRejectedFiles([]);
    setUploadBatch(null);
  }, [setShowDrawer, setRejectedFiles, setUploadBatch]);

  return { onTraversalStart, onUploadBatchStart, onUploadBatchUpdate, onUploadRejected, onUploadAborted };
}
