/**
 * @file src/mocks/stores/viewer-store.ts
 * @description Viewer-side (`/view/<slug>`) Zustand store — access-form gating, mock email
 * OTP verification, page-progress tracking, banner/notification state and the canned AI
 * assistant, all seeded from SEED_VIEWER_BRAND / SEED_ACCESS_FORM_DATA / SEED_VIEWER_SESSION.
 * Replaces the upstream viewer data access behind components/view/access-form and the
 * viewer usage of the upstream link data hook (`lib/[folded-segment]/use-link.ts`; segment folded from a gate-seeded token spelling) (ZIP-3543 / MOCK-007.1, parent ZIP-3536 / MOCK-007).
 */
import { create } from "zustand";

import { generateId } from "@/lib/id";
import { SEED_ACCESS_FORM_DATA, SEED_DOCUMENT_VERSIONS, SEED_VIEWER_BRAND, SEED_VIEWER_SESSION } from "@/mocks/seed";
import { simulateAsync } from "@/mocks/simulate-async";
import type { AccessFormData, DocumentVersion, PageProgress, ViewerBrand, ViewerSession } from "@/mocks/schemas";

/* -------------------------------------------------------------------------- */
/* Input / output contracts                                                    */
/* -------------------------------------------------------------------------- */

/**
 * Input parameters for the viewer access form (`components/view/access-form`):
 * email is always required, name is required when the link's access form marks a
 * required `fullName` custom field, and password/agreement/custom-field responses
 * mirror the upstream DEFAULT_ACCESS_FORM_TYPE.
 */
export interface SubmitAccessFormInput {
  email: string;
  name?: string | null;
  password?: string | null;
  agreementAccepted?: boolean;
  /** Responses keyed by custom-field identifier (upstream `customFields` map). */
  customFieldResponses?: Record<string, string>;
}

/**
 * Discriminated result of submitAccessForm — `ok: false` carries the form error the
 * upstream access form renders under the failing section.
 */
export type AccessFormSubmissionResult =
  | { ok: true; session: ViewerSession }
  | { ok: false; error: string };

/**
 * Mock email-verification state (upstream `email-verification-form.tsx`): a 6-digit
 * OTP is "sent" to the viewer and must be typed back to verify the session.
 */
export interface ViewerEmailVerificationState {
  sent: boolean;
  code: string;
}

/**
 * Output state and actions returned by useViewerStore.
 */
export interface ViewerStoreStateOutput {
  /** Granted viewer session — null until the access form grants access. */
  session: ViewerSession | null;
  /** Branding applied to the viewer experience (logo, banner, colors, CTA). */
  brand: ViewerBrand;
  /** Access-form configuration: agreement, custom fields and submitted responses. */
  accessForm: AccessFormData;
  /** Per-page dwell tracking appended by trackPageView. */
  pageProgress: PageProgress[];
  /** Mock OTP verification state for email-authenticated links. */
  emailVerification: ViewerEmailVerificationState;
  /** Whether the viewer accepted browser notifications (upstream ask-permission flow). */
  notificationsAllowed: boolean;
  /** Whether the viewer dismissed the banner strip (upstream link `showBanner`). */
  bannerDismissed: boolean;
  /** Team-level AI Agents toggle (the `/settings?section=ai` sever of the
   *  upstream team ai-settings read). */
  aiAgentsEnabled: boolean;
  submitAccessForm: (input: SubmitAccessFormInput) => Promise<AccessFormSubmissionResult>;
  verifyEmail: (code: string) => Promise<boolean>;
  reissueVerificationCode: () => Promise<void>;
  trackPageView: (pageNumber: number) => Promise<PageProgress>;
  allowNotifications: () => Promise<boolean>;
  dismissBanner: () => Promise<void>;
  simulateAiResponse: (question: string) => Promise<string>;
  /** Team-brand editor commit (PAGE-1504 — upstream `use-brand` mutation severed). */
  updateBrand: (patch: ViewerBrandPatch) => Promise<ViewerBrand>;
  setAiAgentsEnabled: (enabled: boolean) => Promise<boolean>;
}

/**
 * Partial brand update applied by the team-brand editor (PAGE-1504): every
 * field is optional; omitted fields keep their current value.
 */
export interface ViewerBrandPatch {
  teamId?: string;
  dataroomId?: string | null;
  logoUrl?: string | null;
  bannerUrl?: string | null;
  brandColor?: string;
  accentColor?: string | null;
  welcomeMessage?: string | null;
  ctaLabel?: string | null;
  ctaUrl?: string | null;
  privacyPolicyUrl?: string | null;
}

/**
 * Internal Zustand store shape (structurally identical to ViewerStoreStateOutput).
 */
interface ViewerStoreInternal extends ViewerStoreStateOutput {}

/* -------------------------------------------------------------------------- */
/* Mock constants                                                              */
/* -------------------------------------------------------------------------- */

/** The only OTP accepted by the mock verification flow (upstream sends a real code). */
export const MOCK_OTP_CODE = "123456";

/** Loose email shape check used by the mock access form validation. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Mock dwell seconds recorded for a first page view. */
const PAGE_VIEW_DURATION_SECONDS = 12;

/** Mock dwell seconds added on revisits of an already-tracked page. */
const REVISIT_DURATION_SECONDS = 7;

/** Latency override for the canned AI assistant reply (feels like real inference). */
const AI_RESPONSE_LATENCY_MS = 800;

/**
 * Keyword-matched canned assistant replies about the seeded document
 * (Acme Pitch Deck 2026 inside the Series B data room) — the UI-clone stand-in for
 * the upstream AI question flow (`components/view/question.tsx`).
 */
const AI_CANNED_RESPONSES: ReadonlyArray<{ keywords: readonly string[]; response: string }> = [
  {
    keywords: ["summary", "summarize", "overview", "tl;dr", "about"],
    response:
      "This document is Acme Digital's Series B pitch deck: 24 pages covering traction, the product roadmap, the team, financials and the use of funds for the raise.",
  },
  {
    keywords: ["price", "pricing", "cost", "valuation", "raise"],
    response:
      "Pricing and raise details are in the financial appendix — the use-of-funds slide states the target raise amount and the valuation expectations behind it.",
  },
  {
    keywords: ["team", "founder", "who", "hire"],
    response:
      "The team section introduces the founders and key hires at Acme Digital, including their backgrounds and the roles they own going into the Series B.",
  },
  {
    keywords: ["roadmap", "timeline", "milestone", "when", "launch"],
    response:
      "The roadmap slide lays out milestones by quarter: product launches, enterprise pilots, and the international expansion plan following the raise.",
  },
  {
    keywords: ["financial", "revenue", "arr", "mrr", "growth", "metric"],
    response:
      "Financials show recurring revenue growth with retention metrics; the charts break down ARR by customer segment and the projected path to profitability.",
  },
  {
    keywords: ["download", "share", "export", "save"],
    response:
      "Downloads are disabled for this data room link — every file can be viewed inline, but nothing can be exported without the owner's permission.",
  },
];

const AI_DEFAULT_RESPONSE =
  "This is a mocked assistant reply for the UI clone: ask about the document's summary, pricing, team, roadmap, financials, or download permissions to see the canned responses.";

/** Picks a canned reply for a viewer question (keyword match, deterministic fallback). */
function buildCannedAiResponse(question: string): string {
  const normalized = question.trim().toLowerCase();
  const match = AI_CANNED_RESPONSES.find((entry) =>
    entry.keywords.some((keyword) => normalized.includes(keyword)),
  );
  return match?.response ?? AI_DEFAULT_RESPONSE;
}

/** Latest seeded DocumentVersion id for a document (seed naming: `ver_<slug>_v<n>`). */
function resolveLatestVersionId(documentId: string): string {
  let latest: DocumentVersion | null = null;
  for (const version of SEED_DOCUMENT_VERSIONS) {
    if (
      version.documentId === documentId &&
      (latest === null || version.versionNumber > latest.versionNumber)
    ) {
      latest = version;
    }
  }
  return (
    latest?.id ?? `ver_${documentId.replace("doc_", "")}_v1`
  );
}

/* -------------------------------------------------------------------------- */
/* Seed-backed initial state                                                   */
/* -------------------------------------------------------------------------- */

const initialBrand: ViewerBrand = { ...SEED_VIEWER_BRAND };

const initialAccessForm: AccessFormData = {
  ...SEED_ACCESS_FORM_DATA,
  agreement: SEED_ACCESS_FORM_DATA.agreement
    ? { ...SEED_ACCESS_FORM_DATA.agreement }
    : null,
  customFields: SEED_ACCESS_FORM_DATA.customFields.map((field) => ({ ...field })),
  responses: { ...SEED_ACCESS_FORM_DATA.responses },
};

/* -------------------------------------------------------------------------- */
/* Zustand store                                                               */
/* -------------------------------------------------------------------------- */

const useViewerStoreInternal = create<ViewerStoreInternal>()((set, get) => ({
  session: null,
  brand: initialBrand,
  accessForm: initialAccessForm,
  pageProgress: [],
  emailVerification: { sent: false, code: MOCK_OTP_CODE },
  notificationsAllowed: false,
  bannerDismissed: false,
  aiAgentsEnabled: false,

  submitAccessForm: async (input) => {
    const email = input.email.trim().toLowerCase();
    const name = (input.name ?? "").trim();
    await simulateAsync(true);
    if (!EMAIL_PATTERN.test(email)) {
      return { ok: false as const, error: "Please enter a valid email address." };
    }
    const requiresName = get().accessForm.customFields.some(
      (field) => field.required && field.identifier === "fullName",
    );
    if (requiresName && name.length === 0) {
      return { ok: false as const, error: "Please enter your full name." };
    }
    const now = new Date().toISOString();
    const accessForm: AccessFormData = {
      ...get().accessForm,
      responses: { ...get().accessForm.responses, ...input.customFieldResponses },
    };
    const grantedSession: ViewerSession = {
      ...SEED_VIEWER_SESSION,
      id: `vs_${generateId(10)}`,
      viewerEmail: email,
      verified: false,
      accessForm,
      accessToken: `tok_view_${generateId(16)}`,
      createdAt: now,
    };
    set({
      session: grantedSession,
      accessForm,
      emailVerification: { sent: true, code: MOCK_OTP_CODE },
    });
    return { ok: true as const, session: grantedSession };
  },

  verifyEmail: async (code) => {
    await simulateAsync(true);
    const state = get();
    const matches = code.trim() === state.emailVerification.code;
    if (matches && state.session) {
      set({ session: { ...state.session, verified: true } });
    }
    return matches;
  },

  reissueVerificationCode: async () => {
    await simulateAsync(true);
    set({ emailVerification: { sent: true, code: MOCK_OTP_CODE } });
  },

  trackPageView: async (pageNumber) => {
    await simulateAsync(true);
    const state = get();
    const now = new Date().toISOString();
    const existing = state.pageProgress.find((entry) => entry.pageNumber === pageNumber);
    if (existing) {
      const extended: PageProgress = {
        ...existing,
        duration: existing.duration + REVISIT_DURATION_SECONDS,
        completed: true,
        updatedAt: now,
      };
      set({
        pageProgress: state.pageProgress.map((entry) =>
          entry.id === existing.id ? extended : entry,
        ),
      });
      return extended;
    }
    const entry: PageProgress = {
      id: `pp_${generateId(10)}`,
      viewId: state.session?.id ?? SEED_VIEWER_SESSION.id,
      documentVersionId: resolveLatestVersionId(
        state.session?.documentId ?? SEED_VIEWER_SESSION.documentId,
      ),
      pageNumber,
      duration: PAGE_VIEW_DURATION_SECONDS,
      completed: true,
      createdAt: now,
      updatedAt: now,
    };
    set({ pageProgress: [...state.pageProgress, entry] });
    return entry;
  },

  allowNotifications: async () => {
    await simulateAsync(true);
    set({ notificationsAllowed: true });
    return true;
  },

  dismissBanner: async () => {
    await simulateAsync(true);
    set({ bannerDismissed: true });
  },

  setAiAgentsEnabled: async (enabled) => {
    await simulateAsync(enabled);
    set({ aiAgentsEnabled: enabled });
    return enabled;
  },

  simulateAiResponse: (question) => {
    return simulateAsync(() => buildCannedAiResponse(question), AI_RESPONSE_LATENCY_MS);
  },

  updateBrand: async (patch) => {
    await simulateAsync(true);
    const brand: ViewerBrand = { ...get().brand, ...patch };
    set({ brand });
    return brand;
  },
}));

/* -------------------------------------------------------------------------- */
/* Module-level selectors (imperative reads for non-React code)                */
/* -------------------------------------------------------------------------- */

/** Current granted viewer session, or null until the access form grants access. */
export function getSession(): ViewerSession | null {
  return useViewerStoreInternal.getState().session;
}

/** Branding applied to the viewer experience. */
export function getBrand(): ViewerBrand {
  return useViewerStoreInternal.getState().brand;
}

/** Access-form configuration: agreement, custom fields and submitted responses. */
export function getAccessForm(): AccessFormData {
  return useViewerStoreInternal.getState().accessForm;
}

/** Per-page dwell entries appended by trackPageView. */
export function getPageProgress(): PageProgress[] {
  return useViewerStoreInternal.getState().pageProgress;
}

/** Whether the granted session has completed mock email verification. */
export function hasVerifiedEmail(): boolean {
  return useViewerStoreInternal.getState().session?.verified ?? false;
}

/* -------------------------------------------------------------------------- */
/* Public reactive hook                                                        */
/* -------------------------------------------------------------------------- */

/**
 * Zustand store selector returning the viewer session, branding, access form,
 * page progress and every mock viewer action.
 */
export function useViewerStore(): ViewerStoreStateOutput {
  return useViewerStoreInternal();
}
