import { NextRequest, NextResponse } from "next/server";

import { getOwnerFromRequest, unauthorizedOwnerResponse } from "@/lib/owner-os/auth";
import { assertSameOrigin } from "@/lib/owner-os/csrf";
import { listProposalsForOwner } from "@/lib/owner-os/approvals";
import { readOwnerStore, writeOwnerStore } from "@/lib/owner-os/store";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const owner = await getOwnerFromRequest(request);
  if (!owner) return unauthorizedOwnerResponse();
  const store = await readOwnerStore();
  const notifications = store.notifications.filter((n) => {
    if (n.cesarPrivate && owner !== "cesar") return false;
    if (n.ownerId !== "shared" && n.ownerId !== owner) return false;
    if (n.snoozedUntil && new Date(n.snoozedUntil).getTime() > Date.now()) return false;
    return true;
  });
  const proposals = (await listProposalsForOwner(owner)).filter((p) => p.state === "proposed");
  return NextResponse.json({
    owner,
    isDemo: store.isDemo,
    notifications,
    proposals,
  });
}

export async function PATCH(request: NextRequest) {
  const owner = await getOwnerFromRequest(request);
  if (!owner) return unauthorizedOwnerResponse();
  const csrf = assertSameOrigin(request);
  if (csrf) return NextResponse.json({ error: csrf }, { status: 403 });

  let body: { notificationId?: string; action?: "ack" | "snooze" };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const store = await readOwnerStore();
  const n = store.notifications.find((x) => x.id === body.notificationId);
  if (!n) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (n.cesarPrivate && owner !== "cesar") return unauthorizedOwnerResponse();
  if (n.ownerId !== "shared" && n.ownerId !== owner) return unauthorizedOwnerResponse();

  if (body.action === "ack") {
    n.readAt = new Date().toISOString();
  } else if (body.action === "snooze") {
    n.snoozedUntil = new Date(Date.now() + 1000 * 60 * 60 * 4).toISOString();
  } else {
    return NextResponse.json({ error: "action required" }, { status: 400 });
  }
  await writeOwnerStore(store);
  return NextResponse.json({ notification: n });
}
