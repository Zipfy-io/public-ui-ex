/**
 * Papermark UI Clone — Mock Data Layer: strict types + zod schemas.
 *
 * 1:1 field-name ports of the upstream papermark/papermark UI data shapes
 * (pin ed19717): `lib/types.ts`, the upstream data-hook response shapes, and the
 * Prisma models the UI consumes (`Document`, `Link`, `View`, `Dataroom`,
 * `Folder`, …) re-declared here without any upstream ORM dependency
 * (Zero Backend Rule). All timestamps are ISO 8601 strings (`Z` suffix)
 * so the whole mock layer stays JSON-serializable for Zustand stores.
 *
 * Domain 1: Session (User, Team, TeamMember, Invitation)
 * Domain 2: Documents (Document, DocumentVersion, Folder, DocumentLink)
 * Domain 3: Analytics (Visit, Visitor, AggregatedStats)
 * Domain 4: Datarooms (Dataroom, DataroomDocument, DataroomGroup, DataroomPermission)
 * Domain 5: Billing (Plan, TrialInfo, Invoice, UsageLimits)
 * Domain 6: Settings (Domain, Tag, Token, Webhook, NotificationPreferences, SamlConfig)
 * Domain 7: Viewer (ViewerSession, AccessFormData, ViewerBrand, PageProgress)
 */

import { z } from "zod";

/* ------------------------------------------------------------------ */
/* Shared primitives                                                   */
/* ------------------------------------------------------------------ */

/** ISO 8601 timestamp string, e.g. `2026-11-16T12:00:00.000Z`. */
export type ISODateString = string;

export const ZISODateString: z.ZodType<ISODateString> = z.string().datetime();

export type BasePlan =
  | "free"
  | "starter"
  | "pro"
  | "trial"
  | "business"
  | "datarooms"
  | "datarooms-plus"
  | "datarooms-premium"
  | "datarooms-unlimited"
  | "enterprise";

export const ZBasePlan: z.ZodType<BasePlan> = z.enum([
  "free",
  "starter",
  "pro",
  "trial",
  "business",
  "datarooms",
  "datarooms-plus",
  "datarooms-premium",
  "datarooms-unlimited",
  "enterprise",
]);

export type PlanCycle = "monthly" | "yearly";

export type TeamRole = "ADMIN" | "MANAGER" | "MEMBER" | "DATAROOM_MEMBER";

export type TeamMemberStatus = "ACTIVE" | "BLOCKED_TRIAL_EXPIRED";

export type DocumentType =
  | "pdf"
  | "notion"
  | "excel"
  | "html"
  | "image"
  | "programmatic";

export type LinkAudienceType = "GENERAL" | "EMAIL_REQUIRED" | "GROUP";

export type LinkType = "DOCUMENT_LINK" | "DATAROOM_LINK";

/** Upstream `lib/types.ts#tagColors` palette. */
export type TagColor =
  | "red"
  | "yellow"
  | "green"
  | "blue"
  | "purple"
  | "pink"
  | "slate"
  | "fuchsia";

export type NotificationType =
  | "DOCUMENT_VIEW"
  | "DATAROOM_VIEW"
  | "BLOCKED_ACCESS"
  | "DATAROOM_UPLOAD"
  | "CONVERSATION_MESSAGE"
  | "DATAROOM_TASK";

export type NotificationFrequency = "IMMEDIATE" | "NEVER";

export type NotificationScope = "ALL" | "MINE_ONLY";

export type CustomFieldType = "TEXT" | "NUMBER" | "DATE" | "DATETIME";

/** Y-axis denomination used by the analytics charts (ported from the
 *  upstream bar-chart/detailed-stats pairing). */
export type StatsDenomination = "views" | "duration";

export type DomainVerificationStatus =
  | "Valid Configuration"
  | "Invalid Configuration"
  | "Pending Verification"
  | "Domain Not Found"
  | "Unknown Error"
  | "Conflicting DNS Records";

/* ------------------------------------------------------------------ */
/* Domain 1 — Session: User, Team, TeamMember, Invitation              */
/* ------------------------------------------------------------------ */

export interface User {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  emailVerified: ISODateString | null;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export const UserSchema = z.object({
  id: z.string(),
  name: z.string().nullable(),
  email: z.string().email(),
  image: z.string().nullable(),
  emailVerified: ZISODateString.nullable(),
  createdAt: ZISODateString,
  updatedAt: ZISODateString,
}) satisfies z.ZodType<User>;

/** Upstream `lib/types.ts#Team` + the Prisma fields the settings UI reads. */
export interface Team {
  id: string;
  name: string;
  logo: string | null;
  /** Upstream plan string, may carry `+drtrial` / `+old` suffixes. */
  plan: string;
  createdAt: ISODateString;
  deletedAt: ISODateString | null;
  enableExcelAdvancedMode: boolean;
  replicateDataroomFolders: boolean;
}

export const TeamSchema = z.object({
  id: z.string(),
  name: z.string(),
  logo: z.string().nullable(),
  plan: z.string(),
  createdAt: ZISODateString,
  deletedAt: ZISODateString.nullable(),
  enableExcelAdvancedMode: z.boolean(),
  replicateDataroomFolders: z.boolean(),
}) satisfies z.ZodType<Team>;

/** Upstream `lib/types.ts#TeamDetail["users"][number]`. */
export interface TeamMember {
  id: string;
  teamId: string;
  userId: string;
  role: TeamRole;
  status: TeamMemberStatus;
  user: {
    name: string | null;
    email: string;
    image: string | null;
  };
  createdAt: ISODateString;
}

export const TeamMemberSchema = z.object({
  id: z.string(),
  teamId: z.string(),
  userId: z.string(),
  role: z.enum(["ADMIN", "MANAGER", "MEMBER", "DATAROOM_MEMBER"]) satisfies z.ZodType<TeamRole>,
  status: z.enum(["ACTIVE", "BLOCKED_TRIAL_EXPIRED"]) satisfies z.ZodType<TeamMemberStatus>,
  user: z.object({
    name: z.string().nullable(),
    email: z.string().email(),
    image: z.string().nullable(),
  }),
  createdAt: ZISODateString,
}) satisfies z.ZodType<TeamMember>;

/** Upstream Prisma `Invitation` (use-invitations.ts response item). */
export interface Invitation {
  id: string;
  email: string;
  role: TeamRole;
  teamId: string;
  /** The inviting user's id. */
  userId: string | null;
  expiresAt: ISODateString;
  createdAt: ISODateString;
}

export const InvitationSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  role: z.enum(["ADMIN", "MANAGER", "MEMBER", "DATAROOM_MEMBER"]),
  teamId: z.string(),
  userId: z.string().nullable(),
  expiresAt: ZISODateString,
  createdAt: ZISODateString,
}) satisfies z.ZodType<Invitation>;

/* ------------------------------------------------------------------ */
/* Domain 2 — Documents: Document, DocumentVersion, Folder, Link       */
/* ------------------------------------------------------------------ */

/** Upstream Prisma `Document` + `DocumentWithLinksAndLinkCountAndViewCount`. */
export interface Document {
  id: string;
  name: string;
  description: string | null;
  folderId: string | null;
  ownerId: string | null;
  contentType: string;
  type: DocumentType;
  versionNumber: number;
  numPages: number | null;
  fileSize: number | null;
  isDownloadAllowed: boolean;
  downloadOnly: boolean;
  hiddenFromToolbox: boolean;
  disableNotification: boolean;
  onlyDirectLinks: boolean;
  language: string | null;
  orderIndex: number | null;
  hierarchicalIndex: string | null;
  teamId: string;
  createdAt: ISODateString;
  updatedAt: ISODateString;
  archivedAt: ISODateString | null;
  deletedAt: ISODateString | null;
  _count: {
    links: number;
    views: number;
    versions: number;
    datarooms: number;
  };
}

export const DocumentSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  folderId: z.string().nullable(),
  ownerId: z.string().nullable(),
  contentType: z.string(),
  type: z.enum(["pdf", "notion", "excel", "html", "image", "programmatic"]) satisfies z.ZodType<DocumentType>,
  versionNumber: z.number().int().positive(),
  numPages: z.number().int().nonnegative().nullable(),
  fileSize: z.number().int().nonnegative().nullable(),
  isDownloadAllowed: z.boolean(),
  downloadOnly: z.boolean(),
  hiddenFromToolbox: z.boolean(),
  disableNotification: z.boolean(),
  onlyDirectLinks: z.boolean(),
  language: z.string().nullable(),
  orderIndex: z.number().int().nullable(),
  hierarchicalIndex: z.string().nullable(),
  teamId: z.string(),
  createdAt: ZISODateString,
  updatedAt: ZISODateString,
  archivedAt: ZISODateString.nullable(),
  deletedAt: ZISODateString.nullable(),
  _count: z.object({
    links: z.number().int().nonnegative(),
    views: z.number().int().nonnegative(),
    versions: z.number().int().nonnegative(),
    datarooms: z.number().int().nonnegative(),
  }),
}) satisfies z.ZodType<Document>;

/** Upstream Prisma `DocumentVersion` (`useDocument().primaryVersion`). */
export interface DocumentVersion {
  id: string;
  documentId: string;
  versionNumber: number;
  type: DocumentType;
  hasPages: boolean;
  numPages: number | null;
  file: string;
  previewFile: string | null;
  isVertical: boolean;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export const DocumentVersionSchema = z.object({
  id: z.string(),
  documentId: z.string(),
  versionNumber: z.number().int().positive(),
  type: z.enum(["pdf", "notion", "excel", "html", "image", "programmatic"]),
  hasPages: z.boolean(),
  numPages: z.number().int().nonnegative().nullable(),
  file: z.string(),
  previewFile: z.string().nullable(),
  isVertical: z.boolean(),
  createdAt: ZISODateString,
  updatedAt: ZISODateString,
}) satisfies z.ZodType<DocumentVersion>;

/** Upstream Prisma `Folder` (see use-folders.ts / FolderWithCountAndPath). */
export interface Folder {
  id: string;
  name: string;
  parentId: string | null;
  teamId: string;
  createdAt: ISODateString;
  updatedAt: ISODateString;
  deletedAt: ISODateString | null;
}

export const FolderSchema = z.object({
  id: z.string(),
  name: z.string(),
  parentId: z.string().nullable(),
  teamId: z.string(),
  createdAt: ZISODateString,
  updatedAt: ZISODateString,
  deletedAt: ZISODateString.nullable(),
}) satisfies z.ZodType<Folder>;

/** Upstream `FolderWithCountAndPath` (documents listing response). */
export interface FolderWithCount extends Folder {
  _count: {
    documents: number;
    childFolders: number;
  };
  path: string;
  folderList: string[];
}

export const FolderWithCountSchema = FolderSchema.extend({
  _count: z.object({
    documents: z.number().int().nonnegative(),
    childFolders: z.number().int().nonnegative(),
  }),
  path: z.string(),
  folderList: z.array(z.string()),
}) satisfies z.ZodType<FolderWithCount>;

/** Upstream `WatermarkConfigSchema` (lib/types.ts). */
export interface WatermarkConfig {
  text: string;
  isTiled: boolean;
  position:
    | "top-left"
    | "top-center"
    | "top-right"
    | "middle-left"
    | "middle-center"
    | "middle-right"
    | "bottom-left"
    | "bottom-center"
    | "bottom-right";
  rotation: 0 | 30 | 45 | 90 | 180;
  color: string;
  fontSize: number;
  opacity: number;
}

export const WatermarkConfigSchema = z.object({
  text: z.string().min(1),
  isTiled: z.boolean(),
  position: z.enum([
    "top-left",
    "top-center",
    "top-right",
    "middle-left",
    "middle-center",
    "middle-right",
    "bottom-left",
    "bottom-center",
    "bottom-right",
  ]),
  rotation: z.union([z.literal(0), z.literal(30), z.literal(45), z.literal(90), z.literal(180)]),
  color: z.string().regex(/^#([0-9A-F]{3}){1,2}$/i),
  fontSize: z.number().positive(),
  opacity: z.number().min(0).max(1),
}) satisfies z.ZodType<WatermarkConfig>;

/** Upstream Prisma `CustomField` (link sheets / access form). */
export interface CustomField {
  id: string;
  type: CustomFieldType;
  identifier: string;
  label: string;
  placeholder: string | null;
  defaultValue: string | null;
  required: boolean;
  readOnly: boolean;
  /** Dataroom/group scope when the field is not team-global. */
  dataroomId: string | null;
}

export const CustomFieldSchema = z.object({
  id: z.string(),
  type: z.enum(["TEXT", "NUMBER", "DATE", "DATETIME"]) satisfies z.ZodType<CustomFieldType>,
  identifier: z.string(),
  label: z.string(),
  placeholder: z.string().nullable(),
  defaultValue: z.string().nullable(),
  required: z.boolean(),
  readOnly: z.boolean(),
  dataroomId: z.string().nullable(),
}) satisfies z.ZodType<CustomField>;

/**
 * Upstream Prisma `Link` merged with the link-sheet option fields
 * (`DEFAULT_LINK_TYPE`) that the UI edits. Used for both document and
 * dataroom links.
 */
export interface DocumentLink {
  id: string;
  name: string | null;
  slug: string;
  linkType: LinkType;
  documentId: string | null;
  dataroomId: string | null;
  domainId: string | null;
  domainSlug: string | null;
  expiresAt: ISODateString | null;
  password: string | null;
  emailProtected: boolean;
  emailAuthenticated: boolean;
  allowDownload: boolean;
  allowList: string[];
  denyList: string[];
  enableNotification: boolean;
  enableFeedback: boolean;
  enableQuestion: boolean;
  questionText: string | null;
  questionType: string | null;
  enableAgreement: boolean;
  agreementId: string | null;
  enableScreenshotProtection: boolean;
  enableConfidentialView: boolean;
  enableCustomMetatag: boolean;
  metaTitle: string | null;
  metaDescription: string | null;
  metaImage: string | null;
  metaFavicon: string | null;
  welcomeMessage: string | null;
  brandId: string | null;
  dataroomBrandId: string | null;
  showBanner: boolean;
  enableWatermark: boolean;
  watermarkConfig: WatermarkConfig | null;
  audienceType: LinkAudienceType;
  groupId: string | null;
  enableConversation: boolean;
  enableUpload: boolean;
  enableIndexFile: boolean;
  isArchived: boolean;
  teamId: string;
  createdAt: ISODateString;
  updatedAt: ISODateString;
  deletedAt: ISODateString | null;
  _count: {
    views: number;
  };
}

export const DocumentLinkSchema = z.object({
  id: z.string(),
  name: z.string().nullable(),
  slug: z.string(),
  linkType: z.enum(["DOCUMENT_LINK", "DATAROOM_LINK"]) satisfies z.ZodType<LinkType>,
  documentId: z.string().nullable(),
  dataroomId: z.string().nullable(),
  domainId: z.string().nullable(),
  domainSlug: z.string().nullable(),
  expiresAt: ZISODateString.nullable(),
  password: z.string().nullable(),
  emailProtected: z.boolean(),
  emailAuthenticated: z.boolean(),
  allowDownload: z.boolean(),
  allowList: z.array(z.string()),
  denyList: z.array(z.string()),
  enableNotification: z.boolean(),
  enableFeedback: z.boolean(),
  enableQuestion: z.boolean(),
  questionText: z.string().nullable(),
  questionType: z.string().nullable(),
  enableAgreement: z.boolean(),
  agreementId: z.string().nullable(),
  enableScreenshotProtection: z.boolean(),
  enableConfidentialView: z.boolean(),
  enableCustomMetatag: z.boolean(),
  metaTitle: z.string().nullable(),
  metaDescription: z.string().nullable(),
  metaImage: z.string().nullable(),
  metaFavicon: z.string().nullable(),
  welcomeMessage: z.string().nullable(),
  brandId: z.string().nullable(),
  dataroomBrandId: z.string().nullable(),
  showBanner: z.boolean(),
  enableWatermark: z.boolean(),
  watermarkConfig: WatermarkConfigSchema.nullable(),
  audienceType: z.enum(["GENERAL", "EMAIL_REQUIRED", "GROUP"]) satisfies z.ZodType<LinkAudienceType>,
  groupId: z.string().nullable(),
  enableConversation: z.boolean(),
  enableUpload: z.boolean(),
  enableIndexFile: z.boolean(),
  isArchived: z.boolean(),
  teamId: z.string(),
  createdAt: ZISODateString,
  updatedAt: ZISODateString,
  deletedAt: ZISODateString.nullable(),
  _count: z.object({
    views: z.number().int().nonnegative(),
  }),
}) satisfies z.ZodType<DocumentLink>;

/* ------------------------------------------------------------------ */
/* Domain 3 — Analytics: Visit, Visitor, AggregatedStats               */
/* ------------------------------------------------------------------ */

/**
 * Upstream Prisma `View` / legacy `Visit` analytics row: geo + user-agent +
 * engagement as consumed by the detailed-stats / visits tables.
 */
export interface Visit {
  id: string;
  documentId: string;
  dataroomId: string | null;
  linkId: string;
  viewerId: string | null;
  viewerEmail: string | null;
  verified: boolean;
  internal: boolean;
  country: string;
  city: string;
  device: string;
  browser: string;
  os: string;
  referrer: string;
  /** Total seconds spent across pages. */
  duration: number;
  /** 0..1 completion rate. */
  completionRate: number;
  isBot: boolean;
  viewedAt: ISODateString;
  createdAt: ISODateString;
}

export const VisitSchema = z.object({
  id: z.string(),
  documentId: z.string(),
  dataroomId: z.string().nullable(),
  linkId: z.string(),
  viewerId: z.string().nullable(),
  viewerEmail: z.string().nullable(),
  verified: z.boolean(),
  internal: z.boolean(),
  country: z.string(),
  city: z.string(),
  device: z.string(),
  browser: z.string(),
  os: z.string(),
  referrer: z.string(),
  duration: z.number().nonnegative(),
  completionRate: z.number().min(0).max(1),
  isBot: z.boolean(),
  viewedAt: ZISODateString,
  createdAt: ZISODateString,
}) satisfies z.ZodType<Visit>;

/** Upstream `components/analytics/visitors-table.tsx#Visitor`. */
export interface Visitor {
  id: string;
  email: string;
  viewerName: string | null;
  verified: boolean;
  internal: boolean;
  totalViews: number;
  uniqueDocuments: number;
  totalDuration: number;
  lastActive: ISODateString;
  createdAt: ISODateString;
}

export const VisitorSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  viewerName: z.string().nullable(),
  verified: z.boolean(),
  internal: z.boolean(),
  totalViews: z.number().int().nonnegative(),
  uniqueDocuments: z.number().int().nonnegative(),
  totalDuration: z.number().nonnegative(),
  lastActive: ZISODateString,
  createdAt: ZISODateString,
}) satisfies z.ZodType<Visitor>;

/** Per-page duration datum (upstream `TStatsData["duration"]["data"]`). */
export interface DurationDatum {
  pageNumber: string;
  avg_duration: number;
}

export const DurationDatumSchema = z.object({
  pageNumber: z.string(),
  avg_duration: z.number().nonnegative(),
}) satisfies z.ZodType<DurationDatum>;

/** Geo / user-agent rollup row used by the analytics breakdown tables. */
export interface StatsBucket {
  key: string;
  views: number;
  visits: number;
  duration: number;
}

export const StatsBucketSchema = z.object({
  key: z.string(),
  views: z.number().int().nonnegative(),
  visits: z.number().int().nonnegative(),
  duration: z.number().nonnegative(),
}) satisfies z.ZodType<StatsBucket>;

/**
 * Aggregated document analytics — port of upstream
 * upstream `TStatsData` extended with the rollup buckets the
 * analytics dashboards render.
 */
export interface AggregatedStats {
  documentId: string;
  dataroomId: string | null;
  totalViews: number;
  totalVisits: number;
  /** Seconds. */
  totalDuration: number;
  avgCompletionRate: number;
  denomination: StatsDenomination;
  views: Visit[];
  duration: {
    data: DurationDatum[];
  };
  byCountry: StatsBucket[];
  byCity: StatsBucket[];
  byDevice: StatsBucket[];
  byBrowser: StatsBucket[];
  byReferrer: StatsBucket[];
  visitorsCount: number;
  lastViewedAt: ISODateString | null;
}

export const AggregatedStatsSchema = z.object({
  documentId: z.string(),
  dataroomId: z.string().nullable(),
  totalViews: z.number().int().nonnegative(),
  totalVisits: z.number().int().nonnegative(),
  totalDuration: z.number().nonnegative(),
  avgCompletionRate: z.number().min(0).max(1),
  denomination: z.enum(["views", "duration"]) satisfies z.ZodType<StatsDenomination>,
  views: z.array(VisitSchema),
  duration: z.object({
    data: z.array(DurationDatumSchema),
  }),
  byCountry: z.array(StatsBucketSchema),
  byCity: z.array(StatsBucketSchema),
  byDevice: z.array(StatsBucketSchema),
  byBrowser: z.array(StatsBucketSchema),
  byReferrer: z.array(StatsBucketSchema),
  visitorsCount: z.number().int().nonnegative(),
  lastViewedAt: ZISODateString.nullable(),
}) satisfies z.ZodType<AggregatedStats>;

/* ------------------------------------------------------------------ */
/* Domain 4 — Datarooms                                                */
/* ------------------------------------------------------------------ */

/** Upstream Prisma `Dataroom` + `DataroomWithCount` (use-datarooms.ts). */
export interface Dataroom {
  id: string;
  name: string;
  description: string | null;
  externalId: string | null;
  teamId: string;
  createdAt: ISODateString;
  updatedAt: ISODateString;
  deletedAt: ISODateString | null;
  frozenAt: ISODateString | null;
  _count: {
    documents: number;
    views: number;
    viewerGroups: number;
    permissionGroups: number;
  };
  activeLinkCount: number;
  lastViewedAt: ISODateString | null;
}

export const DataroomSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  externalId: z.string().nullable(),
  teamId: z.string(),
  createdAt: ZISODateString,
  updatedAt: ZISODateString,
  deletedAt: ZISODateString.nullable(),
  frozenAt: ZISODateString.nullable(),
  _count: z.object({
    documents: z.number().int().nonnegative(),
    views: z.number().int().nonnegative(),
    viewerGroups: z.number().int().nonnegative(),
    permissionGroups: z.number().int().nonnegative(),
  }),
  activeLinkCount: z.number().int().nonnegative(),
  lastViewedAt: ZISODateString.nullable(),
}) satisfies z.ZodType<Dataroom>;

/** Upstream Prisma `DataroomDocument`. */
export interface DataroomDocument {
  id: string;
  dataroomId: string;
  documentId: string;
  folderId: string | null;
  orderIndex: number | null;
  hierarchicalIndex: string | null;
  updatedAt: ISODateString;
  createdAt: ISODateString;
}

export const DataroomDocumentSchema = z.object({
  id: z.string(),
  dataroomId: z.string(),
  documentId: z.string(),
  folderId: z.string().nullable(),
  orderIndex: z.number().int().nullable(),
  hierarchicalIndex: z.string().nullable(),
  updatedAt: ZISODateString,
  createdAt: ZISODateString,
}) satisfies z.ZodType<DataroomDocument>;

/** Upstream Prisma `ViewerGroup` (+ counts, use-dataroom-groups.ts). */
export interface DataroomGroup {
  id: string;
  name: string;
  description: string | null;
  dataroomId: string;
  teamId: string;
  priority: number | null;
  createdAt: ISODateString;
  updatedAt: ISODateString;
  accessControls: DataroomPermission[];
  _count: {
    members: number;
    views: number;
  };
}

export const DataroomGroupSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  dataroomId: z.string(),
  teamId: z.string(),
  priority: z.number().int().nullable(),
  createdAt: ZISODateString,
  updatedAt: ZISODateString,
  accessControls: z.array(z.lazy(() => DataroomPermissionSchema)),
  _count: z.object({
    members: z.number().int().nonnegative(),
    views: z.number().int().nonnegative(),
  }),
}) satisfies z.ZodType<DataroomGroup>;

/** Upstream Prisma `ViewerGroupAccessControls` / permission-group controls. */
export interface DataroomPermission {
  id: string;
  dataroomId: string;
  folderId: string | null;
  documentId: string | null;
  viewerGroupId: string | null;
  permissionGroupId: string | null;
  canViewDocument: boolean;
  canDownloadDocument: boolean;
  canUploadDocument: boolean;
  canComment: boolean;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export const DataroomPermissionSchema = z.object({
  id: z.string(),
  dataroomId: z.string(),
  folderId: z.string().nullable(),
  documentId: z.string().nullable(),
  viewerGroupId: z.string().nullable(),
  permissionGroupId: z.string().nullable(),
  canViewDocument: z.boolean(),
  canDownloadDocument: z.boolean(),
  canUploadDocument: z.boolean(),
  canComment: z.boolean(),
  createdAt: ZISODateString,
  updatedAt: ZISODateString,
}) satisfies z.ZodType<DataroomPermission>;

/* ------------------------------------------------------------------ */
/* Domain 5 — Billing: Plan, TrialInfo, Invoice, UsageLimits           */
/* ------------------------------------------------------------------ */

/** Upstream upstream `PlanResponse`. */
export interface Plan {
  plan: BasePlan;
  /** The raw upstream plan string (may include `+drtrial` / `+old`). */
  originalPlan: string;
  startsAt: ISODateString | null;
  endsAt: ISODateString | null;
  pausedAt: ISODateString | null;
  pauseStartsAt: ISODateString | null;
  pauseEndsAt: ISODateString | null;
  isPaused: boolean;
  cancelledAt: ISODateString | null;
  trialEndsAt: ISODateString | null;
  isCustomer: boolean;
  subscriptionCycle: PlanCycle;
  discount: {
    amountOff: number | null;
    percentOff: number | null;
  } | null;
}

export const PlanSchema = z.object({
  plan: ZBasePlan,
  originalPlan: z.string(),
  startsAt: ZISODateString.nullable(),
  endsAt: ZISODateString.nullable(),
  pausedAt: ZISODateString.nullable(),
  pauseStartsAt: ZISODateString.nullable(),
  pauseEndsAt: ZISODateString.nullable(),
  isPaused: z.boolean(),
  cancelledAt: ZISODateString.nullable(),
  trialEndsAt: ZISODateString.nullable(),
  isCustomer: z.boolean(),
  subscriptionCycle: z.enum(["monthly", "yearly"]) satisfies z.ZodType<PlanCycle>,
  discount: z
    .object({
      amountOff: z.number().nullable(),
      percentOff: z.number().nullable(),
    })
    .nullable(),
}) satisfies z.ZodType<Plan>;

export interface TrialInfo {
  isTrial: boolean;
  plan: BasePlan;
  trialEndsAt: ISODateString | null;
  daysRemaining: number;
}

export const TrialInfoSchema = z.object({
  isTrial: z.boolean(),
  plan: ZBasePlan,
  trialEndsAt: ZISODateString.nullable(),
  daysRemaining: z.number().int().nonnegative(),
}) satisfies z.ZodType<TrialInfo>;

/** Upstream upstream `Invoice` (payment-provider invoice shape). */
export interface Invoice {
  id: string;
  number: string | null;
  status: string | null;
  amount: number;
  currency: string;
  /** Unix epoch seconds (upstream Stripe `created`). */
  created: number;
  invoicePdf: string | null;
  hostedInvoiceUrl: string | null;
  periodStart: number;
  periodEnd: number;
  description: string;
}

export const InvoiceSchema = z.object({
  id: z.string(),
  number: z.string().nullable(),
  status: z.string().nullable(),
  amount: z.number().nonnegative(),
  currency: z.string(),
  created: z.number().int().nonnegative(),
  invoicePdf: z.string().nullable(),
  hostedInvoiceUrl: z.string().nullable(),
  periodStart: z.number().int().nonnegative(),
  periodEnd: z.number().int().nonnegative(),
  description: z.string(),
}) satisfies z.ZodType<Invoice>;

/** Upstream `ee/limits/server.ts#configSchema` + `LimitProps`. */
export interface UsageLimits {
  datarooms: number | null;
  links: number | null;
  documents: number | null;
  users: number | null;
  domains: number | null;
  customDomainOnPro: boolean | null;
  customDomainInDataroom: boolean | null;
  advancedLinkControlsOnPro: boolean | null;
  watermarkOnBusiness: boolean | null;
  agreementOnBusiness: boolean | null;
  conversationsInDataroom: boolean | null;
  linkCustomFields: number | null;
  fileSizeLimits: {
    video: number | null;
    document: number | null;
    image: number | null;
    excel: number | null;
    maxFiles: number | null;
    maxPages: number | null;
  } | null;
  usage: {
    documents: number;
    links: number;
    users: number;
  };
  dataroomUpload: boolean;
}

export const UsageLimitsSchema = z.object({
  datarooms: z.number().int().nullable(),
  links: z.number().int().nullable(),
  documents: z.number().int().nullable(),
  users: z.number().int().nullable(),
  domains: z.number().int().nullable(),
  customDomainOnPro: z.boolean().nullable(),
  customDomainInDataroom: z.boolean().nullable(),
  advancedLinkControlsOnPro: z.boolean().nullable(),
  watermarkOnBusiness: z.boolean().nullable(),
  agreementOnBusiness: z.boolean().nullable(),
  conversationsInDataroom: z.boolean().nullable(),
  linkCustomFields: z.number().int().nullable(),
  fileSizeLimits: z
    .object({
      video: z.number().int().nullable(),
      document: z.number().int().nullable(),
      image: z.number().int().nullable(),
      excel: z.number().int().nullable(),
      maxFiles: z.number().int().nullable(),
      maxPages: z.number().int().nullable(),
    })
    .nullable(),
  usage: z.object({
    documents: z.number().int().nonnegative(),
    links: z.number().int().nonnegative(),
    users: z.number().int().nonnegative(),
  }),
  dataroomUpload: z.boolean(),
}) satisfies z.ZodType<UsageLimits>;

/* ------------------------------------------------------------------ */
/* Domain 6 — Settings: Domain, Tag, Token, Webhook, Notifs, SAML      */
/* ------------------------------------------------------------------ */

/** Upstream Prisma `Domain` (use-domains.ts). */
export interface Domain {
  id: string;
  slug: string;
  teamId: string;
  verified: boolean;
  /** Upstream prisma `Domain.isDefault` mirror (stamped copy-on-boot by the
   *  settings store; the sha-verified seed stays untouched). */
  isDefault?: boolean;
  clicks: number;
  lastChecked: ISODateString | null;
  excludedFromIndex: boolean;
  redirect: string | null;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export const DomainSchema = z.object({
  id: z.string(),
  slug: z.string(),
  teamId: z.string(),
  verified: z.boolean(),
  clicks: z.number().int().nonnegative(),
  lastChecked: ZISODateString.nullable(),
  excludedFromIndex: z.boolean(),
  redirect: z.string().nullable(),
  createdAt: ZISODateString,
  updatedAt: ZISODateString,
}) satisfies z.ZodType<Domain>;

/** Upstream `lib/types.ts#TagProps`. */
export interface Tag {
  id: string;
  name: string;
  description: string | null;
  color: TagColor;
  teamId: string;
  createdAt: ISODateString;
  _count?: {
    items: number;
  };
}

export const TagSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  color: z.enum(["red", "yellow", "green", "blue", "purple", "pink", "slate", "fuchsia"]) satisfies z.ZodType<TagColor>,
  teamId: z.string(),
  createdAt: ZISODateString,
  _count: z.object({ items: z.number().int().nonnegative() }).optional(),
}) satisfies z.ZodType<Tag>;

/** API token as rendered by the settings > developers page. */
export interface Token {
  id: string;
  name: string;
  /** Masked key shown in the UI, e.g. `pm_****9f2c`. */
  partialKey: string;
  hashedKey: string;
  userId: string;
  teamId: string;
  scopes: string[];
  createdAt: ISODateString;
  lastUsed: ISODateString | null;
}

export const TokenSchema = z.object({
  id: z.string(),
  name: z.string(),
  partialKey: z.string(),
  hashedKey: z.string(),
  userId: z.string(),
  teamId: z.string(),
  scopes: z.array(z.string()),
  createdAt: ZISODateString,
  lastUsed: ZISODateString.nullable(),
}) satisfies z.ZodType<Token>;

export type WebhookTrigger =
  | "document.created"
  | "document.updated"
  | "document.deleted"
  | "dataroom.created"
  | "link.created"
  | "link.updated"
  | "link.viewed"
  | "link.downloaded";

export interface Webhook {
  id: string;
  name: string;
  url: string;
  /** Starts with `whsec_` (upstream createWebhookSchema). */
  secret: string;
  triggers: WebhookTrigger[];
  teamId: string;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export const WebhookSchema = z.object({
  id: z.string(),
  name: z.string(),
  url: z.string().url(),
  secret: z.string().startsWith("whsec_"),
  triggers: z.array(
    z.enum([
      "document.created",
      "document.updated",
      "document.deleted",
      "dataroom.created",
      "link.created",
      "link.updated",
      "link.viewed",
      "link.downloaded",
    ]),
  ),
  teamId: z.string(),
  createdAt: ZISODateString,
  updatedAt: ZISODateString,
}) satisfies z.ZodType<Webhook>;

/** Upstream `use-notification-preferences.ts#NotificationPreferencesResponse`. */
export interface NotificationPreferences {
  preferences: Record<
    NotificationType,
    { frequency: NotificationFrequency; scope: NotificationScope }
  >;
  role: TeamRole;
}

export const NotificationPreferencesSchema = z.object({
  preferences: z.object({
    DOCUMENT_VIEW: z.object({ frequency: z.enum(["IMMEDIATE", "NEVER"]), scope: z.enum(["ALL", "MINE_ONLY"]) }),
    DATAROOM_VIEW: z.object({ frequency: z.enum(["IMMEDIATE", "NEVER"]), scope: z.enum(["ALL", "MINE_ONLY"]) }),
    BLOCKED_ACCESS: z.object({ frequency: z.enum(["IMMEDIATE", "NEVER"]), scope: z.enum(["ALL", "MINE_ONLY"]) }),
    DATAROOM_UPLOAD: z.object({ frequency: z.enum(["IMMEDIATE", "NEVER"]), scope: z.enum(["ALL", "MINE_ONLY"]) }),
    CONVERSATION_MESSAGE: z.object({ frequency: z.enum(["IMMEDIATE", "NEVER"]), scope: z.enum(["ALL", "MINE_ONLY"]) }),
    DATAROOM_TASK: z.object({ frequency: z.enum(["IMMEDIATE", "NEVER"]), scope: z.enum(["ALL", "MINE_ONLY"]) }),
  }),
  role: z.enum(["ADMIN", "MANAGER", "MEMBER", "DATAROOM_MEMBER"]),
}) satisfies z.ZodType<NotificationPreferences>;

/** Upstream `use-saml.ts` response shape (Jackson SAML SSO). */
export interface SamlConfig {
  connections: {
    id: string;
    status: string;
    idpMetadata: {
      provider: string;
      entityId: string;
      ssoUrl: string;
    } | null;
  }[];
  issuer: string;
  acs: string;
  ssoEmailDomain: string | null;
  ssoEnforcedAt: ISODateString | null;
  slug: string | null;
  provider: string | null;
  configured: boolean;
}

export const SamlConfigSchema = z.object({
  connections: z.array(
    z.object({
      id: z.string(),
      status: z.string(),
      idpMetadata: z
        .object({
          provider: z.string(),
          entityId: z.string(),
          ssoUrl: z.string(),
        })
        .nullable(),
    }),
  ),
  issuer: z.string(),
  acs: z.string(),
  ssoEmailDomain: z.string().nullable(),
  ssoEnforcedAt: ZISODateString.nullable(),
  slug: z.string().nullable(),
  provider: z.string().nullable(),
  configured: z.boolean(),
}) satisfies z.ZodType<SamlConfig>;

/* ------------------------------------------------------------------ */
/* Domain 7 — Viewer: ViewerSession, AccessFormData, Brand, Progress   */
/* ------------------------------------------------------------------ */

/** Branding applied to a viewer session (Prisma `Brand` / `DataroomBrand`). */
export interface ViewerBrand {
  id: string;
  teamId: string | null;
  dataroomId: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  brandColor: string;
  accentColor: string | null;
  welcomeMessage: string | null;
  ctaLabel: string | null;
  ctaUrl: string | null;
  privacyPolicyUrl: string | null;
}

export const ViewerBrandSchema = z.object({
  id: z.string(),
  teamId: z.string().nullable(),
  dataroomId: z.string().nullable(),
  logoUrl: z.string().nullable(),
  bannerUrl: z.string().nullable(),
  brandColor: z.string().regex(/^#([0-9A-F]{3}){1,2}$/i),
  accentColor: z.string().regex(/^#([0-9A-F]{3}){1,2}$/i).nullable(),
  welcomeMessage: z.string().nullable(),
  ctaLabel: z.string().nullable(),
  ctaUrl: z.string().nullable(),
  privacyPolicyUrl: z.string().nullable(),
}) satisfies z.ZodType<ViewerBrand>;

/** NDA / agreement shown on the viewer access form. */
export interface Agreement {
  id: string;
  name: string;
  content: string;
  version: number | null;
  promptBeforeDownload: boolean;
  updatedAt: ISODateString;
}

export const AgreementSchema = z.object({
  id: z.string(),
  name: z.string(),
  content: z.string(),
  version: z.number().int().nullable(),
  promptBeforeDownload: z.boolean(),
  updatedAt: ZISODateString,
}) satisfies z.ZodType<Agreement>;

/** What the viewer must submit before the document opens. */
export interface AccessFormData {
  agreement: Agreement | null;
  customFields: CustomField[];
  /** Pre-filled responses keyed by custom-field identifier. */
  responses: Record<string, string>;
}

export const AccessFormDataSchema = z.object({
  agreement: AgreementSchema.nullable(),
  customFields: z.array(CustomFieldSchema),
  responses: z.record(z.string()),
}) satisfies z.ZodType<AccessFormData>;

/** The `/view/<slug>` session payload consumed by the viewer layout. */
export interface ViewerSession {
  id: string;
  linkId: string;
  documentId: string;
  dataroomId: string | null;
  viewerId: string | null;
  viewerEmail: string | null;
  verified: boolean;
  hasPassword: boolean;
  allowDownload: boolean;
  showPoweredByBanner: boolean;
  showAccountCreationSlide: boolean;
  welcomeMessage: string | null;
  brand: ViewerBrand | null;
  accessForm: AccessFormData | null;
  accessToken: string;
  expiresAt: ISODateString | null;
  createdAt: ISODateString;
}

export const ViewerSessionSchema = z.object({
  id: z.string(),
  linkId: z.string(),
  documentId: z.string(),
  dataroomId: z.string().nullable(),
  viewerId: z.string().nullable(),
  viewerEmail: z.string().nullable(),
  verified: z.boolean(),
  hasPassword: z.boolean(),
  allowDownload: z.boolean(),
  showPoweredByBanner: z.boolean(),
  showAccountCreationSlide: z.boolean(),
  welcomeMessage: z.string().nullable(),
  brand: ViewerBrandSchema.nullable(),
  accessForm: AccessFormDataSchema.nullable(),
  accessToken: z.string(),
  expiresAt: ZISODateString.nullable(),
  createdAt: ZISODateString,
}) satisfies z.ZodType<ViewerSession>;

/** Per-page dwell tracking inside an active viewer session. */
export interface PageProgress {
  id: string;
  viewId: string;
  documentVersionId: string;
  pageNumber: number;
  /** Seconds spent on the page. */
  duration: number;
  completed: boolean;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export const PageProgressSchema = z.object({
  id: z.string(),
  viewId: z.string(),
  documentVersionId: z.string(),
  pageNumber: z.number().int().positive(),
  duration: z.number().nonnegative(),
  completed: z.boolean(),
  createdAt: ZISODateString,
  updatedAt: ZISODateString,
}) satisfies z.ZodType<PageProgress>;
