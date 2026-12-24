import { createHash } from "crypto";

import { OwnerOsError } from "@/lib/owner-os/errors";
import { newId, readOwnerStore, writeOwnerStore } from "@/lib/owner-os/store";
import type { OwnerId, ProposedAction, OwnerTask } from "@/lib/owner-os/types";

export function canonicalPayloadHash(payload: Record<string, unknown>): string {
  return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

function assertPayloadVersion(proposal: ProposedAction, expected: number) {
  if (proposal.payloadVersion !== expected) {
    throw new OwnerOsError("conflict", "Stale proposal payload — re-open and review again.");
  }
}

function assertPayloadHash(proposal: ProposedAction) {
  if (!proposal.payloadHash) return;
  const live = canonicalPayloadHash(proposal.payload);
  if (live !== proposal.payloadHash) {
    throw new OwnerOsError(
      "conflict",
      "Proposal payload hash mismatch — proposal invalidated",
    );
  }
}

export async function listProposalsForOwner(owner: OwnerId): Promise<ProposedAction[]> {
  const store = await readOwnerStore();
  return store.proposals.filter((p) => {
    if (p.cesarPrivate && owner !== "cesar") return false;
    return true;
  });
}

export async function decideProposal(input: {
  proposalId: string;
  owner: OwnerId;
  decision: "approved" | "rejected";
  expectedVersion: number;
}): Promise<{ proposal: ProposedAction; executedRecordId?: string; replayed?: boolean }> {
  const store = await readOwnerStore();
  const proposal = store.proposals.find((p) => p.id === input.proposalId);
  if (!proposal) throw new OwnerOsError("not_found", "Proposal not found");
  if (proposal.cesarPrivate && input.owner !== "cesar") {
    throw new OwnerOsError("forbidden", "Unauthorized");
  }

  // Idempotent replay of already-executed approval
  if (proposal.state === "executed" && proposal.executionReceiptId) {
    return {
      proposal,
      executedRecordId: proposal.executionReceiptId,
      replayed: true,
    };
  }

  if (proposal.state !== "proposed") {
    throw new OwnerOsError("conflict", `Proposal is ${proposal.state}`);
  }
  if (new Date(proposal.expiresAt).getTime() < Date.now()) {
    proposal.state = "expired";
    await writeOwnerStore(store);
    throw new OwnerOsError("expired", "Proposal expired");
  }
  assertPayloadVersion(proposal, input.expectedVersion);
  assertPayloadHash(proposal);

  // Never allow system/agent self-approve
  if (input.owner !== "cesar" && input.owner !== "alexis") {
    throw new OwnerOsError("forbidden", "Only human owners may approve");
  }
  if (proposal.proposedBy === "system" && false) {
    // system proposals are OK for humans to approve
  }

  proposal.decidedBy = input.owner;
  proposal.decidedAt = new Date().toISOString();

  if (input.decision === "rejected") {
    proposal.state = "rejected";
    await writeOwnerStore(store);
    return { proposal };
  }

  proposal.state = "approved";
  try {
    const executedId = await executeApprovedProposal(store, proposal, input.owner);
    proposal.state = "executed";
    proposal.executedAt = new Date().toISOString();
    proposal.executionResult = executedId ? `Created ${executedId}` : "Executed";
    proposal.executionReceiptId = executedId ?? proposal.id;
    await writeOwnerStore(store);
    return { proposal, executedRecordId: executedId };
  } catch (err) {
    proposal.state = "failed";
    proposal.executionResult = err instanceof Error ? err.message : "Execution failed";
    await writeOwnerStore(store);
    throw err;
  }
}

async function executeApprovedProposal(
  store: Awaited<ReturnType<typeof readOwnerStore>>,
  proposal: ProposedAction,
  owner: OwnerId,
): Promise<string | undefined> {
  if (proposal.cesarPrivate && owner !== "cesar") {
    throw new OwnerOsError("forbidden", "Unauthorized at execution");
  }
  assertPayloadHash(proposal);

  if (proposal.kind === "create_task") {
    const title = String(proposal.payload.title ?? "").trim();
    const assignee = proposal.payload.assignee as OwnerId | "shared";
    if (!title) throw new OwnerOsError("validation", "Invalid task title");
    if (assignee !== "cesar" && assignee !== "alexis" && assignee !== "shared") {
      throw new OwnerOsError("validation", "Invalid assignee");
    }
    const task: OwnerTask = {
      id: newId("tsk"),
      title,
      description: proposal.payload.outcome ? String(proposal.payload.outcome) : undefined,
      assignee,
      createdBy: owner,
      category: (proposal.payload.category as OwnerTask["category"]) ?? "shared",
      status: "open",
      dueAt: (proposal.payload.dueAt as string | null) ?? null,
      recurrence: "once",
      evidenceRequired:
        (proposal.payload.evidenceRequired as string | null | undefined) ?? "Completion notes",
      evidenceNotes: null,
      history: [
        {
          id: newId("tev"),
          at: new Date().toISOString(),
          by: owner,
          type: "created",
          note: `Approved from proposal ${proposal.id}`,
          fromStatus: null,
          toStatus: "open",
        },
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.tasks.unshift(task);
    return task.id;
  }

  if (proposal.kind === "coaching_plan") {
    const barberId = String(proposal.payload.barberId ?? "");
    if (!store.roster.some((b) => b.id === barberId)) {
      throw new OwnerOsError("validation", "Unknown barber");
    }
    const note = {
      id: newId("coach"),
      barberId,
      ownerId: owner,
      weekStart: String(proposal.payload.weekStart ?? new Date().toISOString().slice(0, 10)),
      goal: (proposal.payload.goal as string) ?? null,
      ownerSupport: (proposal.payload.ownerSupport as string) ?? null,
      nextReviewAt: (proposal.payload.nextReviewAt as string | null) ?? null,
      note: String(proposal.payload.note ?? "Approved coaching plan"),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.coachingNotes.unshift(note);
    return note.id;
  }

  throw new OwnerOsError("validation", `Unsupported proposal kind: ${proposal.kind}`);
}
