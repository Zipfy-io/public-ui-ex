/**
 * 1:1 port of upstream `lib/types.ts` (repo pin `ed19717`).
 *
 * Import severing: upstream derives the base entity shapes from the ORM model
 * layer and the auth-session user. The clone re-declares those bases as
 * structural minimums (documented per interface) so every consumer-facing
 * composite below stays field-for-field identical while the backend layers
 * stay severed. The `feedback: { id: true }` literal on `LinkWithViews` is an
 * upstream quirk kept verbatim (it is a valid, compiling type).
 */

import type * as React from "react";

import { z } from "zod";

/* -------------------------------------------------------------------------- */
/* Severed base entities (structural minimums)                                */
/* -------------------------------------------------------------------------- */

/** Authenticated user row (severed from the auth-session/ORM intersection). */
export interface User {
  id: string;
  name: string | null;
  email: string | null;
  image: string | null;
  emailVerified: Date | null;
}

/** Upstream `CustomUser` — the two user halves severed into one type. */
export type CustomUser = User;

/** A data room folder entry mirrored on a dataroom document. */
export interface DataroomFolder {
  id: string;
  name: string;
  dataroomId: string;
  parentId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Viewer-group access controls attached to a link. */
export interface ViewerGroupAccessControls {
  id: string;
  viewerGroupId: string;
  linkId: string;
  role: "VIEW" | "EDIT" | "MANAGE";
}

/** Permission-group access controls attached to a link. */
export interface PermissionGroupAccessControls {
  id: string;
  permissionGroupId: string;
  linkId: string;
  role: "VIEW" | "EDIT" | "MANAGE";
}

/** Agreement attached to a link (viewer must accept before viewing). */
export interface Agreement {
  id: string;
  name: string;
  content: string;
  linkId: string | null;
  createdAt: Date;
}

/** Custom (viewer-filled) field attached to a link. */
export interface CustomField {
  id: string;
  linkId: string;
  type: string;
  label: string;
  defaultValue: string | null;
  placeholder: string | null;
}

/** Core document entity. */
export interface Document {
  id: string;
  name: string;
  folderId: string | null;
  numPages: number | null;
  createdAt: Date;
  updatedAt: Date;
}

/** A stored version of a document. */
export interface DocumentVersion {
  id: string;
  documentId: string;
  versionNumber: number;
  type: "pdf" | "notion" | "sheet";
  hasPages: boolean;
  file: string;
  isVertical: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/** Dataroom-scoped mirror of a document. */
export interface DataroomDocument {
  id: string;
  dataroomId: string;
  documentId: string;
  folderId: string | null;
  orderIndex: number | null;
  document: Document;
  createdAt: Date;
  updatedAt: Date;
}

/** Sharing link entity. */
export interface Link {
  id: string;
  name: string | null;
  documentId: string | null;
  dataroomId: string | null;
  linkType: "DOCUMENT_LINK" | "DATAROOM_LINK";
  emailProtected: boolean;
  emailAuthenticated: boolean;
  password: string | null;
  isCompliant: boolean;
  allowDownload: boolean;
  allowEdit: boolean;
  enableNotification: boolean;
  enableAgreement: boolean;
  enableFeedback: boolean;
  enableWatermark: boolean;
  enableUpload: boolean;
  enableCustomFields: boolean;
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/** A recorded document view. */
export interface View {
  id: string;
  documentId: string | null;
  dataroomId: string | null;
  linkId: string | null;
  viewerId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Storage backends the clone's mock file engine recognizes. */
export type DocumentStorageType = "VERCEL_BLOB" | "S3_PATH";

/* -------------------------------------------------------------------------- */
/* Verbatim upstream composites                                               */
/* -------------------------------------------------------------------------- */

export interface CreateUserEmailProps {
  user: {
    name: string | null | undefined;
    email: string | null | undefined;
  };
}

export interface DocumentWithLinksAndLinkCountAndViewCount extends Document {
  _count: {
    links: number;
    views: number;
    versions: number;
    datarooms: number;
  };
  links: Link[];
  folder: {
    name: string;
    path: string;
  };
  folderList: string[];
}

export interface DocumentWithVersion extends Document {
  versions: DocumentVersion[];
  folder: {
    name: string;
    path: string;
  };
  datarooms: {
    dataroom: {
      id: string;
      name: string;
    };
    folder: {
      id: string;
      name: string;
      path: string;
    };
  }[];
  hasPageLinks: boolean;
}

export interface LinkWithViews extends Link {
  _count: {
    views: number;
  };
  views: View[];
  feedback: { id: true; data: { question: string; type: string } } | null;
  customFields: CustomField[];
  tags: TagProps[];
  uploadFolders?: { id: string; name: string; path: string | null }[];
  visitorGroups?: { visitorGroupId: string }[];
  dataroom?: { brandId: string | null } | null;
}

export interface LinkWithDocument extends Link {
  document: Document & {
    versions: {
      id: string;
      versionNumber: number;
      type: string;
      hasPages: boolean;
      file: string;
      isVertical: boolean;
    }[];
    team: {
      plan: string;
    } | null;
  };
  feedback: {
    id: string;
    data: {
      question: string;
      type: string;
    };
  } | null;
  agreement: Agreement | null;
  customFields: CustomField[];
}

export interface LinkWithDataroomDocument extends Link {
  dataroomDocument: DataroomDocument & {
    document: Document & {
      versions: {
        id: string;
        versionNumber: number;
        type: string;
        hasPages: boolean;
        file: string;
        isVertical: boolean;
      }[];
    };
  };
  feedback: {
    id: string;
    data: {
      question: string;
      type: string;
    };
  } | null;
  agreement: Agreement | null;
  customFields: CustomField[];
  teamId: string;
  team: {
    plan: string;
  };
}

export interface LinkWithDataroom extends Link {
  dataroom: {
    id: string;
    name: string;
    teamId: string;
    documents: {
      id: string;
      folderId: string | null;
      updatedAt: Date;
      orderIndex: number | null;
      hierarchicalIndex: string | null;
      document: {
        id: string;
        name: string;
        versions: {
          id: string;
          versionNumber: number;
          type: string;
          hasPages: boolean;
          file: string;
          isVertical: boolean;
          updatedAt: Date;
        }[];
      };
    }[];
    folders: DataroomFolder[];
    lastUpdatedAt: Date;
    createdAt: Date;
  };
  group?: {
    accessControls: ViewerGroupAccessControls[];
  };
  accessControls?:
    | ViewerGroupAccessControls[]
    | PermissionGroupAccessControls[];
  agreement: Agreement | null;
  customFields: CustomField[];
  enableIndexFile: boolean;
}

export interface Geo {
  city?: string | undefined;
  country?: string | undefined;
  region?: string | undefined;
  latitude?: string | undefined;
  longitude?: string | undefined;
}

/* -------------------------------------------------------------------------- */
/* Custom Domain Types                                                        */
/* -------------------------------------------------------------------------- */

export type DomainVerificationStatusProps =
  | "Valid Configuration"
  | "Invalid Configuration"
  | "Pending Verification"
  | "Domain Not Found"
  | "Unknown Error"
  | "Conflicting DNS Records";

// From the domain provider's REST API (get a project domain)
export interface DomainResponse {
  name: string;
  apexName: string;
  projectId: string;
  redirect?: string | null;
  redirectStatusCode?: (307 | 301 | 302 | 308) | null;
  gitBranch?: string | null;
  updatedAt?: number;
  createdAt?: number;
  /** `true` if the domain is verified for use with the project. If `false` it will not be used as an alias on this project until the challenge in `verification` is completed. */
  verified: boolean;
  /** A list of verification challenges, one of which must be completed to verify the domain for use on the project. After the challenge is complete `POST /projects/:idOrName/domains/:domain/verify` to verify the domain. Possible challenges: - If `verification.type = TXT` the `verification.domain` will be checked for a TXT record matching `verification.value`. */
  verification: {
    type: string;
    domain: string;
    value: string;
    reason: string;
  }[];
}

// From the domain provider's REST API (get a domain's configuration)
export interface DomainConfigResponse {
  /** How we see the domain's configuration. - `CNAME`: Domain has a CNAME pointing to the provider. - `A`: Domain's A record is resolving to the provider. - `http`: Domain is resolving to the provider but may be behind a Proxy. - `null`: Domain is not resolving to the provider. */
  configuredBy?: ("CNAME" | "A" | "http") | null;
  /** Which challenge types the domain can use for issuing certs. */
  acceptedChallenges?: ("dns-01" | "http-01")[];
  /** Whether or not the domain is configured AND we can automatically generate a TLS certificate. */
  misconfigured: boolean;
  /** conflicts */
  conflicts: {
    name: string;
    type: string;
    value: string;
  }[];
  /** Recommended DNS records returned by the provider at the ed19717 pin. */
  recommendedCNAME?: { name: string; type: string; value: string; ttl?: number }[];
  /** Recommended apex DNS records returned by the provider at the ed19717 pin. */
  recommendedIPv4?: { name: string; type: string; value: string[]; ttl?: number }[];
}

// From the domain provider's REST API (verify project domain)
export interface DomainVerificationResponse {
  name: string;
  apexName: string;
  projectId: string;
  redirect?: string | null;
  redirectStatusCode?: (307 | 301 | 302 | 308) | null;
  gitBranch?: string | null;
  updatedAt?: number;
  createdAt?: number;
  /** `true` if the domain is verified for use with the project. If `false` it will not be used as an alias on this project until the challenge in `verification` is completed. */
  verified: boolean;
  /** A list of verification challenges, one of which must be completed to verify the domain for use on the project. After the challenge is complete `POST /projects/:idOrName/domains/:domain/verify` to verify the domain. Possible challenges: - If `verification.type = TXT` the `verification.domain` will be checked for a TXT record matching `verification.value`. */
  verification?: {
    type: string;
    domain: string;
    value: string;
    reason: string;
  }[];
}

export type AnalyticsEvents =
  | {
      event: "User Signed Up";
      userId: string;
      email: string | null | undefined;
    }
  | {
      event: "Document Added";
      documentId: string;
      name: string;
      fileSize: string | null | undefined;
      path: string | null | undefined;
    }
  | {
      event: "Link Added";
      linkId: string;
      documentId: string;
      customDomain: string | null | undefined;
    }
  | { event: "User Upgraded"; email: string | null | undefined }
  | {
      event: "User Signed In";
      email: string | null | undefined;
    }
  | {
      event: "Link Viewed";
      documentId: string;
      linkId: string;
      viewerId: string;
      viewerEmail: string | null | undefined;
    }
  | {
      event: "Domain Added";
      slug: string;
    }
  | {
      event: "Domain Verified";
      slug: string;
    }
  | {
      event: "Domain Deleted";
      slug: string;
    }
  | {
      event: "Team Member Invitation Accepted";
      teamId: string;
    }
  | {
      event: "Checkout Clicked";
      teamId: string;
      priceId: string;
    }
  | {
      event: "Billing Portal Clicked";
      teamId: string;
      action?: string;
    }
  | {
      event: "User Sign In Attempted";
      email: string | undefined;
      userId: string;
    };

export interface Team {
  id: string;
  name?: string;
  logo?: React.ElementType;
  plan?: string;
  createdAt?: Date;
  enableExcelAdvancedMode?: boolean;
  replicateDataroomFolders?: boolean;
}

export type TeamRole = "ADMIN" | "MANAGER" | "MEMBER" | "DATAROOM_MEMBER";

export interface TeamDetail {
  id: string;
  name: string;
  users: {
    role: TeamRole;
    status: "ACTIVE" | "BLOCKED_TRIAL_EXPIRED";
    teamId: string;
    userId: string;
    user: {
      email: string;
      name: string;
    };
  }[];
  documents: {
    owner: {
      name: string;
      id: string;
    };
  }[];
  // Per-member dataroom assignments (scoped DATAROOM_MEMBER role).
  userDatarooms?: {
    userId: string;
    dataroomId: string;
  }[];
}

export const WatermarkConfigSchema = z.object({
  text: z.string().min(1, "Text is required."),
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
  rotation: z.union([
    z.literal(0),
    z.literal(30),
    z.literal(45),
    z.literal(90),
    z.literal(180),
  ]),
  color: z.string().refine((val) => /^#([0-9A-F]{3}){1,2}$/i.test(val), {
    message: "Invalid color format. Use HEX format like #RRGGBB.",
  }),
  fontSize: z.number().min(1, "Font size must be greater than 0."),
  opacity: z.number().min(0).max(1, "Opacity must be between 0 and 1."),
});

export type WatermarkConfig = z.infer<typeof WatermarkConfigSchema>;

export type NotionTheme = "light" | "dark";

export type BasePlan =
  | "free"
  | "pro"
  | "business"
  | "datarooms"
  | "datarooms-plus"
  | "datarooms-premium"
  | "datarooms-unlimited"
  | "enterprise";

export const tagColors = [
  "red",
  "yellow",
  "green",
  "blue",
  "purple",
  "pink",
  "slate",
  "fuchsia",
] as const;

export type TagColorProps = (typeof tagColors)[number];

export interface TagsWithTotalCount {
  tags: TagProps[];
  totalCount: number;
}

export interface TagProps {
  id: string;
  name: string;
  description: string | null;
  color: TagColorProps | string;
  _count?: {
    items: number;
  };
}

/* -------------------------------------------------------------------------- */
/* Page links (severed from upstream `lib/types/page-link.ts`)                */
/* -------------------------------------------------------------------------- */

/**
 * The kinds of entries a rendered page's `pageLinks` JSON can hold.
 *
 *  - "link"  — a regular hyperlink rectangle (clickable area). This is the
 *              implicit default and is **not** stored on the entry — every
 *              shape that lacks an explicit `kind` is treated as a link.
 *  - "gif"   — an animated GIF rendered as `<img>` on top of the static
 *              page image.
 *  - "video" — an embedded video rendered as `<video>` on top of the
 *              static page image.
 *
 * Coordinates are always stored in **PDF user-space points** with the
 * top-left origin (matching what the PDF engine's `link.getBounds()` returns
 * and what the existing `scaleCoordinates()` helper expects). The viewer
 * multiplies them by the per-page display scale-factor to get CSS pixels.
 *
 * For PowerPoint embeds, EMU coordinates from `<a:xfrm>` map to points via
 * `pt = emu / 12700` (1 inch = 914 400 EMU = 72 pt). LibreOffice preserves
 * slide dimensions in the generated PDF, so the same conversion lands the
 * overlay in the same place the PDF engine reports for hyperlinks on the
 * same page.
 */
export type PageLinkKind = "link" | "gif" | "video";

/** Reference to a file living in the app's storage (mock blob / object store). */
export interface StoredFileRef {
  storageType: DocumentStorageType;
  data: string;
}

/**
 * A regular hyperlink rectangle — the default `pageLinks` entry written
 * by the page converter. There is no `kind` field on the wire; absence of
 * the discriminator means "link" so existing rows stay unchanged.
 */
export interface RegularPageLink {
  href: string;
  coords: string;
  isInternal?: boolean;
  targetPage?: number;
}

/**
 * A media overlay (gif or video) extracted from the source presentation.
 *
 * - `src`   — internal storage reference (preferred). The server signs a
 *             time-limited URL just before sending the page to the viewer.
 * - `poster`— optional internal storage reference for a still poster
 *             frame (videos only).
 * - `href` — direct, public URL fallback (legacy convention where users
 *             added a hyperlink in PowerPoint pointing to a hosted .gif).
 * - `posterUrl` — populated on the wire by the server after signing.
 * - `naturalWidth/Height` — pixels of the source media; used by the viewer
 *             only for object-fit hints.
 */
export interface MediaPageLink {
  kind: "gif" | "video";
  coords: string;
  src?: StoredFileRef;
  poster?: StoredFileRef;
  href?: string;
  posterUrl?: string;
  naturalWidth?: number;
  naturalHeight?: number;
}

export type PageLink = RegularPageLink | MediaPageLink;

/**
 * Returns the resolved kind of a page-link entry. Falls back to `"link"`
 * when no discriminator is present (the standard case for hyperlink
 * rectangles) and to `"gif"` for the legacy convention of users adding
 * hyperlinks pointing at hosted `.gif` URLs.
 */
export function resolvePageLinkKind(link: PageLink): PageLinkKind {
  if ("kind" in link && link.kind) return link.kind;
  if (
    "href" in link &&
    typeof link.href === "string" &&
    link.href.endsWith(".gif")
  ) {
    return "gif";
  }
  return "link";
}
