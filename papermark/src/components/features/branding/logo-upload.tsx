"use client";

import { useRef, useState } from "react";

import { ImagePlusIcon, Loader2Icon, XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * PAGE-1504.1 (rebuilt — blueprint deviation #6): logo/banner asset picker of
 * the team-brand editor (catalog-named banner/logo editor forms, upstream
 * `ee/features/branding/components/` absent from the checkout). Image files
 * only — the commit is delegated to the caller so the wiring step routes it
 * through the mock storage engine and the viewer-store brand.
 */
export function LogoUpload({
  id,
  label,
  description,
  currentUrl,
  onUpload,
  uploading = false,
  className,
}: {
  id: string;
  label: string;
  description?: string;
  currentUrl: string | null;
  onUpload: (file: File) => void;
  uploading?: boolean;
  className?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFile = (file: File | undefined) => {
    setError(null);
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Upload an image file (PNG, SVG or JPG).");
      return;
    }
    onUpload(file);
  };

  return (
    <div className={cn("space-y-2", className)}>
      <label htmlFor={id} className="block text-sm font-medium text-foreground">
        {label}
      </label>
      {description ? (
        <p className="text-xs text-muted-foreground">{description}</p>
      ) : null}
      <div className="flex items-center gap-3">
        {currentUrl ? (
          <div className="relative">
            <img
              src={currentUrl}
              alt={label}
              className="h-12 w-12 rounded-md border object-contain p-1"
            />
            <button
              type="button"
              aria-label={`Remove ${label}`}
              onClick={() => inputRef.current?.click()}
              className="absolute -right-1.5 -top-1.5 hidden h-5 w-5 items-center justify-center rounded-full border bg-background text-muted-foreground hover:text-foreground"
            >
              <XIcon className="h-3 w-3" />
            </button>
          </div>
        ) : null}
        <Button
          type="button"
          variant="outline"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
        >
          {uploading ? (
            <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <ImagePlusIcon className="mr-2 h-4 w-4" />
          )}
          {uploading ? "Uploading..." : currentUrl ? "Replace" : "Upload"}
        </Button>
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(event) => {
            handleFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </div>
      {error ? (
        <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
      ) : null}
    </div>
  );
}
