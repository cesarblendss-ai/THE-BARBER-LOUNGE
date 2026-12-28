import { NextRequest, NextResponse } from "next/server";

import { getOwnerFromRequest, unauthorizedOwnerResponse } from "@/lib/owner-os/auth";
import { assertSameOrigin } from "@/lib/owner-os/csrf";
import { confirmImport, previewImport } from "@/lib/owner-os/store";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const owner = await getOwnerFromRequest(request);
  if (!owner) return unauthorizedOwnerResponse();
  const csrf = assertSameOrigin(request);
  if (csrf) return NextResponse.json({ error: csrf }, { status: 403 });

  let body: {
    action?: "preview" | "confirm";
    csv?: string;
    filename?: string;
    batchId?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (body.action === "preview") {
    if (!body.csv?.trim()) {
      return NextResponse.json({ error: "csv required" }, { status: 400 });
    }
    const result = await previewImport(body.csv, owner, body.filename ?? "upload.csv");
    return NextResponse.json(result);
  }

  if (body.action === "confirm") {
    if (!body.batchId) {
      return NextResponse.json({ error: "batchId required" }, { status: 400 });
    }
    try {
      const batch = await confirmImport(body.batchId, owner);
      if (!batch) return NextResponse.json({ error: "Batch not found" }, { status: 404 });
      return NextResponse.json({ batch });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Confirm failed" },
        { status: 400 },
      );
    }
  }

  return NextResponse.json({ error: "action must be preview or confirm" }, { status: 400 });
}
