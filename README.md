# Papermark → Cap Design Adaptation & Frontend Component Inventory

This master inventory organizes all Papermark routed pages into **Disposition Archetypes**, details their **Layout Shells & Spatial Disposition Trees**, exposes **Inline UI Blocks & Triggered Overlays**, points directly to the corresponding mock source modules, and defines the **Papermark → Cap Design Translation Map** for 1:1 component cloning.

---

## Part 0: Global Shells & Cap Design Adaptation Rules

### Design Translation (Papermark → Cap Design)
- **Canvas & Surfaces:** Light subtle background canvas (`bg-[#F8FAFC]` / `bg-background`) + crisp white elevated cards (`rounded-2xl`, subtle 1px border `border-slate-200/80`, soft shadow).
- **Typography:** `Geist` (`next/font` / `geist`) matching Cap's heading weights and muted secondary text.
- **Accent Palette:** Cap's visual hierarchy with darker security blue primary (`#0B1F3A` / `#102A4C`).
- **Primitive Swap & Fallback Rule:**
  1. **Direct Swap (`@cap/ui` exists):** Prefer `@cap/ui` for `Button`, `Dialog`, `DropdownMenu`, `Select`, `Switch`, `Popover`, `Label`.
  2. **Copy & Restyle (no 1:1 `@cap/ui` equivalent):** Copy `Table`, `Sheet`, `Tabs`, `Badge`, `Checkbox`, `AlertDialog`, `Card`, `Input`, `Avatar` from `papermark/src/components/ui/*` and apply Cap's visual tokens:
     - **Page Canvas:** `bg-[#F8FAFC]`
     - **Card Surface:** `bg-white rounded-2xl border border-slate-200/80 shadow-xs`
     - **Primary Button / Active Pill:** `bg-[#0B1F3A] hover:bg-[#102A4C] text-white rounded-lg`
     - **Segmented Tabs:** `bg-slate-100 p-1 rounded-xl` with active tab `bg-white text-[#0B1F3A] shadow-xs rounded-lg`
     - **Typography:** `Geist` (`tracking-tight` headings, `text-slate-500` subtitles)
     - **Charts (Recharts):** `#0B1F3A` / `#1D4E89` strokes & gradients, `strokeDasharray="3 3"` muted gridlines, white `rounded-xl` floating tooltips.
- **Logic Rule:** Strip external real API/auth/SWR hooks (`next-auth`, `axios`, `fetch`), but **KEEP** and use the pre-built mock hooks and mock stores provided in `papermark/src/mocks/*` (`Uses Mock Hooks`). This ensures components render populated out of the box without breaking TypeScript or state bindings.

### Shared Layout Shells & Core Files
- **`S1: DashShell`** (`papermark/src/app/(dash)/layout.tsx`, `papermark/src/components/sidebar/app-sidebar.tsx`, `papermark/src/components/layouts/app-shell.tsx`) — Collapsible Left Sidebar (logo, workspace switcher, nav groups, bottom account card) + Top Header Bar + Scrollable Main Container.
- **`S1b: DataroomTabShell`** (`papermark/src/app/(dash)/datarooms/[id]/layout.tsx` or page composition) — `S1: DashShell` + Dataroom Subheader (`DataroomHeader` + `TabMenu` for Overview | Documents | Analytics | Links | Visitors | Settings).
- **`S2: AuthShell`** (`papermark/src/app/(auth)/layout.tsx`) — Centered card (or 50/50 split with brand panel) on subtle tinted background.
- **`S3: ViewerShell`** (`papermark/src/app/view/layout.tsx`) — Minimal sticky top toolbar + full-height centered document canvas + optional right sidebar.
- **`S4: StandaloneShell`** (`papermark/src/app/unsubscribe/page.tsx`, `papermark/src/app/notification-preferences/page.tsx`) — Centered padded container card with top brand logo header.

---

## Part 1: Page Disposition Blueprints by Archetype

### Archetype A: Overview + Analytics
*Grouped pages: `/dashboard`, `/datarooms/[id]`*

#### [1/2] `/dashboard`
- **Source Page:** `papermark/src/app/(dash)/dashboard/page.tsx`
- **Shell:** `S1: DashShell`
- **Mock Source:** `papermark/src/mocks/hooks/use-mock-analytics.ts`, `papermark/src/mocks/stores/analytics-store.ts`
- **Page Purpose:** Central workspace overview displaying top-level document analytics, recent visitor activity, and document management tables.
- **Disposition Wireframe:**
  ```text
  S1: DashShell
  ├── PageHeader (flex justify-between items-center)
  │   ├── Left: Title ("Workspace Overview") + Subtitle
  │   └── Right: [TimeRangeSelect] + [Primary CTA Button]
  ├── MetricsGrid (grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4)
  │   └── 4x AnalyticsCard (label, metric, delta pill, sparkline)
  ├── ChartCard (full width, rounded-2xl, p-6 bg-card border)
  │   └── DashboardViewsChart (time-series area/bar chart with Cap floating tooltip)
  └── DataSection (Cap segmented pill tabs: Documents | Links | Views | Visitors)
      └── Active Table Card (toolbar: Search + Filters -> DocumentsTable + Pagination)
  ```
- **Isolated Components & Exact Paths:**
  - `AnalyticsCard` (`papermark/src/components/features/analytics-card.tsx`) — *Uses Mock Hooks*
  - `DashboardViewsChart` (`papermark/src/components/features/dashboard-views-chart.tsx`) — *Uses Mock Hooks*
  - `TimeRangeSelect` (`papermark/src/components/features/time-range-select.tsx`) — *UI-Ready*
  - `DocumentsTable` (`papermark/src/components/features/documents-table.tsx`) — *Uses Mock Hooks*
- **Inline UI Blocks:** Header title banner, tab switcher wrapper.
- **Triggered Overlays / States:** `EmptyDocumentsState` (`papermark/src/components/features/documents/empty-document.tsx`), `DeleteConfirmDialog` (`papermark/src/components/ui/alert-dialog.tsx`), `CreateLinkSheet` (`papermark/src/components/features/dataroom-link-sheet.tsx`).

#### [2/2] `/datarooms/[id]`
- **Source Page:** `papermark/src/app/(dash)/datarooms/[id]/page.tsx`
- **Shell:** `S1b: DataroomTabShell`
- **Mock Source:** `papermark/src/mocks/hooks/use-mock-datarooms.ts`, `papermark/src/mocks/stores/datarooms-store.ts`
- **Page Purpose:** Comprehensive dataroom overview providing stats, visitor activity, document listings, and quick management links.
- **Disposition Wireframe:**
  ```text
  S1b: DataroomTabShell
  ├── DataroomHeader (flex justify-between items-center)
  │   ├── Left: Back link + Dataroom Title + Badge + Share URL copy
  │   └── Right: Actions dropdown + [Add Document] + [Settings]
  ├── TabMenu (segmented navigation: Overview | Documents | Analytics | Links | Visitors | Settings)
  ├── StatsRow (grid-cols-1 sm:grid-cols-3 gap-4)
  │   └── 3x StatsCard (Total Views, Unique Visitors, Documents Count)
  ├── MainContentArea (grid grid-cols-1 lg:grid-cols-3 gap-6)
  │   ├── Left 2 Cols: DataroomLinksTable + DataroomVisitorsTable
  │   └── Right 1 Col: ConversationOverview (Q&A / activity feed)
  ```
- **Isolated Components & Exact Paths:**
  - `TabMenu` (`papermark/src/components/features/tab-menu.tsx`) — *UI-Ready*
  - `StatsCard` (`papermark/src/components/features/datarooms/stats-card.tsx`) — *UI-Ready*
  - `DataroomLinksTable` (`papermark/src/components/features/dataroom-links-table.tsx`) — *Uses Mock Hooks*
  - `DataroomVisitorsTable` (`papermark/src/components/features/dataroom-visitors-table.tsx`) — *Uses Mock Hooks*
  - `ConversationOverview` (`papermark/src/components/features/conversations/conversation-overview.tsx`) — *Uses Mock Hooks*
- **Inline UI Blocks:** Copy-link bar, dataroom status badge banner.
- **Triggered Overlays / States:** `DataroomLinkSheet` (`papermark/src/components/features/dataroom-link-sheet.tsx`), `AddDocumentModal` (`papermark/src/components/features/documents/add-document-modal.tsx`), `ExportVisitsModal` (`papermark/src/components/features/export-visits-modal.tsx`).

---

### Archetype B: Card Directory + Search
*Grouped pages: `/datarooms`, `/documents/hidden`*

#### [1/2] `/datarooms`
- **Source Page:** `papermark/src/app/(dash)/datarooms/page.tsx`
- **Shell:** `S1: DashShell`
- **Mock Source:** `papermark/src/mocks/hooks/use-mock-datarooms.ts`
- **Page Purpose:** Directory listing all created virtual data rooms with search, trial counters, and creation modals.
- **Disposition Wireframe:**
  ```text
  S1: DashShell
  ├── HeaderRow (flex justify-between items-center mb-6)
  │   ├── Left: Title ("Datarooms") + Subtitle
  │   └── Right: [SearchBoxPersisted] + [New Dataroom Button]
  ├── TrialBanner (optional conditional banner for trial status / upgrade)
  └── GridContainer (grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6)
      └── N x DataroomCard (thumbnail preview, title, document badge, visitor avatars, actions menu)
  ```
- **Isolated Components & Exact Paths:**
  - `DataroomCard` (`papermark/src/components/features/dataroom-card.tsx`) — *UI-Ready*
  - `SearchBoxPersisted` (`papermark/src/components/features/search-box.tsx`) — *UI-Ready*
  - `EmptyDataroom` (`papermark/src/components/features/empty-dataroom.tsx`) — *UI-Ready*
- **Inline UI Blocks:** Trial countdown counter, header search bar.
- **Triggered Overlays / States:** `AddDataroomModal` (`papermark/src/components/features/add-dataroom-modal.tsx`), `DataroomTrialModal` (`papermark/src/components/features/dataroom-trial-modal.tsx`), `UpgradePlanModal` (`papermark/src/components/features/upgrade-plan-modal.tsx`).

#### [2/2] `/documents/hidden`
- **Source Page:** `papermark/src/app/documents/hidden/page.tsx`
- **Shell:** `S1: DashShell`
- **Mock Source:** `papermark/src/mocks/stores/documents-store.ts`
- **Page Purpose:** Trash and archived document recovery management screen.
- **Disposition Wireframe:**
  ```text
  S1: DashShell
  ├── HeaderRow (flex justify-between items-center mb-6)
  │   ├── Left: Back Button + Title ("Archived Documents")
  │   └── Right: Batch Restore / Permanent Delete Toolbar (conditional)
  └── ListContainer (space-y-3)
      └── N x HiddenDocumentCard / HiddenFolderCard (checkbox + title + archived date + actions)
  ```
- **Isolated Components & Exact Paths:**
  - `HiddenDocumentCard` (`papermark/src/components/features/hidden-document-card.tsx`) — *UI-Ready*
  - `HiddenFolderCard` (`papermark/src/components/features/hidden-folder-card.tsx`) — *UI-Ready*
- **Inline UI Blocks:** Batch selection toolbar, empty archive state banner.
- **Triggered Overlays / States:** `RestoreConfirmDialog`, `PermanentDeleteDialog`.

---

### Archetype C: Full-Width Data Table
*Grouped pages: `/visitors`, `/datarooms/[id]/participants`, `/datarooms/[id]/groups`, `/datarooms/[id]/users`*

#### [1/4] `/visitors`
- **Source Page:** `papermark/src/app/(dash)/visitors/page.tsx`
- **Shell:** `S1: DashShell`
- **Mock Source:** `papermark/src/mocks/hooks/use-mock-analytics.ts`
- **Page Purpose:** Visitors analytics directory tracking all document viewers, leads, and engagement filters.
- **Disposition Wireframe:**
  ```text
  S1: DashShell
  ├── HeaderRow (flex justify-between items-center mb-6)
  │   ├── Left: Title ("Visitors & Leads") + Subtitle
  │   └── Right: [SearchBoxPersisted] + [VisitorStatusFilter]
  ├── VisitorGroupsSection (Segment grouping bar below header)
  ├── TabsContainer (Cap segmented tabs: All Visitors | Identified | Anonymous)
  └── TableContainer (rounded-2xl border bg-card p-4)
      └── ContactsTable (sortable columns: Visitor, Company, Documents Viewed, Last Active, Actions)
  ```
- **Isolated Components & Exact Paths:**
  - `ContactsTable` (`papermark/src/components/features/contacts-table.tsx`) — *Uses Mock Hooks*
  - `VisitorGroupsSection` (`papermark/src/components/features/visitor-groups-section.tsx`) — *Uses Mock Hooks*
  - `VisitorStatusFilter` (`papermark/src/components/features/visitor-status-filter.tsx`) — *UI-Ready*
  - `SearchBoxPersisted` (`papermark/src/components/features/search-box.tsx`) — *UI-Ready*
- **Inline UI Blocks:** Tab bar header, search toolbar.
- **Triggered Overlays / States:** `ExportModal` (`papermark/src/components/features/export-modal.tsx`).

#### [2/4] `/datarooms/[id]/participants`
- **Source Page:** `papermark/src/app/(dash)/datarooms/[id]/participants/page.tsx`
- **Shell:** `S1b: DataroomTabShell`
- **Mock Source:** `papermark/src/mocks/hooks/use-mock-datarooms.ts`
- **Page Purpose:** Tracks all registered participants and their individual document consumption metrics.
- **Disposition Wireframe:**
  ```text
  S1b: DataroomTabShell
  ├── DataroomHeader + TabMenu (Overview | Documents | Analytics | Links | Visitors | Settings)
  ├── Subheader (flex justify-between items-center mb-6)
  │   └── Title ("Dataroom Participants") + [Invite Participant Button]
  └── TableCard (rounded-2xl border bg-card p-4)
      └── VisitorsTable (participant email, access status, view duration, documents accessed)
  ```
- **Isolated Components & Exact Paths:**
  - `VisitorsTable` (`papermark/src/components/features/visitors-table.tsx`) — *Uses Mock Hooks*
- **Inline UI Blocks:** Participant count badge.
- **Triggered Overlays / States:** `InviteViewersModal` (`papermark/src/components/features/datarooms/invite-viewers-modal.tsx`).

#### [3/4] `/datarooms/[id]/groups`
- **Source Page:** `papermark/src/app/(dash)/datarooms/[id]/groups/page.tsx`
- **Shell:** `S1b: DataroomTabShell`
- **Mock Source:** `papermark/src/mocks/hooks/use-mock-datarooms.ts`
- **Page Purpose:** Lists visitor groups and segmentation rules for controlling dataroom access.
- **Disposition Wireframe:**
  ```text
  S1b: DataroomTabShell
  ├── DataroomHeader + TabMenu (Overview | Documents | Analytics | Links | Visitors | Settings)
  ├── HeaderRow (flex justify-between items-center mb-6)
  │   └── Title ("Visitor Groups") + [Create Group Button]
  └── GroupsTableCard (rounded-2xl border bg-card)
      └── Inline: GroupsListTable (group name, member count, document restrictions, action menu)
  ```
- **Isolated Components & Exact Paths:** `@cap/ui` primitives.
- **Inline UI Blocks:** `Inline: GroupsListTable`, `Inline: EmptyGroupsState`.
- **Triggered Overlays / States:** `AddGroupModal` (`papermark/src/components/features/datarooms/groups/add-group-modal.tsx`), `DeleteGroupModal` (`papermark/src/components/features/datarooms/groups/delete-group/delete-group-modal.tsx`).

#### [4/4] `/datarooms/[id]/users`
- **Source Page:** `papermark/src/app/(dash)/datarooms/[id]/users/page.tsx`
- **Shell:** `S1b: DataroomTabShell`
- **Mock Source:** `papermark/src/mocks/hooks/use-mock-datarooms.ts`
- **Page Purpose:** Manages workspace team members granted administrative or viewing access to the dataroom.
- **Disposition Wireframe:**
  ```text
  S1b: DataroomTabShell
  ├── DataroomHeader + TabMenu (Overview | Documents | Analytics | Links | Visitors | Settings)
  ├── HeaderRow (flex justify-between items-center mb-6)
  │   └── Title ("Team Access & Users") + [Add User Button]
  └── UsersTableCard (rounded-2xl border bg-card)
      └── Inline: DataroomTeamMembersTable (user avatar, name, email, permission role, remove action)
  ```
- **Isolated Components & Exact Paths:** `@cap/ui` primitives.
- **Inline UI Blocks:** `Inline: DataroomTeamMembersTable`.
- **Triggered Overlays / States:** `AddTeamMemberModal` (`papermark/src/components/teams/add-team-member-modal.tsx`).

---

### Archetype D: Detail + Charts + Side Sheet
*Grouped pages: `/documents/[id]`, `/visitors/[id]`, `/datarooms/[id]/document/[documentId]`*

#### [1/3] `/documents/[id]`
- **Source Page:** `papermark/src/app/documents/[id]/page.tsx`
- **Shell:** `S1: DashShell`
- **Mock Source:** `papermark/src/mocks/hooks/use-mock-documents.ts`, `papermark/src/mocks/hooks/use-mock-billing.ts`
- **Page Purpose:** Document detail analytics dashboard with visitor engagement logs and sharing link management.
- **Disposition Wireframe:**
  ```text
  S1: DashShell
  ├── DocumentHeader (flex justify-between items-center)
  │   └── Left: Back link + Document Title + File Type Badge | Right: [Preview] + [Export Visits] + [Create Link]
  ├── AnalyticsSection (conditional: DocumentStatsPlaceholder OR StatsComponent)
  │   └── StatsComponent (page view duration heatmap + engagement metrics graph)
  ├── LinksSection (Card container)
  │   └── DocumentLinksTable (active links list with passcode & expiration badges)
  └── VisitorsSection (Card container)
      └── DocumentVisitorsTable (visitor viewing history log)
  ```
- **Isolated Components & Exact Paths:**
  - `DocumentHeader` (`papermark/src/components/features/document-header.tsx`) — *UI-Ready*
  - `DocumentPreviewButton` (`papermark/src/components/features/document-preview-button.tsx`) — *UI-Ready*
  - `StatsComponent` (`papermark/src/components/features/document-stats.tsx`) — *Uses Mock Hooks*
  - `DocumentLinksTable` (`papermark/src/components/features/document-links-table.tsx`) — *Uses Mock Hooks*
  - `DocumentVisitorsTable` (`papermark/src/components/features/document-visitors-table.tsx`) — *Uses Mock Hooks*
  - `DocumentLinksSheet` (`papermark/src/components/features/document-links-sheet.tsx`) — *UI-Ready* (Slide-over overlay)
- **Inline UI Blocks:** Empty stats placeholder banner.
- **Triggered Overlays / States:** `DocumentLinksSheet`, `ExportVisitsModal` (`papermark/src/components/features/export-visits-modal.tsx`), `UpgradePlanModal` (`papermark/src/components/features/upgrade-plan-modal.tsx`).

#### [2/3] `/visitors/[id]`
- **Source Page:** `papermark/src/app/(dash)/visitors/[id]/page.tsx`
- **Shell:** `S1: DashShell`
- **Mock Source:** `papermark/src/mocks/hooks/use-mock-analytics.ts`
- **Page Purpose:** Individual visitor timeline showing document view history, reading duration, and activity logs.
- **Disposition Wireframe:**
  ```text
  S1: DashShell
  ├── VisitorHeader (flex items-center gap-4 mb-6)
  │   └── Avatar + Visitor Email/Name + Company Badge + Total Engagement Time
  ├── StatsRow (grid-cols-1 md:grid-cols-3 gap-4 mb-6)
  │   └── 3x Metric Cards (Total Views, Documents Read, Last Active)
  └── ActivityTimeline (rounded-2xl border bg-card p-6)
      └── StatsComponent (detailed view history graph and event log)
  ```
- **Isolated Components & Exact Paths:**
  - `StatsComponent` (`papermark/src/components/features/document-stats.tsx`) — *Uses Mock Hooks*
- **Inline UI Blocks:** Visitor contact card header.
- **Triggered Overlays / States:** `ExportModal` (`papermark/src/components/features/export-modal.tsx`).

#### [3/3] `/datarooms/[id]/document/[documentId]`
- **Source Page:** `papermark/src/app/(dash)/datarooms/[id]/document/[documentId]/page.tsx`
- **Shell:** `S1b: DataroomTabShell`
- **Mock Source:** `papermark/src/mocks/hooks/use-mock-datarooms.ts`
- **Page Purpose:** Detailed analytics and visitor audit trail for a specific document inside a dataroom.
- **Disposition Wireframe:**
  ```text
  S1b: DataroomTabShell
  ├── DataroomHeader + TabMenu (Overview | Documents | Analytics | Links | Visitors | Settings)
  ├── HeaderRow (flex justify-between items-center mb-6)
  │   └── Title ("Dataroom Document Analytics") + Back button
  ├── StatsSection (StatsComponent with reading duration & heatmap)
  └── VisitorsTableCard (DocumentVisitorsTable showing dataroom visitor engagement)
  ```
- **Isolated Components & Exact Paths:**
  - `StatsComponent` (`papermark/src/components/features/document-stats.tsx`) — *Uses Mock Hooks*
  - `DocumentVisitorsTable` (`papermark/src/components/features/document-visitors-table.tsx`) — *Uses Mock Hooks*
- **Inline UI Blocks:** Document breadcrumb bar.
- **Triggered Overlays / States:** None.

---

### Archetype E: Tabbed Settings / Form Cards
*Grouped pages: `/settings`, `/account/general`, `/account/security`, `/datarooms/[id]/settings`*

#### [1/4] `/settings`
- **Source Page:** `papermark/src/app/(dash)/settings/page.tsx`
- **Shell:** `S1: DashShell`
- **Mock Source:** `papermark/src/mocks/hooks/use-team-settings.ts`, `papermark/src/mocks/hooks/use-mock-billing.ts`
- **Page Purpose:** Section-tabbed workspace settings hub managing billing, custom domains, webhooks, and team members.
- **Disposition Wireframe:**
  ```text
  S1: DashShell
  ├── Header (Page Title & Subtitle)
  └── SettingsLayout (grid grid-cols-1 lg:grid-cols-4 gap-8)
      ├── Left Col: Settings Navigation Sidebar (General | Billing | Domains | People | Webhooks)
      └── Right 3 Cols: Active Section Card Container
          ├── GeneralSection (Workspace name, logo upload, slug settings)
          ├── BillingSection (Plan selector, usage meters, credit card form)
          ├── DomainsSection (Custom domain config & DNS status)
          ├── PeopleSection (Team members table & invite form)
          └── WebhooksSection (Webhook endpoint configuration)
  ```
- **Isolated Components & Exact Paths:**
  - `GeneralSection` (`papermark/src/components/settings/sections/general-section.tsx`) — *Uses Mock Hooks*
  - `BillingSection` (`papermark/src/components/settings/sections/billing-section.tsx`) — *Uses Mock Hooks*
  - `DomainsSection` (`papermark/src/components/settings/sections/domains-section.tsx`) — *Uses Mock Hooks*
  - `PeopleSection` (`papermark/src/components/settings/sections/people-section.tsx`) — *Uses Mock Hooks*
  - `WebhooksSection` (`papermark/src/components/settings/sections/webhooks-section.tsx`) — *Uses Mock Hooks*
- **Inline UI Blocks:** Settings sub-navigation sidebar (`papermark/src/components/settings/settings-nav.tsx`).
- **Triggered Overlays / States:** `AddTeamMemberModal` (`papermark/src/components/teams/add-team-member-modal.tsx`), `AddDomainModal` (`papermark/src/components/domains/add-domain-modal.tsx`).

#### [2/4] `/account/general`
- **Source Page:** `papermark/src/app/(dash)/account/general/page.tsx`
- **Shell:** `S1: DashShell`
- **Mock Source:** `papermark/src/mocks/hooks/use-mock-session.ts`
- **Page Purpose:** User profile management, avatar upload, and email preferences tab.
- **Disposition Wireframe:**
  ```text
  S1: DashShell
  ├── AccountHeader (Navigation tab bar: General | Security)
  └── FormContainer (max-w-2xl space-y-6)
      ├── UploadAvatar (Avatar preview and file dropzone)
      └── ProfileForm (Name, email inputs + Save Changes button + UpdateMailSubscribe toggles)
  ```
- **Isolated Components & Exact Paths:**
  - `AccountHeader` (`papermark/src/components/features/account/account-header.tsx`) — *UI-Ready*
  - `UploadAvatar` (`papermark/src/components/features/account/upload-avatar.tsx`) — *UI-Ready*
  - `UpdateMailSubscribe` (`papermark/src/components/features/account/update-subscription.tsx`) — *UI-Ready*
- **Inline UI Blocks:** Account form container card.
- **Triggered Overlays / States:** None.

#### [3/4] `/account/security`
- **Source Page:** `papermark/src/app/(dash)/account/security/page.tsx`
- **Shell:** `S1: DashShell`
- **Mock Source:** `papermark/src/mocks/hooks/use-mock-session.ts`
- **Page Purpose:** User security settings, password updates, and passkey management tab.
- **Disposition Wireframe:**
  ```text
  S1: DashShell
  ├── AccountHeader (Navigation tab bar)
  └── SecurityContainer (max-w-2xl space-y-6)
      ├── PasswordChangeCard (Current password, new password inputs)
      └── PasskeysCard (Registered passkeys list + Register New Passkey button)
  ```
- **Isolated Components & Exact Paths:**
  - `AccountHeader` (`papermark/src/components/features/account/account-header.tsx`) — *UI-Ready*
- **Inline UI Blocks:** Passkey empty state banner.
- **Triggered Overlays / States:** `RevokePasskeyDialog` (`papermark/src/components/ui/alert-dialog.tsx`).

#### [4/4] `/datarooms/[id]/settings`
- **Source Page:** `papermark/src/app/(dash)/datarooms/[id]/settings/page.tsx`
- **Shell:** `S1b: DataroomTabShell`
- **Mock Source:** `papermark/src/mocks/hooks/use-mock-datarooms.ts`
- **Page Purpose:** Comprehensive configuration hub for dataroom security, watermarking, branding, and permissions.
- **Disposition Wireframe:**
  ```text
  S1b: DataroomTabShell
  ├── DataroomHeader + TabMenu (Overview | Documents | Analytics | Links | Visitors | Settings)
  ├── Header (Dataroom Title & Settings Subtitle)
  └── SettingsCardsContainer (space-y-6 max-w-4xl)
      ├── DataroomTagSection (tags & metadata)
      ├── NotificationSettings (email frequency alerts)
      ├── PermissionSettings (download, print, email gating toggles)
      ├── IntroductionSettings (custom intro modal config)
      └── DeleteDataroom (danger zone card)
  ```
- **Isolated Components & Exact Paths:**
  - `DataroomTagSection` (`papermark/src/components/features/datarooms/settings/dataroom-tag-section.tsx`) — *Uses Mock Hooks*
  - `NotificationSettings` (`papermark/src/components/features/datarooms/settings/notification-settings.tsx`) — *Uses Mock Hooks*
  - `PermissionSettings` (`papermark/src/components/features/datarooms/settings/permission-settings.tsx`) — *Uses Mock Hooks*
  - `DeleteDataroom` (`papermark/src/components/features/datarooms/settings/delete-dataroom.tsx`) — *Uses Mock Hooks*
- **Inline UI Blocks:** Settings tab navigation (`papermark/src/components/features/datarooms/settings/settings-tabs.tsx`).
- **Triggered Overlays / States:** `DeleteDataroomModal` (`papermark/src/components/features/datarooms/settings/delete-dataroom-modal.tsx`).

---

### Archetype F: Split-Screen Live Preview Studio
*Grouped pages: `/branding`*

#### [1/1] `/branding`
- **Source Page:** `papermark/src/app/(dash)/branding/page.tsx`
- **Shell:** `S1: DashShell`
- **Mock Source:** `papermark/src/mocks/hooks/use-mock-viewer.ts`
- **Page Purpose:** Workspace brand customization, custom domains, and link preview editor with live preview.
- **Disposition Wireframe:**
  ```text
  S1: DashShell
  └── SplitScreenStudio (grid grid-cols-1 lg:grid-cols-2 gap-8 h-[calc(100vh-120px)])
      ├── Left Col: Editing Controls Panel (CollapsibleBrandingSection groups: Logo, BannerEditor, BrandingLinkPreviewForm)
      └── Right Col: Sticky Live Preview Panel (BrandingPreviewChrome rendering real-time document viewer preview)
  ```
- **Isolated Components & Exact Paths:**
  - `BannerEditor` (`papermark/src/components/features/branding/banner-editor.tsx`) — *UI-Ready*
  - `BrandingPreviewChrome` (`papermark/src/components/features/branding/branding-preview-chrome.tsx`) — *UI-Ready*
  - `BrandingLinkPreviewForm` (`papermark/src/components/features/branding/branding-link-preview-form.tsx`) — *UI-Ready*
  - `CollapsibleBrandingSection` (`papermark/src/components/features/branding/collapsible-branding-section.tsx`) — *UI-Ready*
- **Inline UI Blocks:** Split screen grid wrapper, preview toggle bar.
- **Triggered Overlays / States:** `ImageCropModal`.

---

### Archetype G: Centered Multi-Step Wizard
*Grouped pages: `/welcome`, `/dashboard/documents/new`*

#### [1/2] `/welcome`
- **Source Page:** `papermark/src/app/(dash)/welcome/page.tsx`
- **Shell:** `S4: StandaloneShell`
- **Mock Source:** `papermark/src/mocks/hooks/use-mock-session.ts`
- **Page Purpose:** Multi-step onboarding wizard introducing new users to Papermark and setting up their first workspace.
- **Disposition Wireframe:**
  ```text
  S4: StandaloneShell
  └── CenteredWizardCard (max-w-xl mx-auto rounded-2xl border bg-card p-8 shadow-sm)
      ├── StepIndicator (progress dots or bar)
      ├── AnimatedStepContent (AnimatePresence wrapping active step: Intro | Upload | Dataroom | Complete)
      └── WizardFooter (Back button + Next/Submit primary action button)
  ```
- **Isolated Components & Exact Paths:**
  - `Intro` (`papermark/src/components/features/welcome/intro.tsx`) — *UI-Ready*
  - `Upload` (`papermark/src/components/features/welcome/upload.tsx`) — *UI-Ready*
  - `Dataroom` (`papermark/src/components/features/welcome/dataroom.tsx`) — *UI-Ready*
- **Inline UI Blocks:** Step progress bar, skip onboarding button.
- **Triggered Overlays / States:** `OnboardingSuccessModal`.

#### [2/2] `/dashboard/documents/new`
- **Source Page:** `papermark/src/app/(dash)/dashboard/documents/new/page.tsx`
- **Shell:** `S4: StandaloneShell`
- **Mock Source:** `papermark/src/mocks/hooks/use-mock-documents.ts`
- **Page Purpose:** New document onboarding and multi-step file upload wizard.
- **Disposition Wireframe:**
  ```text
  S4: StandaloneShell
  └── WizardContainer (max-w-2xl mx-auto pt-12 px-4)
      ├── Header (Back button + Title)
      └── NewDocumentStepper (Multi-step upload controller: File dropzone -> Settings -> Success)
  ```
- **Isolated Components & Exact Paths:**
  - `NewDocumentStepper` (`papermark/src/components/features/new-document-stepper.tsx`) — *Uses Mock Hooks*
- **Inline UI Blocks:** Gradient blob background effect.
- **Triggered Overlays / States:** `UploadProgressModal` (`papermark/src/components/features/documents/upload-progress.tsx`).

---

### Archetype H: Minimal Auth Card
*Grouped pages: `/login`, `/register`, `/verify`, `/verify/invitation`, `/auth/confirm-email-change/[token]`, `/auth/email/[[...params]]`, `/auth/saml`*

#### [1/7] `/login`
- **Source Page:** `papermark/src/app/(auth)/login/page.tsx`
- **Shell:** `S2: AuthShell`
- **Mock Source:** `papermark/src/mocks/api/mock-signin.ts`
- **Page Purpose:** User authentication and credential/SSO login entry page.
- **Disposition Wireframe:**
  ```text
  S2: AuthShell
  └── AuthCardContainer (max-w-md w-full mx-auto p-8 rounded-2xl bg-card border shadow-sm)
      ├── BrandHeader (Papermark logo + "Welcome back")
      ├── LoginClient (Email input, Magic Link button, Divider, SSO / Google login buttons)
      └── Footer (Terms of service notice & Register link)
  ```
- **Isolated Components & Exact Paths:**
  - `LoginClient` (`papermark/src/app/(auth)/login/page-client.tsx`) — *Uses Mock Hooks*
- **Inline UI Blocks:** Social login divider line, brand logo header.
- **Triggered Overlays / States:** `MagicLinkSentState`, `LoadingSpinner`.

#### [2/7] `/register`
- **Source Page:** `papermark/src/app/(auth)/register/page.tsx`
- **Shell:** `S2: AuthShell`
- **Mock Source:** `papermark/src/mocks/api/mock-signin.ts`
- **Page Purpose:** New account registration and team creation entry page.
- **Disposition Wireframe:**
  ```text
  S2: AuthShell
  └── AuthCardContainer (max-w-md w-full mx-auto p-8 rounded-2xl bg-card border shadow-sm)
      ├── BrandHeader (Papermark logo + "Create your account")
      ├── RegisterClient (Name, email, workspace name, password inputs + Register button)
      └── Footer (Login redirect link)
  ```
- **Isolated Components & Exact Paths:**
  - `RegisterClient` (`papermark/src/app/(auth)/register/page-client.tsx`) — *Uses Mock Hooks*
- **Inline UI Blocks:** Registration form fields.
- **Triggered Overlays / States:** `VerificationSentState`.

#### [3/7] `/verify`
- **Source Page:** `papermark/src/app/(auth)/verify/page.tsx`
- **Shell:** `S2: AuthShell`
- **Mock Source:** `papermark/src/mocks/api/mock-signin.ts`
- **Page Purpose:** Login verification code entry and OTP check screen.
- **Disposition Wireframe:**
  ```text
  S2: AuthShell
  └── AuthCardContainer (max-w-md w-full mx-auto p-8 rounded-2xl bg-card border shadow-sm)
      ├── Header ("Check your email" + Sent address notice)
      └── VerifyClient (OTP 6-digit code input boxes + Resend code button)
  ```
- **Isolated Components & Exact Paths:**
  - `VerifyClient` (`papermark/src/app/(auth)/verify/page-client.tsx`) — *Uses Mock Hooks*
- **Inline UI Blocks:** OTP input fields.
- **Triggered Overlays / States:** `ResendCountdownState`.

#### [4/7] `/verify/invitation`
- **Source Page:** `papermark/src/app/(auth)/verify/invitation/page.tsx`
- **Shell:** `S2: AuthShell` (Split 50/50 with testimonial panel)
- **Mock Source:** `papermark/src/mocks/hooks/use-mock-session.ts`
- **Page Purpose:** Team invitation acceptance and token verification page.
- **Disposition Wireframe:**
  ```text
  SplitAuthShell (h-screen w-full flex)
  ├── Left Panel (w-full md:w-1/2 flex items-center justify-center bg-white p-8)
  │   └── InvitationCard (Welcome header + User email pill + [Accept Invitation Button] + Terms)
  └── Right Panel (hidden md:flex w-1/2 bg-slate-900 p-12 justify-center items-center)
      └── TestimonialCard (Founder quote avatar + testimonial text + attribution)
  ```
- **Isolated Components & Exact Paths:**
  - `AcceptInvitationButton` (`papermark/src/app/(auth)/verify/invitation/AcceptInvitationButton.tsx`) — *UI-Ready*
  - `InvitationStatusContent` (`papermark/src/app/(auth)/verify/invitation/InvitationStatusContent.tsx`) — *UI-Ready*
- **Inline UI Blocks:** Testimonial quote container.
- **Triggered Overlays / States:** `ExpiredInviteNotice`.

#### [5/7] `/auth/confirm-email-change/[token]`
- **Source Page:** `papermark/src/app/(auth)/auth/confirm-email-change/[token]/page.tsx`
- **Shell:** `S2: AuthShell`
- **Mock Source:** `papermark/src/mocks/hooks/use-mock-session.ts`
- **Page Purpose:** Handles the secure email update confirmation token flow and updates user credentials.
- **Disposition Wireframe:**
  ```text
  S2: AuthShell
  └── ConfirmationCard (max-w-md w-full mx-auto p-8 rounded-2xl bg-card border shadow-sm text-center)
      ├── EmailUpdatedNotice (Old vs new email verification banner)
      └── ConfirmEmailChangePageClient (Success feedback + continue button)
  ```
- **Isolated Components & Exact Paths:**
  - `ConfirmEmailChangePageClient` (`papermark/src/app/(auth)/auth/confirm-email-change/[token]/page-client.tsx`) — *Uses Mock Hooks*
- **Inline UI Blocks:** Email change status banner.
- **Triggered Overlays / States:** None.

#### [6/7] `/auth/email/[[...params]]`
- **Source Page:** `papermark/src/app/(auth)/auth/email/[[...params]]/page.tsx`
- **Shell:** `S2: AuthShell`
- **Mock Source:** `papermark/src/mocks/api/mock-signin.ts`
- **Page Purpose:** Magic-link email verification catch-all endpoint.
- **Disposition Wireframe:**
  ```text
  S2: AuthShell
  └── AuthCardContainer (max-w-md w-full mx-auto p-8 rounded-2xl bg-card border shadow-sm text-center)
      └── EmailVerificationClient (Verification progress spinner and success redirect)
  ```
- **Isolated Components & Exact Paths:**
  - `EmailVerificationClient` (`papermark/src/app/(auth)/auth/email/[[...params]]/page-client.tsx`) — *Uses Mock Hooks*
- **Inline UI Blocks:** Loading spinner state.
- **Triggered Overlays / States:** None.

#### [7/7] `/auth/saml`
- **Source Page:** `papermark/src/app/(auth)/auth/saml/page.tsx`
- **Shell:** `S2: AuthShell`
- **Mock Source:** `papermark/src/mocks/api/mock-signin.ts`
- **Page Purpose:** IdP-initiated SAML single sign-on callback landing route.
- **Disposition Wireframe:**
  ```text
  S2: AuthShell
  └── AuthCardContainer (max-w-md w-full mx-auto p-8 rounded-2xl bg-card border shadow-sm text-center)
      └── SAMLCallbackClient (Enterprise SSO verification spinner)
  ```
- **Isolated Components & Exact Paths:**
  - `SAMLCallbackClient` (`papermark/src/app/(auth)/auth/saml/page-client.tsx`) — *Uses Mock Hooks*
- **Inline UI Blocks:** SSO authentication status banner.
- **Triggered Overlays / States:** None.

---

### Archetype I: Public Secure Viewer & Downloads
*Grouped pages: `/view/[linkId]`, `/view/[linkId]/d/[documentId]`, `/view/[linkId]/downloads`, `/view/[linkId]/embed`, plus utility routes (`/unsubscribe`, `/notification-preferences`, `/error`, `/not-found`)*

#### [1/4] `/view/[linkId]` (and domain mirrors)
- **Source Pages:** `papermark/src/app/view/[linkId]/page.tsx`, `papermark/src/app/view/[linkId]/d/[documentId]/page.tsx`, `papermark/src/app/view/[linkId]/embed/page.tsx`
- **Shell:** `S3: ViewerShell`
- **Mock Source:** `papermark/src/mocks/viewer-data.ts`, `papermark/src/mocks/stores/viewer-store.ts`
- **Page Purpose:** Main public secure document or dataroom presentation landing view.
- **Disposition Wireframe:**
  ```text
  S3: ViewerShell
  ├── StickyTopToolbar (flex justify-between items-center px-6 py-3 border-b bg-background/80 backdrop-blur)
  │   ├── Left: Brand Logo / Dataroom Title | Right: Zoom controls, Page numbers, Download button, Share
  └── ViewerCanvasArea (flex h-[calc(100vh-64px)] w-full overflow-hidden)
      ├── Left/Main Canvas: DataroomView (grid of documents) OR DocumentView (PDF page canvas)
      └── Right Optional Sidebar: ConversationSidebar (Q&A / chat thread)
  ```
- **Isolated Components & Exact Paths:**
  - `DataroomView` (`papermark/src/components/features/view/dataroom/dataroom-view.tsx`) — *Uses Mock Hooks*
  - `DocumentView` (`papermark/src/components/features/view/document-view.tsx`) — *Uses Mock Hooks*
  - `CustomMetaTag` (`papermark/src/components/features/view/custom-metatag.tsx`) — *UI-Ready*
- **Inline UI Blocks:** Viewer toolbar, page zoom controls.
- **Triggered Overlays / States:** `PasscodePromptModal`, `DownloadOtpVerificationModal`, `IntroductionModal` (`papermark/src/components/features/view/dataroom/introduction-modal.tsx`).

#### [2/4] `/view/[linkId]/downloads`
- **Source Page:** `papermark/src/app/view/[linkId]/downloads/page.tsx`
- **Shell:** `S3: ViewerShell`
- **Mock Source:** `papermark/src/mocks/viewer-data.ts`
- **Page Purpose:** Secure file download center allowing visitors to download authorized dataroom files or ZIP archives.
- **Disposition Wireframe:**
  ```text
  S3: ViewerShell
  └── DownloadsContainer (max-w-3xl mx-auto py-16 px-4)
      ├── Header (Dataroom title + "Download Center")
      └── DownloadsPanel (Grid of authorized files with size badge, download button, and Download All ZIP trigger)
  ```
- **Isolated Components & Exact Paths:**
  - `DownloadsPanel` (`papermark/src/components/features/view/dataroom/downloads-panel.tsx`) — *Uses Mock Hooks*
- **Inline UI Blocks:** Download center header.
- **Triggered Overlays / States:** `ViewerDownloadProgressModal` (`papermark/src/components/features/view/dataroom/viewer-download-progress-modal.tsx`).

#### [3/4] `/unsubscribe` & `/notification-preferences`
- **Source Pages:** `papermark/src/app/unsubscribe/page.tsx`, `papermark/src/app/notification-preferences/page.tsx`
- **Shell:** `S4: StandaloneShell`
- **Mock Source:** `papermark/src/mocks/hooks/use-notification-preferences.ts`, `papermark/src/mocks/api/unsubscribe.ts`
- **Page Purpose:** Public email notification opt-out and frequency management pages.
- **Disposition Wireframe:**
  ```text
  S4: StandaloneShell
  └── PreferenceCardContainer (max-w-md mx-auto mt-20 p-8 rounded-2xl bg-card border shadow-sm)
      ├── BrandHeader (Papermark logo)
      ├── Title & Description
      └── FrequencyOptionsList (Interactive radio/button cards for Instant, Daily, Weekly, Unsubscribed) + [Save Button]
  ```
- **Isolated Components & Exact Paths:** `@cap/ui` primitives.
- **Inline UI Blocks:** Frequency option radio cards, success checkmark state.
- **Triggered Overlays / States:** None.

#### [4/4] `/error` & `/not-found`
- **Source Pages:** `papermark/src/app/error.tsx`, `papermark/src/app/not-found.tsx`
- **Shell:** `S4: StandaloneShell`
- **Mock Source:** N/A (Static boundary components)
- **Page Purpose:** Global error boundaries and 404 missing page warning views.
- **Disposition Wireframe:**
  ```text
  S4: StandaloneShell
  └── ErrorContainer (min-h-screen flex flex-col items-center justify-center text-center p-8)
      ├── Icon / Error Badge
      ├── Title ("Page not found" or "Something went wrong") + Description
      └── [Go back home / Try again Button]
  ```
- **Isolated Components & Exact Paths:** `@cap/ui` primitives.
- **Inline UI Blocks:** Error code display banner.
- **Triggered Overlays / States:** None.

---

## Part 2: Explicitly Skipped Routes & Execution Order

### Explicitly Skipped Routes (Do Not Clone)
- **Legacy Redirects:** `/documents`, `/documents/tree/[...name]`
- **Exact Custom-Domain Mirrors:** `/view/domains/[domain]/[slug]/*` (identical UI to `/view/[linkId]/*`)
- **Non-Visual Callbacks (optional skip unless testing auth flows):** `/auth/email/[[...params]]`, `/auth/saml`

---

### Agent Execution Sequence & Two-Pass Rule
1. **Step 1 — Design Tokens & Primitives:** Set up Cap typography (`Geist`), dark-blue palette tokens, and the primitive swap/restyle layer (`@cap/ui` + restyled `papermark/src/components/ui/*`).
2. **Step 2 — Layout Shells:** Clone and restyle `S1: DashShell` (`papermark/src/app/(dash)/layout.tsx` + sidebar/topbar), `S1b: DataroomTabShell`, `S2: AuthShell`, `S3: ViewerShell`, `S4: StandaloneShell`.
3. **Step 3 — Mock Data Layer:** Import directly from `papermark/src/mocks/*` modules (never invent conflicting mock shapes; rely on `Uses Mock Hooks`).
4. **Step 4 — Clone by Archetype:** Clone one Archetype at a time (`A → B → C → D → E → F → G → H → I`). After each Archetype, run `tsc --noEmit` and verify every route renders populated with zero console errors.
