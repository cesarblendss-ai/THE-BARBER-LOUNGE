import type { NextRequest } from "next/server";
import { authConfig, isOwnerOsDemoMode } from "@/lib/owner-os/auth-config";

/** Real owner writes require the configured, exact HTTPS origin. */
export function assertSameOrigin(request: NextRequest): string | null {
  if (request.method === "GET" || request.method === "HEAD") return null;
  const origin = request.headers.get("origin");
  if (isOwnerOsDemoMode()) {
    if (!origin) return null;
    try { return new URL(origin).host === request.headers.get("host") ? null : "Cross-site writes are refused"; }
    catch { return "Invalid Origin"; }
  }
  const config = authConfig();
  return config && origin === config.origin ? null : "Cross-site writes are refused";
}
