import { NextRequest, NextResponse } from "next/server";

import { getOwnerFromRequest, unauthorizedOwnerResponse } from "@/lib/owner-os/auth";
import { assertSameOrigin } from "@/lib/owner-os/csrf";
import { runDailyReviewNow } from "@/lib/owner-os/jobs";
import { readOwnerStore } from "@/lib/owner-os/store";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const owner = getOwnerFromRequest(request);
  if (!owner) return unauthorizedOwnerResponse();
  const store = await readOwnerStore();
  const runs = store.agentRuns
    .filter((r) => r.ownerScope === owner || r.ownerScope === "shared")
    .slice(0, 20);
  return NextResponse.json({
    owner,
    runs,
    schedulerNote:
      "Durable Vercel/cron scheduler is a documented blocker. Use Run now for local/manual reviews.",
  });
}

export async function POST(request: NextRequest) {
  const owner = getOwnerFromRequest(request);
  if (!owner) return unauthorizedOwnerResponse();
  const csrf = assertSameOrigin(request);
  if (csrf) return NextResponse.json({ error: csrf }, { status: 403 });

  let body: { job?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (body.job !== "daily_review") {
    return NextResponse.json({ error: "Supported job: daily_review" }, { status: 400 });
  }

  const run = await runDailyReviewNow(owner);
  return NextResponse.json({ run });
}
