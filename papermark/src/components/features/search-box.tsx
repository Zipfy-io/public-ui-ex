"use client";

import { useRouter, useSearchParams } from "next/navigation";

import { useEffect, useRef, useState } from "react";

import { CircleXIcon, SearchIcon } from "lucide-react";

import LoadingSpinner from "@/components/ui/loading-spinner";
import { cn } from "@/lib/utils";

/**
 * Clone-authored fold of the upstream `components/search-box.tsx`
 * (`SearchBoxPersisted`, pin `ed19717`): the persisted query lives in the
 * `?search=` search param (App Router) instead of nuqs; typing replaces the
 * URL with a 400ms debounce so lists can filter from the same param. The
 * upstream `leftIconClassName`/`clearIconClassName` viewer-theming props and
 * the clear affordance fold in 1:1.
 */

interface SearchBoxProps {
  placeholder?: string;
  inputClassName?: string;
  /** Param name the search persists to (defaults to `search`). */
  queryKey?: string;
  loading?: boolean;
  /** Override class for the leading search glyph (viewer surface theming). */
  leftIconClassName?: string;
  /** Override class for the trailing clear glyph (viewer surface theming). */
  clearIconClassName?: string;
}

export function SearchBoxPersisted({
  placeholder = "Search...",
  inputClassName,
  queryKey = "search",
  loading = false,
  leftIconClassName,
  clearIconClassName,
}: SearchBoxProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentValue = searchParams.get(queryKey) ?? "";
  const [value, setValue] = useState(currentValue);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Keep the input in sync when the param changes elsewhere (Clear filters).
  useEffect(() => {
    setValue(currentValue);
  }, [currentValue]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);

  const handleChange = (next: string) => {
    setValue(next);
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    debounceRef.current = setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      if (next.trim()) {
        params.set(queryKey, next.trim());
      } else {
        params.delete(queryKey);
      }
      const query = params.toString();
      router.replace(query ? `?${query}` : "?");
    }, 400);
  };

  return (
    <div className="relative flex h-9 items-center sm:h-10">
      {loading ? (
        <LoadingSpinner className={cn("absolute left-2.5 h-4 w-4 text-muted-foreground", leftIconClassName)} />
      ) : (
        <SearchIcon className={cn("absolute left-2.5 h-4 w-4 text-muted-foreground", leftIconClassName)} />
      )}
      <input
        type="text"
        value={value}
        onChange={(event) => handleChange(event.target.value)}
        placeholder={placeholder}
        className={cn(
          "h-full w-full rounded-md border border-input bg-background pl-8 pr-8 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          inputClassName,
        )}
      />
      {value.length > 0 && (
        <button
          type="button"
          onClick={() => {
            setValue("");
            if (debounceRef.current) {
              clearTimeout(debounceRef.current);
            }
            const params = new URLSearchParams(window.location.search);
            params.delete(queryKey);
            const query = params.toString();
            router.replace(query ? `?${query}` : "?");
          }}
          className="absolute right-2.5 flex h-4 w-4 items-center justify-center"
        >
          <CircleXIcon className={cn("h-4 w-4 text-muted-foreground", clearIconClassName)} />
          <span className="sr-only">Clear</span>
        </button>
      )}
    </div>
  );
}
