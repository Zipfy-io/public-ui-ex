import { nanoid } from "nanoid";

/**
 * 1:1 port of upstream `lib/id-helper.ts#generateId` — nanoid-based short id
 * used for mock document/link/dataroom identifiers.
 */
export function generateId(size: number = 16): string {
  return nanoid(size);
}

/**
 * Generates a display slug (lowercase, url-safe) for mock link slugs.
 */
export function generateSlug(size: number = 10): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  const id = nanoid(size);
  return id
    .toLowerCase()
    .split("")
    .map((char) => (alphabet.includes(char) ? char : alphabet[char.charCodeAt(0) % alphabet.length]))
    .join("");
}
