import { NextRequest, NextResponse } from "next/server";

import { getOwnerFromRequest, unauthorizedOwnerResponse } from "@/lib/owner-os/auth";
import { assertSameOrigin } from "@/lib/owner-os/csrf";
import { isOwnerOsError } from "@/lib/owner-os/errors";
import {
  decideKnowledgeFact,
  extractCandidatesFromNote,
  previewImportKnowledgeSeed,
  visibleKnowledge,
} from "@/lib/owner-os/knowledge";
import { approveRetentionHorizon } from "@/lib/owner-os/metric-policy";
import { readOwnerStore, writeOwnerStore } from "@/lib/owner-os/store";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const owner = await getOwnerFromRequest(request);
  if (!owner) return unauthorizedOwnerResponse();
  const store = await readOwnerStore();
  return NextResponse.json({
    owner,
    isDemo: store.isDemo,
    facts: visibleKnowledge(owner, store.knowledge),
    decisions: store.decisions.filter((d) => !(d.cesarPrivate && owner !== "cesar")),
    competitors: store.competitorEvidence,
    metricPolicy: store.metricPolicy,
    workerHeartbeatAt: store.workerHeartbeatAt ?? null,
  });
}

export async function POST(request: NextRequest) {
  const owner = await getOwnerFromRequest(request);
  if (!owner) return unauthorizedOwnerResponse();
  const csrf = assertSameOrigin(request);
  if (csrf) return NextResponse.json({ error: csrf }, { status: 403 });

  let body: {
    action?: string;
    factId?: string;
    decision?: "accepted" | "rejected" | "corrected";
    correctedValue?: unknown;
    note?: string;
    text?: string;
    retentionHorizonDays?: number;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  try {
    if (body.action === "import_seed") {
      const result = await previewImportKnowledgeSeed(owner);
      return NextResponse.json(result);
    }
    if (body.action === "decide_fact") {
      if (!body.factId || !body.decision) {
        return NextResponse.json({ error: "factId and decision required" }, { status: 400 });
      }
      const fact = await decideKnowledgeFact({
        factId: body.factId,
        owner,
        decision: body.decision,
        correctedValue: body.correctedValue,
        note: body.note,
      });
      return NextResponse.json({ fact });
    }
    if (body.action === "extract_note") {
      const result = await extractCandidatesFromNote(owner, body.text ?? "");
      return NextResponse.json(result);
    }
    if (body.action === "approve_retention_horizon") {
      const days = body.retentionHorizonDays;
      if (days == null) {
        return NextResponse.json({ error: "retentionHorizonDays required" }, { status: 400 });
      }
      const store = await readOwnerStore();
      store.metricPolicy = approveRetentionHorizon(store.metricPolicy, days, owner);
      await writeOwnerStore(store);
      return NextResponse.json({ metricPolicy: store.metricPolicy });
    }
    return NextResponse.json(
      {
        error:
          "Supported actions: import_seed | decide_fact | extract_note | approve_retention_horizon",
      },
      { status: 400 },
    );
  } catch (err) {
    if (isOwnerOsError(err)) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.httpStatus });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Knowledge action failed" },
      { status: 400 },
    );
  }
}
