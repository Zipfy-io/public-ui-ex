/**
 * Papermark UI Clone — Mock Data Layer: deterministic seed datasets.
 *
 * All identifiers/slugs are STABLE LITERALS so the dataset is byte-for-byte
 * reproducible across sessions; the only pseudo-randomness is the visits
 * generator, which uses a fixed-seed PRNG (mulberry32, seed `0x5eed`). The
 * runtime generators from `@/lib/id` (`generateId` / `generateSlug`) are used
 * by the exported `createRuntime*` factories for entities created after boot
 * (store actions in later milestones), keeping fresh entities realistic
 * without ever affecting the seeded dataset.
 *
 * Timestamps are ISO 8601 strings anchored at `SEED_BASE_DATE`.
 */

import { generateId, generateSlug } from "@/lib/id";

import {
  AccessFormData,
  AggregatedStats,
  BasePlan,
  Dataroom,
  DataroomDocument,
  DataroomGroup,
  DataroomPermission,
  Document,
  DocumentLink,
  DocumentVersion,
  Domain,
  FolderWithCount,
  Invitation,
  NotificationPreferences,
  Plan,
  SamlConfig,
  StatsBucket,
  Tag,
  Team,
  TeamMember,
  Token,
  TrialInfo,
  UsageLimits,
  Visit,
  ViewerBrand,
  ViewerSession,
  Visitor,
  Webhook,
} from "./schemas";

/* ------------------------------------------------------------------ */
/* Deterministic time + randomness                                     */
/* ------------------------------------------------------------------ */

/** Anchor timestamp for every seeded date (a fixed Monday, 12:00 UTC). */
export const SEED_BASE_DATE = "2026-11-16T12:00:00.000Z";
const BASE_MS = new Date(SEED_BASE_DATE).getTime();

function daysAgoIso(days: number, minuteOffset = 0): string {
  return new Date(BASE_MS - days * 86_400_000 - minuteOffset * 60_000).toISOString();
}

/** Fixed-seed PRNG so the generated visit stream is fully reproducible. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d_2b_79_f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const rand = mulberry32(0x5e_ed_1);

function randInt(min: number, max: number): number {
  return min + Math.floor(rand() * (max - min + 1));
}

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(rand() * items.length)] as T;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/* ------------------------------------------------------------------ */
/* Domain 1 — Session seeds                                            */
/* ------------------------------------------------------------------ */

export const SEED_USERS = [
  {
    id: "usr_alex",
    name: "Alex Rivera",
    email: "alex@acme.com",
    image: null,
    emailVerified: daysAgoIso(400),
    createdAt: daysAgoIso(400),
    updatedAt: daysAgoIso(2),
  },
  {
    id: "usr_jordan",
    name: "Jordan Lee",
    email: "jordan@acme.com",
    image: null,
    emailVerified: daysAgoIso(310),
    createdAt: daysAgoIso(310),
    updatedAt: daysAgoIso(4),
  },
  {
    id: "usr_sam",
    name: "Sam Patel",
    email: "sam@acme.com",
    image: null,
    emailVerified: daysAgoIso(280),
    createdAt: daysAgoIso(280),
    updatedAt: daysAgoIso(6),
  },
  {
    id: "usr_noor",
    name: "Noor Hassan",
    email: "noor@acme.com",
    image: null,
    emailVerified: daysAgoIso(190),
    createdAt: daysAgoIso(190),
    updatedAt: daysAgoIso(9),
  },
  {
    id: "usr_morgan",
    name: "Morgan Diaz",
    email: "morgan@northwind.co",
    image: null,
    emailVerified: daysAgoIso(220),
    createdAt: daysAgoIso(220),
    updatedAt: daysAgoIso(3),
  },
  {
    id: "usr_riley",
    name: "Riley Chen",
    email: "riley@northwind.co",
    image: null,
    emailVerified: null,
    createdAt: daysAgoIso(60),
    updatedAt: daysAgoIso(60),
  },
] as const;

export const SEED_TEAMS: Team[] = [
  {
    id: "team_acme",
    name: "Acme Digital",
    logo: null,
    plan: "pro+drtrial",
    createdAt: daysAgoIso(400),
    deletedAt: null,
    enableExcelAdvancedMode: true,
    replicateDataroomFolders: true,
  },
  {
    id: "team_northwind",
    name: "Northwind Labs",
    logo: null,
    plan: "free",
    createdAt: daysAgoIso(220),
    deletedAt: null,
    enableExcelAdvancedMode: false,
    replicateDataroomFolders: false,
  },
  {
    id: "team_attic",
    name: "Attic Ventures",
    logo: null,
    plan: "business",
    createdAt: daysAgoIso(150),
    deletedAt: null,
    enableExcelAdvancedMode: true,
    replicateDataroomFolders: false,
  },
];

export const SEED_TEAM_MEMBERS: TeamMember[] = [
  { id: "tm_01", teamId: "team_acme", userId: "usr_alex", role: "ADMIN", status: "ACTIVE", user: { name: "Alex Rivera", email: "alex@acme.com", image: null }, createdAt: daysAgoIso(400) },
  { id: "tm_02", teamId: "team_acme", userId: "usr_jordan", role: "MANAGER", status: "ACTIVE", user: { name: "Jordan Lee", email: "jordan@acme.com", image: null }, createdAt: daysAgoIso(310) },
  { id: "tm_03", teamId: "team_acme", userId: "usr_sam", role: "MEMBER", status: "ACTIVE", user: { name: "Sam Patel", email: "sam@acme.com", image: null }, createdAt: daysAgoIso(280) },
  { id: "tm_04", teamId: "team_acme", userId: "usr_noor", role: "DATAROOM_MEMBER", status: "ACTIVE", user: { name: "Noor Hassan", email: "noor@acme.com", image: null }, createdAt: daysAgoIso(190) },
  { id: "tm_05", teamId: "team_acme", userId: "usr_riley", role: "MEMBER", status: "ACTIVE", user: { name: "Riley Chen", email: "riley@northwind.co", image: null }, createdAt: daysAgoIso(45) },
  { id: "tm_06", teamId: "team_northwind", userId: "usr_morgan", role: "ADMIN", status: "ACTIVE", user: { name: "Morgan Diaz", email: "morgan@northwind.co", image: null }, createdAt: daysAgoIso(220) },
  { id: "tm_07", teamId: "team_northwind", userId: "usr_riley", role: "MEMBER", status: "ACTIVE", user: { name: "Riley Chen", email: "riley@northwind.co", image: null }, createdAt: daysAgoIso(60) },
  { id: "tm_08", teamId: "team_attic", userId: "usr_alex", role: "MANAGER", status: "ACTIVE", user: { name: "Alex Rivera", email: "alex@acme.com", image: null }, createdAt: daysAgoIso(150) },
];

export const SEED_INVITATIONS: Invitation[] = [
  {
    id: "inv_001",
    email: "devon@contract-partners.com",
    role: "MEMBER",
    teamId: "team_acme",
    userId: "usr_alex",
    expiresAt: daysAgoIso(-7),
    createdAt: daysAgoIso(2),
  },
  {
    id: "inv_002",
    email: "qa@northwind.co",
    role: "DATAROOM_MEMBER",
    teamId: "team_acme",
    userId: "usr_jordan",
    expiresAt: daysAgoIso(-6),
    createdAt: daysAgoIso(1),
  },
];

/* ------------------------------------------------------------------ */
/* Domain 2 — Folders & documents seeds                                */
/* ------------------------------------------------------------------ */

export const SEED_FOLDERS: FolderWithCount[] = [
  { id: "f_sales", name: "Sales", parentId: null, teamId: "team_acme", createdAt: daysAgoIso(120), updatedAt: daysAgoIso(20), deletedAt: null, _count: { documents: 2, childFolders: 1 }, path: "Sales", folderList: ["Sales"] },
  { id: "f_pitches", name: "Pitches", parentId: "f_sales", teamId: "team_acme", createdAt: daysAgoIso(115), updatedAt: daysAgoIso(18), deletedAt: null, _count: { documents: 1, childFolders: 1 }, path: "Sales/Pitches", folderList: ["Sales", "Pitches"] },
  { id: "f_q4wins", name: "Q4 Wins", parentId: "f_pitches", teamId: "team_acme", createdAt: daysAgoIso(80), updatedAt: daysAgoIso(10), deletedAt: null, _count: { documents: 2, childFolders: 0 }, path: "Sales/Pitches/Q4 Wins", folderList: ["Sales", "Pitches", "Q4 Wins"] },
  { id: "f_marketing", name: "Marketing", parentId: null, teamId: "team_acme", createdAt: daysAgoIso(110), updatedAt: daysAgoIso(15), deletedAt: null, _count: { documents: 1, childFolders: 1 }, path: "Marketing", folderList: ["Marketing"] },
  { id: "f_brand", name: "Brand Assets", parentId: "f_marketing", teamId: "team_acme", createdAt: daysAgoIso(90), updatedAt: daysAgoIso(12), deletedAt: null, _count: { documents: 1, childFolders: 0 }, path: "Marketing/Brand Assets", folderList: ["Marketing", "Brand Assets"] },
  { id: "f_legal", name: "Legal", parentId: null, teamId: "team_acme", createdAt: daysAgoIso(105), updatedAt: daysAgoIso(8), deletedAt: null, _count: { documents: 2, childFolders: 0 }, path: "Legal", folderList: ["Legal"] },
];

const PPTX_MIME = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const PDF_MIME = "application/pdf";

function makeDoc(input: Pick<Document, "id" | "name" | "type" | "contentType"> & Partial<Document>): Document {
  return {
    description: null,
    folderId: null,
    ownerId: "usr_alex",
    versionNumber: 1,
    numPages: null,
    fileSize: null,
    isDownloadAllowed: false,
    downloadOnly: false,
    hiddenFromToolbox: false,
    disableNotification: false,
    onlyDirectLinks: false,
    language: "en",
    orderIndex: null,
    hierarchicalIndex: null,
    teamId: "team_acme",
    createdAt: daysAgoIso(30),
    updatedAt: daysAgoIso(20),
    archivedAt: null,
    deletedAt: null,
    _count: { links: 0, views: 0, versions: 1, datarooms: 0 },
    ...input,
  };
}

export const SEED_DOCUMENTS: Document[] = [
  makeDoc({ id: "doc_pitch_deck", name: "Acme Pitch Deck 2026.pptx", type: "pdf", contentType: PPTX_MIME, numPages: 24, fileSize: 5_210_000, folderId: "f_pitches", createdAt: daysAgoIso(60), updatedAt: daysAgoIso(9), versionNumber: 2 }),
  makeDoc({ id: "doc_budget_q4", name: "Q4 Budget Forecast.xlsx", type: "excel", contentType: XLSX_MIME, fileSize: 420_000, createdAt: daysAgoIso(45), updatedAt: daysAgoIso(7) }),
  makeDoc({ id: "doc_msa", name: "Master Services Agreement.pdf", type: "pdf", contentType: PDF_MIME, numPages: 18, fileSize: 1_180_000, folderId: "f_legal", isDownloadAllowed: true, createdAt: daysAgoIso(90), updatedAt: daysAgoIso(14) }),
  makeDoc({ id: "doc_roadmap", name: "Product Roadmap 2026.pdf", type: "pdf", contentType: PDF_MIME, numPages: 12, fileSize: 2_240_000, createdAt: daysAgoIso(55), updatedAt: daysAgoIso(5), versionNumber: 2 }),
  makeDoc({ id: "doc_playbook", name: "Sales Playbook v3.pdf", type: "pdf", contentType: PDF_MIME, numPages: 32, fileSize: 3_820_000, folderId: "f_sales", createdAt: daysAgoIso(70), updatedAt: daysAgoIso(21) }),
  makeDoc({ id: "doc_term_sheet", name: "Seed Round Term Sheet.pdf", type: "pdf", contentType: PDF_MIME, numPages: 8, fileSize: 640_000, folderId: "f_q4wins", archivedAt: daysAgoIso(25), updatedAt: daysAgoIso(25), createdAt: daysAgoIso(85) }),
  makeDoc({ id: "doc_hr_handbook", name: "HR Onboarding Handbook.pdf", type: "pdf", contentType: PDF_MIME, numPages: 40, fileSize: 4_610_000, hiddenFromToolbox: true, createdAt: daysAgoIso(200), updatedAt: daysAgoIso(40) }),
  makeDoc({ id: "doc_security_wp", name: "Security Whitepaper.pdf", type: "pdf", contentType: PDF_MIME, numPages: 22, fileSize: 2_930_000, folderId: "f_marketing", createdAt: daysAgoIso(65), updatedAt: daysAgoIso(16) }),
  makeDoc({ id: "doc_revenue", name: "Revenue Dashboard.xlsx", type: "excel", contentType: XLSX_MIME, fileSize: 510_000, createdAt: daysAgoIso(38), updatedAt: daysAgoIso(6) }),
  makeDoc({ id: "doc_board_minutes", name: "Board Meeting Minutes Nov.pdf", type: "pdf", contentType: PDF_MIME, numPages: 10, fileSize: 880_000, folderId: "f_q4wins", createdAt: daysAgoIso(22), updatedAt: daysAgoIso(21) }),
  makeDoc({ id: "doc_cs_playbook", name: "Customer Success Playbook.pptx", type: "pdf", contentType: PPTX_MIME, numPages: 28, fileSize: 4_150_000, folderId: "f_sales", createdAt: daysAgoIso(52), updatedAt: daysAgoIso(30) }),
  makeDoc({ id: "doc_pricing", name: "Pricing Strategy Notes.xlsx", type: "excel", contentType: XLSX_MIME, fileSize: 260_000, createdAt: daysAgoIso(33), updatedAt: daysAgoIso(11) }),
  makeDoc({ id: "doc_brand_guidelines", name: "Brand Guidelines 2026.pdf", type: "pdf", contentType: PDF_MIME, numPages: 26, fileSize: 6_340_000, folderId: "f_brand", createdAt: daysAgoIso(58), updatedAt: daysAgoIso(13) }),
  makeDoc({ id: "doc_sow_template", name: "Enterprise SOW Template.pdf", type: "pdf", contentType: PDF_MIME, numPages: 14, fileSize: 720_000, folderId: "f_legal", deletedAt: daysAgoIso(12), updatedAt: daysAgoIso(12), createdAt: daysAgoIso(75) }),
  makeDoc({ id: "doc_investor_update", name: "Investor Update October.pdf", type: "pdf", contentType: PDF_MIME, numPages: 16, fileSize: 1_960_000, folderId: "f_q4wins", createdAt: daysAgoIso(28), updatedAt: daysAgoIso(27) }),
  makeDoc({ id: "doc_partnership", name: "Partnership Proposal Draft.pptx", type: "pdf", contentType: PPTX_MIME, numPages: 18, fileSize: 3_570_000, folderId: "f_marketing", createdAt: daysAgoIso(24), updatedAt: daysAgoIso(10) }),
  makeDoc({ id: "doc_dpa", name: "Data Processing Addendum.pdf", type: "pdf", contentType: PDF_MIME, numPages: 9, fileSize: 530_000, folderId: "f_legal", isDownloadAllowed: true, createdAt: daysAgoIso(48), updatedAt: daysAgoIso(17) }),
  makeDoc({ id: "doc_hiring_plan", name: "Hiring Plan 2027.xlsx", type: "excel", contentType: XLSX_MIME, fileSize: 310_000, downloadOnly: true, createdAt: daysAgoIso(15), updatedAt: daysAgoIso(3) }),
];

export const SEED_DOCUMENT_VERSIONS: DocumentVersion[] = [
  { id: "ver_pitch_v1", documentId: "doc_pitch_deck", versionNumber: 1, type: "pdf", hasPages: true, numPages: 21, file: "/files/doc_pitch_deck/v1.pdf", previewFile: "/files/doc_pitch_deck/v1-preview.png", isVertical: false, createdAt: daysAgoIso(60), updatedAt: daysAgoIso(60) },
  { id: "ver_pitch_v2", documentId: "doc_pitch_deck", versionNumber: 2, type: "pdf", hasPages: true, numPages: 24, file: "/files/doc_pitch_deck/v2.pdf", previewFile: "/files/doc_pitch_deck/v2-preview.png", isVertical: false, createdAt: daysAgoIso(9), updatedAt: daysAgoIso(9) },
  { id: "ver_roadmap_v1", documentId: "doc_roadmap", versionNumber: 1, type: "pdf", hasPages: true, numPages: 10, file: "/files/doc_roadmap/v1.pdf", previewFile: null, isVertical: false, createdAt: daysAgoIso(55), updatedAt: daysAgoIso(55) },
  { id: "ver_roadmap_v2", documentId: "doc_roadmap", versionNumber: 2, type: "pdf", hasPages: true, numPages: 12, file: "/files/doc_roadmap/v2.pdf", previewFile: null, isVertical: false, createdAt: daysAgoIso(5), updatedAt: daysAgoIso(5) },
  ...SEED_DOCUMENTS.filter((doc) => doc.id !== "doc_pitch_deck" && doc.id !== "doc_roadmap").map(
    (doc): DocumentVersion => ({
      id: `ver_${doc.id.replace("doc_", "")}_v1`,
      documentId: doc.id,
      versionNumber: 1,
      type: doc.type,
      hasPages: doc.numPages !== null,
      numPages: doc.numPages,
      file: `/files/${doc.id}/v1.${doc.type === "excel" ? "xlsx" : "pdf"}`,
      previewFile: null,
      isVertical: false,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    }),
  ),
];

/* ------------------------------------------------------------------ */
/* Domain 2 — Document & dataroom links (22)                           */
/* ------------------------------------------------------------------ */

function makeLink(input: Pick<DocumentLink, "id" | "name" | "slug"> & Partial<DocumentLink>): DocumentLink {
  return {
    linkType: "DOCUMENT_LINK",
    documentId: null,
    dataroomId: null,
    domainId: null,
    domainSlug: null,
    expiresAt: null,
    password: null,
    emailProtected: false,
    emailAuthenticated: false,
    allowDownload: false,
    allowList: [],
    denyList: [],
    enableNotification: false,
    enableFeedback: false,
    enableQuestion: false,
    questionText: null,
    questionType: null,
    enableAgreement: false,
    agreementId: null,
    enableScreenshotProtection: false,
    enableConfidentialView: false,
    enableCustomMetatag: false,
    metaTitle: null,
    metaDescription: null,
    metaImage: null,
    metaFavicon: null,
    welcomeMessage: null,
    brandId: null,
    dataroomBrandId: null,
    showBanner: true,
    enableWatermark: false,
    watermarkConfig: null,
    audienceType: "GENERAL",
    groupId: null,
    enableConversation: false,
    enableUpload: false,
    enableIndexFile: false,
    isArchived: false,
    teamId: "team_acme",
    createdAt: daysAgoIso(20),
    updatedAt: daysAgoIso(5),
    deletedAt: null,
    _count: { views: 0 },
    ...input,
  };
}

export const SEED_DOCUMENT_LINKS: DocumentLink[] = [
  makeLink({ id: "link_01", name: "Pitch Deck — Public", slug: "pitchdeck2026", documentId: "doc_pitch_deck", allowDownload: true, enableNotification: true, createdAt: daysAgoIso(55) }),
  makeLink({ id: "link_02", name: "Investor Pitch", slug: "investorpitch", documentId: "doc_pitch_deck", emailProtected: true, enableNotification: true, audienceType: "EMAIL_REQUIRED", createdAt: daysAgoIso(48) }),
  makeLink({ id: "link_03", name: "Q4 Budget — Finance", slug: "q4budget", documentId: "doc_budget_q4", password: "budget2026", createdAt: daysAgoIso(40) }),
  makeLink({ id: "link_04", name: "MSA — Standard", slug: "msa-standard", documentId: "doc_msa", allowDownload: true, createdAt: daysAgoIso(88) }),
  makeLink({ id: "link_05", name: "Roadmap — Team", slug: "roadmap-team", documentId: "doc_roadmap", allowList: ["acme.com", "northwind.co"], enableNotification: true, createdAt: daysAgoIso(50) }),
  makeLink({ id: "link_06", name: "Playbook — Sales", slug: "playbook-v3", documentId: "doc_playbook", denyList: ["competitor.io"], createdAt: daysAgoIso(68) }),
  makeLink({ id: "link_07", name: "Term Sheet — Seed", slug: "termsheet-seed", documentId: "doc_term_sheet", emailProtected: true, expiresAt: daysAgoIso(-14), createdAt: daysAgoIso(82) }),
  makeLink({ id: "link_08", name: "Security Whitepaper", slug: "security-wp", documentId: "doc_security_wp", enableFeedback: true, enableQuestion: true, questionText: "How likely are you to recommend Acme?", questionType: "NPS_11", createdAt: daysAgoIso(62) }),
  makeLink({ id: "link_09", name: "Revenue — Board", slug: "revenue-board", documentId: "doc_revenue", password: "boardonly", expiresAt: daysAgoIso(-30), enableNotification: true, createdAt: daysAgoIso(35) }),
  makeLink({ id: "link_10", name: "Board Minutes", slug: "board-minutes-nov", documentId: "doc_board_minutes", emailProtected: true, audienceType: "EMAIL_REQUIRED", enableScreenshotProtection: true, createdAt: daysAgoIso(21) }),
  makeLink({ id: "link_11", name: "Brand Guidelines — Partners", slug: "brand-guidelines", documentId: "doc_brand_guidelines", enableCustomMetatag: true, metaTitle: "Acme Brand Guidelines", metaDescription: "Official 2026 brand book", metaImage: "/og/brand-guidelines.png", metaFavicon: "/favicon.ico", allowDownload: true, createdAt: daysAgoIso(56) }),
  makeLink({ id: "link_12", name: "Investor Update — Oct", slug: "investor-update-oct", documentId: "doc_investor_update", enableAgreement: true, agreementId: "agr_nda", emailProtected: true, enableNotification: true, createdAt: daysAgoIso(26) }),
  makeLink({ id: "link_13", name: "Partnership Draft", slug: "partnership-draft", documentId: "doc_partnership", welcomeMessage: "Thanks for reviewing — feedback welcome via the comments panel.", createdAt: daysAgoIso(23) }),
  makeLink({ id: "link_14", name: "DPA — Legal Review", slug: "dpa-legal", documentId: "doc_dpa", emailAuthenticated: true, allowDownload: true, createdAt: daysAgoIso(44) }),
  makeLink({ id: "link_15", name: "Hiring Plan — Leads", slug: "hiring-plan-2027", documentId: "doc_hiring_plan", enableWatermark: true, watermarkConfig: { text: "{{email}} — Confidential", isTiled: false, position: "middle-center", rotation: 30, color: "#EF4444", fontSize: 18, opacity: 0.4 }, createdAt: daysAgoIso(14) }),
  makeLink({ id: "link_16", name: "CS Playbook — Archived", slug: "cs-playbook", documentId: "doc_cs_playbook", isArchived: true, createdAt: daysAgoIso(49) }),
  makeLink({ id: "link_17", name: "Series B Data Room — Investors", slug: "seriesb-dataroom", linkType: "DATAROOM_LINK", dataroomId: "dr_series_b", emailProtected: true, enableIndexFile: true, enableNotification: true, dataroomBrandId: "brand_acme", createdAt: daysAgoIso(42) }),
  makeLink({ id: "link_18", name: "Project Falcon — Buyer", slug: "falcon-buyer", linkType: "DATAROOM_LINK", dataroomId: "dr_falcon", password: "falcon2026", audienceType: "GROUP", groupId: "dg_buyers", enableIndexFile: true, createdAt: daysAgoIso(36) }),
  makeLink({ id: "link_19", name: "Enterprise Sales Room", slug: "enterprise-room", linkType: "DATAROOM_LINK", dataroomId: "dr_enterprise", allowDownload: true, enableNotification: true, createdAt: daysAgoIso(32) }),
  makeLink({ id: "link_20", name: "Enterprise Room — Uploads", slug: "enterprise-uploads", linkType: "DATAROOM_LINK", dataroomId: "dr_enterprise", enableUpload: true, emailProtected: true, createdAt: daysAgoIso(29) }),
  makeLink({ id: "link_21", name: "Compliance Vault — Auditors", slug: "compliance-vault", linkType: "DATAROOM_LINK", dataroomId: "dr_compliance", emailProtected: true, allowList: ["kpmg.com", "deloitte.com"], enableScreenshotProtection: true, enableIndexFile: true, createdAt: daysAgoIso(26) }),
  makeLink({ id: "link_22", name: "Series B — Public Summary", slug: "summary", linkType: "DATAROOM_LINK", dataroomId: "dr_series_b", domainId: "dom_docs", domainSlug: "docs.acme.com", createdAt: daysAgoIso(12) }),
];

/* ------------------------------------------------------------------ */
/* Domain 4 — Datarooms seeds                                          */
/* ------------------------------------------------------------------ */

export const SEED_DATAROOMS: Dataroom[] = [
  { id: "dr_series_b", name: "Series B Data Room", description: "Fundraise materials for the Series B round.", externalId: null, teamId: "team_acme", createdAt: daysAgoIso(44), updatedAt: daysAgoIso(4), deletedAt: null, frozenAt: null, _count: { documents: 8, views: 0, viewerGroups: 1, permissionGroups: 0 }, activeLinkCount: 2, lastViewedAt: daysAgoIso(1, 30) },
  { id: "dr_falcon", name: "Project Falcon", description: "Acquisition due diligence — confidential.", externalId: "falcon-2026", teamId: "team_acme", createdAt: daysAgoIso(38), updatedAt: daysAgoIso(3), deletedAt: null, frozenAt: null, _count: { documents: 6, views: 0, viewerGroups: 2, permissionGroups: 0 }, activeLinkCount: 1, lastViewedAt: daysAgoIso(2, 120) },
  { id: "dr_enterprise", name: "Enterprise Sales Room", description: "Shared workspace for the Acme × Northwind rollout.", externalId: null, teamId: "team_acme", createdAt: daysAgoIso(34), updatedAt: daysAgoIso(6), deletedAt: null, frozenAt: null, _count: { documents: 5, views: 0, viewerGroups: 1, permissionGroups: 0 }, activeLinkCount: 2, lastViewedAt: daysAgoIso(3, 45) },
  { id: "dr_compliance", name: "Compliance Vault", description: "SOC 2, GDPR and security artifacts for auditors.", externalId: null, teamId: "team_acme", createdAt: daysAgoIso(70), updatedAt: daysAgoIso(8), deletedAt: null, frozenAt: daysAgoIso(8), _count: { documents: 4, views: 0, viewerGroups: 1, permissionGroups: 0 }, activeLinkCount: 1, lastViewedAt: daysAgoIso(6, 200) },
];

export const SEED_DATAROOM_DOCUMENTS: DataroomDocument[] = [
  { id: "dd_01", dataroomId: "dr_series_b", documentId: "doc_pitch_deck", folderId: null, orderIndex: 1, hierarchicalIndex: "1", updatedAt: daysAgoIso(30), createdAt: daysAgoIso(44) },
  { id: "dd_02", dataroomId: "dr_series_b", documentId: "doc_budget_q4", folderId: null, orderIndex: 2, hierarchicalIndex: "2", updatedAt: daysAgoIso(28), createdAt: daysAgoIso(44) },
  { id: "dd_03", dataroomId: "dr_series_b", documentId: "doc_revenue", folderId: null, orderIndex: 3, hierarchicalIndex: "3", updatedAt: daysAgoIso(28), createdAt: daysAgoIso(43) },
  { id: "dd_04", dataroomId: "dr_series_b", documentId: "doc_roadmap", folderId: null, orderIndex: 4, hierarchicalIndex: "4", updatedAt: daysAgoIso(26), createdAt: daysAgoIso(43) },
  { id: "dd_05", dataroomId: "dr_series_b", documentId: "doc_term_sheet", folderId: null, orderIndex: 5, hierarchicalIndex: "5", updatedAt: daysAgoIso(25), createdAt: daysAgoIso(42) },
  { id: "dd_06", dataroomId: "dr_series_b", documentId: "doc_investor_update", folderId: null, orderIndex: 6, hierarchicalIndex: "6", updatedAt: daysAgoIso(24), createdAt: daysAgoIso(42) },
  { id: "dd_07", dataroomId: "dr_series_b", documentId: "doc_msa", folderId: null, orderIndex: 7, hierarchicalIndex: "7", updatedAt: daysAgoIso(22), createdAt: daysAgoIso(41) },
  { id: "dd_08", dataroomId: "dr_series_b", documentId: "doc_board_minutes", folderId: null, orderIndex: 8, hierarchicalIndex: "8", updatedAt: daysAgoIso(20), createdAt: daysAgoIso(41) },
  { id: "dd_09", dataroomId: "dr_falcon", documentId: "doc_playbook", folderId: null, orderIndex: 1, hierarchicalIndex: "1", updatedAt: daysAgoIso(25), createdAt: daysAgoIso(38) },
  { id: "dd_10", dataroomId: "dr_falcon", documentId: "doc_pricing", folderId: null, orderIndex: 2, hierarchicalIndex: "2", updatedAt: daysAgoIso(24), createdAt: daysAgoIso(38) },
  { id: "dd_11", dataroomId: "dr_falcon", documentId: "doc_cs_playbook", folderId: null, orderIndex: 3, hierarchicalIndex: "3", updatedAt: daysAgoIso(22), createdAt: daysAgoIso(37) },
  { id: "dd_12", dataroomId: "dr_falcon", documentId: "doc_partnership", folderId: null, orderIndex: 4, hierarchicalIndex: "4", updatedAt: daysAgoIso(20), createdAt: daysAgoIso(37) },
  { id: "dd_13", dataroomId: "dr_falcon", documentId: "doc_security_wp", folderId: null, orderIndex: 5, hierarchicalIndex: "5", updatedAt: daysAgoIso(18), createdAt: daysAgoIso(36) },
  { id: "dd_14", dataroomId: "dr_falcon", documentId: "doc_dpa", folderId: null, orderIndex: 6, hierarchicalIndex: "6", updatedAt: daysAgoIso(17), createdAt: daysAgoIso(36) },
  { id: "dd_15", dataroomId: "dr_enterprise", documentId: "doc_msa", folderId: null, orderIndex: 1, hierarchicalIndex: "1", updatedAt: daysAgoIso(20), createdAt: daysAgoIso(34) },
  { id: "dd_16", dataroomId: "dr_enterprise", documentId: "doc_sow_template", folderId: null, orderIndex: 2, hierarchicalIndex: "2", updatedAt: daysAgoIso(18), createdAt: daysAgoIso(34) },
  { id: "dd_17", dataroomId: "dr_enterprise", documentId: "doc_security_wp", folderId: null, orderIndex: 3, hierarchicalIndex: "3", updatedAt: daysAgoIso(16), createdAt: daysAgoIso(33) },
  { id: "dd_18", dataroomId: "dr_enterprise", documentId: "doc_hiring_plan", folderId: null, orderIndex: 4, hierarchicalIndex: "4", updatedAt: daysAgoIso(14), createdAt: daysAgoIso(33) },
  { id: "dd_19", dataroomId: "dr_enterprise", documentId: "doc_budget_q4", folderId: null, orderIndex: 5, hierarchicalIndex: "5", updatedAt: daysAgoIso(12), createdAt: daysAgoIso(32) },
  { id: "dd_20", dataroomId: "dr_compliance", documentId: "doc_security_wp", folderId: null, orderIndex: 1, hierarchicalIndex: "1", updatedAt: daysAgoIso(60), createdAt: daysAgoIso(70) },
  { id: "dd_21", dataroomId: "dr_compliance", documentId: "doc_dpa", folderId: null, orderIndex: 2, hierarchicalIndex: "2", updatedAt: daysAgoIso(58), createdAt: daysAgoIso(70) },
  { id: "dd_22", dataroomId: "dr_compliance", documentId: "doc_msa", folderId: null, orderIndex: 3, hierarchicalIndex: "3", updatedAt: daysAgoIso(55), createdAt: daysAgoIso(69) },
  { id: "dd_23", dataroomId: "dr_compliance", documentId: "doc_hr_handbook", folderId: null, orderIndex: 4, hierarchicalIndex: "4", updatedAt: daysAgoIso(50), createdAt: daysAgoIso(69) },
];

export const SEED_DATAROOM_GROUPS: DataroomGroup[] = [
  { id: "dg_investors", name: "Investors", description: "Series B investors with full view access.", dataroomId: "dr_series_b", teamId: "team_acme", priority: 1, createdAt: daysAgoIso(43), updatedAt: daysAgoIso(10), accessControls: [], _count: { members: 7, views: 96 } },
  { id: "dg_legal_counsel", name: "Legal Counsel", description: "External counsel reviewing contracts.", dataroomId: "dr_falcon", teamId: "team_acme", priority: 1, createdAt: daysAgoIso(37), updatedAt: daysAgoIso(9), accessControls: [], _count: { members: 3, views: 41 } },
  { id: "dg_buyers", name: "Buyer Deal Team", description: "Project Falcon acquiring party.", dataroomId: "dr_falcon", teamId: "team_acme", priority: 2, createdAt: daysAgoIso(36), updatedAt: daysAgoIso(7), accessControls: [], _count: { members: 5, views: 58 } },
  { id: "dg_field_sales", name: "Field Sales", description: "Field sales team sharing the enterprise room.", dataroomId: "dr_enterprise", teamId: "team_acme", priority: 1, createdAt: daysAgoIso(33), updatedAt: daysAgoIso(5), accessControls: [], _count: { members: 6, views: 73 } },
  { id: "dg_auditors", name: "External Auditors", description: "Read-only access for SOC 2 auditors.", dataroomId: "dr_compliance", teamId: "team_acme", priority: 1, createdAt: daysAgoIso(68), updatedAt: daysAgoIso(8), accessControls: [], _count: { members: 4, views: 34 } },
];

export const SEED_DATAROOM_PERMISSIONS: DataroomPermission[] = [
  { id: "dp_01", dataroomId: "dr_series_b", folderId: null, documentId: null, viewerGroupId: "dg_investors", permissionGroupId: null, canViewDocument: true, canDownloadDocument: true, canUploadDocument: false, canComment: true, createdAt: daysAgoIso(43), updatedAt: daysAgoIso(10) },
  { id: "dp_02", dataroomId: "dr_falcon", folderId: null, documentId: null, viewerGroupId: "dg_legal_counsel", permissionGroupId: null, canViewDocument: true, canDownloadDocument: false, canUploadDocument: false, canComment: true, createdAt: daysAgoIso(37), updatedAt: daysAgoIso(9) },
  { id: "dp_03", dataroomId: "dr_falcon", folderId: null, documentId: "doc_pricing", viewerGroupId: "dg_buyers", permissionGroupId: null, canViewDocument: true, canDownloadDocument: false, canUploadDocument: false, canComment: false, createdAt: daysAgoIso(36), updatedAt: daysAgoIso(7) },
  { id: "dp_04", dataroomId: "dr_falcon", folderId: null, documentId: "doc_cs_playbook", viewerGroupId: "dg_buyers", permissionGroupId: null, canViewDocument: true, canDownloadDocument: true, canUploadDocument: false, canComment: true, createdAt: daysAgoIso(36), updatedAt: daysAgoIso(7) },
  { id: "dp_05", dataroomId: "dr_enterprise", folderId: null, documentId: null, viewerGroupId: "dg_field_sales", permissionGroupId: null, canViewDocument: true, canDownloadDocument: true, canUploadDocument: true, canComment: true, createdAt: daysAgoIso(33), updatedAt: daysAgoIso(5) },
  { id: "dp_06", dataroomId: "dr_compliance", folderId: null, documentId: null, viewerGroupId: "dg_auditors", permissionGroupId: null, canViewDocument: true, canDownloadDocument: false, canUploadDocument: false, canComment: false, createdAt: daysAgoIso(68), updatedAt: daysAgoIso(8) },
];

/* ------------------------------------------------------------------ */
/* Domain 3 — Visitors & visits (46 visitors · 320 visits · 12 countries) */
/* ------------------------------------------------------------------ */

const GEO_POOL: { country: string; cities: string[]; domain: string }[] = [
  { country: "US", cities: ["San Francisco", "New York"], domain: "vantagepulse.com" },
  { country: "GB", cities: ["London"], domain: "brightpath.co.uk" },
  { country: "DE", cities: ["Berlin", "Munich"], domain: "kernwerk.de" },
  { country: "FR", cities: ["Paris"], domain: "maisonneuve.fr" },
  { country: "CA", cities: ["Toronto"], domain: "maplegrid.ca" },
  { country: "IN", cities: ["Bangalore"], domain: "induslogic.in" },
  { country: "AU", cities: ["Sydney"], domain: "reefline.com.au" },
  { country: "BR", cities: ["S%C3%A3o Paulo"], domain: "cupimtech.com.br" },
  { country: "NL", cities: ["Amsterdam"], domain: "dijkgraaf.nl" },
  { country: "JP", cities: ["Tokyo"], domain: "sakuranbo.co.jp" },
  { country: "ES", cities: ["Madrid"], domain: "ibercaldera.es" },
  { country: "SG", cities: ["Singapore"], domain: "straitsmark.sg" },
];

const FIRST_NAMES = [
  "Ava", "Liam", "Noah", "Emma", "Olivia", "Lucas", "Mia", "Ethan", "Zoe",
  "Henry", "Chloe", "Daniel", "Grace", "Felix", "Nora", "Julian", "Sara",
  "Marco", "Elena", "Tomas", "Priya", "Kenji", "Fatima",
] as const;

const LAST_NAMES = [
  "Meyer", "Dubois", "Rossi", "Novak", "Tanaka", "Silva", "Kim", "Andersen",
  "Kowalski", "Weber", "Fernandez", "Okafor", "Petrov", "Larsen", "Moreau",
  "Schmidt", "Kumar", "Yamada", "Costa", "Muller", "Ito", "Haddad", "Vargas",
] as const;

const DEVICE_BY_SLOT = ["Desktop", "Desktop", "Mobile", "Desktop", "Mobile", "Tablet", "Desktop", "Mobile", "Desktop", "Mobile", "Desktop", "Mobile"] as const;
const DESKTOP_BROWSERS = ["Chrome", "Safari", "Firefox", "Edge"] as const;
const MOBILE_BROWSERS = ["Safari", "Chrome"] as const;
const DESKTOP_OS = ["macOS", "Windows", "macOS", "Linux"] as const;
const MOBILE_OS = ["iOS", "Android"] as const;

const REFERRER_POOL = [
  "google.com", "linkedin.com", "twitter.com", "direct", "bing.com",
  "producthunt.com", "news.ycombinator.com", "papermark.com",
] as const;

function visitorGeo(index: number) {
  return GEO_POOL[(index * 5) % GEO_POOL.length] as (typeof GEO_POOL)[number];
}

function visitorDevice(index: number): string {
  return DEVICE_BY_SLOT[index % DEVICE_BY_SLOT.length] as (typeof DEVICE_BY_SLOT)[number];
}

function visitorBrowser(index: number): string {
  const device = visitorDevice(index);
  if (device === "Mobile") return MOBILE_BROWSERS[index % MOBILE_BROWSERS.length] as string;
  return DESKTOP_BROWSERS[index % DESKTOP_BROWSERS.length] as string;
}

function visitorOs(index: number): string {
  const device = visitorDevice(index);
  if (device === "Mobile") return MOBILE_OS[index % MOBILE_OS.length] as string;
  return DESKTOP_OS[index % DESKTOP_OS.length] as string;
}

export const SEED_VISITORS: Visitor[] = Array.from({ length: 46 }, (_, i): Visitor => {
  const first = FIRST_NAMES[i % FIRST_NAMES.length] as string;
  const last = LAST_NAMES[Math.floor(i / FIRST_NAMES.length) % LAST_NAMES.length] as string;
  const geo = visitorGeo(i);
  return {
    id: `vis_${String(i + 1).padStart(2, "0")}`,
    email: `${first.toLowerCase()}.${last.toLowerCase()}@${geo.domain}`,
    viewerName: `${first} ${last}`,
    verified: i % 3 !== 2,
    internal: i % 9 === 4,
    totalViews: 0,
    uniqueDocuments: 0,
    totalDuration: 0,
    lastActive: daysAgoIso(45 - Math.floor(i / 2), i * 7),
    createdAt: daysAgoIso(90 - i, i * 11),
  };
});

function pickVisitLink(index: number): DocumentLink {
  // Stride 7 over 22 links touches every link with a stable, non-trivial mix.
  return SEED_DOCUMENT_LINKS[(index * 7) % SEED_DOCUMENT_LINKS.length] as DocumentLink;
}

function pickVisitVisitor(index: number): Visitor {
  return SEED_VISITORS[(index * 11) % SEED_VISITORS.length] as Visitor;
}

function pickVisitDocumentId(link: DocumentLink, index: number): string {
  if (link.documentId) return link.documentId;
  const dataroomDocs = SEED_DATAROOM_DOCUMENTS.filter((dd) => dd.dataroomId === link.dataroomId);
  const chosen = dataroomDocs[index % dataroomDocs.length] as DataroomDocument;
  return chosen.documentId;
}

function buildVisits(): Visit[] {
  const visits: Visit[] = [];
  for (let i = 0; i < 320; i += 1) {
    const link = pickVisitLink(i);
    const visitor = pickVisitVisitor(i);
    const isBot = i % 37 === 5;
    const geo = visitorGeo(i);
    const minutesAgo = i * 203 + randInt(0, 240);
    const viewedAt = daysAgoIso(0, minutesAgo);
    const duration = isBot ? 0 : randInt(45, 900);
    const completionRate = isBot ? 0 : clamp01(0.2 + rand() * 0.8);
    visits.push({
      id: `visit_${String(i + 1).padStart(3, "0")}`,
      documentId: pickVisitDocumentId(link, i),
      dataroomId: link.dataroomId,
      linkId: link.id,
      viewerId: isBot ? null : visitor.id,
      viewerEmail: isBot ? null : visitor.email,
      verified: !isBot && visitor.verified,
      internal: !isBot && visitor.internal,
      country: geo.country,
      city: geo.cities[i % geo.cities.length] as string,
      device: visitorDevice(i),
      browser: visitorBrowser(i),
      os: visitorOs(i),
      referrer: isBot ? "direct" : pick(REFERRER_POOL),
      duration,
      completionRate,
      isBot,
      viewedAt,
      createdAt: viewedAt,
    });
  }
  return visits;
}

export const SEED_VISITS: Visit[] = buildVisits();

/* ------------------------------------------------------------------ */
/* Count reconciliation (documents, links, visitors, datarooms)         */
/* ------------------------------------------------------------------ */

for (const doc of SEED_DOCUMENTS) {
  const docVisits = SEED_VISITS.filter((visit) => visit.documentId === doc.id);
  doc._count.views = docVisits.filter((visit) => !visit.isBot).length;
  doc._count.links = SEED_DOCUMENT_LINKS.filter((link) => link.documentId === doc.id && !link.isArchived).length;
  doc._count.datarooms = SEED_DATAROOM_DOCUMENTS.filter((dd) => dd.documentId === doc.id).length;
  doc._count.versions = SEED_DOCUMENT_VERSIONS.filter((version) => version.documentId === doc.id).length;
}

for (const link of SEED_DOCUMENT_LINKS) {
  link._count.views = SEED_VISITS.filter((visit) => visit.linkId === link.id && !visit.isBot).length;
}

for (const visitor of SEED_VISITORS) {
  const mine = SEED_VISITS.filter((visit) => visit.viewerId === visitor.id);
  visitor.totalViews = mine.length;
  visitor.uniqueDocuments = new Set(mine.map((visit) => visit.documentId)).size;
  visitor.totalDuration = mine.reduce((sum, visit) => sum + visit.duration, 0);
  const sortedDates = mine.map((visit) => visit.viewedAt).sort();
  visitor.lastActive = sortedDates.length > 0 ? (sortedDates[sortedDates.length - 1] as string) : visitor.lastActive;
}

for (const dataroom of SEED_DATAROOMS) {
  const drVisits = SEED_VISITS.filter((visit) => visit.dataroomId === dataroom.id);
  dataroom._count.views = drVisits.filter((visit) => !visit.isBot).length;
  dataroom._count.documents = SEED_DATAROOM_DOCUMENTS.filter((dd) => dd.dataroomId === dataroom.id).length;
  dataroom._count.viewerGroups = SEED_DATAROOM_GROUPS.filter((group) => group.dataroomId === dataroom.id).length;
  dataroom.activeLinkCount = SEED_DOCUMENT_LINKS.filter((link) => link.dataroomId === dataroom.id && !link.isArchived).length;
  dataroom.lastViewedAt = drVisits.length > 0 ? (drVisits.map((visit) => visit.viewedAt).sort().at(-1) ?? null) : null;
}

for (const group of SEED_DATAROOM_GROUPS) {
  group.accessControls = SEED_DATAROOM_PERMISSIONS.filter((permission) => permission.viewerGroupId === group.id);
}

/* ------------------------------------------------------------------ */
/* Domain 3 — Aggregated stats seeds                                   */
/* ------------------------------------------------------------------ */

function bucketize(getKey: (visit: Visit) => string, visits: Visit[]): StatsBucket[] {
  const totals = new Map<string, StatsBucket>();
  for (const visit of visits) {
    const key = getKey(visit);
    const bucket = totals.get(key) ?? { key, views: 0, visits: 0, duration: 0 };
    bucket.visits += 1;
    if (!visit.isBot) bucket.views += 1;
    bucket.duration += visit.duration;
    totals.set(key, bucket);
  }
  return [...totals.values()].sort((a, b) => b.views - a.views);
}

function buildStatsFor(documentId: string, dataroomId: string | null, docVisits: Visit[]): AggregatedStats {
  const version = SEED_DOCUMENT_VERSIONS.find((candidate) => candidate.documentId === documentId);
  const pageCount = Math.max(1, version?.hasPages ? (version.numPages ?? 1) : 1);
  const humanVisits = docVisits.filter((visit) => !visit.isBot);
  const totalDuration = docVisits.reduce((sum, visit) => sum + visit.duration, 0);
  const avgCompletionRate =
    humanVisits.length > 0
      ? humanVisits.reduce((sum, visit) => sum + visit.completionRate, 0) / humanVisits.length
      : 0;
  const avgViewDuration = humanVisits.length > 0 ? totalDuration / humanVisits.length : 0;

  const durationData = Array.from({ length: pageCount }, (_, page) => {
    // Exponential first-page decay — a stable, plausible engagement curve.
    const weight = Math.exp(-page / (pageCount * 1.6));
    return { pageNumber: String(page + 1), avg_duration: Math.round(avgViewDuration * weight) };
  });

  return {
    documentId,
    dataroomId,
    totalViews: humanVisits.length,
    totalVisits: docVisits.length,
    totalDuration,
    avgCompletionRate,
    denomination: "views",
    views: docVisits,
    duration: { data: durationData },
    byCountry: bucketize((visit) => visit.country, docVisits),
    byCity: bucketize((visit) => visit.city, docVisits),
    byDevice: bucketize((visit) => visit.device, docVisits),
    byBrowser: bucketize((visit) => visit.browser, docVisits),
    byReferrer: bucketize((visit) => visit.referrer, docVisits),
    visitorsCount: new Set(humanVisits.map((visit) => visit.viewerId).filter((id) => id !== null)).size,
    lastViewedAt: docVisits.length > 0 ? (docVisits.map((visit) => visit.viewedAt).sort().at(-1) ?? null) : null,
  };
}

export const SEED_STATS: Record<string, AggregatedStats> = Object.fromEntries(
  SEED_DOCUMENTS.map((doc) => [
    doc.id,
    buildStatsFor(doc.id, null, SEED_VISITS.filter((visit) => visit.documentId === doc.id)),
  ]),
);

/* ------------------------------------------------------------------ */
/* Domain 5 — Billing seeds (Pro trial + 3 invoices)                   */
/* ------------------------------------------------------------------ */

export const SEED_PLAN: Plan = {
  plan: "pro" as BasePlan,
  originalPlan: "pro+drtrial",
  startsAt: daysAgoIso(46),
  endsAt: null,
  pausedAt: null,
  pauseStartsAt: null,
  pauseEndsAt: null,
  isPaused: false,
  cancelledAt: null,
  trialEndsAt: daysAgoIso(-14),
  isCustomer: true,
  subscriptionCycle: "monthly",
  discount: null,
};

export const SEED_TRIAL_INFO: TrialInfo = {
  isTrial: true,
  plan: "pro" as BasePlan,
  trialEndsAt: daysAgoIso(-14),
  daysRemaining: 12,
};

export const SEED_INVOICES = [
  {
    id: "in_november",
    number: "PM-2026-0031",
    status: "paid",
    amount: 2900,
    currency: "usd",
    created: Math.floor((BASE_MS - 15 * 86_400_000) / 1000),
    invoicePdf: "/invoices/in_november.pdf",
    hostedInvoiceUrl: "https://billing.papermark.com/in/in_november",
    periodStart: Math.floor((BASE_MS - 46 * 86_400_000) / 1000),
    periodEnd: Math.floor((BASE_MS - 15 * 86_400_000) / 1000),
    description: "Papermark Pro — monthly",
  },
  {
    id: "in_october",
    number: "PM-2026-0024",
    status: "paid",
    amount: 2900,
    currency: "usd",
    created: Math.floor((BASE_MS - 46 * 86_400_000) / 1000),
    invoicePdf: "/invoices/in_october.pdf",
    hostedInvoiceUrl: "https://billing.papermark.com/in/in_october",
    periodStart: Math.floor((BASE_MS - 77 * 86_400_000) / 1000),
    periodEnd: Math.floor((BASE_MS - 46 * 86_400_000) / 1000),
    description: "Papermark Pro — monthly",
  },
  {
    id: "in_september",
    number: "PM-2026-0017",
    status: "paid",
    amount: 2900,
    currency: "usd",
    created: Math.floor((BASE_MS - 77 * 86_400_000) / 1000),
    invoicePdf: "/invoices/in_september.pdf",
    hostedInvoiceUrl: "https://billing.papermark.com/in/in_september",
    periodStart: Math.floor((BASE_MS - 108 * 86_400_000) / 1000),
    periodEnd: Math.floor((BASE_MS - 77 * 86_400_000) / 1000),
    description: "Papermark Pro — monthly",
  },
] as const;

export const SEED_USAGE_LIMITS: UsageLimits = {
  datarooms: 10,
  links: 100,
  documents: 100,
  users: 10,
  domains: 3,
  customDomainOnPro: true,
  customDomainInDataroom: true,
  advancedLinkControlsOnPro: true,
  watermarkOnBusiness: true,
  agreementOnBusiness: true,
  conversationsInDataroom: false,
  linkCustomFields: 3,
  fileSizeLimits: { video: 512, document: 250, image: 50, excel: 100, maxFiles: 100, maxPages: 2000 },
  usage: { documents: SEED_DOCUMENTS.filter((doc) => doc.deletedAt === null).length, links: SEED_DOCUMENT_LINKS.length, users: SEED_TEAM_MEMBERS.length },
  dataroomUpload: true,
};

/* ------------------------------------------------------------------ */
/* Domain 6 — Settings seeds                                           */
/* ------------------------------------------------------------------ */

export const SEED_DOMAINS: Domain[] = [
  { id: "dom_docs", slug: "docs.acme.com", teamId: "team_acme", verified: true, clicks: 512, lastChecked: daysAgoIso(0, 55), excludedFromIndex: false, redirect: null, createdAt: daysAgoIso(80), updatedAt: daysAgoIso(1) },
  { id: "dom_deal", slug: "deal.acme.io", teamId: "team_acme", verified: false, clicks: 0, lastChecked: daysAgoIso(2, 130), excludedFromIndex: true, redirect: "https://docs.acme.com", createdAt: daysAgoIso(10), updatedAt: daysAgoIso(2) },
];

export const SEED_TAGS: Tag[] = [
  { id: "tag_urgent", name: "Urgent", description: "Needs review within 24h", color: "red", teamId: "team_acme", createdAt: daysAgoIso(60), _count: { items: 2 } },
  { id: "tag_finance", name: "Finance", description: null, color: "blue", teamId: "team_acme", createdAt: daysAgoIso(58), _count: { items: 3 } },
  { id: "tag_legal", name: "Legal", description: "Contracts and compliance", color: "purple", teamId: "team_acme", createdAt: daysAgoIso(55), _count: { items: 3 } },
  { id: "tag_marketing", name: "Marketing", description: null, color: "pink", teamId: "team_acme", createdAt: daysAgoIso(40), _count: { items: 3 } },
  { id: "tag_investor", name: "Investor Pack", description: "Fundraise documents", color: "green", teamId: "team_acme", createdAt: daysAgoIso(36), _count: { items: 6 } },
  { id: "tag_internal", name: "Internal", description: "Do not share externally", color: "slate", teamId: "team_acme", createdAt: daysAgoIso(30), _count: { items: 2 } },
];

export const SEED_TOKENS: Token[] = [
  { id: "tok_prod", name: "Production API", partialKey: "pm_****9f2c", hashedKey: "hk_a1f4c9e2b37d5806", userId: "usr_alex", teamId: "team_acme", scopes: ["documents:read", "documents:write", "links:write"], createdAt: daysAgoIso(120), lastUsed: daysAgoIso(0, 35) },
  { id: "tok_ci", name: "CI Integration", partialKey: "pm_****71ab", hashedKey: "hk_55cc02e9aa18b4d7", userId: "usr_jordan", teamId: "team_acme", scopes: ["documents:read"], createdAt: daysAgoIso(70), lastUsed: daysAgoIso(1, 240) },
  { id: "tok_zapier", name: "Zapier Bridge", partialKey: "pm_****d3e0", hashedKey: "hk_9b6f21cc07ae8453", userId: "usr_alex", teamId: "team_acme", scopes: ["documents:read", "datarooms:read"], createdAt: daysAgoIso(25), lastUsed: null },
];

export const SEED_WEBHOOKS: Webhook[] = [
  { id: "wh_zapier", name: "Acme Zapier Bridge", url: "https://hooks.acme.com/papermark", secret: "whsec_a91f3c7b2e6d4058", triggers: ["document.created", "link.viewed"], teamId: "team_acme", createdAt: daysAgoIso(25), updatedAt: daysAgoIso(4) },
  { id: "wh_slack", name: "Slack Notifier", url: "https://hooks.slack.com/services/T0001/B0002/abcdefghijk", secret: "whsec_5d8e10fa93cb2764", triggers: ["link.downloaded", "dataroom.created", "document.deleted"], teamId: "team_acme", createdAt: daysAgoIso(18), updatedAt: daysAgoIso(6) },
];

export const SEED_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  preferences: {
    DOCUMENT_VIEW: { frequency: "IMMEDIATE", scope: "ALL" },
    DATAROOM_VIEW: { frequency: "IMMEDIATE", scope: "MINE_ONLY" },
    BLOCKED_ACCESS: { frequency: "IMMEDIATE", scope: "ALL" },
    DATAROOM_UPLOAD: { frequency: "NEVER", scope: "ALL" },
    CONVERSATION_MESSAGE: { frequency: "IMMEDIATE", scope: "MINE_ONLY" },
    DATAROOM_TASK: { frequency: "NEVER", scope: "MINE_ONLY" },
  },
  role: "ADMIN",
};

export const SEED_SAML: SamlConfig = {
  connections: [
    {
      id: "conn_okta_acme",
      status: "ACTIVE",
      idpMetadata: { provider: "okta.com", entityId: "http://www.okta.com/exkacme", ssoUrl: "https://acme.okta.com/app/papermark/sso/saml" },
    },
  ],
  issuer: "https://papermark.com/api/teams/team_acme/saml/metadata",
  acs: "https://papermark.com/api/teams/team_acme/saml/acs",
  ssoEmailDomain: "acme.com",
  ssoEnforcedAt: null,
  slug: "team_acme",
  provider: "okta.com",
  configured: true,
};

/* ------------------------------------------------------------------ */
/* Domain 7 — Viewer session seeds                                     */
/* ------------------------------------------------------------------ */

export const SEED_VIEWER_BRAND: ViewerBrand = {
  id: "brand_acme",
  teamId: "team_acme",
  dataroomId: "dr_series_b",
  logoUrl: "/brand/acme-logo.svg",
  bannerUrl: "/brand/acme-banner.svg",
  brandColor: "#2563EB",
  accentColor: "#0EA5E9",
  welcomeMessage: "Welcome — sign in with your verified email to enter the data room.",
  ctaLabel: "Visit Acme",
  ctaUrl: "https://acme.com",
  privacyPolicyUrl: "https://acme.com/privacy",
};

export const SEED_ACCESS_FORM_DATA: AccessFormData = {
  agreement: {
    id: "agr_nda",
    name: "Mutual Non-Disclosure Agreement",
    content:
      "By continuing, you agree to treat all materials in this data room as confidential, to use them solely for evaluating the Series B financing, and not to redistribute them without written consent from Acme Digital.",
    version: 2,
    promptBeforeDownload: true,
    updatedAt: daysAgoIso(90),
  },
  customFields: [
    { id: "cf_fullname", type: "TEXT", identifier: "fullName", label: "Full name", placeholder: "Ada Lovelace", defaultValue: null, required: true, readOnly: false, dataroomId: "dr_series_b" },
    { id: "cf_company", type: "TEXT", identifier: "company", label: "Company", placeholder: "Acme Corp", defaultValue: null, required: true, readOnly: false, dataroomId: "dr_series_b" },
    { id: "cf_consent", type: "DATE", identifier: "consentDate", label: "Date of consent", placeholder: null, defaultValue: null, required: false, readOnly: true, dataroomId: "dr_series_b" },
  ],
  responses: {},
};

export const SEED_VIEWER_SESSION: ViewerSession = {
  id: "vs_001",
  linkId: "link_17",
  documentId: "doc_pitch_deck",
  dataroomId: "dr_series_b",
  viewerId: "vis_01",
  viewerEmail: "ava.meyer@vantagepulse.com",
  verified: true,
  hasPassword: false,
  allowDownload: false,
  showPoweredByBanner: true,
  showAccountCreationSlide: true,
  welcomeMessage: "You're viewing the Series B Data Room as a verified guest.",
  brand: SEED_VIEWER_BRAND,
  accessForm: SEED_ACCESS_FORM_DATA,
  accessToken: "tok_view_9f3c71ab04d2e856",
  expiresAt: daysAgoIso(-1),
  createdAt: daysAgoIso(0, 90),
};

/* ------------------------------------------------------------------ */
/* Runtime factories (non-seed — used by store actions)                */
/* ------------------------------------------------------------------ */

/** Fresh visit for optimistic store updates; ids/slugs come from `@/lib/id`. */
export function createRuntimeVisit(input: {
  documentId: string;
  linkId: string;
  dataroomId?: string | null;
  viewerId?: string | null;
  viewerEmail?: string | null;
  country?: string;
  city?: string;
  referrer?: string;
}): Visit {
  const now = new Date().toISOString();
  return {
    id: `visit_${generateId(12)}`,
    documentId: input.documentId,
    dataroomId: input.dataroomId ?? null,
    linkId: input.linkId,
    viewerId: input.viewerId ?? null,
    viewerEmail: input.viewerEmail ?? null,
    verified: input.viewerEmail !== null,
    internal: false,
    country: input.country ?? "US",
    city: input.city ?? "San Francisco",
    device: "Desktop",
    browser: "Chrome",
    os: "macOS",
    referrer: input.referrer ?? "direct",
    duration: 0,
    completionRate: 0,
    isBot: false,
    viewedAt: now,
    createdAt: now,
  };
}

/** Runtime-safe link slug for newly created links (`/view/<slug>`). */
export function createRuntimeLinkSlug(): string {
  return generateSlug(10);
}
