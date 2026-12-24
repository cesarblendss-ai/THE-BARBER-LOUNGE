import type { NextRequest } from "next/server";

/** Soft CSRF: same-origin mutations only (Owner OS APIs). */
export function assertSameOrigin(request: NextRequest): string | null {
  if (request.method === "GET" || request.method === "HEAD") return null;
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin) {
    // Same-site navigations / curl without Origin — allow in demo/dev only
    if (process.env.NODE_ENV !== "production") return null;
    return "Missing Origin";
  }
  try {
    const o = new URL(origin);
    if (host && o.host !== host) return "Cross-site writes are refused";
  } catch {
    return "Invalid Origin";
  }
  return null;
}
