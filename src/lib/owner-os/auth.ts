import { createHmac, timingSafeEqual } from "crypto";
import type { ReadonlyRequestCookies } from "next/dist/server/web/spec-extension/adapters/request-cookies";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import type { OwnerId } from "@/lib/owner-os/types";

import { authConfig, isOwnerOsDemoMode } from "@/lib/owner-os/auth-config";
import { revokeSession, sessionMaxAgeSeconds, sessionOwner } from "@/lib/owner-os/magic-link";
export { isOwnerOsDemoMode, sessionMaxAgeSeconds };
export const OWNER_SESSION_COOKIE = "tbl_owner_session";
export const LIVE_SESSION_COOKIE = "__Host-tbl_owner_live_session";
export function realOwnerAuthReady(): boolean { return Boolean(authConfig()); }


function signingSecret(): string {
  return isOwnerOsDemoMode() ? (process.env.OWNER_OS_SIGNING_SECRET?.trim() || "tbl-owner-os-demo-signing") : "";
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
  if (!isOwnerOsDemoMode()) throw new Error("Demo authentication disabled");
  const issuedAtMs = Date.now();
  const payload = `${owner}.${issuedAtMs.toString(36)}`;
  return `${payload}.${sign(payload)}`;
}

export function parseOwnerSessionToken(token: string | null | undefined): OwnerId | null {
  if (!isOwnerOsDemoMode() || !token) return null;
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

export async function getOwnerFromCookies(cookieStore: ReadonlyRequestCookies): Promise<OwnerId | null> {
  if (isOwnerOsDemoMode()) return parseOwnerSessionToken(cookieStore.get(OWNER_SESSION_COOKIE)?.value);
  try {
    return await sessionOwner(cookieStore.get(LIVE_SESSION_COOKIE)?.value);
  } catch {
    console.error("[owner-os] Session lookup unavailable");
    return null;
  }
}

export async function getOwnerFromRequest(request: NextRequest): Promise<OwnerId | null> {
  if (isOwnerOsDemoMode()) return parseOwnerSessionToken(request.cookies.get(OWNER_SESSION_COOKIE)?.value);
  try {
    return await sessionOwner(request.cookies.get(LIVE_SESSION_COOKIE)?.value);
  } catch {
    console.error("[owner-os] Session lookup unavailable");
    return null;
  }
}

export function setOwnerSessionCookie(response: NextResponse, owner: OwnerId): void {
  response.cookies.set(OWNER_SESSION_COOKIE, createOwnerSessionToken(owner), {
    httpOnly: true, sameSite: "lax", secure: false, path: "/", maxAge: sessionMaxAgeSeconds(),
  });
}

export function setLiveSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set(LIVE_SESSION_COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: sessionMaxAgeSeconds(),
  });
  response.cookies.set(OWNER_SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
}

export async function clearOwnerSessionCookie(request: NextRequest, response: NextResponse): Promise<void> {
  if (!isOwnerOsDemoMode()) {
    await revokeSession(request.cookies.get(LIVE_SESSION_COOKIE)?.value);
  }
  response.cookies.set(LIVE_SESSION_COOKIE, "", { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: 0 });
  response.cookies.set(OWNER_SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
}

export function unauthorizedOwnerResponse(): NextResponse {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
}

export const AUTH_BLOCKER_MESSAGE = "Owner sign-in is temporarily unavailable. Please contact the workspace administrator.";
