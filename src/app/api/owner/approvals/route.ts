import { NextRequest, NextResponse } from "next/server";

import { decideProposal, listProposalsForOwner } from "@/lib/owner-os/approvals";
import { getOwnerFromRequest, unauthorizedOwnerResponse } from "@/lib/owner-os/auth";
import { assertSameOrigin } from "@/lib/owner-os/csrf";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const owner = await getOwnerFromRequest(request);
  if (!owner) return unauthorizedOwnerResponse();
  const proposals = await listProposalsForOwner(owner);
  return NextResponse.json({ owner, proposals });
}

export async function POST(request: NextRequest) {
  const owner = await getOwnerFromRequest(request);
  if (!owner) return unauthorizedOwnerResponse();
  const csrf = assertSameOrigin(request);
  if (csrf) return NextResponse.json({ error: csrf }, { status: 403 });

  let body: {
    proposalId?: string;
    decision?: "approved" | "rejected";
    expectedVersion?: number;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!body.proposalId || !body.decision || body.expectedVersion == null) {
    return NextResponse.json(
      { error: "proposalId, decision, expectedVersion required" },
      { status: 400 },
    );
  }

  try {
    const result = await decideProposal({
      proposalId: body.proposalId,
      owner,
      decision: body.decision,
      expectedVersion: body.expectedVersion,
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Decision failed" },
      { status: 400 },
    );
  }
}
