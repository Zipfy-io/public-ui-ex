"use client";

import { useState } from "react";

import { HexColorInput, HexColorPicker } from "react-colorful";

import { Label } from "@/components/ui/label";

/**
 * PAGE-1504.1 (rebuilt — blueprint deviation #6): the upstream team-brand
 * editor lives in `ee/features/branding/`, absent from the checkout. The
 * clone keeps the catalog-named `HexColorPicker`/`HexColorInput` pair
 * (react-colorful, installed dep) inside one labeled field with a swatch
 * preview and an invalid-hex error state.
 */

/** Strict `#rrggbb` shape check for the typed input. */
const HEX_PATTERN = /^#[0-9a-fA-F]{6}$/;

export function BrandColorPicker({
  id,
  label,
  value,
  onChange,
  description,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (color: string) => void;
  description?: string;
}) {
  const [touched, setTouched] = useState<boolean>(false);
  const invalid = touched && !HEX_PATTERN.test(value);

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {description ? (
        <p className="text-xs text-muted-foreground">{description}</p>
      ) : null}
      <div className="flex items-center gap-3">
        <HexColorPicker color={value} onChange={onChange} />
        <div className="flex flex-1 flex-col gap-2">
          <div className="flex items-center gap-2">
            <span
              className="h-8 w-8 shrink-0 rounded-md border"
              style={{ backgroundColor: HEX_PATTERN.test(value) ? value : undefined }}
              aria-hidden
            />
            <HexColorInput
              id={id}
              color={value}
              onChange={onChange}
              onBlur={() => setTouched(true)}
              prefixed
              className={invalid
                ? "h-9 w-28 rounded-md border border-red-500 bg-transparent px-2 text-sm text-foreground outline-none focus:ring-1 focus:ring-red-500"
                : "h-9 w-28 rounded-md border bg-transparent px-2 text-sm text-foreground outline-none focus:ring-1 focus:ring-gray-400"}
            />
          </div>
          {invalid ? (
            <p className="text-xs text-red-600 dark:text-red-400">
              Enter a 6-digit hex color like #2563EB.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
