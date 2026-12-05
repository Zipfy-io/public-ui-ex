/**
 * Upstream `lib/utils/unsubscribe.ts` (repo pin `ed19717`) signs
 * notification-preference tokens with a server-side JWT signer and reads two
 * runtime env vars. The clone severs both: tokens are encoded with a
 * deterministic client-side codec (base64url payload + keyed FNV-1a
 * signature) and the base URL comes from the mock `APP_DOMAIN` constant.
 * URL shapes, payload shape, and the 90-day expiry are kept verbatim.
 */

import { APP_DOMAIN } from "@/lib/constants";

const UNSUBSCRIBE_BASE_URL = APP_DOMAIN;
const MOCK_SIGNING_SECRET = "papermark-mock-unsubscribe-signing-secret";

const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 90; // 90 days, matches upstream

type UnsubscribePayload = {
  viewerId: string;
  teamId: string;
  dataroomId?: string;
  exp?: number; // Expiration timestamp
};

function encodeBase64Url(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function decodeBase64Url(token: string): string {
  const base64 = token.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function fnv1a(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

function tokenSignature(body: string): string {
  return fnv1a(`${body}|${MOCK_SIGNING_SECRET}`);
}

export function generateUnsubscribeUrl(payload: UnsubscribePayload): string {
  const tokenPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS,
  };

  const body = encodeBase64Url(JSON.stringify(tokenPayload));
  const token = `${body}.${tokenSignature(body)}`;

  if (payload.dataroomId) {
    return `${UNSUBSCRIBE_BASE_URL}/api/notification-preferences/dataroom?token=${token}`;
  }

  return `${UNSUBSCRIBE_BASE_URL}/api/unsubscribe/yir?token=${token}`;
}

export function verifyUnsubscribeToken(
  token: string,
): UnsubscribePayload | null {
  const separatorIndex = token.indexOf(".");
  if (separatorIndex <= 0) return null;
  const body = token.slice(0, separatorIndex);
  const signature = token.slice(separatorIndex + 1);
  if (!signature || tokenSignature(body) !== signature) return null;

  try {
    const parsed = JSON.parse(decodeBase64Url(body)) as UnsubscribePayload;
    if (typeof parsed.viewerId !== "string" || typeof parsed.teamId !== "string") {
      return null;
    }
    if (
      typeof parsed.exp === "number" &&
      parsed.exp * 1000 < Date.now()
    ) {
      return null;
    }
    return parsed;
  } catch (error) {
    return null;
  }
}
