# `apps/papermark` — UI Clone of [papermark/papermark](https://github.com/papermark/papermark)

A **UI-only, 1:1 forensic clone** of Papermark (the open-source DocSend alternative): document sharing, secure link viewer, data rooms, visitor analytics, and workspace settings — rebuilt with **zero backend**. Every button, modal, drawer, tab, and filter is interactive via local mock stores with simulated async (~300ms).

## Status: ⏸ Paused — scaffolded, pre-implementation

| Item | State |
|---|---|
| Forensic audit + blueprint | ✅ Done — `.agents/workflow-projects/papermark-ui-clone/` (steps 00–04) |
| Linear structure | ✅ Single project [P-ZIP-348 — [UI Clone] Papermark (papermark/papermark)](https://linear.app/zipfy-ai/project/ui-clone-papermark-papermarkpapermark-c9a682f5d0f4) under initiative `I-166`, with milestones M1–M6 (converted from the former 16-project decomposition, now canceled); issues `ZIP-3420..3423` (ENV) live in M1 |
| Implementation | ⏸ Not started — paused at Step 08/09 (user hold). `package.json`, `tsconfig.json`, `next.config.*`, `src/lib/*` are on disk but **uncommitted** |
| Upstream pin | `ed19717ec02a1ac79aecf5569159aa9d2d869312` (sparse UI-only checkout) |

## Stack (locked)

| Layer | Choice |
|---|---|
| Framework | **Latest React 19 (`react@^19`) + Next.js 15 App Router** (upstream's `pages/` routes converted to `src/app/**/page.tsx`) |
| Language | TypeScript, `strict: true`, `@/*` → `./src/*` |
| Styling | Tailwind CSS 3.4 + `tailwindcss-animate` (shadcn HSL token system, light/dark) |
| Primitives | Radix UI suite, shadcn pattern (68 upstream atoms → `src/components/ui/*`), `vaul`, `cmdk`, `sonner`, `next-themes`, `nuqs` |
| Charts / viewer | `@tremor/react`, `react-pdf` (client-side, vendored worker), `react-zoom-pan-pinch`, Tiptap |
| State | **Zustand** mock stores (`src/mocks/*`) + `simulateAsync(300)` — replaces upstream's 43 SWR hooks |
| **Forbidden** | `next-auth`, `@prisma`, `stripe`, `axios`, `swr`, `@upstash`, `@aws-sdk`, `@vercel`, `@trigger.dev`, `posthog`, `openai`/`@ai-sdk`, SAML/SSO libs, PDF-processing libs — full regex in the intake report |

Full library/version refreshes are handled by a separate workflow; upstream-parity majors are kept here for 1:1 visual fidelity.

## Page coverage — 87 upstream pages → 6 milestones (single Linear project [P-ZIP-348](https://linear.app/zipfy-ai/project/ui-clone-papermark-papermarkpapermark-c9a682f5d0f4))

The former 16-project decomposition (P-ZIP-332..347) was converted into the sibling milestone model:

| Milestone | Absorbed projects | Content | Pages touched |
|---|---|---|---|
| [M1 - Environment, Dependencies & Design Tokens](https://linear.app/zipfy-ai/project/ui-clone-papermark-papermarkpapermark-c9a682f5d0f4) | P-01, P-02 | deps, tsconfig/next/postcss, shadcn HSL tokens, Inter, globals.css | — |
| [M2 - Mock Data Store, Schemas & Stubbed Hooks](https://linear.app/zipfy-ai/project/ui-clone-papermark-papermarkpapermark-c9a682f5d0f4) | P-03 | 7 Zustand stores replacing 43 SWR hooks | — |
| [M3 - Pure Atomic UI Primitives (1:1 Copy)](https://linear.app/zipfy-ai/project/ui-clone-papermark-papermarkpapermark-c9a682f5d0f4) | P-05 | 68 shadcn atoms in 6 families | — |
| [M4 - App Shell, Visual Layouts & Stripped Providers](https://linear.app/zipfy-ai/project/ui-clone-papermark-papermarkpapermark-c9a682f5d0f4) | P-04 | providers, sidebar, team switcher, ⌘K palette, mobile nav | — |
| [M5 - Connected Feature Components](https://linear.app/zipfy-ai/project/ui-clone-papermark-papermarkpapermark-c9a682f5d0f4) | — | document/dataroom/settings feature wiring | — |
| [M6 - Page Assembly, Routing & Interactive Verification](https://linear.app/zipfy-ai/project/ui-clone-papermark-papermarkpapermark-c9a682f5d0f4) | P-06..P-16 | 10 page surfaces + QA | all 87 |

**Descoped (7 pages):** `workflows/*` builder ×3, 4 `_ppreview_demo` demo pages. `pages/api/**` (236 routes) and `app/(ee)/api/**` are permanently severed (backend).

## Complete page inventory (all 87 upstream pages)

Every user-facing page in the upstream repo at `ed19717`, grouped by destination project:

### P-06 — PAGE-DASHBOARD (5)

> Milestone: **M6 — Page Assembly, Routing & Interactive Verification** — tracked in [P-ZIP-348](https://linear.app/zipfy-ai/project/ui-clone-papermark-papermarkpapermark-c9a682f5d0f4)
| # | Upstream route | Destination |
|---|---|---|
| 1 | `pages/dashboard.tsx` | `src/app/dashboard/page.tsx` |
| 2 | `pages/documents/index.tsx` | `src/app/dashboard/documents/page.tsx` |
| 3 | `pages/documents/new.tsx` | `src/app/dashboard/documents/new/page.tsx` |
| 4 | `pages/documents/hidden.tsx` | `src/app/dashboard/documents/hidden/page.tsx` |
| 5 | `pages/documents/tree/[...name].tsx` | `src/app/dashboard/documents/tree/[...name]/page.tsx` |

### P-07 — PAGE-DOCUMENT-DETAIL (2)

> Milestone: **M6 — Page Assembly, Routing & Interactive Verification** — tracked in [P-ZIP-348](https://linear.app/zipfy-ai/project/ui-clone-papermark-papermarkpapermark-c9a682f5d0f4)
| # | Upstream route | Destination |
|---|---|---|
| 6 | `pages/documents/[id]/index.tsx` | `src/app/documents/[id]/page.tsx` |
| 7 | `pages/documents/[id]/redactions/[jobId].tsx` | `src/app/documents/[id]/redactions/[jobId]/page.tsx` |

### P-08 — PAGE-DOCUMENT-VIEWER (8)

> Milestone: **M6 — Page Assembly, Routing & Interactive Verification** — tracked in [P-ZIP-348](https://linear.app/zipfy-ai/project/ui-clone-papermark-papermarkpapermark-c9a682f5d0f4)
| # | Upstream route | Destination |
|---|---|---|
| 8 | `pages/view/[linkId]/index.tsx` | `src/app/view/[linkId]/page.tsx` |
| 9 | `pages/view/[linkId]/d/[documentId].tsx` | `src/app/view/[linkId]/d/[documentId]/page.tsx` |
| 10 | `pages/view/[linkId]/embed.tsx` | `src/app/view/[linkId]/embed/page.tsx` |
| 11 | `pages/view/[linkId]/downloads.tsx` | `src/app/view/[linkId]/downloads/page.tsx` |
| 12 | `pages/view/domains/[domain]/[slug]/index.tsx` | `src/app/view/domains/[domain]/[slug]/page.tsx` |
| 13 | `pages/view/domains/[domain]/[slug]/d/[documentId].tsx` | `src/app/view/domains/[domain]/[slug]/d/[documentId]/page.tsx` |
| 14 | `pages/view/domains/[domain]/[slug]/embed.tsx` | `src/app/view/domains/[domain]/[slug]/embed/page.tsx` |
| 15 | `pages/view/domains/[domain]/[slug]/downloads.tsx` | `src/app/view/domains/[domain]/[slug]/downloads/page.tsx` |

### P-09 — PAGE-DATAROOMS (1)

> Milestone: **M6 — Page Assembly, Routing & Interactive Verification** — tracked in [P-ZIP-348](https://linear.app/zipfy-ai/project/ui-clone-papermark-papermarkpapermark-c9a682f5d0f4)
| # | Upstream route | Destination |
|---|---|---|
| 16 | `pages/datarooms/index.tsx` | `src/app/datarooms/page.tsx` |

### P-10 — PAGE-DATAROOM-DETAIL (27)

> Milestone: **M6 — Page Assembly, Routing & Interactive Verification** — tracked in [P-ZIP-348](https://linear.app/zipfy-ai/project/ui-clone-papermark-papermarkpapermark-c9a682f5d0f4)
| # | Upstream route | Destination |
|---|---|---|
| 17 | `pages/datarooms/[id]/index.tsx` | `src/app/datarooms/[id]/page.tsx` |
| 18 | `pages/datarooms/[id]/documents/index.tsx` | `src/app/datarooms/[id]/documents/page.tsx` |
| 19 | `pages/datarooms/[id]/documents/[...name].tsx` | `src/app/datarooms/[id]/documents/[...name]/page.tsx` |
| 20 | `pages/datarooms/[id]/document/[documentId].tsx` | `src/app/datarooms/[id]/document/[documentId]/page.tsx` |
| 21 | `pages/datarooms/[id]/groups/index.tsx` | `src/app/datarooms/[id]/groups/page.tsx` |
| 22 | `pages/datarooms/[id]/groups/[groupId]/index.tsx` | `src/app/datarooms/[id]/groups/[groupId]/page.tsx` |
| 23 | `pages/datarooms/[id]/groups/[groupId]/links.tsx` | `src/app/datarooms/[id]/groups/[groupId]/links/page.tsx` |
| 24 | `pages/datarooms/[id]/groups/[groupId]/members.tsx` | `src/app/datarooms/[id]/groups/[groupId]/members/page.tsx` |
| 25 | `pages/datarooms/[id]/groups/[groupId]/permissions.tsx` | `src/app/datarooms/[id]/groups/[groupId]/permissions/page.tsx` |
| 26 | `pages/datarooms/[id]/groups/[groupId]/group-analytics.tsx` | `src/app/datarooms/[id]/groups/[groupId]/group-analytics/page.tsx` |
| 27 | `pages/datarooms/[id]/participants/index.tsx` | `src/app/datarooms/[id]/participants/page.tsx` |
| 28 | `pages/datarooms/[id]/permissions/index.tsx` | `src/app/datarooms/[id]/permissions/page.tsx` |
| 29 | `pages/datarooms/[id]/users/index.tsx` | `src/app/datarooms/[id]/users/page.tsx` |
| 30 | `pages/datarooms/[id]/tasks/index.tsx` | `src/app/datarooms/[id]/tasks/page.tsx` |
| 31 | `pages/datarooms/[id]/analytics/index.tsx` | `src/app/datarooms/[id]/analytics/page.tsx` |
| 32 | `pages/datarooms/[id]/analytics/audit-log.tsx` | `src/app/datarooms/[id]/analytics/audit-log/page.tsx` |
| 33 | `pages/datarooms/[id]/branding/index.tsx` | `src/app/datarooms/[id]/branding/page.tsx` |
| 34 | `pages/datarooms/[id]/conversations/index.tsx` | `src/app/datarooms/[id]/conversations/page.tsx` |
| 35 | `pages/datarooms/[id]/conversations/faqs/index.tsx` | `src/app/datarooms/[id]/conversations/faqs/page.tsx` |
| 36 | `pages/datarooms/[id]/conversations/[conversationId]/index.tsx` | `src/app/datarooms/[id]/conversations/[conversationId]/page.tsx` |
| 37 | `pages/datarooms/[id]/settings/index.tsx` | `src/app/datarooms/[id]/settings/page.tsx` |
| 38 | `pages/datarooms/[id]/settings/team.tsx` | `src/app/datarooms/[id]/settings/team/page.tsx` |
| 39 | `pages/datarooms/[id]/settings/notifications.tsx` | `src/app/datarooms/[id]/settings/notifications/page.tsx` |
| 40 | `pages/datarooms/[id]/settings/downloads.tsx` | `src/app/datarooms/[id]/settings/downloads/page.tsx` |
| 41 | `pages/datarooms/[id]/settings/file-permissions.tsx` | `src/app/datarooms/[id]/settings/file-permissions/page.tsx` |
| 42 | `pages/datarooms/[id]/settings/introduction.tsx` | `src/app/datarooms/[id]/settings/introduction/page.tsx` |
| 43 | `pages/datarooms/[id]/settings/danger.tsx` | `src/app/datarooms/[id]/settings/danger/page.tsx` |

### P-11 — PAGE-SETTINGS (20)

> Milestone: **M6 — Page Assembly, Routing & Interactive Verification** — tracked in [P-ZIP-348](https://linear.app/zipfy-ai/project/ui-clone-papermark-papermarkpapermark-c9a682f5d0f4)
| # | Upstream route | Destination |
|---|---|---|
| 44 | `pages/settings/general.tsx` | `src/app/settings/page.tsx` (General section) |
| 45 | `pages/settings/people.tsx` | `src/app/settings/page.tsx` (People section) |
| 46 | `pages/settings/billing.tsx` | `src/app/settings/page.tsx` (Billing section) |
| 47 | `pages/settings/billing/invoices.tsx` | `src/app/settings/billing/invoices/page.tsx` |
| 48 | `pages/settings/domains.tsx` | `src/app/settings/page.tsx` (Domains section) |
| 49 | `pages/settings/security.tsx` | `src/app/settings/page.tsx` (Security section) |
| 50 | `pages/settings/notifications.tsx` | `src/app/settings/page.tsx` (Notifications section) |
| 51 | `pages/settings/tags.tsx` | `src/app/settings/page.tsx` (Tags section) |
| 52 | `pages/settings/tokens.tsx` | `src/app/settings/page.tsx` (Tokens section) |
| 53 | `pages/settings/webhooks/index.tsx` | `src/app/settings/webhooks/page.tsx` |
| 54 | `pages/settings/webhooks/new.tsx` | `src/app/settings/webhooks/new/page.tsx` |
| 55 | `pages/settings/webhooks/[id]/index.tsx` | `src/app/settings/webhooks/[id]/page.tsx` |
| 56 | `pages/settings/incoming-webhooks.tsx` | `src/app/settings/page.tsx` (Incoming Webhooks section) |
| 57 | `pages/settings/ai.tsx` | `src/app/settings/page.tsx` (AI section) |
| 58 | `pages/settings/slack.tsx` | `src/app/settings/page.tsx` (Slack section) |
| 59 | `pages/settings/agreements.tsx` | `src/app/settings/page.tsx` (Agreements section — static UI) |
| 60 | `pages/settings/presets/index.tsx` | `src/app/settings/presets/page.tsx` |
| 61 | `pages/settings/presets/new.tsx` | `src/app/settings/presets/new/page.tsx` |
| 62 | `pages/settings/presets/[id].tsx` | `src/app/settings/presets/[id]/page.tsx` |
| 63 | `pages/settings/upgrade-holiday-offer.tsx` | `src/app/settings/upgrade-holiday-offer/page.tsx` |

### P-12 — PAGE-ACCOUNT (4)

> Milestone: **M6 — Page Assembly, Routing & Interactive Verification** — tracked in [P-ZIP-348](https://linear.app/zipfy-ai/project/ui-clone-papermark-papermarkpapermark-c9a682f5d0f4)
| # | Upstream route | Destination |
|---|---|---|
| 64 | `pages/account/general.tsx` | `src/app/account/page.tsx` (Profile section) |
| 65 | `pages/account/security.tsx` | `src/app/account/page.tsx` (Security section) |
| 66 | `pages/notification-preferences.tsx` | `src/app/account/notifications/page.tsx` |
| 67 | `pages/unsubscribe.tsx` | `src/app/unsubscribe/page.tsx` |

### P-13 — PAGE-AUTH (7, from `app/(auth)/`)

> Milestone: **M6 — Page Assembly, Routing & Interactive Verification** — tracked in [P-ZIP-348](https://linear.app/zipfy-ai/project/ui-clone-papermark-papermarkpapermark-c9a682f5d0f4)
| # | Upstream route | Destination |
|---|---|---|
| 68 | `app/(auth)/login/page.tsx` | `src/app/login/page.tsx` |
| 69 | `app/(auth)/register/page.tsx` | `src/app/register/page.tsx` |
| 70 | `app/(auth)/verify/page.tsx` | `src/app/verify/page.tsx` |
| 71 | `app/(auth)/verify/invitation/page.tsx` | `src/app/verify/invitation/page.tsx` |
| 72 | `app/(auth)/auth/saml/page.tsx` | `src/app/auth/saml/page.tsx` |
| 73 | `app/(auth)/auth/email/[[...params]]/page.tsx` | `src/app/auth/email/[[...params]]/page.tsx` |
| 74 | `app/(auth)/auth/confirm-email-change/[token]/page.tsx` | `src/app/auth/confirm-email-change/[token]/page.tsx` |

### P-14 — PAGE-WELCOME (1)

> Milestone: **M6 — Page Assembly, Routing & Interactive Verification** — tracked in [P-ZIP-348](https://linear.app/zipfy-ai/project/ui-clone-papermark-papermarkpapermark-c9a682f5d0f4)
| # | Upstream route | Destination |
|---|---|---|
| 75 | `pages/welcome.tsx` | `src/app/welcome/page.tsx` |

### P-15 — PAGE-VISITORS + misc (5)

> Milestone: **M6 — Page Assembly, Routing & Interactive Verification** — tracked in [P-ZIP-348](https://linear.app/zipfy-ai/project/ui-clone-papermark-papermarkpapermark-c9a682f5d0f4)
| # | Upstream route | Destination |
|---|---|---|
| 76 | `pages/visitors/index.tsx` | `src/app/visitors/page.tsx` |
| 77 | `pages/visitors/[id]/index.tsx` | `src/app/visitors/[id]/page.tsx` |
| 78 | `pages/partners.tsx` | `src/app/partners/page.tsx` |
| 79 | `pages/branding.tsx` | `src/app/branding/page.tsx` |
| 80 | `pages/404.tsx` | `src/app/not-found.tsx` |

### Descoped (7)

> Tracked as deviations inside **M6** of [P-ZIP-348](https://linear.app/zipfy-ai/project/ui-clone-papermark-papermarkpapermark-c9a682f5d0f4).
| # | Upstream route | Reason |
|---|---|---|
| 81 | `pages/workflows/index.tsx` | Workflow builder UI — descoped |
| 82 | `pages/workflows/new.tsx` | Workflow builder UI — descoped |
| 83 | `pages/workflows/[id].tsx` | Workflow builder UI — descoped |
| 84 | `pages/custom_fields_ppreview_demo.tsx` | Internal demo page — descoped |
| 85 | `pages/entrance_ppreview_demo.tsx` | Internal demo page — descoped |
| 86 | `pages/nav_ppreview_demo.tsx` | Internal demo page — descoped |
| 87 | `pages/room_ppreview_demo.tsx` | Internal demo page — descoped |

**Never pages:** `pages/_app.tsx`, `pages/_document.tsx` (framework files, replaced by `src/app/layout.tsx`), and `pages/api/**` + `app/(ee)/api/**` (238 backend routes — permanently severed).

## Getting started

```bash
pnpm --dir apps/papermark install
pnpm --dir apps/papermark dev        # http://localhost:3000
pnpm --dir apps/papermark typecheck  # tsc --noEmit
```

## Repository conventions

- **Registries:** every implemented export must be registered in its co-located `AGENTS.md` — root, `src/mocks/`, `src/components/ui/`, `src/components/features/`, `src/app/`.
- **Route rule:** `page.tsx` files only export valid Next.js Page exports (`default`, `metadata`, `dynamic`) — never helper components.
- **Auth bypass:** login/register screens render UI-only; submit routes straight to `/dashboard`.
- **Orchestration lives outside this app:** all prompts, manifests, per-project memory, and step documents are in `.agents/workflow-projects/papermark-ui-clone/` (this folder must stay free of workflow files).

## Execution workflow

Driven by `/clone-ui-from-github https://github.com/papermark/papermark papermark` (steps `00`–`12` under `.agents/prompts/cloning-instructions/github-repo-to-linear-project-workflow/`): lazy per-project decomposition → sub-issue JIT payloads → 4 hard gates per sub-issue (blast radius → `tsc --noEmit` → forbidden-import grep → `AGENTS.md` registry) → atomic commit `feat(papermark): implement <SUBISSUE_ID> [<CATALOG_ID>] (<PARENT_ID>)` → 3-project sliding window.
