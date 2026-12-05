"use client";

import { GlobeIcon } from "lucide-react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/**
 * House sibling of the branding family (catalog PAGE-1007.1 — the upstream
 * `visitor-language-card` ee component is absent from the checkout): the
 * default visitor language selector card bound to the viewer brand's
 * `welcomeMessage` locale surface. The clone ships the 8 supported viewer
 * locales from the viewer-i18n fold.
 */
const VISITOR_LANGUAGES = [
  { value: "en", label: "English" },
  { value: "de", label: "German (Deutsch)" },
  { value: "fr", label: "French (Français)" },
  { value: "es", label: "Spanish (Español)" },
  { value: "pt", label: "Portuguese (Português)" },
  { value: "nl", label: "Dutch (Nederlands)" },
  { value: "it", label: "Italian (Italiano)" },
  { value: "ar", label: "Arabic (العربية)" },
] as const;

export function VisitorLanguageCard({
  language,
  onLanguageChange,
}: {
  language: string;
  onLanguageChange: (language: string) => void;
}) {
  return (
    <div className="space-y-3 rounded-lg border p-4">
      <div className="flex items-center gap-2">
        <GlobeIcon className="h-4 w-4 text-muted-foreground" />
        <div className="space-y-0.5">
          <p className="text-sm font-medium">Default visitor language</p>
          <p className="text-xs text-muted-foreground">
            Visitors see the dataroom introduction and access screens in this
            language.
          </p>
        </div>
      </div>
      <Select value={language} onValueChange={onLanguageChange}>
        <SelectTrigger className="w-full sm:w-64">
          <SelectValue placeholder="Select language" />
        </SelectTrigger>
        <SelectContent>
          {VISITOR_LANGUAGES.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
