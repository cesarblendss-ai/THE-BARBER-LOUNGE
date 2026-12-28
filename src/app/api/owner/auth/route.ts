import { NextRequest, NextResponse } from "next/server";
import { AUTH_BLOCKER_MESSAGE, clearOwnerSessionCookie, getOwnerFromRequest, isOwnerOsDemoMode,
  realOwnerAuthReady, setLiveSessionCookie, setOwnerSessionCookie } from "@/lib/owner-os/auth";
import { assertSameOrigin } from "@/lib/owner-os/csrf";
import { redeemMagicLink, requestMagicLink } from "@/lib/owner-os/magic-link";
import { ownerDb } from "@/lib/owner-os/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}

export async function GET(request: NextRequest) {
  const owner = await getOwnerFromRequest(request);
  let ready = realOwnerAuthReady();
  if (ready) {
    try {
      await ownerDb().$queryRaw`SELECT 1 FROM owner_os_workspace LIMIT 1`;
      await ownerDb().$queryRaw`SELECT 1 FROM owner_os_sessions LIMIT 1`;
      await ownerDb().$queryRaw`SELECT 1 FROM owner_os_magic_links LIMIT 1`;
      await ownerDb().$queryRaw`SELECT 1 FROM owner_os_auth_limits LIMIT 1`;
    } catch { ready = false; }
  }
  return json({ owner, demoMode: isOwnerOsDemoMode(), realAuthReady: ready,
    authBlocker: ready || isOwnerOsDemoMode() ? null : AUTH_BLOCKER_MESSAGE });
}

export async function POST(request: NextRequest) {
  const csrf = assertSameOrigin(request);
  if (csrf) return json({ error: csrf }, 403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return json({ error: "Invalid request" }, 415);
  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (raw.length > 2048) return json({ error: "Invalid request" }, 413);
    body = JSON.parse(raw);
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error();
  } catch { return json({ error: "Invalid request" }, 400); }
  if (isOwnerOsDemoMode()) {
    if (body.key != null || (body.owner !== "cesar" && body.owner !== "alexis")) return json({ error: "Invalid demo request" }, 400);
    const res = json({ ok: true, owner: body.owner, demoMode: true });
    setOwnerSessionCookie(res, body.owner);
    return res;
  }
  if (!realOwnerAuthReady()) return json({ error: AUTH_BLOCKER_MESSAGE }, 503);
  if (body.action === "request" && typeof body.email === "string" && body.email.length <= 254) {
    // Identical response for unknown, rate-limited, and delivery-failed addresses.
    try { await requestMagicLink(body.email); }
    catch { console.error("[owner-os] Magic link request unavailable"); }
    return json({ ok: true, message: "If your email is authorized, a sign-in link will arrive shortly." }, 202);
  }
  if (body.action === "redeem") {
    if (body.owner !== undefined || body.email !== undefined || body.key !== undefined) return json({ error: "Invalid request" }, 400);
    try {
      const session = await redeemMagicLink(body.token);
      if (!session) return json({ error: "Invalid or expired sign-in link. Request a new one." }, 401);
      const res = json({ ok: true, owner: session.owner });
      setLiveSessionCookie(res, session.token);
      return res;
    } catch {
      console.error("[owner-os] Link redemption unavailable");
      return json({ error: AUTH_BLOCKER_MESSAGE }, 503);
    }
  }
  return json({ error: "Invalid request" }, 400);
}

export async function DELETE(request: NextRequest) {
  const csrf = assertSameOrigin(request);
  if (csrf) return json({ error: csrf }, 403);
  const res = json({ ok: true });
  try { await clearOwnerSessionCookie(request, res); }
  catch { return json({ error: "Sign-out could not be completed. Please retry." }, 503); }
  return res;
}
