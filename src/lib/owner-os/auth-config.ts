import { createHash, randomBytes } from "node:crypto";
import type { OwnerId } from "@/lib/owner-os/types";

export function isOwnerOsDemoMode(): boolean {
  return (process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test")
    && !process.env.VERCEL && !process.env.VERCEL_ENV
    && ["1", "true"].includes(process.env.OWNER_OS_USE_DEMO ?? "")
    && !["1", "true"].includes(process.env.OWNER_OS_MAGIC_LINK_ENABLED ?? "");
}

export function emailKey(value: string): string {
  return value.trim().toLowerCase();
}

export function hash(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

export function validToken(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);
}

export function authConfig() {
  if (!["1", "true"].includes(process.env.OWNER_OS_MAGIC_LINK_ENABLED ?? "")) return null;
  const cesar = emailKey(process.env.OWNER_OS_CESAR_EMAIL ?? "");
  const alexis = emailKey(process.env.OWNER_OS_ALEXIS_EMAIL ?? "");
  const from = process.env.OWNER_OS_EMAIL_FROM?.trim();
  const key = process.env.OWNER_OS_RESEND_API_KEY?.trim();
  const db = process.env.OWNER_OS_DATABASE_URL?.trim();
  const validEmail = (v: string) => v.length <= 254 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v);
  if (!validEmail(cesar) || !validEmail(alexis) || cesar === alexis || !from || !key || !db) return null;
  try {
    const url = new URL(process.env.OWNER_OS_BASE_URL ?? "");
    const pg = new URL(db);
    if (!["postgres:", "postgresql:"].includes(pg.protocol)) return null;
    if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
    return { origin: url.origin, emails: { cesar, alexis } satisfies Record<OwnerId, string>, from, key };
  } catch {
    return null;
  }
}
