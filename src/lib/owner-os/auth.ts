import { createHmac, timingSafeEqual } from "crypto";
import type { ReadonlyRequestCookies } from "next/dist/server/web/spec-extension/adapters/request-cookies";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import type { OwnerId } from "@/lib/owner-os/types";

export const OWNER_SESSION_COOKIE = "tbl_owner_session";

/** Match Mud Worx CRM session length (12 hours). Override with OWNER_OS_SESSION_HOURS. */
export function sessionMaxAgeSeconds(): number {
  const hours = Number(process.env.OWNER_OS_SESSION_HOURS ?? "12");
  if (!Number.isFinite(hours) || hours <= 0) return 60 * 60 * 12;
  return Math.floor(hours * 60 * 60);
}

export function isOwnerOsDemoMode(): boolean {
  if (process.env.NODE_ENV === "production" && process.env.VERCEL_ENV === "production") {
    return false;
  }
  return process.env.OWNER_OS_USE_DEMO === "1" || process.env.OWNER_OS_USE_DEMO === "true";
}

/** Real passwordless links are not wired yet — production owner access is blocked. */
export function realOwnerAuthReady(): boolean {
  return (
    process.env.OWNER_OS_MAGIC_LINK_ENABLED === "1" ||
    process.env.OWNER_OS_MAGIC_LINK_ENABLED === "true"
  );
}

function signingSecret(): string {
  return (
    process.env.OWNER_OS_SIGNING_SECRET?.trim() ||
    (isOwnerOsDemoMode() ? "tbl-owner-os-demo-signing" : "")
  );
}

function sign(payload: string): string {
  const secret = signingSecret();
  if (!secret) return "";
  return createHmac("sha256", secret).update(payload).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

export function createOwnerSessionToken(owner: OwnerId): string {
  const issuedAtMs = Date.now();
  const payload = `${owner}.${issuedAtMs.toString(36)}`;
  return `${payload}.${sign(payload)}`;
}

export function parseOwnerSessionToken(token: string | null | undefined): OwnerId | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [owner, issuedAt36, sig] = parts;
  if (owner !== "cesar" && owner !== "alexis") return null;
  if (!signingSecret()) return null;
  const payload = `${owner}.${issuedAt36}`;
  if (!sig || !safeEqual(sig, sign(payload))) return null;
  const issuedAtMs = parseInt(issuedAt36, 36);
  if (!Number.isFinite(issuedAtMs)) return null;
  const ageMs = Date.now() - issuedAtMs;
  if (ageMs < 0 || ageMs > sessionMaxAgeSeconds() * 1000) return null;
  return owner;
}

export function getOwnerFromCookies(cookieStore: ReadonlyRequestCookies): OwnerId | null {
  return parseOwnerSessionToken(cookieStore.get(OWNER_SESSION_COOKIE)?.value);
}

export function getOwnerFromRequest(request: NextRequest): OwnerId | null {
  return parseOwnerSessionToken(request.cookies.get(OWNER_SESSION_COOKIE)?.value);
}

export function setOwnerSessionCookie(response: NextResponse, owner: OwnerId): void {
  response.cookies.set(OWNER_SESSION_COOKIE, createOwnerSessionToken(owner), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: sessionMaxAgeSeconds(),
  });
}

export function clearOwnerSessionCookie(response: NextResponse): void {
  response.cookies.set(OWNER_SESSION_COOKIE, "", {
    httpOnly: true,
    path: "/",
    maxAge: 0,
  });
}

export function unauthorizedOwnerResponse(): NextResponse {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

export const AUTH_BLOCKER_MESSAGE =
  "Real owner sign-in is not connected yet. Passwordless single-use links (email/SMS) are required before production or iPhone install. Local preview only works with OWNER_OS_USE_DEMO=1 outside production.";
