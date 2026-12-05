"use client";

import Link from "next/link";

import {
  BellIcon,
  BookOpenIcon,
  CogIcon,
  DownloadIcon,
  PaletteIcon,
  ShieldIcon,
  TriangleAlertIcon,
  UserRoundIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * The upstream `components/datarooms/settings/settings-tabs.tsx` nav (pin
 * `ed19717`) folded onto the `?section=` query-param route (pitfall-136
 * norm); the branding + team sections join the six upstream entries since
 * they fold onto the same route.
 */
const SETTINGS_SECTIONS = [
  { key: "general", label: "General", icon: CogIcon },
  { key: "introduction", label: "Introduction", icon: BookOpenIcon },
  { key: "notifications", label: "Notifications", icon: BellIcon },
  { key: "downloads", label: "Downloads", icon: DownloadIcon },
  { key: "file-permissions", label: "File Permissions", icon: ShieldIcon },
  { key: "branding", label: "Branding", icon: PaletteIcon },
  { key: "team", label: "Team", icon: UserRoundIcon },
  { key: "danger", label: "Danger Zone", icon: TriangleAlertIcon },
] as const;

interface SettingsTabsProps {
  dataroomId: string;
  currentSection: string;
}

export default function SettingsTabs({
  dataroomId,
  currentSection,
}: SettingsTabsProps) {
  return (
    <nav className="grid space-y-1 text-sm">
      {SETTINGS_SECTIONS.map((section) => {
        const active = currentSection === section.key;
        return (
          <Link
            key={section.key}
            href={`/datarooms/${dataroomId}/settings?section=${section.key}`}
            className={cn(
              "flex items-center gap-x-2 rounded-md p-2 text-primary hover:bg-muted",
              {
                "bg-muted font-medium": active,
              },
            )}
          >
            <section.icon className="h-4 w-4" />
            {section.label}
          </Link>
        );
      })}
    </nav>
  );
}
