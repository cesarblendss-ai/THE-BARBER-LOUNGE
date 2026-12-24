import { NextRequest, NextResponse } from "next/server";

import { getOwnerFromRequest, unauthorizedOwnerResponse } from "@/lib/owner-os/auth";
import { assertSameOrigin } from "@/lib/owner-os/csrf";
import { newId, readOwnerStore, writeOwnerStore } from "@/lib/owner-os/store";
import type { ContentStage, RecruitStage, RecruitWorkSetting } from "@/lib/owner-os/types";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const owner = getOwnerFromRequest(request);
  if (!owner) return unauthorizedOwnerResponse();
  const store = await readOwnerStore();
  return NextResponse.json({
    owner,
    isDemo: store.isDemo,
    content: store.content,
    recruits: store.recruits,
    roster: store.roster
      .filter((b) => b.active)
      .map((b) => ({ id: b.id, shortName: b.shortName, displayName: b.displayName })),
  });
}

export async function PATCH(request: NextRequest) {
  const owner = getOwnerFromRequest(request);
  if (!owner) return unauthorizedOwnerResponse();
  const csrf = assertSameOrigin(request);
  if (csrf) return NextResponse.json({ error: csrf }, { status: 403 });

  let body: {
    kind?: "content" | "recruit";
    id?: string;
    stage?: string;
    replied?: boolean;
    note?: string;
    views?: number | null;
    comments?: number | null;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const store = await readOwnerStore();
  const note = body.note?.trim() || "Updated";
  const at = new Date().toISOString();

  if (body.kind === "content") {
    const item = store.content.find((c) => c.id === body.id);
    if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (body.stage) item.stage = body.stage as ContentStage;
    if (body.views !== undefined) item.views = body.views;
    if (body.comments !== undefined) item.comments = body.comments;
    item.updatedAt = at;
    item.history.push({ at, by: owner, note });
    await writeOwnerStore(store);
    return NextResponse.json({ item });
  }

  if (body.kind === "recruit") {
    const lead = store.recruits.find((r) => r.id === body.id);
    if (!lead) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (body.stage) lead.stage = body.stage as RecruitStage;
    if (typeof body.replied === "boolean") lead.replied = body.replied;
    lead.updatedAt = at;
    lead.outreachLog.push({
      at,
      by: owner,
      note: `${note} (log only — never auto-send)`,
    });
    await writeOwnerStore(store);
    return NextResponse.json({ lead });
  }

  return NextResponse.json({ error: "kind required" }, { status: 400 });
}

export async function POST(request: NextRequest) {
  const owner = getOwnerFromRequest(request);
  if (!owner) return unauthorizedOwnerResponse();
  const csrf = assertSameOrigin(request);
  if (csrf) return NextResponse.json({ error: csrf }, { status: 403 });

  let body: {
    kind?: "content" | "recruit";
    title?: string;
    name?: string;
    notes?: string;
    barberId?: string | null;
    priceBand?: string | null;
    workSetting?: RecruitWorkSetting | null;
    publicHandle?: string | null;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const store = await readOwnerStore();
  const now = new Date().toISOString();

  if (body.kind === "content" && body.title?.trim()) {
    const item = {
      id: newId("cnt"),
      title: body.title.trim(),
      stage: "idea" as const,
      source: "instagram" as const,
      owner,
      barberId: body.barberId?.trim() || null,
      notes: body.notes ?? null,
      nextFollowUpAt: null,
      inquiryCount: null,
      bookingCount: null,
      views: null,
      comments: null,
      createdAt: now,
      updatedAt: now,
      history: [{ at: now, by: owner, note: "Created" }],
    };
    store.content.unshift(item);
    await writeOwnerStore(store);
    return NextResponse.json({ item });
  }

  if (body.kind === "recruit" && body.name?.trim()) {
    const lead = {
      id: newId("rec"),
      name: body.name.trim(),
      stage: "lead" as const,
      owner,
      notes: body.notes ?? null,
      priceBand: body.priceBand ?? null,
      workSetting: body.workSetting ?? "unknown",
      publicHandle: body.publicHandle?.trim() || null,
      replied: false,
      nextFollowUpAt: null,
      createdAt: now,
      updatedAt: now,
      outreachLog: [] as Array<{ at: string; by: typeof owner; note: string }>,
    };
    store.recruits.unshift(lead);
    await writeOwnerStore(store);
    return NextResponse.json({ lead });
  }

  return NextResponse.json({ error: "Invalid create payload" }, { status: 400 });
}
