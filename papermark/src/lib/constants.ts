/**
 * 1:1 port of upstream `lib/constants.ts` (UI-relevant subset).
 * Severed backend constants (Redis keys, Stripe price IDs, S3 buckets) are intentionally omitted.
 */

/** App display name used in shell headers, viewer nav chip, and metadata. */
export const APP_NAME = "Papermark";

/** Canonical app domain (mock constant — no runtime env dependency). */
export const APP_DOMAIN = "https://app.papermark.com";

/** Path prefixes excluded from last-visited tracking (upstream `useTrackLastVisited` filter). */
export const EXCLUDED_PATHS: string[] = [
  "/view",
  "/embed",
  "/login",
  "/register",
  "/verify",
  "/welcome",
];

/** Debounce window (ms) for search inputs (upstream `THROTTLE_TIME`). */
export const THROTTLE_TIME = 250;

/** Default link expiration options shown in link settings (upstream `LINK_EXPIRATION_OPTIONS` shape). */
export const LINK_EXPIRATION_OPTIONS: ReadonlyArray<{
  label: string;
  value: string;
  days: number | null;
}> = [
  { label: "Never", value: "never", days: null },
  { label: "1 day", value: "1-day", days: 1 },
  { label: "7 days", value: "7-day", days: 7 },
  { label: "30 days", value: "30-day", days: 30 },
];

/** Supported document file types shown in the upload dialog (client-side filter only). */
export const SUPPORTED_DOCUMENT_MIME_PREFIXES: readonly string[] = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument",
  "application/vnd.ms-powerpoint",
  "application/vnd.ms-excel",
  "image/",
];

/**
 * Parent/child stagger animation used by every welcome onboarding stepper
 * step (verbatim upstream `lib/constants.ts#STAGGER_CHILD_VARIANTS`).
 */
export const STAGGER_CHILD_VARIANTS = {
  hidden: { opacity: 0, y: 20 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, type: "spring" as const },
  },
};

/**
 * Partner-program gate (rebuilt PAGE-1503): the upstream flag lives in
 * `ee/features/partners/lib/referrals`, which is absent from the checkout —
 * mock workspaces run referrals enabled so the `/partners` landing renders.
 */
export const IS_REFERRALS_ENABLED = true;

/** Partner-program commission share driving the rebuilt referral stats card. */
export const PARTNER_COMMISSION_RATE = 0.3;

/**
 * Viewer toolbar reaction set (verbatim upstream `lib/constants.ts#REACTIONS`).
 */
export const REACTIONS = [
  {
    emoji: "❤️",
    label: "heart",
  },
  {
    emoji: "💸",
    label: "money",
  },
  {
    emoji: "👍",
    label: "up",
  },
  {
    emoji: "👎",
    label: "down",
  },
];

/**
 * File types allowed for viewer (dataroom visitor) uploads — verbatim upstream
 * `lib/constants.ts#VIEWER_ACCEPTED_FILE_TYPES` (react-dropzone `accept` map).
 */
export const VIEWER_ACCEPTED_FILE_TYPES = {
  "application/pdf": [], // ".pdf"
  "application/vnd.ms-excel": [], // ".xls"
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [], // ".xlsx"
  "application/vnd.ms-excel.sheet.macroEnabled.12": [".xlsm"], // ".xlsm"
  "application/vnd.ms-excel.sheet.binary.macroEnabled.12": [".xlsb"], // ".xlsb"
  "text/csv": [], // ".csv"
  "text/tab-separated-values": [".tsv"], // ".tsv"
  "application/vnd.oasis.opendocument.spreadsheet": [], // ".ods"
  "application/vnd.ms-powerpoint": [], // ".ppt"
  "application/vnd.openxmlformats-officedocument.presentationml.presentation":
    [], // ".pptx"
  "application/vnd.oasis.opendocument.presentation": [], // ".odp"
  "application/vnd.apple.keynote": [".key"], // ".key"
  "application/x-iwork-keynote-sffkey": [".key"], // ".key"
  "application/msword": [], // ".doc"
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [], // ".docx"
  "application/vnd.oasis.opendocument.text": [], // ".odt"
  "application/rtf": [], // ".rtf"
  "text/rtf": [], // ".rtf"
  "text/plain": [".txt", ".log", ".err", ".prj", ".jgw", ".cpg"], // ".txt", ".log", ".err", ".prj", ".jgw", ".cpg"
  "text/markdown": [".md", ".markdown"], // ".md", ".markdown"
  "image/tiff": [".tif", ".tiff"], // ".tif", ".tiff"
  "image/x-ecw": [".ecw"], // ".ecw"
  "application/x-bak": [".bak"], // ".bak"
  "application/x-spss-sav": [".sav"], // ".sav"
  "application/x-esri-shape": [".shp"], // ".shp"
  "application/x-esri-shape-index": [".shx"], // ".shx"
  "application/x-dbf": [".dbf"], // ".dbf"
  "application/x-esri-sbn": [".sbn"], // ".sbn"
  "application/x-esri-sbx": [".sbx"], // ".sbx"
  "application/x-mapserver-qix": [".qix"], // ".qix"
  "image/png": [], // ".png"
  "image/jpeg": [], // ".jpeg"
  "image/jpg": [], // ".jpg"
  "application/zip": [".zip"], // ".zip"
};

/**
 * Document simple-type universe — verbatim upstream
 * `lib/constants.ts#SUPPORTED_DOCUMENT_SIMPLE_TYPES` (the `TSupportedDocumentSimpleType`
 * base the viewer view-data types derive from).
 */
export const SUPPORTED_DOCUMENT_SIMPLE_TYPES = [
  "pdf",
  "notion",
  "link",
  "sheet",
  "slides",
  "docs",
  "cad",
  "image",
  "zip",
  "video",
  "map",
  "email",
  "html",
  "other",
] as const;
