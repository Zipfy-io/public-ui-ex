import { useCallback, useEffect, useId, useRef } from "react";

import { parse } from "date-fns";

import { cn } from "@/lib/utils";

// Severed from `@/lib/utils` (target utils.ts does not export these yet):
// `getDateTimeLocal` & `formatDateTime` are verbatim ports of upstream lib/utils.ts;
// `parseDateTime` is a typed date-fns substitute for the upstream chrono-node
// implementation (chrono-node is not installed; natural-language phrases like
// "tomorrow at 5pm" now fall through to native/date-fns formats and may return null).
const PARSE_FORMATS = [
  "yyyy-MM-dd'T'HH:mm:ssXXX",
  "yyyy-MM-dd'T'HH:mm:ss",
  "yyyy-MM-dd HH:mm:ss",
  "yyyy-MM-dd HH:mm",
  "yyyy-MM-dd",
  "MM/dd/yyyy h:mm a",
  "MM/dd/yyyy",
  "MMM d, yyyy h:mm a",
  "MMM d, yyyy",
] as const;

const getDateTimeLocal = (timestamp?: Date): string => {
  const d = timestamp ? new Date(timestamp) : new Date();
  if (d.toString() === "Invalid Date") return "";
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .split(":")
    .slice(0, 2)
    .join(":");
};

const formatDateTime = (
  datetime: Date | string,
  options?: Intl.DateTimeFormatOptions,
) => {
  if (datetime.toString() === "Invalid Date") return "";
  return new Date(datetime).toLocaleTimeString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "numeric",
    hour12: true,
    ...options,
  });
};

const parseDateTime = (str: Date | string): Date | null => {
  if (str instanceof Date) return str;
  const trimmed = str.trim();
  if (!trimmed) return null;
  for (const fmt of PARSE_FORMATS) {
    const parsed = parse(trimmed, fmt, new Date());
    if (!isNaN(parsed.getTime())) return parsed;
  }
  const native = new Date(trimmed);
  return isNaN(native.getTime()) ? null : native;
};

interface SmartDateTimePickerProps {
  value: Date | null | undefined;
  onChange: (date: Date | null) => void;
  onComplete?: (date: Date | null) => void;
  label?: string;
  placeholder?: string;
  className?: string;
  required?: boolean;
  autoFocus?: boolean;
  options?: Intl.DateTimeFormatOptions;
  formatValue?: (date: Date | null) => string;
  showCalendarIcon?: boolean;
}

export function SmartDateTimePicker({
  value,
  onChange,
  onComplete,
  label,
  placeholder = 'E.g. "tomorrow at 5pm" or "in 2 hours"',
  className,
  required,
  autoFocus = false,
  options,
  formatValue,
  showCalendarIcon = true,
}: SmartDateTimePickerProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const formatDisplayValue = useCallback(
    (date: Date | null | undefined) => {
      if (!date) return "";
      return formatValue ? formatValue(date) : formatDateTime(date);
    },
    [formatValue],
  );

  const updateInputValue = useCallback(
    (date: Date | null | undefined) => {
      if (inputRef.current) {
        inputRef.current.value = formatDisplayValue(date);
      }
    },
    [formatDisplayValue],
  );

  const handleDateChange = useCallback(
    (date: Date | null) => {
      onChange(date);
      updateInputValue(date);
    },
    [onChange, updateInputValue],
  );

  const handleInputBlur = useCallback(
    (e: React.FocusEvent<HTMLInputElement>) => {
      if (e.target.value.length > 0) {
        const parsedDateTime = parseDateTime(e.target.value);
        if (parsedDateTime) {
          handleDateChange(parsedDateTime);
          onComplete?.(parsedDateTime);
        }
      } else {
        handleDateChange(null);
        onComplete?.(null);
      }
    },
    [handleDateChange, onComplete],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter" && inputRef.current) {
        e.preventDefault();
        const parsedDateTime = parseDateTime(inputRef.current.value);
        if (parsedDateTime) {
          handleDateChange(parsedDateTime);
          onComplete?.(parsedDateTime);
        }
      }
    },
    [handleDateChange, onComplete],
  );

  const handleCalendarChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const date = new Date(e.target.value);
      if (!isNaN(date.getTime())) {
        handleDateChange(date);
        onComplete?.(date);
      }
    },
    [handleDateChange, onComplete],
  );

  // Handle autofocus
  useEffect(() => {
    if (inputRef.current && autoFocus) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 10);
    }
  }, [autoFocus]);

  useEffect(() => {
    updateInputValue(value);
  }, [value, updateInputValue]);

  return (
    <div className={className}>
      {label && (
        <div className="flex items-center gap-2">
          <label
            htmlFor={`${id}-datetime`}
            className="block text-sm font-medium text-neutral-700"
          >
            {label}
          </label>
        </div>
      )}
      <div
        className={cn(
          "mt-2 flex w-full items-center justify-between rounded-md border border-neutral-300",
          "bg-white shadow-sm transition-all focus-within:border-neutral-800",
          "focus-within:outline-none focus-within:ring-1 focus-within:ring-neutral-500",
        )}
      >
        <input
          ref={inputRef}
          id={`${id}-datetime`}
          type="text"
          placeholder={placeholder}
          defaultValue={formatDisplayValue(value)}
          onBlur={handleInputBlur}
          onKeyDown={handleKeyDown}
          onChange={(e) => {
            inputRef.current!.value = e.target.value;
          }}
          className="flex-1 border-none bg-transparent text-neutral-900 placeholder-neutral-400 focus:outline-none focus:ring-0 sm:text-sm"
        />
        {showCalendarIcon && (
          <input
            type="datetime-local"
            id={`${id}-datetime-local`}
            required={required}
            value={value ? getDateTimeLocal(value) : ""}
            onChange={handleCalendarChange}
            className="w-[40px] border-none bg-transparent text-neutral-500 focus:outline-none focus:ring-0 sm:text-sm"
          />
        )}
      </div>
    </div>
  );
}
