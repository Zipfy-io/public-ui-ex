# apps/papermark — Goal-State Components Catalog (Upstream papermark/papermark @ ed19717ec02a1ac79aecf5569159aa9d2d869312)

> **Forensic Components Catalog (Step 04b).** Source of truth for Step 05 issue decomposition. All upstream paths verified on disk under `/tmp/opencode/papermark-ui-source` at the pinned SHA. Read-only audit — zero files written under `apps/papermark/src/`.
> **Stack (locked):** React 19 + Next.js 15 App Router · strict TS · Tailwind 3.4 · Zustand mock stores · 300ms `simulateAsync`.
> **Forbidden imports (sever on sight):** `(next-auth|@prisma|@trpc|stripe|axios|@upstash|@vercel|@aws-sdk|@trigger\.dev|@tus|posthog|@axiomhq|@chronark|@jitsu|resend|nodemailer|unsend|react-email|openai|@ai-sdk|streamdown|@boxyhq|oidc-provider|jsonwebtoken|bcryptjs|@teamhanko|@github/webauthn|@modelcontextprotocol|notion-client|react-notion-x|@documenso|@calcom|@libpdf|mupdf|pdf-lib|@pdf-lib|exceljs|archiver|fluent-ffmpeg|html2canvas|swr)`

---

## 1. Coverage Summary

| Metric | Count |
| :--- | :--- |
| Routed pages cataloged (upstream) | **74** (67 Pages Router `pages/**` + 7 App Router `app/(auth)/**/page.tsx`) |
| Upstream routed files excluded-by-design | **13** (4 demo pages, 3 workflows, 3 presets, 1 agreements, 1 redactions, 1 holiday-offer) + every `pages/api/*`/`app/api/*`/`app/(ee)/api/*` route (API-only, severed) |
| Atomic UI atoms cataloged (P-05) | **68 files** = 66 `components/ui/*.tsx` + 2 CSS modules (`loading-dots.module.css`, `loading-spinner.module.css`), 6 families `UI-001..006` |
| MOCK-TARGET sever edges | **49** = 43 `lib/swr/*` hooks + 6 auxiliary (`ee/limits/swr-handler`, `context/team-context`, `context/upload-progress-context`, `context/pending-uploads-context`, `lib/api/links/link-data`, `lib/analytics`) |
| Shell nodes (P-04) | 21 files (providers, `layouts/*`, `sidebar/*`, ⌘K palette, mobile shell) |
| Planned projects covered | 16 (P-01..P-16 per `03-projects-dag.json`) |
| Shared components (≥2 pages) | 23 (see §7 Shared Component Matrix) |
| Legend | `SHELL` layout/provider/nav · `FEATURE` page-specific composition · `ATOM` pure primitive (LIB-UI candidate) · `LIB` util/hook/token · `MOCK-TARGET` backend/data hook severed → store · `EXTERNAL` npm package (name only) |

**Route conversion rule:** Pages Router `pages/X.tsx` → `apps/papermark/src/app/X/page.tsx`; authenticated routes mount under the `(dash)` route group (`src/app/(dash)/layout.tsx` = App Router port of `components/layouts/app.tsx`); public viewer (`/view/**`) and auth (`app/(auth)/**`) stay outside `(dash)`.

---

## 2. Global Sever Map (applies to every page unless overridden)

| ❌ REMOVE (upstream import) | Where seen | ✅ REPLACE WITH (clone) |
| :--- | :--- | :--- |
| `next-auth/react` (`useSession`, `signIn`, `signOut`, `SessionProvider`) | `_app.tsx`, `app/(auth)/layout.tsx`, `nav-user`, `mobile-header`, people/security/ai settings, viewer pages, account | `MockSessionProvider` (P-04) + `useMockSession` → `session-store` |
| `@prisma/client` (type-only: `Brand`, `Document`, `Link`, `Webhook`, `Domain`, `Team`, …) | ~40 files | Type mirrors in `src/mocks/schemas.ts` (P-03) |
| `swr` (`useSWR`, `mutate`) + every `@/lib/swr/*` hook | every data surface | Zustand stores + `use-mock-*` hooks (§3 edge table) |
| `@/lib/analytics` (`@jitsu/js`, `posthog-js`) | dashboard, settings, upload flows, viewer | noop `track()` in `src/lib/analytics.ts` (P-01 LIB stub) |
| `components/providers/posthog-{provider,group-sync}.tsx` | `pages/_app.tsx` | removed (noop) per blueprint §3 |
| `@/ee/stripe/constants` (`PlanEnum`), `@/ee/stripe/utils` (`PLANS`) | billing gate everywhere | `src/lib/constants.ts` plan enums + `billing-store` |
| `@/ee/limits/swr-handler` (`useLimits`) | `team-switcher`, `app-sidebar`, documents/datarooms, people | `billing-store.limits` selector |
| `@prisma`-backed server data (`@/lib/prisma`, `fetchLinkDataById/ByDomainSlug` from `@/lib/api/links/link-data`) | viewer pages (`getStaticProps`/`getServerSideProps`), `verify/invitation`, `confirm-email-change`, `notification-preferences`, `view/[linkId]/downloads` | `viewer-store` / `documents-store` hydration in client components; `downloads.tsx` renders mock panel |
| `next/font/google` (Inter) | `_app.tsx`, `app/layout.tsx` | kept — self-hosted via `src/styles/fonts.ts` (P-02) |
| `@/lib/notion` + `notion-client`/`react-notion-x`/`notion-utils`/`notion-types` | viewer notion rendering | `notion-page` renders mock static notion content (blueprint deviation #2) |
| `react-pdf` worker + `mupdf`/`pdf-lib`/`exceljs` | PDF/Excel viewers | `react-pdf` retained client-side w/ vendored worker; excel/html viewers render mock static sheets |
| `resend`, `@vercel/functions`, `redis`, `jsonwebtoken` | email-change/invite/unsubscribe server flows | mock OTP/verification via `session-store`/`viewer-store` (`simulateAsync`) |
| `@teamhanko/passkeys-next-auth-provider`, `@github/webauthn-json` | login page-client, account/security | passkey UI renders disabled/static state (blueprint deviation #5) |
| `nuqs` (`useQueryState`, `NuqsAdapter`) | datarooms index, links-table, `_app.tsx` | kept (React 19 adapter, P-04) |
| `motion/react` / `framer-motion` | welcome, trial-banner, notification-prefs | kept (EXTERNAL `motion`) |

---

## 3. MOCK-TARGET Edge Table — all 43 `lib/swr/*` hooks + auxiliary (P-03 wiring contract)

| Upstream hook (`lib/swr/…`) | Consumed by (pages/clusters) | ✅ Target Zustand store (`src/mocks/stores/`) |
| :--- | :--- | :--- |
| `use-agreements` | link-sheet `agreement-section`, `agreements/*` (descoped) | `viewer-store` (agreement state; Documenso descoped) |
| `use-agreement-responses` | link-sheet `agreement-section` | `viewer-store` |
| `use-annotations` | viewer `annotations/*` | `viewer-store` |
| `use-billing` (`usePlan`) | trial-banner, app-sidebar, nav-main, team-switcher, upgrade modals, settings/billing, people, security, webhooks, visitors, branding, partners | `billing-store` |
| `use-brand` (`useBrand(s)`, `useDataroomBrand`) | viewer nav/access-form, branding pages, link-sheet brand-section | `viewer-store` (BrandConfig) |
| `use-dataroom` (`useDataroom`, `useDataroomLinks`, `DataroomFolderWithCount`) | datarooms/[id]/* (all 27), breadcrumb, dataroom-sidebar | `datarooms-store` |
| `use-dataroom-document` (`useDataroomDocumentOverview`) | datarooms/[id]/document/[documentId] | `datarooms-store` |
| `use-dataroom-groups` (`useDataroomGroup(s)`) | groups/* (6 pages) | `datarooms-store` |
| `use-dataroom-members` | dataroom participants/team | `datarooms-store` |
| `use-dataroom-permission-groups` | permissions editor | `datarooms-store` |
| `use-dataroom-stats` | dataroom analytics | `analytics-store` |
| `use-dataroom-view-document-stats` | dataroom document view stats | `analytics-store` |
| `use-dataroom-visitors` | participants, audit-log, group-analytics | `analytics-store` |
| `use-datarooms` | datarooms/index | `datarooms-store` |
| `use-datarooms-simple` | app-sidebar, trial-banner, document-card, people | `datarooms-store` |
| `use-document` (`useDocument`, `useDocumentLinks`) | documents/[id], breadcrumb, dataroom document | `documents-store` |
| `use-document-overview` | documents/[id], redactions (descoped) | `documents-store` |
| `use-document-preview` | document preview modal | `documents-store` |
| `use-document-stats` | document stats charts | `analytics-store` |
| `use-documents` (`useDocuments`, `useHiddenDocuments`, `useRootFolders`, `useFolder`, `useFolderDocuments`, `FolderWithCount*`) | dashboard cluster (5 pages) | `documents-store` |
| `use-domains` | settings/domains | `settings-store` |
| `use-folders` (`useFolderWithParents`) | breadcrumb, folder tree | `documents-store` |
| `use-geo-currency` | `upgrade-plan-modal`, `unlimited-plan-modal` | `billing-store` (localized pricing) |
| `use-invitations` | settings/people | `session-store` |
| `use-invoices` | settings/billing/invoices | `billing-store` |
| `use-limits` | datarooms/index, documents, people, webhooks/new | `billing-store` |
| `use-link` | link-sheet, link options | `documents-store` (`DocumentLink`) |
| `use-notification-preferences` | settings/notifications, notification-preferences | `settings-store` |
| `use-passkeys` | account/security | `session-store` (passkeys disabled UI) |
| `use-saml` | settings/security | `settings-store` (SamlConfig) |
| `use-scim` | settings/security | `settings-store` |
| `use-slack-channels` | settings/slack | `settings-store` |
| `use-slack-integration` | app-sidebar (SlackBanner), settings/slack | `settings-store` |
| `use-stats` | dashboard analytics | `analytics-store` |
| `use-subscription-currency` | billing modals | `billing-store` |
| `use-tags` | datarooms/index, settings/tags | `settings-store` |
| `use-team-ai` | document-header (AI dialog) | `viewer-store` (canned AI) |
| `use-team-settings` | settings/general | `settings-store` |
| `use-team` (`useGetTeam`) | settings/people, settings/ai | `session-store` |
| `use-teams` | settings/people, team switching | `session-store` |
| `use-viewer` | viewers/[id], breadcrumb | `analytics-store` (`Visitor`) |
| `use-viewers` | viewers/index | `analytics-store` |
| `use-visitor-groups` | visitors groups section | `analytics-store` |
| **Aux:** `@/ee/limits/swr-handler` (`useLimits`) | team-switcher, app-sidebar, documents-list | `billing-store.limits` |
| **Aux:** `@/context/team-context` (`TeamProvider`, `useTeam`) | every authenticated page | `session-store` active-team scope (`MockTeamProvider`) |
| **Aux:** `@/context/upload-progress-context` | add-document-modal, add-document-dropdown | mock-backed `UploadProgressProvider` → `documents-store` |
| **Aux:** `@/context/pending-uploads-context` | upload surfaces | `documents-store` pending queue |
| **Aux:** `@/lib/api/links/link-data` (`fetchLinkDataById`, `fetchLinkDataByDomainSlug`) | view pages getStaticProps | `viewer-store` + `documents-store`/`datarooms-store` client hydration |
| **Aux:** `@/lib/analytics` (`useAnalytics` → jitsu/posthog) | ~15 call sites | noop tracker `src/lib/analytics.ts` |

---

## 4. P-04 [SHELL] — App Shell & Stripped Providers (goal composition)

| Catalog ID | Node (symbol) | Upstream path (exists ✓) | Destination | Class |
| :--- | :--- | :--- | :--- | :--- |
| SHELL-001 | Root providers port | `pages/_app.tsx` | `src/app/(dash)/layout.tsx` + `src/components/providers/mock-session-provider.tsx` | SHELL |
| SHELL-001 | └ `TeamProvider` | `context/team-context.tsx` | `src/mocks/providers/mock-team-provider.tsx` | MOCK-TARGET |
| SHELL-001 | └ `UploadProgressProvider` | `context/upload-progress-context.tsx`, `context/pending-uploads-context.tsx` | `src/mocks/providers/upload-progress-provider.tsx` | MOCK-TARGET |
| SHELL-001 | └ `SessionProvider` | `next-auth/react` | `MockSessionProvider` (severed) | SHELL |
| SHELL-001 | └ `PostHogCustomProvider` / `PostHogGroupSync` | `components/providers/posthog-provider.tsx`, `posthog-group-sync.tsx` | removed (noop) | SHELL |
| SHELL-001 | └ `NuqsAdapter` | `nuqs/adapters/next/pages` | kept — `nuqs/adapters/next/app` | EXTERNAL |
| SHELL-001 | └ `ThemeProvider` / `Toaster` / `TooltipProvider` | `components/theme-provider.tsx`, `components/ui/sonner.tsx`, `components/ui/tooltip.tsx` | kept in `(dash)/layout.tsx` | SHELL/ATOM |
| SHELL-001 | └ Root App-Router layout | `app/layout.tsx` (Inter font) | `src/app/layout.tsx` (`getFontVariables()`, P-02) | SHELL |
| SHELL-001 | └ Auth layout | `app/(auth)/layout.tsx` (SessionProvider+Toaster+ThemeProvider) | `src/app/(auth)/layout.tsx` (SessionProvider severed) | SHELL |
| SHELL-002 | `AppLayout` | `components/layouts/app.tsx` | `src/components/layouts/app-shell.tsx` (becomes `(dash)/layout.tsx` body) | SHELL |
| SHELL-002 | ├ `AppBreadcrumb` | `components/layouts/breadcrumb.tsx` | `src/components/layouts/breadcrumb.tsx` | SHELL |
| SHELL-002 | ├ `TrialBanner` | `components/layouts/trial-banner.tsx` | `src/components/layouts/trial-banner.tsx` | SHELL |
| SHELL-002 | ├ `BlockingModal` | `components/layouts/blocking-modal.tsx` | removed (severed per audit §3) | SHELL |
| SHELL-002 | ├ `MobileHeader` | `components/layouts/mobile-header.tsx` | `src/components/layouts/mobile-header.tsx` | SHELL |
| SHELL-002 | ├ `MobileBottomNav` (+`MobileMoreMenu`, `MobileDataroomMoreMenu`, `MobileShareFab`, `MobileTeamSwitcher`) | `components/layouts/mobile-{bottom-nav,more-menu,dataroom-more-menu,share-fab,team-switcher}.tsx` | `src/components/layouts/*` (same names) | SHELL |
| SHELL-003 | `SidebarPanels` → `AppSidebarContent` | `components/sidebar/sidebar-panels.tsx`, `app-sidebar.tsx` | `src/components/sidebar/{sidebar-panels,app-sidebar}.tsx` | SHELL |
| SHELL-003 | ├ `NavMain` | `components/sidebar/nav-main.tsx` | `src/components/sidebar/nav-main.tsx` | SHELL |
| SHELL-003 | ├ `TeamSwitcher` (+`AddTeamModal`, `AddTeamMembers`, `AddSeatModal`, `UpgradePlanModal`) | `components/sidebar/team-switcher.tsx`, `components/teams/*`, `components/billing/*` | `src/components/sidebar/team-switcher.tsx` + features | SHELL/FEATURE |
| SHELL-003 | ├ `NavUser` | `components/sidebar/nav-user.tsx` | `src/components/sidebar/nav-user.tsx` | SHELL |
| SHELL-003 | ├ `ProBanner` / `SlackBanner` | `components/billing/pro-banner.tsx`, `components/sidebar/banners/slack-banner.tsx` | features (billing-store / settings-store) | FEATURE |
| SHELL-003 | └ `DataroomSidebarContent` | `components/sidebar/dataroom-sidebar.tsx` | `src/components/sidebar/dataroom-sidebar.tsx` | SHELL |
| SHELL-004 | `SearchCommand` (⌘K) | `components/search-command.tsx` (cmdk) | `src/components/features/shell/search-command.tsx` | FEATURE |
| SHELL-004 | `SearchBox` / `SearchBoxPersisted` | `components/search-box.tsx` | `src/components/features/shell/search-box.tsx` | FEATURE |
| SHELL-004 | `ProfileMenu` / `TabMenu` | `components/profile-menu.tsx`, `components/tab-menu.tsx` | `src/components/features/shell/{profile-menu,tab-menu}.tsx` | FEATURE |
| SHELL-004 | `GTMComponent` | `components/gtm-component.tsx` (`@next/third-parties/google`) | removed (noop) | SHELL |

---

## 5. P-05 [LIB-UI] — Atomic UI Library (68 files, 6 families, 1:1 copy)

Destination convention: every atom `components/ui/<name>.tsx` → `apps/papermark/src/components/ui/<name>.tsx` (alias `papermark-ui/*`). All paths verified.

| Catalog ID | Family | Atoms (upstream `components/ui/…`) |
| :--- | :--- | :--- |
| UI-001 | Inputs (13) | `button`, `button-group`, `responsive-button`, `input`, `input-group`, `input-otp`, `textarea`, `label`, `checkbox`, `switch`, `radio-group`, `toggle`, `toggle-group` |
| UI-002 | Overlays (11) | `dialog`, `modal`, `sheet`, `drawer`, `alert-dialog`, `popover`, `tooltip` (exports `BadgeTooltip`/`ButtonTooltip`), `hover-card`, `dropdown-menu`, `command`, `portal` — *(upstream has NO `context-menu`; audit's "(if present)" = absent)* |
| UI-003 | Display (13 files) | `card`, `badge`, `status-badge`, `avatar`, `skeleton`, `loading-dots` (+`.module.css`), `loading-spinner` (+`.module.css`), `progress`, `gauge`, `separator`, `alert`, `marker`, `devices` |
| UI-004 | Navigation & Data (12) | `table`, `tabs`, `tab-select`, `breadcrumb`, `pagination`, `accordion`, `collapsible`, `sidebar`, `resizable`, `scroll-area`, `fade-scroll-area`, `carousel` |
| UI-005 | Form Extras (10) | `select`, `single-select`, `multi-select-v2`, `form`, `form-hook`, `calendar`, `smart-date-time-picker`, `phone-input`, `file-upload`, `rich-text-editor` (Tiptap) |
| UI-006 | Utilities (7) | `copy-button`, `bar-list`, `sonner`, `timestamp-tooltip`, `feature-preview`, `upgrade-button`, `nextra-filetree` |

Class: all `ATOM` → LIB-UI candidates. Shared deps: Radix primitives, `class-variance-authority`, `cmdk` (command), `react-day-picker` (calendar), `@tiptap/*` (rich-text-editor), `libphonenumber-js` (phone-input) — EXTERNAL, versions at upstream parity (blueprint deviation #7).

---

## 6. Page-by-Page Goal Compositions (P-06..P-15)

Format: `Symbol — upstream path → destination — CLASS — ID`. Indent = composition depth (bounded; shared children deduped in §7). Every listed path verified on disk.

### P-06 [PAGE-DASHBOARD] — /dashboard, documents, folders, upload

**PAGE-0601 — `pages/dashboard.tsx` → `src/app/(dash)/dashboard/page.tsx`** (dash shell)
- `AppLayout` — `components/layouts/app.tsx` — SHELL — SHELL-002
- `AnalyticsCard` — `components/analytics/analytics-card.tsx` → `src/components/features/analytics/analytics-card.tsx` — FEATURE — FEAT-0601
- `DashboardViewsChart` — `components/analytics/dashboard-views-chart.tsx` — FEATURE (chart, upstream-parity lib) — FEAT-0602
- `DocumentsTable` / `LinksTable` / `ViewsTable` / `VisitorsTable` — `components/analytics/{documents-table,links-table,views-table,visitors-table}.tsx` — FEATURE — FEAT-0603
- `TimeRangeSelect` (+`DashboardTimeRange`) — `components/analytics/time-range-select.tsx` — FEATURE — FEAT-0604
- `TabMenu` — `components/tab-menu.tsx` — FEATURE — SHELL-004
- `LoadingSpinner` — ATOM — UI-003
- Sever: `useSWR`/`usePlan`→`billing-store`; `useEntryRedirect` (`lib/hooks/use-last-visited`)→LIB→`session-store`; `date-fns`, `sonner` EXTERNAL.

**PAGE-0602 — `pages/documents/index.tsx` → `src/app/documents/page.tsx`** (legacy route → client redirect shim to `/dashboard`)
- `DocumentsList` — `components/documents/documents-list.tsx` → `src/components/features/documents/documents-list.tsx` — FEATURE — FEAT-0610
- `AddDocumentDropdown` — `components/documents/add-document-dropdown.tsx` — FEATURE — FEAT-0611
- `SortButton` — `components/documents/filters/sort-button.tsx` — FEATURE — FEAT-0612
- `Pagination` — `components/documents/pagination.tsx` — FEATURE (shared) — FEAT-0613
- `SearchBoxPersisted` — FEATURE — SHELL-004
- Sever: `useDocuments`/`useHiddenDocuments`/`useRootFolders`→`documents-store`.

**PAGE-0603 — `pages/documents/new.tsx` → `src/app/(dash)/dashboard/documents/new/page.tsx`**
- Welcome stepper reuse: `Intro`/`Upload`/`Dataroom`/`DataroomTrial`/`Next`/`DeckGeneratorUpload` (`special-upload`) — `components/welcome/*.tsx` — FEATURE — FEAT-14xx (built in P-14, reused here)
- Atoms: `Button` (UI-001). Sever: none beyond shared.

**PAGE-0604 — `pages/documents/hidden.tsx` → `src/app/(dash)/dashboard/documents/hidden/page.tsx`**
- `HiddenDocumentsList` — `components/documents/hidden-documents-list.tsx` — FEATURE — FEAT-0614
  - ├ `HiddenDocumentCard` / `HiddenFolderCard` — `components/documents/hidden-{document,folder}-card.tsx` — FEATURE — FEAT-0614
  - ├ `useDeleteDocumentsAndFoldersModal` / `useDeleteFolderModal` — `components/documents/actions/*` — FEATURE
  - └ `Portal`, `Checkbox`, `Button`, `ButtonTooltip` — ATOM — UI-002/UI-001
- Sever: `useHiddenDocuments`→`documents-store`.

**PAGE-0605 — `pages/documents/tree/[...name].tsx` → folded into `src/app/(dash)/dashboard/page.tsx` (`?folder=<name>` query; catch-all route removed per audit)**
- `DocumentsList` + `AddDocumentDropdown` (FEAT-0610/0611), `Separator` (ATOM)
- Sever: `useFolder`/`useFolderDocuments`→`documents-store`.

**P-06 feature cluster detail (FEAT-0610 `DocumentsList` recursion):** `DocumentCard` (`components/documents/document-card.tsx` — FEATURE), `FolderCard` (`folder-card.tsx` — FEATURE; `getFolderColorClasses/getFolderIcon` from `lib/constants/folder-constants` — LIB), `UploadZone` (`components/upload-zone.tsx` — FEATURE), `Skeleton` (ATOM), drag-and-drop cluster (`components/documents/drag-and-drop/*`), `DownloadProgressModal`, `SetUnifiedPermissionsModal`, `MoveToDataroomFolderModal`, `EditFolderModal` (features). `AddDocumentModal` (`add-document-modal.tsx` — FEATURE; `putFile` (`lib/files/put-file`)→mock upload 300ms; `notion-utils`/`getNotionPageIdFromSlug`→severed mock; `DefaultPermissionStrategy` type→`schemas.ts`). `EmptyDocument` (`empty-document.tsx`), `FileProcessStatusBar` (`file-process-status-bar.tsx`), `UploadNotification` (`components/upload-notification.tsx`), `LoadingDocument` (`loading-document.tsx`) — all FEATURE FEAT-06xx. Sever: `@prisma/client` types, `swr mutate`, `useUploadProgress`→mock provider, `PlanEnum`→constants, `useLimits`→`billing-store`, `useAnalytics`→noop.

**P-06 cluster sever table:** `use-documents`, `use-datarooms-simple`, `use-limits`, `use-billing` (§3); `@prisma/client` (type-only); `use-analytics`→noop.

### P-07 [PAGE-DOCUMENT-DETAIL] — /documents/[id]

**PAGE-0701 — `pages/documents/[id]/index.tsx` → `src/app/(dash)/documents/[id]/page.tsx`**
- `DocumentHeader` — `components/documents/document-header.tsx` → `src/components/features/documents/document-header.tsx` — FEATURE — FEAT-0701
  - ├ `DocumentAIDialog` — `ee/features/ai/components/document-ai-dialog.tsx` (exists) — FEATURE (canned AI → `viewer-store`)
  - └ `getFile` (`lib/files/get-file`) → mock file resolution
- `DocumentPreviewButton` → `DocumentPreviewModal` (`document-preview-button.tsx`, `document-preview-modal.tsx`; inner `components/documents/preview-viewers/*` (`preview-viewer`, `preview-pages-viewer`, `preview-image-viewer`, `preview-excel-viewer`)) — FEATURE — FEAT-0702
- `DocumentStatsPlaceholder` — `document-stats-placeholder.tsx` + `StatsCard`/`StatsChartDummy`/`StatsChart`/`StatsElement`/`StatsChartSkeleton` (`stats-card.tsx`, `stats-chart*.tsx`, `stats-element.tsx`) — FEATURE — FEAT-0703
- `VideoStatsPlaceholder` + `VideoAnalytics`/`VideoRetentionChart`/`VideoChartPlaceholder` — FEATURE — FEAT-0704
- `LinkDocumentIndicator`, `NotionAccessibilityIndicator` — `components/documents/{link-document-indicator,notion-accessibility-indicator}.tsx` — FEATURE — FEAT-0705
- `LinksTable` — `components/links/links-table.tsx` → `src/components/features/links/links-table.tsx` — FEATURE (shared w/ P-10) — FEAT-0710
  - ├ `LinkOptions` dropdown + `LinkSheet` cluster — `components/links/link-sheet/*` (40 files: `link-item`, `link-options`, `link-success-sheet`, `permissions-sheet`, `dataroom-link-sheet`, 25 `*-section.tsx`, panels `agreement-panel/`, `custom-fields-panel/`, `tags/`, `upload-section/`, `watermark-panel/`) — FEATURE — FEAT-0711
  - ├ `DeleteLinkModal`, `TransferLinkModal`, `EmbedCodeModal`, `BulkImportModal`, `LinkActiveControls`, `PreviewButton`, `LinksVisitors` — `components/links/*.tsx` — FEATURE — FEAT-0712
- `ExportVisitsModal` — `components/documents/export-visits-modal.tsx` — FEATURE — FEAT-0713
- `UpgradePlanModal` — `components/billing/upgrade-plan-modal.tsx` — FEATURE (billing-store) — FEAT-BILL
- `RedactionLauncher` — `ee/features/redaction/components/redaction-launcher.tsx` — **NOT IN SPARSE CHECKOUT** (`ee/features/redaction/` absent) → removed; gated noop
- Sever: `useDocumentLinks`→`documents-store`; `useDocumentOverview`→`documents-store`; `next/dynamic` (chart lazy) → kept; `PlanEnum`→constants.

**Excluded-by-design (logged):** `pages/documents/[id]/redactions/[jobId].tsx` → `RedactionWorkspace` (`ee/features/redaction/*` absent from checkout; mupdf-adjacent, not in blueprint scope). No destination route.

### P-08 [PAGE-DOCUMENT-VIEWER] — /view/[linkId] (+domain variant)

**PAGE-0801 — `pages/view/[linkId]/index.tsx` → `src/app/view/[linkId]/page.tsx`** (public, no dash shell)
- `CustomMetaTag` — `components/view/custom-metatag.tsx` — FEATURE — FEAT-0801
- `ViewerI18nProvider` — `components/view/viewer-i18n-provider.tsx` — SHELL (kept, i18n bundled)
- `ViewerNotFound` — `components/view/viewer-not-found.tsx` — FEATURE — FEAT-0802
- `WorkflowAccessView` — `ee/features/workflows/components/workflow-access-view.tsx` (exists) — workflows descoped → rendered only as access-gate stub → FEAT-0803
- `DataroomView` — `components/view/dataroom/dataroom-view.tsx` — FEATURE — FEAT-0810
- `DocumentView` — `components/view/document-view.tsx` — FEATURE — FEAT-0811
  - ├ `AccessForm` — `components/view/access-form/index.tsx` — FEATURE — FEAT-0812
  │   ├ `AccessFormTheme`, `EmailSection`, `EmailVerificationForm` (mock OTP), `NameSection`, `PasswordSection`, `AgreementSection`, `CustomFieldsSection` — `components/view/access-form/*.tsx` — FEATURE
  │   └ `resolveBrandLogo` (`ee/features/branding/lib/brand-logo` — **NOT IN CHECKOUT**) → `viewer-store.brand` resolver
  - ├ `ViewData` (+`TViewDocumentData`) — `components/view/view-data.tsx` — FEATURE — FEAT-0813
  │   ├ `ViewerChatPanel`/`ViewerChatToggle` — `ee/features/ai/components/{viewer-chat-panel,viewer-chat-toggle}.tsx` (exist) — FEATURE (canned AI)
  │   ├ `useLazyPages` — `lib/hooks/use-lazy-pages.ts` — LIB
  │   └ viewer registry: `pages-vertical-viewer`, `pages-horizontal-viewer`, `image-viewer`, `excel-viewer`, `advanced-excel-viewer`, `html-viewer`, `video-viewer`, `video-player`, `pdf-default-viewer`, `notion-page` (severed `react-notion-x` → mock), `dataroom-viewer`, `download-only-viewer`, `page-media`, `horizontal-page-content`, `mobile-page-controls`, `fullscreen-controls`, `away-poster`, `media-video-overlay`, `viewer-surface-theme` — all `components/view/viewer/*.tsx` (verified) — FEATURE — FEAT-0814
  - └ `Toolbar` — `components/view/toolbar.tsx` (`react-draggable`, `react-zoom-pan-pinch` EXTERNAL; zoom/page-nav/fullscreen) — FEATURE — FEAT-0815
- `Nav` (papermark chip, annotation toggle, download) — `components/view/nav.tsx` — FEATURE — FEAT-0816 (severs `viewer-chat-provider` OK-exists, `conversation-sidebar-provider` **NOT IN CHECKOUT** → noop provider, `annotation-toggle` OK)
- `WatermarkSvg` — `components/view/watermark-svg.tsx` — FEATURE — FEAT-0817
- `ScreenProtection` — `components/view/ScreenProtection.tsx` — FEATURE (stubbed noop banner) — FEAT-0818
- `PoweredBy`, `LinkPreview`, `VisitorGraph`, `Question` (AI stub), `ReportForm` — `components/view/{powered-by,link-preview,visitor-graph,question,report-form}.tsx` — FEATURE — FEAT-081x
- Sever: `getStaticProps`+`fetchLinkDataById`→`viewer-store` hydration; `useSession`→`useMockSession`; `@prisma/client` types; `js-cookie` kept; `notion*` packages severed; `useUrlPasscode` (`lib/hooks/use-url-passcode.ts` — LIB kept, mock passcode); `zod` kept.

**PAGE-0802 — `pages/view/[linkId]/d/[documentId].tsx` → `src/app/view/[linkId]/d/[documentId]/page.tsx`** — same tree + `DataroomDocumentView` (`components/view/dataroom/dataroom-document-view.tsx`) — FEAT-0819. **PAGE-0803 — `embed.tsx` → `embed/page.tsx`** (variant, no chrome). **PAGE-0804 — `downloads.tsx` → `downloads/page.tsx`** — `DownloadsPanel` (`components/view/dataroom/downloads-panel.tsx`); sever `GetServerSideProps`+`@/lib/prisma` → mock panel data.
**PAGE-0805..0808 — `pages/view/domains/[domain]/[slug]/{index,d/[documentId],embed,downloads}.tsx` → `src/app/view/domains/[domain]/[slug]/…`** — 1:1 mirrors of PAGE-0801..0804; sever `fetchLinkDataByDomainSlug` + domain DNS resolution → `viewer-store` (domain lookup mocked in seed).

### P-09 [PAGE-DATAROOMS] — /datarooms

**PAGE-0901 — `pages/datarooms/index.tsx` → `src/app/(dash)/datarooms/page.tsx`**
- `DataroomCard` — `components/datarooms/dataroom-card.tsx` — FEATURE — FEAT-0901
- `AddDataroomModal` — `components/datarooms/add-dataroom-modal.tsx` — FEATURE — FEAT-0902
- `DataroomTrialModal` — `components/datarooms/dataroom-trial-modal.tsx` — FEATURE — FEAT-0903
- `EmptyDataroom` — `components/datarooms/empty-dataroom.tsx` — FEATURE — FEAT-0904
- `SearchBoxPersisted` (SHELL-004), `MultiSelect` (ATOM UI-005), `Separator` (ATOM), `Button` (ATOM)
- `UpgradePlanModal` (FEAT-BILL), `useQueryState` (nuqs kept)
- Sever: `useDatarooms`→`datarooms-store`; `usePlan`/`useLimits`→`billing-store`; `useTags`→`settings-store`; `useSelfMembership` (`lib/hooks/use-self-membership.ts` — LIB)→`session-store`.

### P-10 [PAGE-DATAROOM-DETAIL] — /datarooms/[id] (27 upstream routes, consolidated)

All 27 upstream files exist under `pages/datarooms/[id]/`. Destinations under `src/app/(dash)/datarooms/[id]/`; `(consolidated)` = folded as tab/panel of the `[id]` layout rather than dedicated route.

| ID | Upstream route | Destination / fold-in | Key feature components (all paths exist) |
| :--- | :--- | :--- | :--- |
| PAGE-1001 | `index.tsx` | `[id]/page.tsx` (overview) | `StatsCard` (`datarooms/stats-card.tsx` FEAT-1001), `LinksTable` (FEAT-0710), `DataroomVisitorsTable` (`visitors/dataroom-visitors-table.tsx` FEAT-1050) |
| PAGE-1002 | `documents/index.tsx` | `[id]/documents/page.tsx` | `DataroomItemsList`, `DataroomSearchResults`, `SidebarFolderTree` (`datarooms/{dataroom-items-list,dataroom-search-results}.tsx`, `datarooms/folders/{index,sidebar-tree,view-tree,selection-tree,utils}.tsx` FEAT-1010), `DataroomSortableList` (`sortable/*`), `AddDocumentDropdown`, `LoadingDocuments`, action buttons `datarooms/actions/{download-dataroom,generate-index-button,rebuild-index-button}.tsx`, `ResponsiveButton`/`ScrollArea`/`BadgeTooltip` ATOMs |
| PAGE-1003 | `documents/[...name].tsx` | `[id]/documents/folder/[[...name]]/page.tsx` | same as 1002 + `BreadcrumbComponent` (`datarooms/dataroom-breadcrumb.tsx`) |
| PAGE-1004 | `document/[documentId].tsx` | `[id]/documents/[documentId]/page.tsx` | reuses P-07 stack: `DocumentHeader`, `DocumentPreviewButton`, `LinkDocumentIndicator`, `NotionAccessibilityIndicator`; sever `useDataroomDocumentOverview`→`datarooms-store`, `useDocumentLinks`→`documents-store` |
| PAGE-1005 | `analytics/index.tsx` | tab fold-in | re-export of `ee/features/dataroom-analytics/pages/dataroom-analytics-page` — **NOT IN CHECKOUT** → rebuilt analytics tab from `analytics-store` (FEAT-1051) |
| PAGE-1006 | `analytics/audit-log.tsx` | tab fold-in | `TabMenu`, `DataroomVisitorsTable`, `useDataroom` |
| PAGE-1007 | `branding/index.tsx` | `[id]/settings?section=branding` fold-in | `ee/features/branding/components/*` — **NOT IN CHECKOUT** (banner-editor, branding-link-preview-form, branding-preview-chrome, branding-social-preview-readonly, collapsible-branding-section, dataroom-layout-preset-cards, visitor-language-card all absent) → rebuilt branding forms wired to `viewer-store` brand (FEAT-1052); `react-colorful` EXTERNAL kept |
| PAGE-1008 | `conversations/index.tsx` | tab fold-in | `ConversationOverview` — `ee/features/conversations/pages/conversation-overview.tsx` (exists) — FEATURE (canned AI → `viewer-store`) FEAT-1053 |
| PAGE-1009 | `conversations/faqs/index.tsx` | tab fold-in | `FaqOverview` — `ee/features/conversations/pages/faq-overview.tsx` (exists) |
| PAGE-1010 | `conversations/[conversationId]/index.tsx` | tab fold-in (detail panel) | `ConversationOverview` + `conversation-detail.tsx` |
| PAGE-1011 | `groups/index.tsx` | `[id]/groups/page.tsx` | `GroupCard`/`GroupCardPlaceholder`/`AddGroupModal` (`datarooms/groups/*`) FEAT-1020; `UpgradePlanModal` |
| PAGE-1012 | `groups/[groupId]/index.tsx` | `[id]/groups/[groupId]/page.tsx` | `GroupHeader`, `GroupNavigation`, `DeleteGroup` FEAT-1021 |
| PAGE-1013 | `groups/[groupId]/members.tsx` | tab fold-in | `GroupMemberTable`, `AddMemberModal` |
| PAGE-1014 | `groups/[groupId]/links.tsx` | tab fold-in | `LinksTable` (FEAT-0710) |
| PAGE-1015 | `groups/[groupId]/permissions.tsx` | tab fold-in | `ExpandableTable` (`datarooms/groups/group-permissions.tsx`), `SetUnifiedPermissionsModal` |
| PAGE-1016 | `groups/[groupId]/group-analytics.tsx` | tab fold-in | `DataroomVisitorsTable` |
| PAGE-1017 | `participants/index.tsx` | `[id]/participants/page.tsx` | `InviteViewersModal` (`ee/features/dataroom-invitations/components/invite-viewers-modal.tsx` — exists), `DataroomTeamMembers` (`datarooms/settings/dataroom-team-members.tsx`), `DataroomParticipantsTable`, `VisitorStatusFilter` (`visitors/*`) FEAT-1030 |
| PAGE-1018 | `permissions/index.tsx` | tab fold-in | `DataroomLinkSheet` (`links/link-sheet/dataroom-link-sheet.tsx`), `LinksTable`, `TabMenu` |
| PAGE-1019 | `tasks/index.tsx` | tab fold-in | `RequestListView` (`ee/features/request-lists/…` — **NOT IN CHECKOUT**) → static request-list placeholder FEAT-1031 |
| PAGE-1020 | `users/index.tsx` | `[id]/users/page.tsx` | `DataroomViewersTable` (`visitors/dataroom-viewers.tsx`) FEAT-1032 |
| PAGE-1021 | `settings/index.tsx` | `[id]/settings/page.tsx` (general) | `DataroomTagSection`, `DuplicateDataroom` (`datarooms/settings/*`), `AgentsSettingsCard` (`ee/features/ai/components/agents-settings-card.tsx` — exists, canned), `RequestListSettingsCard` (**NOT IN CHECKOUT** → placeholder) FEAT-1040 |
| PAGE-1022 | `settings/danger.tsx` | settings tab | `DeleteDataroom` (`datarooms/settings/delete-dataroom/`), `FreezeSettings` (`ee/features/dataroom-freeze/components/freeze-settings.tsx` — exists; freeze ops mocked) |
| PAGE-1023 | `settings/downloads.tsx` | settings tab | `BulkDownloadSettings` (`datarooms/settings/bulk-download-settings.tsx`) |
| PAGE-1024 | `settings/file-permissions.tsx` | settings tab | `PermissionSettings` (`datarooms/settings/permission-settings.tsx`) |
| PAGE-1025 | `settings/introduction.tsx` | settings tab | `IntroductionSettings` (`datarooms/settings/introduction-settings.tsx`) |
| PAGE-1026 | `settings/notifications.tsx` | settings tab | `NotificationSettings` (`datarooms/settings/notification-settings.tsx`) → `settings-store` |
| PAGE-1027 | `settings/team.tsx` | settings tab | `DataroomTeamMembers`, `FeaturePreview` (ATOM UI-006) |

**P-10 cluster sever table:** `use-dataroom`, `use-dataroom-groups`, `use-dataroom-document`, `use-dataroom-members`, `use-dataroom-permission-groups`, `use-dataroom-visitors`, `use-plan`, `use-billing` (§3); `@prisma/client` type-only; `ee/stripe/constants`→constants; missing-ee modules (branding/request-lists/dataroom-analytics) rebuilt as mock-backed placeholders.

### P-11 [PAGE-SETTINGS] — /settings (15 upstream routes → section-tabbed single route `src/app/(dash)/settings/page.tsx?section=…`)

Shared: `SettingsHeader` (`components/settings/settings-header.tsx` — FEAT-1100), `AppLayout` (SHELL-002). All paths exist.

| ID | Upstream | Section | Feature components (verified paths) + sever |
| :--- | :--- | :--- | :--- |
| PAGE-1101 | `settings/general.tsx` | General | `DeleteTeam` (`settings/delete-team.tsx`), `GlobalBlockListForm`, `IgnoredDomainsForm`, `SurveySettings`, `TimezoneSelector`, `SettingsHeader`, `Form` (ATOM UI-005); sever `useTeamSettings`→`settings-store`, `validateContent` (`lib/utils/sanitize-html`) kept-LIB |
| PAGE-1102 | `settings/billing.tsx` | Billing | `UpgradePlanContainer` (`billing/upgrade-plan-container.tsx` + `plan-badge`, `plan-price`, `pro-annual-banner`, `yearly-upgrade-banner`, `upgrade-plan-modal-with-discount`) FEAT-1101; sever `usePlan`→`billing-store`, `upgradePlan` = mock checkout |
| PAGE-1103 | `settings/billing/invoices.tsx` | Invoices | invoice table FEAT-1102; sever `useInvoices`→`billing-store` |
| PAGE-1104 | `settings/domains.tsx` | Domains | `AddDomainModal`, `DomainRow`, `DomainConfiguration`, `useDomainStatus` (`components/domains/*`) FEAT-1103; sever `useDomains`→`settings-store` (verify mock) |
| PAGE-1105 | `settings/people.tsx` | People | `AddTeamMembers` (`teams/add-team-member-modal.tsx`), `AddSeatModal`/`UnlimitedPlanModal` (`billing/*`), member/invite tables FEAT-1104; sever `useInvitations`/`useTeams`/`useGetTeam`→`session-store`, `useDataroomsSimple`→`datarooms-store`, `generateGravatarHash` kept-LIB |
| PAGE-1106 | `settings/security.tsx` | Security | SAML/SCIM disabled-state cards, 2FA static FEAT-1105; sever `useSaml`/`useScim`→`settings-store`, `useFeatureFlags`/`useIsAdmin` (LIB)→mock defaults |
| PAGE-1107 | `settings/notifications.tsx` | Notifications | `Alert`+`Switch` toggles FEAT-1106; sever `useNotificationPreferences`→`settings-store` |
| PAGE-1108 | `settings/tags.tsx` | Tags | `AddTagsModal` (`tags/add-tag-modal.tsx`), `Pagination`, `SearchBoxPersisted` FEAT-1107; sever `useTags`→`settings-store` |
| PAGE-1109 | `settings/tokens.tsx` | API Tokens | `useAddEditTokenModal`, `useDeleteTokenModal`, `useTokenCreatedModal`, `scopes.ts` (`components/tokens/*`) FEAT-1108; sever `swr useSWR` token list→`settings-store` |
| PAGE-1110 | `settings/webhooks/index.tsx` | Webhooks | webhook list FEAT-1109; sever `swr fetcher` list→`settings-store` |
| PAGE-1111 | `settings/webhooks/new.tsx` | Webhooks ▸ New | event checkboxes (`documentEvents`, `linkEvents`, `teamEvents`), `Copy` icon (`shared/icons/copy.tsx`) FEAT-1110; sever `newId` (`lib/id-helper`)→`src/lib/id.ts` |
| PAGE-1112 | `settings/webhooks/[id]/index.tsx` | Webhooks ▸ Detail | `WebhookEventList` (`components/webhooks/webhook-events.tsx`), Tabs FEAT-1111 |
| PAGE-1113 | `settings/ai.tsx` | AI | `PapermarkSparkle` (`shared/icons/papermark-sparkle.tsx`), AI toggles FEAT-1112; sever `useTeamAI`→`viewer-store`, `useGetTeam`→`session-store`, `useFeatureFlags`→mock |
| PAGE-1114 | `settings/slack.tsx` | Slack | `SlackSettingsSkeleton`, `SlackIcon` (`shared/icons/slack-icon.tsx`), `MultiSelect` channels FEAT-1113; sever `useSlackChannels`/`useSlackIntegration`→`settings-store`, OAuth authorize/callback API routes severed |
| PAGE-1115 | `settings/incoming-webhooks.tsx` | Incoming Webhooks | endpoint copy card FEAT-1114; sever `next/navigation` kept, list via `settings-store` |

**Excluded-by-design:** `settings/agreements.tsx` (Documenso — descoped), `settings/presets/{index,new,[id]}.tsx` (descoped), `settings/upgrade-holiday-offer.tsx` (seasonal promo, absent from approved audit §5 scope).

### P-12 [PAGE-ACCOUNT] — /account

- **PAGE-1201 — `pages/account/general.tsx` → `src/app/(dash)/account/page.tsx` (Profile tab):** `AccountHeader` (`components/account/account-header.tsx` FEAT-1200), `UploadAvatar` (`upload-avatar.tsx`), `UpdateMailSubscribe` (`update-subscription.tsx`), `Form`; sever `useSession`→`useMockSession`, email change = mock (`simulateAsync`).
- **PAGE-1202 — `pages/account/security.tsx` → Profile ▸ Security tab:** passkey list w/ delete (`Passkey` icon `shared/icons/passkey.tsx`, `CommonAlertDialog`); sever `@github/webauthn-json` (removed), `usePasskeys`→`session-store` (passkeys disabled state).
- **PAGE-1203 — `pages/notification-preferences.tsx` → Notifications tab:** preference matrix; sever `GetServerSidePropsContext`+`@/lib/prisma`+`verifyUnsubscribeToken` (`lib/utils/unsubscribe`) → `settings-store` prefs; `ZViewerNotificationPreferencesSchema` (`lib/zod/*`) → `src/mocks/schemas.ts`; `PapermarkLogo` (`public/_static/papermark-logo.svg` — exists) copied to `public/`.
- **PAGE-1204 — `pages/unsubscribe.tsx` → `src/app/unsubscribe/page.tsx`** (public, no shell): single `Button` confirmation UI; sever server unsubscribe flow → mock toast.

### P-13 [PAGE-AUTH] — (auth) group (7 App Router pages, all under `app/(auth)/`, all verified)

Destinations keep the `(auth)` route group: `src/app/(auth)/…`. Auth layout = SHELL-001 (SessionProvider severed). Every submit → `/dashboard` (mock).

| ID | Upstream | Destination | Composition + sever |
| :--- | :--- | :--- | :--- |
| PAGE-1301 | `(auth)/login/page.tsx` + `page-client.tsx` | `(auth)/login/page.tsx` + `login-form.tsx` | `EmailForm` (`components/EmailForm.tsx` FEAT-1301), `LogoCloud` (`shared/logo-cloud.tsx`), OAuth buttons (`shared/icons/{google,linkedin}.tsx` — decorative), `SSOLogin` (`ee/features/security/sso` — dir/index exists; SSO button rendered disabled), passkey button (`signInWithPasskey` severed), `useLastUsed` (`components/hooks/useLastUsed.tsx` — LIB kept); sever `next-auth signIn` → mock submit |
| PAGE-1302 | `(auth)/register/page.tsx` + `page-client.tsx` | `(auth)/register/page.tsx` | register form FEAT-1302; sever `next-auth` → mock |
| PAGE-1303 | `(auth)/verify/page.tsx` | `(auth)/verify/page.tsx` | inline verification UI FEAT-1303; sever verify-code API (`app/api/auth/verify-code`) → `viewer-store`/`session-store` mock OTP |
| PAGE-1304 | `(auth)/verify/invitation/page.tsx` (+`AcceptInvitationButton.tsx`, `InvitationStatusContent.tsx`, `status/ClientRedirect.tsx`) | `(auth)/verify/invitation/page.tsx` | invitation accept/status FEAT-1304; sever `@/lib/prisma`+`verifyJWT` (`lib/utils/generate-jwt`) → `session-store.acceptInvite` mock; `NotFound ← @/pages/404` → local not-found |
| PAGE-1305 | `(auth)/auth/saml/page.tsx` + `page-client.tsx` | `(auth)/auth/saml/page.tsx` | SAML callback status screen (static) FEAT-1305; sever all `(ee)/api/auth/saml/*` |
| PAGE-1306 | `(auth)/auth/email/[[...params]]/page.tsx` + `page-client.tsx` | `(auth)/auth/email/[[...params]]/page.tsx` | magic-link verification screen (mock) FEAT-1306; sever `app/api/verify/login-link` |
| PAGE-1307 | `(auth)/auth/confirm-email-change/[token]/page.tsx` + `page-client.tsx` + `utils.ts` | `(auth)/auth/confirm-email-change/[token]/page.tsx` | `EmailUpdated` banner (`components/emails/email-updated.tsx` — copied as static JSX, `react-email` severed) FEAT-1307; sever `@prisma/client`, `@vercel/functions`, `@/lib/redis`, `@/lib/resend`, `hashToken` (`lib/api/auth/token`) → mock session update |

### P-14 [PAGE-WELCOME] — /welcome onboarding

**PAGE-1401 — `pages/welcome.tsx` → `src/app/(dash)/welcome/page.tsx`**
- Stepper components (all exist under `components/welcome/`): `Intro`, `Select`, `Upload`, `Dataroom`, `DataroomChoice`, `DataroomUpload`, `DataroomTrial`, `DataroomAIGenerate`, `NotionForm`, `Next`, `SpecialUpload` — FEAT-14xx (11 files) + `containers/{upload-container,link-option-container,onboarding-link-options,onboarding-dataroom-link-options}.tsx`
- `DataroomTemplates` — `ee/features/templates/components/dataroom-templates.tsx` (exists) — FEATURE (templates seeded in `datarooms-store`)
- Motion: `AnimatePresence` (EXTERNAL `motion` kept); `sendGTMEvent`/`GTMComponent` → removed noop
- Sever: `useSession`→`useMockSession`; notion import inside `NotionForm` → mock; plan-aware CTAs via `billing-store`
- Reused by PAGE-0603 (`documents/new` mounts the same stepper).

### P-15 [PAGE-VISITORS] — /visitors, partners, branding, 404

- **PAGE-1501 — `pages/visitors/index.tsx` → `src/app/(dash)/visitors/page.tsx`:** `ContactsTable` (`visitors/contacts-table.tsx` FEAT-1501), `VisitorGroupsSection`+`VisitorGroupModal` (`visitor-groups-section.tsx`, `visitor-group-modal.tsx`), `VisitorStatusFilter`, `VisitorAvatar`, `Pagination`, Tabs; sever `useViewers`/`useVisitorGroups`→`analytics-store`
- **PAGE-1502 — `pages/visitors/[id]/index.tsx` → `src/app/(dash)/visitors/[id]/page.tsx`:** `ContactsDocumentsTable` (`contacts-document-table.tsx`), `VisitorAccessCard` (`visitor-access-card.tsx`), `VisitorAvatar`, `Breadcrumb`/`Skeleton`/`Separator` ATOMs; sever `useViewer`→`analytics-store` (timeline + session graph seeded)
- **PAGE-1503 — `pages/partners.tsx` → `src/app/(dash)/partners/page.tsx`:** upstream re-exports `ee/features/partners/pages/partner-program` — **NOT IN SPARSE CHECKOUT** (`ee/features/partners/` absent) → rebuilt partner-program landing (referral stats card + CTA) wired to `session-store`/`billing-store` FEAT-1503; `isReferralsEnabled` (`ee/features/partners/lib/referrals` — absent) → mock flag in `src/lib/constants.ts`
- **PAGE-1504 — `pages/branding.tsx` → `src/app/(dash)/branding/page.tsx`:** team-brand editor; upstream `ee/features/branding/components/*` **NOT IN CHECKOUT** (banner-editor, branding-link-preview-form, branding-preview-chrome, collapsible-branding-section, dataroom-layout-preset-cards, team-brand-switcher all absent) → rebuilt editor forms (logo upload, `HexColorPicker`/`HexColorInput` via `react-colorful` EXTERNAL) wired to `viewer-store` brand + `use-brand` edge FEAT-1504; ripple: viewer nav + sidebar reflect brand (QA flow #3)
- **PAGE-1505 — `pages/404.tsx` → `src/app/not-found.tsx`:** inline static 404 (zero external imports upstream) FEAT-1505

---

## 7. Shared Component Matrix (reused across ≥2 pages → clustering hints)

| Component (upstream path, exists ✓) | Reused across | Clustering hint |
| :--- | :--- | :--- |
| `AppLayout` (`components/layouts/app.tsx`) | all authenticated pages-router pages | **SHELL-002** `(dash)/layout.tsx` — build once in P-04 |
| `TrialBanner` | every dashboard page (via AppLayout) | SHELL-002 (`billing-store`) |
| `Breadcrumb` (`layouts/breadcrumb.tsx`) | dashboard cluster, datarooms, documents | SHELL-002 |
| `MobileHeader`/`MobileBottomNav`/`MobileTeamSwitcher` | all authenticated pages | SHELL-004 mobile family (P-04) |
| `SearchBoxPersisted` (`components/search-box.tsx`) | documents/index, tree, datarooms, settings/tags, participants, visitors | SHELL-004 shared FEAT |
| `SearchCommand` (⌘K) | profile-menu, nav-user, mobile-header | SHELL-004 (P-04) |
| `TabMenu` (`components/tab-menu.tsx`) | dashboard, datarooms/[id] analytics, permissions, users, tasks | SHELL-004 shared FEAT |
| `UpgradePlanModal` (`billing/upgrade-plan-modal.tsx`) | nav-main, trial-banner, team-switcher, mobile nav, documents, datarooms, groups, webhooks, security, branding, visitors, partners | **FEAT-BILL** (P-04 shared, `billing-store`) |
| `DataroomTrialModal` | datarooms/index, document-card, welcome | P-09 + P-06 shared FEAT |
| `LinksTable` (`links/links-table.tsx`) | documents/[id], datarooms/[id]/index, groups/[groupId]/links, permissions | FEAT-0710 built in P-07, reused P-10 |
| `LinkSheet` cluster (`links/link-sheet/*`, 40 files) | documents/[id], dataroom permissions, welcome containers, viewer access | FEAT-0711 (P-07; dataroom-link-sheet reused P-10) |
| `DocumentHeader`/`DocumentPreviewButton`/`LinkDocumentIndicator`/`NotionAccessibilityIndicator` | documents/[id] + datarooms/[id]/document/[documentId] | FEAT-070x built P-07, reused P-10 |
| `AddDocumentDropdown`/`AddDocumentModal` | documents/index, tree, datarooms documents ×2, welcome | FEAT-0611 built P-06, reused P-10/P-14 |
| `DocumentsList`/`DocumentCard`/`FolderCard` | documents ×3, dataroom items list | FEAT-0610 built P-06, reused P-10 |
| `Pagination` (`documents/pagination.tsx`) | documents/index, settings/tags, visitors contacts-table | FEAT-0613 shared |
| `SidebarFolderTree` (`datarooms/folders/*`) | datarooms documents ×2, dataroom-sidebar | FEAT-1010 (P-10, reused by SHELL-003) |
| `DataroomItemsList`/`DataroomSortableList`/`DataroomSearchResults` | datarooms documents ×2 | FEAT-1010 (P-10) |
| `DownloadDataroomButton`/`GenerateIndexButton`/`RebuildIndexButton` | datarooms documents ×2 | FEAT-1010 (P-10) |
| `GroupHeader`/`GroupNavigation` | groups/[groupId]/* ×5 | FEAT-1021 (P-10) |
| `SettingsHeader` (`settings/settings-header.tsx`) | all 15 settings pages | FEAT-1100 (P-11) |
| `DataroomTeamMembers` (`datarooms/settings/dataroom-team-members.tsx`) | participants, settings/team | FEAT-1030 (P-10) |
| `DataroomVisitorsTable` (`visitors/dataroom-visitors-table.tsx`) | datarooms/[id]/index, analytics/audit-log, group-analytics | FEAT-1050 (P-10) |
| `VisitorStatusFilter`/`VisitorAvatar` | participants, visitors ×2 | FEAT-150x built P-15, reused P-10 |
| Welcome stepper (`components/welcome/*`, 11 files) | welcome + documents/new | FEAT-14xx built P-14, reused P-06 |

---

## 8. Issue Partition Hints (P-01..P-16 — Step 05 formalizes these)

| Project | Proposed issue split (catalog-ID range → composition cluster) |
| :--- | :--- |
| **P-01 [SETUP-ENV]** | `ENV-001` deps & build config (`package.json`, `tsconfig.json`, `next.config.mjs`, `postcss`) · `ENV-002` app scaffolding, aliases (`@/*`, `papermark-ui/*`), noop `src/lib/analytics.ts`, `src/lib/{id,constants}.ts` ports (`PlanEnum`/`PLANS` substitutes for `ee/stripe/*`) |
| **P-02 [SETUP-DS]** | `ENV-003` design tokens (`styles/globals.css` 281-line shadcn HSL port, `tailwind.config.js` darkMode class, Tremor blues ramp) · `ENV-004` fonts & assets (`src/styles/fonts.ts` Inter, `public/logo.svg`, favicons, vendored PDF.js worker, `public/_static/papermark-logo.svg`) |
| **P-03 [SETUP-MOCK]** | `MOCK-001` schemas + seeds skeleton · `MOCK-002` session-store (+use-mock-session) · `MOCK-003` documents-store (+upload 300ms) · `MOCK-004` analytics-store · `MOCK-005` datarooms-store · `MOCK-006` billing-store + settings-store · `MOCK-007` viewer-store + global `simulateAsync` + providers (`MockSessionProvider`, `MockTeamProvider`, `UploadProgressProvider`) — one issue per blueprint row; satisfies all 49 edges in §3 |
| **P-04 [SHELL]** | `SHELL-001` stripped providers + `(dash)`/`(auth)` layouts · `SHELL-002` AppLayout + breadcrumb + trial-banner · `SHELL-003` sidebar family (app-sidebar, nav-main, nav-user, team-switcher, sidebar-panels, dataroom-sidebar, banners) · `SHELL-004` mobile family + ⌘K search-command + search-box + tab-menu + FEAT-BILL `UpgradePlanModal` + `ProfileMenu` |
| **P-05 [LIB-UI]** | `UI-001..UI-006` — one issue per family (§5), 68 files, registry `src/components/ui/AGENTS.md` |
| **P-06 [PAGE-DASHBOARD]** | `PAGE-0601..0605` routes · `FEAT-0601..0604` analytics cards/charts/tables/time-range · `FEAT-0610..0614` documents cluster (list/card/folder/upload/filters/hidden) — 5 issues per blueprint |
| **P-07 [PAGE-DOCUMENT-DETAIL]** | `PAGE-0701` route · `FEAT-0701..0705` header/preview/stats/video/indicators · `FEAT-0710..0713` links stack (links-table, link-sheet 40-file cluster, link modals, export-visits) — 5 issues |
| **P-08 [PAGE-DOCUMENT-VIEWER]** | `PAGE-0801..0808` (4 linkId + 4 domain variants) · `FEAT-0801..0818` access-form cluster, document-view, viewer registry (19 viewer files), toolbar, nav, watermark, downloads-panel, metatag — 6 issues |
| **P-09 [PAGE-DATAROOMS]** | `PAGE-0901` route · `FEAT-0901..0904` card/add-modal/trial-modal/empty — 3 issues |
| **P-10 [PAGE-DATAROOM-DETAIL]** | `PAGE-1001..1027` consolidated routes · `FEAT-1001/1010/1020/1021/1030..1032/1040/1050..1053` clusters (stats, documents+folders, groups, participants, settings tabs, visitors tables, branding forms, conversations stubs) — 6 issues |
| **P-11 [PAGE-SETTINGS]** | `PAGE-1101..1115` sections · `FEAT-1100..1114` shared header + per-section forms/modals — 7 issues |
| **P-12 [PAGE-ACCOUNT]** | `PAGE-1201..1204` · `FEAT-1200` account header/avatar/subscription — 3 issues |
| **P-13 [PAGE-AUTH]** | `PAGE-1301..1307` · `FEAT-1301..1307` email-form/logo-cloud/invitation/saml screens — 2 issues (client components batched) |
| **P-14 [PAGE-WELCOME]** | `PAGE-1401` · `FEAT-14xx` stepper (11 step components + 4 containers + templates) — 2 issues |
| **P-15 [PAGE-VISITORS]** | `PAGE-1501..1505` · `FEAT-1501..1505` visitors tables/detail/partner/branding/404 — 3 issues |
| **P-16 [QA]** | `QA-001` upload→analytics flow (blueprint §6.1) · `QA-002` dataroom + viewer access flow (§6.2) · `QA-003` settings branding ripple + team re-scope (§6.3) · `QA-004` billing gate + onboarding flows (§6.4–6.5) + tsc/forbidden-import/`// Stub:` gates |

---

## 9. Certification

| Gate | Result |
| :--- | :--- |
| Routed pages cataloged | 74/74 inventory routes (67 Pages Router + 7 App Router auth pages) — every non-descoped upstream route has a subsection in §6 |
| Route inventory reconciliation | 80 routed `pages/*.tsx` upstream = 67 cataloged + 13 excluded-by-design (4 demo, 3 workflows, 3 presets, 1 agreements, 1 redactions, 1 holiday-offer) ✓ · 7/7 `app/(auth)/**/page.tsx` cataloged ✓ · `pages/_app.tsx`, `pages/_document.tsx`, `app/layout.tsx`, `app/(auth)/layout.tsx` → SHELL §4 ✓ · 39 `app/api/*`+`app/(ee)/api/*` routes severed (API-only) ✓ |
| Path existence | Every upstream path in this document verified with `ls`/`find` at pinned SHA; 6 imported `ee/` modules absent from sparse checkout are explicitly marked **NOT IN CHECKOUT** (never cited as existing) |
| Atoms | 68/68 `components/ui` files cataloged (66 tsx + 2 css modules), 6 families |
| MOCK-TARGET edges | 49/49 (43/43 swr hooks individually mapped to stores in §3 + 6 auxiliary) |
| Sever maps | Every walked file's forbidden import appears in §2 global map or the page-cluster tables (§6) |
| Destination collisions | None — all proposed `apps/papermark/src/**` destinations are unique; scaffold currently contains only 5 empty `AGENTS.md` registries + `src/lib/{constants,id,utils}.ts` |
| Read-only constraint | `git status --porcelain apps/papermark/src/` **EMPTY** — only this catalog file was added |
| workflow-state.json | Untouched (orchestrator-owned, override #1) |

**Ready for Step 05 (Issue Decomposition) along the composition clusters documented above.**

COMPONENTS_CATALOG_OK — proceed to step-05-issue-decomposition.md
