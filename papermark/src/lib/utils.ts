import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format } from "date-fns";

/**
 * Merges Tailwind class names with conflict resolution (shadcn convention).
 * 1:1 port of upstream `lib/utils.ts#cn` behavior.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Formats a number using compact notation (1.2K, 3.4M) — used by stats cards.
 */
export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

/**
 * Formats a date as "MMM d, yyyy" (e.g. "Feb 9, 2025") — documents tables & link rows.
 */
export function formatDate(date: Date | string): string {
  const parsed = typeof date === "string" ? new Date(date) : date;
  return format(parsed, "MMM d, yyyy");
}

/**
 * Formats bytes into a human readable string (B / KB / MB / GB).
 */
export function formatBytes(bytes: number, decimals = 1): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"] as const;
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const idx = Math.min(i, sizes.length - 1);
  return `${parseFloat((bytes / Math.pow(k, idx)).toFixed(decimals))} ${sizes[idx]}`;
}

/**
 * Password inputs can pick up a trailing space from autofill/IME composition —
 * trims trailing whitespace so passcode gates don't fail on invisible gaps.
 */
export function stripTrailingPasswordWhitespace(password: string): string {
  return password.replace(/\s+$/, "");
}

/**
 * Safely replaces template variables in user input with actual values.
 * Only allows whitelisted variables to prevent template injection.
 */
export function safeTemplateReplace(
  template: string,
  data: Record<string, unknown>,
): string {
  // Define allowed template variables - only these will be replaced
  const allowedVariables = ["email", "date", "time", "link", "ipAddress"];

  let result = template;

  for (const key of allowedVariables) {
    if (data[key] !== undefined && data[key] !== null) {
      // Use a regex to match {{variable}} patterns with optional whitespace
      const regex = new RegExp(`{{\\s*${key}\\s*}}`, "gi");
      result = result.replace(regex, String(data[key]));
    }
  }

  return result;
}

/**
 * Converts a data URL (base64 image preview) into a `File` — verbatim
 * upstream `lib/utils.ts#convertDataUrlToFile` (png/jpg filename inference).
 */
export const convertDataUrlToFile = ({
  dataUrl,
  filename = "logo.png",
}: {
  dataUrl: string;
  filename?: string;
}) => {
  const arr = dataUrl.split(",");
  const match = arr[0]?.match(/:(.*?);/);
  const mime = match ? match[1] : "";
  const bstr = atob(arr[1] ?? "");
  const n = bstr.length;
  const u8arr = new Uint8Array(n);

  let cursor = n;
  while (cursor--) {
    u8arr[cursor] = bstr.charCodeAt(cursor);
  }

  const resolvedFilename =
    mime === "image/png" ? "logo.png" : mime === "image/jpeg" ? "logo.jpg" : filename;

  return new File([u8arr], resolvedFilename, { type: mime });
};

/**
 * Uploads an image asset to the mock storage engine (the severed vercel
 * `upload()` call folds to the M2 `putFile` engine — `image/` mimes pass the
 * supported-prefix gate and mint a `MOCK_UPLOAD_ORIGIN` URL).
 */
export const uploadImage = async (
  file: File,
  uploadType: "profile" | "assets" = "assets",
): Promise<string> => {
  void uploadType;
  const { putFile } = await import("@/lib/files/put-file");
  const result = await putFile({ file, teamId: "team_mock", docId: "avatar" });
  return result.data ?? "";
};

/** Upstream `lib/utils.ts#capitalize` (pin `ed19717`). */
export const capitalize = (str: string) =>
  str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
