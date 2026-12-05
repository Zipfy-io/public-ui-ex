/**
 * Mock upload-progress hook (MOCK-009.1) — the narrow read surface over the
 * MOCK-009 provider contexts, mirroring how the upstream upload flows consume
 * the progress + pending-uploads contexts through one hook.
 *
 * Must be rendered inside `<MockUploadProgressProvider>`; the pending-uploads
 * helpers are optional (null when that provider is not mounted).
 */

import { usePendingUploadsContextOptional } from "@/mocks/providers/pending-uploads-provider";
import type { MockPendingUploadsContextValue } from "@/mocks/providers/pending-uploads-provider";
import { useUploadProgressContext } from "@/mocks/providers/upload-progress-provider";
import type { MockUploadProgressContextValue } from "@/mocks/providers/upload-progress-provider";

export type {
  MockUploadProgressEntry,
  MockUploadStatus,
} from "@/mocks/providers/upload-progress-provider";
export type {
  MockPendingUploadEntry,
  MockPendingUploadPhase,
} from "@/mocks/providers/pending-uploads-provider";

export interface UseMockUploadProgressResult {
  /** Progress state machine (active uploads + start/dismiss actions). */
  progress: MockUploadProgressContextValue;
  /** Optimistic document entries (null outside the pending-uploads provider). */
  pending: MockPendingUploadsContextValue | null;
}

/**
 * Master upload-flow hook: the upload-progress state machine plus, when
 * available, the pending-uploads optimistic-entry helpers.
 */
export function useMockUploadProgress(): UseMockUploadProgressResult {
  const progress = useUploadProgressContext();
  const pending = usePendingUploadsContextOptional();
  return { progress, pending };
}
