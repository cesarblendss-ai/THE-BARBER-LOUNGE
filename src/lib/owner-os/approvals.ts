import { newId, readOwnerStore, writeOwnerStore } from "@/lib/owner-os/store";
import type { OwnerId, ProposedAction, OwnerTask } from "@/lib/owner-os/types";

function assertPayloadVersion(proposal: ProposedAction, expected: number) {
  if (proposal.payloadVersion !== expected) {
    throw new Error("Stale proposal payload — re-open and review again.");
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
}): Promise<{ proposal: ProposedAction; executedRecordId?: string }> {
  const store = await readOwnerStore();
  const proposal = store.proposals.find((p) => p.id === input.proposalId);
  if (!proposal) throw new Error("Proposal not found");
  if (proposal.cesarPrivate && input.owner !== "cesar") throw new Error("Unauthorized");
  if (proposal.state !== "proposed") throw new Error(`Proposal is ${proposal.state}`);
  if (new Date(proposal.expiresAt).getTime() < Date.now()) {
    proposal.state = "expired";
    await writeOwnerStore(store);
    throw new Error("Proposal expired");
  }
  assertPayloadVersion(proposal, input.expectedVersion);

  // Approvals are always a human owner session — never an automated self-approve.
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
  // Re-validate authorization at execution time
  if (proposal.cesarPrivate && owner !== "cesar") throw new Error("Unauthorized at execution");

  if (proposal.kind === "create_task") {
    const title = String(proposal.payload.title ?? "").trim();
    const assignee = proposal.payload.assignee as OwnerId | "shared";
    if (!title) throw new Error("Invalid task title");
    if (assignee !== "cesar" && assignee !== "alexis" && assignee !== "shared") {
      throw new Error("Invalid assignee");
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
    if (!store.roster.some((b) => b.id === barberId)) throw new Error("Unknown barber");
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

  throw new Error(`Execution for ${proposal.kind} not implemented in this sprint`);
}
