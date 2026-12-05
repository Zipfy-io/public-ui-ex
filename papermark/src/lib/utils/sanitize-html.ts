/**
 * Dependency-free fold of upstream `lib/utils/sanitize-html.ts` (pin
 * `ed19717`). The upstream `sanitize-html` + `entities` packages are absent
 * from the clone dep set, so `sanitizePlainText` strips tags/invisible
 * control characters and decodes the HTML entities the settings surfaces can
 * produce, keeping `validateContent`'s exact error contract.
 */

/** Upstream `lib/constants.ts#MAX_MESSAGE_LENGTH` (server-tuned default). */
const MAX_MESSAGE_LENGTH = 5000;

const controlCharsRegex = /[\u0000-\u001F\u007F-\u009F]/g;
const invisibleControlRegex = /[\u200B-\u200D\uFEFF\u202A-\u202E\u2066-\u2069]/g;
/** Upstream strips every tag (`allowedTags: []`). */
const tagStripRegex = /<[^>]*>/g;

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

function decodeEntities(content: string): string {
  return content.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, body) => {
    if (body.startsWith("#x") || body.startsWith("#X")) {
      const code = Number.parseInt(body.slice(2), 16);
      return Number.isNaN(code) ? match : String.fromCodePoint(code);
    }
    if (body.startsWith("#")) {
      const code = Number.parseInt(body.slice(1), 10);
      return Number.isNaN(code) ? match : String.fromCodePoint(code);
    }
    const named = NAMED_ENTITIES[body];
    return named ?? match;
  });
}

export function sanitizePlainText(content: string) {
  const stripped = content.replace(tagStripRegex, "");
  const decoded = decodeEntities(stripped).normalize("NFC");

  return decoded
    .replace(controlCharsRegex, " ")
    .replace(invisibleControlRegex, "")
    .trim();
}

export function validateContent(
  html: string,
  length: number = MAX_MESSAGE_LENGTH,
) {
  if (html.length > length) {
    throw new Error(`Content cannot be longer than ${length} characters`);
  }
  const sanitized = sanitizePlainText(html);

  if (sanitized.length === 0 || sanitized === "") {
    throw new Error("Content cannot be empty");
  }

  return sanitized;
}
