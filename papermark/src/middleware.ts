/**
 * Passthrough mock of upstream `middleware.ts` (repo pin `ed19717`).
 *
 * Upstream chains an app middleware (auth session refresh + login redirects),
 * a domain middleware (custom-domain → /view slug rewrites), an incoming
 * webhook router, an analytics proxy, and a bot blocklist through this edge
 * entrypoint. All of those resolve client-side in the clone (viewer domains
 * read their slug from the viewer-store seed), so the control flow below
 * keeps only the 1:1 detection contract: custom-domain detection, the
 * analytics-path guard, and the verbatim matcher. It rewrites nothing.
 */

import { NextRequest, NextResponse } from "next/server";

/**
 * True when the request host is a viewer-owned custom domain rather than an
 * app host (localhost/dev domains in development; the app's public hosts
 * elsewhere). Mirrors the upstream detection verbatim.
 */
function isCustomDomain(host: string | null) {
  return (
    (process.env.NODE_ENV === "development" &&
      (host?.includes(".local") || host?.includes("papermark.dev"))) ||
    (process.env.NODE_ENV !== "development" &&
      !(
        host?.includes("localhost") ||
        host?.includes("papermark.io") ||
        host?.includes("papermark.com") ||
        host?.endsWith(".vercel.app")
      ))
  );
}

function isAnalyticsPath(path: string) {
  // ^ - asserts position at the start of the line
  // /ingest/ - matches the literal "/ingest/" prefix
  // .* - matches any character (except line terminators) zero or more times
  const pattern = /^\/ingest\/.*/;

  return pattern.test(path);
}

export const config = {
  matcher: [
    /*
     * Match all paths except for:
     * 1. /api/ routes
     * 2. /_next/ (Next.js internals)
     * 3. /_static (inside /public)
     * 4. hosting-platform internals
     * 5. /favicon.ico, /sitemap.xml, /robots.txt (static files)
     * 6. /mcp and /mcp/ (does its own Bearer-token auth and returns 401;
     *    must not be bounced to /login. End-anchored so it matches only that
     *    exact path, not /mcp-oauth/*.)
     */
    "/((?!api/|oauth/|mcp/?$|\\.well-known/|_next/|_static|vendor|_icons|_vercel|favicon.ico|sitemap.xml|robots.txt).*)",
  ],
};

/**
 * No-op passthrough: every request continues untouched. The domain→slug
 * contract survives as the `x-mock-custom-domain` request header, which the
 * client-side viewer resolution can consult without an edge runtime.
 */
export default function middleware(req: NextRequest): NextResponse {
  const path = req.nextUrl.pathname;
  const host = req.headers.get("host");

  if (isAnalyticsPath(path)) {
    return NextResponse.next();
  }

  const requestHeaders = new Headers(req.headers);
  if (isCustomDomain(host)) {
    requestHeaders.set("x-mock-custom-domain", host ?? "");
  }

  return NextResponse.next({ request: { headers: requestHeaders } });
}
