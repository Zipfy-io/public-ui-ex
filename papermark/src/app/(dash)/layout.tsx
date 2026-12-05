import { NuqsAdapter } from "nuqs/adapters/next/app";

import AppShell from "@/components/layouts/app-shell";
import { LastVisitedTracker } from "@/components/last-visited-tracker";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { MockPendingUploadsProvider } from "@/mocks/providers/pending-uploads-provider";
import { MockSessionProvider } from "@/mocks/providers/mock-session-provider";
import { MockTeamProvider } from "@/mocks/providers/team-provider";
import { MockUploadProgressProvider } from "@/mocks/providers/upload-progress-provider";

/**
 * [SHELL-001 + SHELL-002] The `(dash)` provider stack (upstream
 * `pages/_app.tsx` provider ladder ported onto the App Router route group,
 * pin `ed19717`) wrapping the SHELL-002 `AppShell` body (the upstream
 * `components/layouts/app.tsx` chrome — sidebar, breadcrumb header, trial
 * banner, mobile shell):
 * SessionProvider severs to the MOCK-007 `MockSessionProvider`, the
 * analytics-provider pair drops (noop per the audit), ThemeProvider/
 * TooltipProvider/
 * NuqsAdapter/Toaster keep verbatim (`nuqs/adapters/next/pages` folds to the
 * app adapter), and TeamProvider + UploadProgressProvider bind to the
 * MOCK-009 mock providers — the upstream `EXCLUDED_PATHS` conditional folds
 * away structurally (public/viewer surfaces live outside the group; the
 * constant stays in `@/lib/constants` for reference), and the viewer upload
 * context joins the stack so the dataroom upload flows keep their
 * provider-derived hooks. The SHELL-001 `<main>` fold moves into the
 * AppShell body (its SidebarInset owns the page `<main>` now); `/welcome`
 * and `/partners` pass through the shell bare (their upstream pages render
 * without AppLayout).
 */
export default function DashLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <MockSessionProvider>
      <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
        <NuqsAdapter>
          <Toaster closeButton />
          <TooltipProvider delayDuration={100}>
            <MockTeamProvider>
              <LastVisitedTracker />
              <MockUploadProgressProvider>
                <MockPendingUploadsProvider>
                  <AppShell>{children}</AppShell>
                </MockPendingUploadsProvider>
              </MockUploadProgressProvider>
            </MockTeamProvider>
          </TooltipProvider>
        </NuqsAdapter>
      </ThemeProvider>
    </MockSessionProvider>
  );
}
