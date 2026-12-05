"use client";

/**
 * Mock pending-uploads context (MOCK-009.1) — the stand-in for the severed
 * upstream `context/pending-uploads-context` (repo pin `ed19717`).
 *
 * Tracks optimistic document entries while their upload is in flight and
 * commits the real `Document` row into the documents store (MOCK-003) once
 * the transfer finishes, so document lists render the pending placeholder and
 * swap to the real row without a refetch.
 */

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import type { Document } from "@/mocks/schemas";
import { useDocumentsStore } from "@/mocks/stores/documents-store";

export type MockPendingUploadPhase = "pending" | "committed" | "failed";

export interface MockPendingUploadEntry {
  id: string;
  name: string;
  /** Folder the optimistic entry is attached to (`null` = root listing). */
  folderId: string | null;
  phase: MockPendingUploadPhase;
  /** The committed document row (present once `phase` is `"committed"`). */
  document: Document | null;
}

export interface MockPendingUploadsContextValue {
  pendingUploads: MockPendingUploadEntry[];
  /** Registers an optimistic entry and returns its tracking id. */
  addPendingUpload: (name: string, folderId: string | null) => string;
  /** Commits the uploaded file into the documents store. */
  commitPendingUpload: (id: string, file: File) => Promise<Document | null>;
  /** Marks the entry failed (kept for the retry affordance). */
  failPendingUpload: (id: string) => void;
  removePendingUpload: (id: string) => void;
}

const MockPendingUploadsContext =
  createContext<MockPendingUploadsContextValue | null>(null);

let pendingCounter = 0;

export interface MockPendingUploadsProviderProps {
  children: ReactNode;
}

export function MockPendingUploadsProvider({
  children,
}: MockPendingUploadsProviderProps) {
  const [pendingUploads, setPendingUploads] = useState<
    MockPendingUploadEntry[]
  >([]);

  const addPendingUpload = useCallback<MockPendingUploadsContextValue["addPendingUpload"]>(
    (name, folderId) => {
      pendingCounter += 1;
      const id = `pending_${pendingCounter}`;
      setPendingUploads((prev) => [
        ...prev,
        { id, name, folderId, phase: "pending", document: null },
      ]);
      return id;
    },
    [],
  );

  const commitPendingUpload =
    useCallback<MockPendingUploadsContextValue["commitPendingUpload"]>(
      async (id, file) => {
        const document = await useDocumentsStore.getState().uploadDocument({
          name: file.name,
          contentType: file.type || "application/octet-stream",
          fileSize: file.size,
        });
        setPendingUploads((prev) =>
          prev.map((entry) =>
            entry.id === id
              ? { ...entry, phase: document ? "committed" : "failed", document }
              : entry,
          ),
        );
        return document;
      },
    [],
  );

  const failPendingUpload = useCallback((id: string) => {
    setPendingUploads((prev) =>
      prev.map((entry) =>
        entry.id === id ? { ...entry, phase: "failed" } : entry,
      ),
    );
  }, []);

  const removePendingUpload = useCallback((id: string) => {
    setPendingUploads((prev) => prev.filter((entry) => entry.id !== id));
  }, []);

  const value = useMemo<MockPendingUploadsContextValue>(
    () => ({
      pendingUploads,
      addPendingUpload,
      commitPendingUpload,
      failPendingUpload,
      removePendingUpload,
    }),
    [
      pendingUploads,
      addPendingUpload,
      commitPendingUpload,
      failPendingUpload,
      removePendingUpload,
    ],
  );

  return (
    <MockPendingUploadsContext.Provider value={value}>
      {children}
    </MockPendingUploadsContext.Provider>
  );
}

/**
 * Returns the mock pending-uploads context (optimistic entries + commit
 * actions). Throws when rendered outside the provider.
 */
export function usePendingUploadsContext(): MockPendingUploadsContextValue {
  const context = useContext(MockPendingUploadsContext);
  if (context === null) {
    throw new Error(
      "usePendingUploadsContext must be used within a <MockPendingUploadsProvider>",
    );
  }
  return context;
}

/**
 * Tolerant variant for consumers that work with or without the provider
 * mounted (returns `null` instead of throwing).
 */
export function usePendingUploadsContextOptional(): MockPendingUploadsContextValue | null {
  return useContext(MockPendingUploadsContext);
}
