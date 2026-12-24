import { NextRequest, NextResponse } from "next/server";

import { getOwnerFromRequest, unauthorizedOwnerResponse } from "@/lib/owner-os/auth";
import { confirmImport, previewImport, type ParsedMetricRow } from "@/lib/owner-os/store";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const owner = getOwnerFromRequest(request);
  if (!owner) return unauthorizedOwnerResponse();

  let body: {
    action?: "preview" | "confirm";
    csv?: string;
    filename?: string;
    batchId?: string;
    rows?: ParsedMetricRow[];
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
    if (!body.batchId || !Array.isArray(body.rows)) {
      return NextResponse.json({ error: "batchId and rows required" }, { status: 400 });
    }
    const batch = await confirmImport(body.batchId, body.rows, owner);
    if (!batch) return NextResponse.json({ error: "Batch not found" }, { status: 404 });
    return NextResponse.json({ batch });
  }

  return NextResponse.json({ error: "action must be preview or confirm" }, { status: 400 });
}
