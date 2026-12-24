import { createHmac, timingSafeEqual } from "crypto";
import type { ReadonlyRequestCookies } from "next/dist/server/web/spec-extension/adapters/request-cookies";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import type { OwnerId } from "@/lib/owner-os/types";

export const OWNER_SESSION_COOKIE = "tbl_owner_session";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 14;

function ownerKeyEnv(owner: OwnerId): string | null {
  if (owner === "cesar") return process.env.OWNER_CESAR_KEY?.trim() || null;
  return process.env.OWNER_ALEXIS_KEY?.trim() || null;
}

export function ownerKeysConfigured(): { cesar: boolean; alexis: boolean } {
  return {
    cesar: Boolean(ownerKeyEnv("cesar")),
    alexis: Boolean(ownerKeyEnv("alexis")),
  };
}

function signingSecret(): string {
  return (
    process.env.OWNER_OS_SIGNING_SECRET?.trim() ||
    process.env.OWNER_CESAR_KEY?.trim() ||
    process.env.OWNER_ALEXIS_KEY?.trim() ||
    "tbl-owner-os-dev-only-not-for-prod"
  );
}

function sign(payload: string): string {
  return createHmac("sha256", signingSecret()).update(payload).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

export function verifyOwnerPassword(owner: OwnerId, password: string): boolean {
  const required = ownerKeyEnv(owner);
  if (!required) return false;
  return safeEqual(password.trim(), required);
}

export function createOwnerSessionToken(owner: OwnerId): string {
  const issuedAt = Date.now().toString(36);
  const payload = `${owner}.${issuedAt}`;
  return `${payload}.${sign(payload)}`;
}

export function parseOwnerSessionToken(token: string | null | undefined): OwnerId | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [owner, issuedAt, sig] = parts;
  if (owner !== "cesar" && owner !== "alexis") return null;
  const payload = `${owner}.${issuedAt}`;
  if (!safeEqual(sig, sign(payload))) return null;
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
    maxAge: COOKIE_MAX_AGE,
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

export function requireOwner(request: NextRequest): OwnerId | null {
  return getOwnerFromRequest(request);
}
