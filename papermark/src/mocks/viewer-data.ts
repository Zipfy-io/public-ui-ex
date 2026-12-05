/**
 * @file src/mocks/viewer-data.ts
 * @description Viewer data layer for the `/view/**` public document viewer
 * (PAGE-0801..0808) — the clone's replacement for the severed upstream
 * `getStaticProps` + `fetchLinkDataById` / `fetchLinkDataByDomainSlug` server
 * fetchers (pin `ed19717`). Resolves a link id (or domain+slug pair) into the
 * discriminated `ViewerLinkData` union by joining the documents, datarooms,
 * settings and billing stores, exactly like the upstream API composition:
 *
 * - DOCUMENT_LINK  → link + document + versions + brand
 * - DATAROOM_LINK  → link + dataroom + dataroom documents/folders + brand
 * - `frozen`       → the dataroom's `frozenAt` marker (dataroomClosed 404)
 * - `notFound`     → unknown link / domain / slug / archived link
 *
 * Also defines `ViewerExperienceBrand` — the extended brand surface the viewer
 * components read (`banner`, `cardLayout`, `viewerHeaderStyle`, …) layered over
 * the clone `ViewerBrand` schema (the upstream `@prisma/client` `Brand` /
 * `DataroomBrand` type mirror), with copy-on-boot defaults merged from
 * `SEED_VIEWER_BRAND`.
 */
import { getPlan } from "@/mocks/stores/billing-store";
import {
  getDataroom,
  getDataroomDocuments,
  useDataroomsStore,
} from "@/mocks/stores/datarooms-store";
import { getBrand } from "@/mocks/stores/viewer-store";
import { useDocumentsStore } from "@/mocks/stores/documents-store";
import { getDomainBySlug, useSettingsStore } from "@/mocks/stores/settings-store";
import { SEED_DOCUMENT_LINKS } from "@/mocks/seed";
import { simulateAsync } from "@/mocks/simulate-async";
import type {
  Document,
  DocumentLink,
  DocumentVersion,
  DataroomPermission,
  ViewerBrand,
} from "@/mocks/schemas";
import { useEffect, useState } from "react";

/* -------------------------------------------------------------------------- */
/* Brand surface                                                              */
/* -------------------------------------------------------------------------- */

/**
 * The viewer-experience brand — upstream `Brand` / `DataroomBrand` mirror.
 * Extends the clone `ViewerBrand` schema with the dataroom-viewer layout
 * fields the view components read; unknown fields keep upstream defaults.
 */
export interface ViewerExperienceBrand extends ViewerBrand {
  /** Upstream `Brand.banner` — banner image URL or the `"no-banner"` preset. */
  banner?: string | null;
  /** CTA button accent — falls back to `brandColor` in the surface theme. */
  accentButtonColor?: string | null;
  /** Dataroom item presentation: `"GRID"` | `"LIST"` | `"COMPACT"`. */
  cardLayout?: string | null;
  /** Dataroom header presentation: `"SPLIT"` | `"NOTION"` | classic. */
  viewerHeaderStyle?: string | null;
  /** Paint the dataroom body with the brand accent color. */
  applyAccentColorToDataroomView?: boolean;
  /** Show the left-column folder tree on the dataroom viewer. */
  showFolderTree?: boolean;
  /** Hide folder icons in the dataroom main list. */
  hideFolderIconsInMain?: boolean;
  /** Viewer locale picked by the admin (branding `defaultLanguage`). */
  defaultLanguage?: string | null;
}

/** Copy-on-boot extended-brand defaults layered over the seeded brand. */
const EXTENDED_BRAND_DEFAULTS: Omit<ViewerExperienceBrand, keyof ViewerBrand> = {
  banner: null,
  accentButtonColor: null,
  cardLayout: "LIST",
  viewerHeaderStyle: null,
  applyAccentColorToDataroomView: false,
  showFolderTree: true,
  hideFolderIconsInMain: false,
  defaultLanguage: "en",
};

/** The live viewer brand, widened to the experience surface. */
export function getExperienceBrand(): ViewerExperienceBrand {
  const brand: ViewerBrand = getBrand();
  return { ...EXTENDED_BRAND_DEFAULTS, ...brand };
}

/** Brand chosen per link type — dataroom links read the same brand surface. */
export function resolveLinkBrand(link: DocumentLink): ViewerExperienceBrand {
  void link;
  return getExperienceBrand();
}

/* -------------------------------------------------------------------------- */
/* Composite viewer shapes (upstream `LinkWithDocument` / `LinkWithDataroom`)  */
/* -------------------------------------------------------------------------- */

/** Access-control row shape the dataroom viewer consumes (upstream prisma row). */
export interface ViewerAccessControl {
  itemId: string;
  canView: boolean;
  canDownload: boolean;
}

/** Viewer-side document composite: document + full version list. */
export interface ViewerDocumentData extends Document {
  versions: DocumentVersion[];
}

/** Viewer-side dataroom document (upstream flattened per-document composite). */
export interface ViewerDataroomDocument {
  id: string;
  dataroomDocumentId: string;
  documentId: string;
  folderId: string | null;
  orderIndex: number | null;
  hierarchicalIndex: string | null;
  name: string;
  downloadOnly: boolean;
  versions: DocumentVersion[];
  updatedAt: string;
  canView: boolean;
  canDownload: boolean;
}

/** Viewer-side dataroom folder (structural mirror of upstream `DataroomFolder`). */
export interface ViewerDataroomFolder {
  id: string;
  name: string;
  parentId: string | null;
  hierarchicalIndex: string | null;
  /** Manual ordering index (null = fall back to name ordering). */
  orderIndex: number | null;
  updatedAt: string;
  /** Admin folder theme (upstream prisma columns; mock folders keep defaults). */
  icon?: string | null;
  color?: string | null;
}

export interface ViewerDataroomData {
  id: string;
  name: string;
  teamId: string;
  documents: ViewerDataroomDocument[];
  folders: ViewerDataroomFolder[];
  accessControls: ViewerAccessControl[];
  allowBulkDownload: boolean;
  showLastUpdated: boolean;
  lastUpdatedAt: string;
  createdAt: string;
}

export type ViewerLinkWithDocument = DocumentLink & {
  linkType: "DOCUMENT_LINK";
  document: ViewerDocumentData;
  accessControls: ViewerAccessControl[];
  /** The workflow/survey feedback row the viewer surfaces consume (mock: null). */
  feedback: { id: string; data: { question: string; type: string } } | null;
};

export type ViewerLinkWithDataroom = DocumentLink & {
  linkType: "DATAROOM_LINK";
  dataroom: ViewerDataroomData;
  accessControls: ViewerAccessControl[];
  /** The workflow/survey feedback row the viewer surfaces consume (mock: null). */
  feedback: { id: string; data: { question: string; type: string } } | null;
};

/**
 * Dataroom-document link composite (upstream `LinkWithDataroomDocument`):
 * the link resolved together with the specific dataroom document it opens,
 * carrying the full document row + version list for the viewer.
 */
export type ViewerLinkWithDataroomDocument = ViewerLinkWithDataroom & {
  dataroomDocument: ViewerDataroomDocument & {
    document: ViewerDocumentData;
  };
};

export type ViewerLinkData =
  | { linkType: "DOCUMENT_LINK"; link: ViewerLinkWithDocument; brand: ViewerExperienceBrand | null }
  | { linkType: "DATAROOM_LINK"; link: ViewerLinkWithDataroom; brand: ViewerExperienceBrand | null };

export type ViewerLinkDataResult =
  | { status: "ok"; linkType: "DOCUMENT_LINK" | "DATAROOM_LINK"; linkData: ViewerLinkData }
  | { status: "notFound" }
  | { status: "frozen" };

/* -------------------------------------------------------------------------- */
/* Kernels                                                                    */
/* -------------------------------------------------------------------------- */

const DOCUMENT_LINK_TYPE = "DOCUMENT_LINK" as const;
const DATAROOM_LINK_TYPE = "DATAROOM_LINK" as const;

/** Map dataroom permission rows onto the viewer access-control shape. */
function toAccessControls(
  permissions: DataroomPermission[],
  dataroomId: string,
): ViewerAccessControl[] {
  return permissions.map((permission) => ({
    itemId: permission.documentId ?? permission.folderId ?? dataroomId,
    canView: permission.canViewDocument,
    canDownload: permission.canDownloadDocument,
  }));
}

/** Highest version for a document (matches the upstream `versions[0]` pick). */
function latestVersions(documentId: string, allVersions: DocumentVersion[]): DocumentVersion[] {
  return allVersions
    .filter((version) => version.documentId === documentId)
    .sort((a, b) => b.versionNumber - a.versionNumber);
}

/** `allowBulkDownload` — enabled from the Datarooms-Plus tier upward. */
function resolveAllowBulkDownload(): boolean {
  const plan = getPlan().plan;
  return (
    plan === "datarooms-plus" ||
    plan === "datarooms-premium" ||
    plan === "datarooms-unlimited" ||
    plan === "business"
  );
}

/**
 * Resolve a link id into the viewer data union (the `fetchLinkDataById`
 * replacement). Reads live store state so freshly-created links resolve too.
 */
export function buildLinkDataById(linkId: string): ViewerLinkDataResult {
  const documentsStore = useDocumentsStore.getState();
  const link = documentsStore.getLink(linkId) ?? null;

  if (!link || link.deletedAt !== null) {
    return { status: "notFound" };
  }

  if (link.linkType === DOCUMENT_LINK_TYPE) {
    const document = link.documentId
      ? documentsStore.getDocument(link.documentId)
      : undefined;
    if (!document) {
      return { status: "notFound" };
    }
    const versions = latestVersions(
      document.id,
      useDocumentsStore.getState().versions,
    );
    const linkData: ViewerLinkData = {
      linkType: DOCUMENT_LINK_TYPE,
      link: {
        ...link,
        linkType: DOCUMENT_LINK_TYPE,
        document: { ...document, versions },
        accessControls: [],
        feedback: null,
      },
      brand: resolveLinkBrand(link),
    };
    return { status: "ok", linkType: DOCUMENT_LINK_TYPE, linkData };
  }

  // DATAROOM_LINK
  const dataroom = link.dataroomId ? getDataroom(link.dataroomId) : undefined;
  if (!dataroom) {
    return { status: "notFound" };
  }
  if (dataroom.frozenAt !== null) {
    return { status: "frozen" };
  }

  const dataroomDocuments = getDataroomDocuments(dataroom.id);
  const docsStore = useDocumentsStore.getState();
  const allVersions = docsStore.versions;

  const viewerDocuments: ViewerDataroomDocument[] = dataroomDocuments.flatMap(
    (row) => {
      const document = docsStore.getDocument(row.documentId);
      if (!document) return [];
      const versions = latestVersions(document.id, allVersions);
      if (versions.length === 0) return [];
      return [
        {
          id: document.id,
          dataroomDocumentId: row.id,
          documentId: document.id,
          folderId: row.folderId,
          orderIndex: row.orderIndex,
          hierarchicalIndex: row.hierarchicalIndex,
          name: document.name,
          downloadOnly: document.downloadOnly,
          versions,
          updatedAt:
            row.updatedAt > versions[0]!.updatedAt
              ? row.updatedAt
              : versions[0]!.updatedAt,
          canView: true,
          canDownload: document.isDownloadAllowed ?? true,
        },
      ];
    },
  );

  // Dataroom folder surface: derive from any dataroom documents placed in a
  // documents-store folder (the seeded rooms are flat — folderId: null).
  const folderIds = new Set(
    viewerDocuments
      .map((doc) => doc.folderId)
      .filter((folderId): folderId is string => folderId !== null),
  );
  const folders: ViewerDataroomFolder[] = [...folderIds].flatMap((folderId) => {
    const folder = docsStore.folders.find((row) => row.id === folderId);
    return folder
      ? [
          {
            id: folder.id,
            name: folder.name,
            parentId: folder.parentId ?? null,
            hierarchicalIndex: null,
            orderIndex: null,
            updatedAt: folder.updatedAt,
            icon: null,
            color: null,
          },
        ]
      : [];
  });

  const groups = useDataroomsStore.getState().groups;
  const linkGroupPermissions = link.groupId
    ? groups.find((group) => group.id === link.groupId)?.accessControls ?? []
    : [];
  const dataroomPermissions = useDataroomsStore
    .getState()
    .permissions.filter(
      (permission) =>
        permission.dataroomId === dataroom.id &&
        (link.groupId
          ? permission.viewerGroupId === link.groupId
          : permission.viewerGroupId !== null),
    );
  const accessControls = toAccessControls(
    linkGroupPermissions.length > 0 ? linkGroupPermissions : dataroomPermissions,
    dataroom.id,
  );

  const lastUpdatedAt = viewerDocuments.reduce(
    (max, doc) => (doc.updatedAt > max ? doc.updatedAt : max),
    dataroom.createdAt,
  );

  const linkData: ViewerLinkData = {
    linkType: DATAROOM_LINK_TYPE,
    link: {
      ...link,
      linkType: DATAROOM_LINK_TYPE,
      dataroom: {
        id: dataroom.id,
        name: dataroom.name,
        teamId: dataroom.teamId,
        documents: viewerDocuments,
        folders,
        accessControls,
        allowBulkDownload: resolveAllowBulkDownload(),
        showLastUpdated: true,
        lastUpdatedAt,
        createdAt: dataroom.createdAt,
      },
      accessControls,
      feedback: null,
    },
    brand: resolveLinkBrand(link),
  };
  return { status: "ok", linkType: DATAROOM_LINK_TYPE, linkData };
}

/**
 * Resolve a custom-domain link (`fetchLinkDataByDomainSlug` replacement): the
 * domain must exist and be verified in the settings store, then the slug picks
 * the link whose `domainSlug` matches.
 */
export function buildLinkDataByDomainSlug(
  domainSlug: string,
  slug: string,
): ViewerLinkDataResult {
  const decodedDomainSlug = decodeURIComponent(domainSlug);
  const domain = useSettingsStore
    .getState()
    .domains.find(
      (row) => row.slug === domainSlug || row.slug === decodedDomainSlug,
    );
  if (!domain) {
    return { status: "notFound" };
  }

  const documentsStore = useDocumentsStore.getState();
  const link = documentsStore.documents
    .flatMap((document) =>
      documentsStore.getLinksForDocument(document.id),
    )
    .find(
      (candidate) =>
        candidate.slug === slug &&
        (candidate.domainSlug === domainSlug ||
          candidate.domainSlug === decodedDomainSlug) &&
        candidate.deletedAt === null,
    );
  if (!link) {
    return { status: "notFound" };
  }

  return buildLinkDataById(link.id);
}

/* -------------------------------------------------------------------------- */
/* React hooks (the getStaticProps / fallback:true client replacement)         */
/* -------------------------------------------------------------------------- */

/** Loading-keyed result of the client-side link-data hydration. */
export interface UseViewerLinkDataResult {
  linkData: ViewerLinkDataResult | null;
  isLoading: boolean;
}

/**
 * Client-side link-data hydration for `/view/[linkId]/**` — resolves through
 * ~300ms `simulateAsync` so the page's `router.isFallback`-style loading state
 * fires like the network-backed upstream.
 */
export function useViewerLinkData(linkId: string | undefined): UseViewerLinkDataResult {
  const documents = useDocumentsStore((state) => state.documents);
  const dataroomDocuments = useDataroomsStore((state) => state.dataroomDocuments);
  void dataroomDocuments;
  void documents;
  return hydrateViewerLinkData(
    () => (linkId ? buildLinkDataById(linkId) : null),
    [linkId, documents.length, dataroomDocuments.length],
  );
}

/**
 * Client-side link-data hydration for the `/view/domains/[domain]/[slug]/**`
 * mirrors — domain DNS resolution severed to the settings-store lookup.
 */
export function useViewerLinkDataByDomainSlug(
  domainSlug: string | undefined,
  slug: string | undefined,
): UseViewerLinkDataResult {
  const domains = useSettingsStore((state) => state.domains);
  const documents = useDocumentsStore((state) => state.documents);
  void domains;
  void documents;
  return hydrateViewerLinkData(
    () =>
      domainSlug && slug
        ? buildLinkDataByDomainSlug(domainSlug, slug)
        : null,
    [domainSlug, slug, domains.length, documents.length],
  );
}

/* ------------------- dataroom-document composite kernels ------------------ */

/** Result of the dataroom-document link resolution (upstream `fetchLinkDataDataroomDocument`). */
export type ViewerDataroomDocumentLinkResult =
  | { status: "ok"; link: ViewerLinkWithDataroomDocument; brand: ViewerExperienceBrand | null }
  | { status: "notFound" }
  | { status: "frozen" };

/**
 * Resolve a link together with the specific dataroom document it opens (the
 * `/view/d/[documentId]` family's data kernel). Picks the dataroom document
 * by document id, embeds the full document row + versions into the composite.
 */
export function buildLinkDataDataroomDocument(
  linkId: string,
  documentId: string,
): ViewerDataroomDocumentLinkResult {
  const result = buildLinkDataById(linkId);
  if (result.status !== "ok" || result.linkData.linkType !== "DATAROOM_LINK") {
    return result.status === "frozen"
      ? { status: "frozen" }
      : { status: "notFound" };
  }

  const dataroomLink = result.linkData.link;
  const dataroomDocument = dataroomLink.dataroom.documents.find(
    (doc) => doc.documentId === documentId || doc.id === documentId,
  );
  if (!dataroomDocument) {
    return { status: "notFound" };
  }

  const document = useDocumentsStore.getState().getDocument(documentId);
  if (!document) {
    return { status: "notFound" };
  }
  const versions = latestVersions(
    document.id,
    useDocumentsStore.getState().versions,
  );

  return {
    status: "ok",
    link: {
      ...dataroomLink,
      dataroomDocument: {
        ...dataroomDocument,
        document: { ...document, versions },
      },
    },
    brand: result.linkData.brand,
  };
}

/** Loading-keyed result of the dataroom-document link hydration. */
export interface UseViewerLinkDataroomDocumentResult {
  link: ViewerDataroomDocumentLinkResult | null;
  isLoading: boolean;
}

/**
 * Client-side hydration for `/view/d/[documentId]/**` and its domain mirrors.
 */
export function useViewerLinkDataByDocument(
  linkId: string | undefined,
  documentId: string | undefined,
): UseViewerLinkDataroomDocumentResult {
  const documents = useDocumentsStore((state) => state.documents);
  const dataroomDocuments = useDataroomsStore((state) => state.dataroomDocuments);
  void documents;
  void dataroomDocuments;
  const [link, setLink] = useState<ViewerDataroomDocumentLinkResult | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    const resolved =
      linkId && documentId
        ? buildLinkDataDataroomDocument(linkId, documentId)
        : null;
    setLink(resolved);
    simulateAsync(true).then(() => {
      if (active) setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [linkId, documentId, documents.length, dataroomDocuments.length]);

  return { link, isLoading };
}

/* --------------------------------- internal -------------------------------- */

/**
 * Shared two-phase hydration engine: re-resolves synchronously on every
 * dependency change (stores are synchronous), then flips `isLoading` false
 * after one latency tick so the first paint matches the async upstream.
 */
function hydrateViewerLinkData(
  resolve: () => ViewerLinkDataResult | null,
  deps: readonly unknown[],
): UseViewerLinkDataResult {
  const [state, setState] = useState<{
    linkData: ViewerLinkDataResult | null;
    isLoading: boolean;
  }>({ linkData: null, isLoading: true });

  useEffect(() => {
    let cancelled = false;
    setState((prev) => ({ linkData: prev.linkData, isLoading: true }));
    const timer = setTimeout(() => {
      if (!cancelled) {
        setState({ linkData: resolve(), isLoading: false });
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return state;
}

/** Seeded link count probe used by tests/stories (never mutated). */
export const SEEDED_VIEWER_LINK_COUNT = SEED_DOCUMENT_LINKS.length;

/* -------------------------------------------------------------------------- */
/* Viewer annotations (upstream `lib/swr/use-annotations` sever)               */
/* -------------------------------------------------------------------------- */

/** Attached image row on an annotation (upstream prisma `AnnotationImage`). */
export interface ViewerAnnotationImage {
  id: string;
  url: string;
  filename: string;
}

/**
 * Viewer-side annotation — upstream `Annotation` mirror: Tiptap JSON `content`
 * plus the 1-based page numbers the annotation spans.
 */
export interface ViewerAnnotation {
  id: string;
  title: string;
  pages: number[];
  content: unknown;
  images?: ViewerAnnotationImage[];
}

/**
 * Deterministic mock annotations for a link (the `useViewerAnnotations` SWR
 * sever). Two note-style annotations land on the seeded document's first
 * pages so the viewer nav's annotation toggle has real content to show; links
 * beyond the seeded set resolve to an empty list (the "No annotations
 * available" toggle state).
 */
export function buildViewerAnnotations(
  linkId: string,
  documentId?: string,
  viewId?: string,
): ViewerAnnotation[] {
  void viewId;
  const documentsStore = useDocumentsStore.getState();
  const link = documentsStore.getLink(linkId);
  if (!link) return [];
  const resolvedDocumentId = documentId ?? link.documentId;
  if (!resolvedDocumentId) return [];
  const document = documentsStore.getDocument(resolvedDocumentId);
  if (!document) return [];

  return [
    {
      id: `ann_${linkId}_1`,
      title: "Owner note — start here",
      pages: [1],
      content: {
        content: [
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: `Context for ${document.name}: highlights the key figures the review should focus on.`,
              },
              { type: "text", text: " Numbers reconcile with the appendix.", marks: [{ type: "italic" }] },
            ],
          },
        ],
      },
      images: [],
    },
    {
      id: `ann_${linkId}_2`,
      title: "Follow-up slides",
      pages: [1, 2],
      content: {
        content: [
          {
            type: "bulletList",
            content: [
              { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Traction cohort chart" }] }] },
              { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Use-of-funds breakdown" }] }] },
            ],
          },
        ],
      },
      images: [],
    },
  ];
}

/** Annotation fetch state mirrored off the upstream SWR hook shape. */
export interface UseViewerAnnotationsResult {
  annotations: ViewerAnnotation[] | undefined;
  loading: boolean;
}

/** Reactive annotation read — resolves through one ~300ms latency tick. */
export function useViewerAnnotations(
  linkId: string,
  documentId?: string,
  viewId?: string,
): UseViewerAnnotationsResult {
  const [annotations, setAnnotations] = useState<ViewerAnnotation[] | undefined>(
    undefined,
  );
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(() => {
      if (!cancelled) {
        setAnnotations(buildViewerAnnotations(linkId, documentId, viewId));
        setLoading(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [linkId, documentId, viewId]);

  return { annotations, loading };
}
