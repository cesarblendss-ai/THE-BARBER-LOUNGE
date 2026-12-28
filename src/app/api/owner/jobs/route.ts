import { NextRequest, NextResponse } from "next/server";

import { getOwnerFromRequest, unauthorizedOwnerResponse } from "@/lib/owner-os/auth";
import { assertSameOrigin } from "@/lib/owner-os/csrf";
import {
  runDailyReviewNow,
  runOverdueScan,
  runWeeklyPerformance,
  tickDueSchedules,
} from "@/lib/owner-os/jobs";
import { readOwnerStore } from "@/lib/owner-os/store";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const owner = await getOwnerFromRequest(request);
  if (!owner) return unauthorizedOwnerResponse();
  const store = await readOwnerStore();
  const runs = store.agentRuns
    .filter((r) => r.ownerScope === owner || r.ownerScope === "shared")
    .slice(0, 40);
  return NextResponse.json({
    owner,
    runs,
    schedules: store.schedules ?? [],
    workerHeartbeatAt: store.workerHeartbeatAt ?? null,
    schedulerNote:
      "Local durable schedules persist in the owner store. Tick via Settings or `npm run owner-os:worker`. Production Vercel cron is a documented deploy blocker — not claimed live.",
  });
}

export async function POST(request: NextRequest) {
  const owner = await getOwnerFromRequest(request);
  if (!owner) return unauthorizedOwnerResponse();
  const csrf = assertSameOrigin(request);
  if (csrf) return NextResponse.json({ error: csrf }, { status: 403 });

  let body: { job?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const job = body.job;
  if (job === "daily_review") {
    const run = await runDailyReviewNow(owner);
    return NextResponse.json({ run });
  }
  if (job === "overdue_scan") {
    const run = await runOverdueScan(owner, { trigger: "manual" });
    return NextResponse.json({ run });
  }
  if (job === "weekly_performance") {
    const run = await runWeeklyPerformance(owner, { trigger: "manual" });
    return NextResponse.json({ run });
  }
  if (job === "tick_schedules") {
    const result = await tickDueSchedules(owner);
    return NextResponse.json(result);
  }

  return NextResponse.json(
    {
      error:
        "Supported jobs: daily_review | overdue_scan | weekly_performance | tick_schedules",
    },
    { status: 400 },
  );
}
