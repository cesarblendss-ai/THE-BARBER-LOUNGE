import { createHash } from "crypto";

import { canonicalPayloadHash } from "@/lib/owner-os/approvals";
import { draftOwnerBrief } from "@/lib/owner-os/brief";
import { approvedKnowledgeForAssistant } from "@/lib/owner-os/knowledge";
import { aggregateMetrics, formatPct } from "@/lib/owner-os/metrics";
import { ensureRecruitDraft, newId, readOwnerStore, visibleTasksForOwner, writeOwnerStore } from "@/lib/owner-os/store";
import { isOverdue, tasksForHome } from "@/lib/owner-os/today";
import type {
  OwnerId,
  OwnerOsStore,
  ProposedAction,
  OwnerTask,
} from "@/lib/owner-os/types";

export type ToolResult = {
  ok: boolean;
  tool: string;
  detail: string;
  data?: unknown;
  proposalId?: string;
  citations?: Array<{ label: string; id: string }>;
};

function weekBounds(d = new Date()) {
  const start = new Date(d);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - start.getDay());
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  const ymd = (x: Date) => x.toISOString().slice(0, 10);
  return { start: ymd(start), end: ymd(end) };
}

function filterPrivateTasks(tasks: OwnerTask[], owner: OwnerId) {
  return tasks.filter((t) => !(t.cesarPrivate && owner !== "cesar"));
}

function filterPlaybook(store: OwnerOsStore, owner: OwnerId) {
  return store.playbook.filter((p) => p.visibility === "shared" || owner === "cesar");
}

export async function getTodayTasks(owner: OwnerId): Promise<ToolResult> {
  const store = await readOwnerStore();
  const home = tasksForHome(visibleTasksForOwner(store, owner), owner);
  const top = [...home.overdue, ...home.today].slice(0, 8).map((t) => ({
    id: t.id,
    title: t.title,
    status: t.status,
    dueAt: t.dueAt,
    assignee: t.assignee,
    overdue: isOverdue(t),
  }));
  return {
    ok: true,
    tool: "get_today_tasks",
    detail: `${top.length} prioritized items`,
    data: { date: new Date().toISOString().slice(0, 10), items: top, isDemo: store.isDemo },
    citations: top.map((t) => ({ label: t.title, id: t.id })),
  };
}

export async function getOverdueTasks(owner: OwnerId): Promise<ToolResult> {
  const store = await readOwnerStore();
  const overdue = tasksForHome(visibleTasksForOwner(store, owner), owner).overdue.map((t) => ({
    id: t.id,
    title: t.title,
    dueAt: t.dueAt,
    assignee: t.assignee,
  }));
  return {
    ok: true,
    tool: "get_overdue_tasks",
    detail: `${overdue.length} overdue`,
    data: { overdue },
    citations: overdue.map((t) => ({ label: t.title, id: t.id })),
  };
}

export async function getPerformance(
  owner: OwnerId,
  barberId: string | null,
): Promise<ToolResult> {
  const store = await readOwnerStore();
  const { start, end } = weekBounds();
  const rows = store.metrics.filter((m) => {
    if (m.date < start || m.date > end) return false;
    if (barberId && m.barberId !== barberId) return false;
    return true;
  });
  const latestImport = store.importBatches.find((b) => b.confirmed)?.uploadedAt ?? null;
  const agg = aggregateMetrics(rows, store.metricPolicy);
  return {
    ok: true,
    tool: "get_performance",
    detail: `Week ${start}–${end}; latest import ${latestImport ?? "none"}`,
    data: {
      period: { start, end },
      barberId,
      eligibleCompletedVisits: agg.eligibleCompletedVisits,
      offer: { ...agg.offer, label: formatPct(agg.offer) },
      rebook: { ...agg.rebook, label: formatPct(agg.rebook) },
      retention: { ...agg.retention, label: formatPct(agg.retention) },
      metricDefinitionVersion: store.metricPolicy?.metricDefinitionVersion ?? null,
      retentionHorizonDays: store.metricPolicy?.retentionHorizonDays ?? null,
      latestImport,
      isDemo: store.isDemo,
      note: "Unknown metrics are null, not zero. Retention blocked until horizon approved. Immature cohorts are not ranked as poor retention.",
    },
    citations: rows.slice(0, 5).map((r) => ({ label: `${r.date}/${r.barberId}`, id: r.id })),
  };
}

export async function getKnowledge(owner: OwnerId, query?: string): Promise<ToolResult> {
  const store = await readOwnerStore();
  const approved = approvedKnowledgeForAssistant(owner, store.knowledge, store.isDemo);
  const q = (query ?? "").toLowerCase().trim();
  const hits = q
    ? approved.filter(
        (f) =>
          f.label.toLowerCase().includes(q) ||
          f.stableKey.toLowerCase().includes(q) ||
          String(f.value).toLowerCase().includes(q),
      )
    : approved.slice(0, 12);
  return {
    ok: true,
    tool: "get_knowledge",
    detail: `${hits.length} approved fact(s)${store.isDemo ? " · DEMO namespace" : ""}`,
    data: {
      facts: hits.map((f) => ({
        id: f.id,
        stableKey: f.stableKey,
        label: f.label,
        value: f.value,
        sourceKind: f.sourceKind,
        verificationState: f.verificationState,
      })),
    },
    citations: hits.map((f) => ({ label: f.label, id: f.id })),
  };
}

export async function getCompetitorEvidence(owner: OwnerId): Promise<ToolResult> {
  void owner;
  const store = await readOwnerStore();
  // Public competitor scope only — never attach private shop notes here.
  const rows = store.competitorEvidence.map((c) => ({
    id: c.id,
    area: c.area,
    comparableService: c.comparableService,
    advertisedPriceBandUsd: c.advertisedPriceBandUsd ?? null,
    sourceUrl: c.sourceUrl,
    accessedAt: c.accessedAt,
    verificationState: c.verificationState,
  }));
  return {
    ok: true,
    tool: "get_competitor_evidence",
    detail: `${rows.length} public competitor snapshot(s) — no private shop fields`,
    data: { competitors: rows },
    citations: rows.map((r) => ({ label: r.area, id: r.id })),
  };
}

export async function draftOwnerBriefTool(owner: OwnerId): Promise<ToolResult> {
  const brief = await draftOwnerBrief(owner);
  return {
    ok: true,
    tool: "draft_owner_brief",
    detail: `${brief.priorities.length} priorities · queue ${brief.queueCount}`,
    data: brief,
    citations: brief.citations,
  };
}

export async function getLatestImport(owner: OwnerId): Promise<ToolResult> {
  void owner;
  const store = await readOwnerStore();
  const batch = store.importBatches[0] ?? null;
  return {
    ok: true,
    tool: "get_latest_import",
    detail: batch ? `Batch ${batch.id}` : "No imports yet",
    data: batch
      ? {
          id: batch.id,
          filename: batch.filename,
          uploadedAt: batch.uploadedAt,
          acceptedCount: batch.acceptedCount,
          duplicateCount: batch.duplicateCount,
          errorCount: batch.errorCount,
          confirmed: batch.confirmed,
          isDemo: batch.isDemo,
        }
      : null,
    citations: batch ? [{ label: batch.filename, id: batch.id }] : [],
  };
}

export async function getPipeline(
  owner: OwnerId,
  kind: "content" | "recruit",
  stage: string | null,
): Promise<ToolResult> {
  void owner;
  const store = await readOwnerStore();
  if (kind === "content") {
    const items = store.content
      .filter((c) => !stage || c.stage === stage)
      .map((c) => ({
        id: c.id,
        title: c.title,
        stage: c.stage,
        owner: c.owner,
        nextFollowUpAt: c.nextFollowUpAt ?? null,
      }));
    return {
      ok: true,
      tool: "get_pipeline",
      detail: `${items.length} content items`,
      data: { kind, items },
      citations: items.slice(0, 5).map((i) => ({ label: i.title, id: i.id })),
    };
  }
  const items = store.recruits
    .filter((r) => !stage || r.stage === stage)
    .map((r) => ({
      id: r.id,
      name: r.name,
      stage: r.stage,
      owner: r.owner,
      nextFollowUpAt: r.nextFollowUpAt ?? null,
    }));
  return {
    ok: true,
    tool: "get_pipeline",
    detail: `${items.length} recruit leads`,
    data: { kind, items },
    citations: items.slice(0, 5).map((i) => ({ label: i.name, id: i.id })),
  };
}

export async function getChecklistTemplates(): Promise<ToolResult> {
  const { CHECKLIST_TEMPLATES } = await import("@/lib/owner-os/seed");
  return {
    ok: true,
    tool: "get_checklist_templates",
    detail: "Checklist templates",
    data: CHECKLIST_TEMPLATES,
  };
}

export async function getAgentRuns(owner: OwnerId): Promise<ToolResult> {
  const store = await readOwnerStore();
  const runs = store.agentRuns
    .filter((r) => r.ownerScope === "shared" || r.ownerScope === owner)
    .slice(0, 10);
  return {
    ok: true,
    tool: "get_agent_runs",
    detail: `${runs.length} recent runs`,
    data: { runs },
    citations: runs.map((r) => ({ label: `${r.agent}/${r.state}`, id: r.id })),
  };
}

export async function searchApprovedPlaybook(owner: OwnerId, query: string): Promise<ToolResult> {
  const store = await readOwnerStore();
  const q = query.trim().toLowerCase();
  const hits = filterPlaybook(store, owner).filter(
    (p) =>
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.body.toLowerCase().includes(q) ||
      p.tags.some((t) => t.includes(q)),
  );
  return {
    ok: true,
    tool: "search_approved_playbook",
    detail: `${hits.length} playbook hits`,
    data: { hits },
    citations: hits.map((h) => ({ label: h.title, id: h.id })),
  };
}

function idempotency(parts: string[]): string {
  return createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 20);
}

export async function proposeTask(
  owner: OwnerId,
  input: {
    title: string;
    assignedOwner: OwnerId | "shared";
    dueAt: string | null;
    outcome?: string;
    evidenceRequired?: string;
    threadId?: string;
    runId?: string;
  },
): Promise<ToolResult> {
  const store = await readOwnerStore();
  const key = idempotency([
    "create_task",
    input.title,
    input.assignedOwner,
    input.dueAt ?? "",
    owner,
  ]);
  const existing = store.proposals.find(
    (p) => p.idempotencyKey === key && (p.state === "proposed" || p.state === "executed"),
  );
  if (existing) {
    return {
      ok: true,
      tool: "propose_task",
      detail:
        existing.state === "executed"
          ? "Existing proposal already executed (idempotent)"
          : "Existing proposal (idempotent) — awaiting owner approval",
      proposalId: existing.id,
      data: existing,
    };
  }

  const payload = {
    title: input.title,
    assignee: input.assignedOwner,
    dueAt: input.dueAt,
    outcome: input.outcome ?? null,
    evidenceRequired: input.evidenceRequired ?? "Completion notes",
    category: input.assignedOwner === "alexis" ? "operations" : "growth",
    createdBy: owner,
  };
  const proposal: ProposedAction = {
    id: newId("prop"),
    kind: "create_task",
    title: `Create task: ${input.title}`,
    summary: `${input.assignedOwner} · due ${input.dueAt ?? "unspecified"} · evidence: ${input.evidenceRequired ?? "notes"}`,
    payload,
    payloadVersion: 1,
    payloadHash: canonicalPayloadHash(payload),
    proposedBy: owner,
    proposedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString(),
    state: "proposed",
    idempotencyKey: key,
    sourceThreadId: input.threadId ?? null,
    sourceRunId: input.runId ?? null,
  };
  store.proposals.unshift(proposal);
  store.notifications.unshift({
    id: newId("ntf"),
    kind: "approval",
    title: "Approval needed",
    body: proposal.title,
    ownerId: owner,
    href: "/owner/inbox",
    relatedId: proposal.id,
    createdAt: new Date().toISOString(),
  });
  await writeOwnerStore(store);
  return {
    ok: true,
    tool: "propose_task",
    detail: "Proposal created — awaiting owner approval (not executed)",
    proposalId: proposal.id,
    data: proposal,
    citations: [{ label: proposal.title, id: proposal.id }],
  };
}

export async function proposeCoachingPlan(
  owner: OwnerId,
  input: {
    barberId: string;
    goal: string;
    support: string;
    reviewDate: string | null;
    sourcePeriod?: string;
    threadId?: string;
  },
): Promise<ToolResult> {
  const store = await readOwnerStore();
  const barber = store.roster.find((b) => b.id === input.barberId);
  if (!barber) {
    return { ok: false, tool: "propose_coaching_plan", detail: "Unknown barber_id" };
  }
  const proposal: ProposedAction = {
    id: newId("prop"),
    kind: "coaching_plan",
    title: `Coaching plan: ${barber.shortName}`,
    summary: `${input.goal} · support: ${input.support}`,
    payload: {
      barberId: input.barberId,
      weekStart: weekBounds().start,
      goal: input.goal,
      ownerSupport: input.support,
      nextReviewAt: input.reviewDate,
      note: `Draft coaching plan (${input.sourcePeriod ?? "current week"})`,
      ownerId: owner,
    },
    payloadVersion: 1,
    proposedBy: owner,
    proposedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 48).toISOString(),
    state: "proposed",
    idempotencyKey: idempotency(["coach", input.barberId, input.goal, owner]),
    sourceThreadId: input.threadId ?? null,
  };
  store.proposals.unshift(proposal);
  store.notifications.unshift({
    id: newId("ntf"),
    kind: "approval",
    title: "Coaching plan awaiting approval",
    body: proposal.summary,
    ownerId: owner,
    href: "/owner/inbox",
    relatedId: proposal.id,
    createdAt: new Date().toISOString(),
  });
  await writeOwnerStore(store);
  return {
    ok: true,
    tool: "propose_coaching_plan",
    detail: "Coaching proposal created — not saved until approved",
    proposalId: proposal.id,
    data: proposal,
  };
}

export const TOOL_DEFINITIONS = [
  {
    type: "function" as const,
    function: {
      name: "get_today_tasks",
      description: "List prioritized today and overdue tasks for the signed-in owner",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_overdue_tasks",
      description: "List overdue tasks",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_performance",
      description: "Verified aggregate performance for current week; null ≠ 0",
      parameters: {
        type: "object",
        properties: {
          barber_id: { type: ["string", "null"], description: "Roster id or null for shop-wide" },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_latest_import",
      description: "Latest metrics import batch status",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_pipeline",
      description: "Content or recruitment pipeline items",
      parameters: {
        type: "object",
        properties: {
          kind: { type: "string", enum: ["content", "recruit"] },
          stage: { type: ["string", "null"] },
        },
        required: ["kind"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "search_approved_playbook",
      description: "Search owner-approved operating playbook (no private rent notes)",
      parameters: {
        type: "object",
        properties: { query: { type: "string" } },
        required: ["query"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_knowledge",
      description: "Read owner-accepted knowledge facts only (proposed facts excluded)",
      parameters: {
        type: "object",
        properties: { query: { type: ["string", "null"] } },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_competitor_evidence",
      description: "Public competitor snapshots only — no private shop fields",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "draft_owner_brief",
      description: "Deterministic morning brief with top 3 priorities and data gaps",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "propose_task",
      description: "Draft an internal task proposal — does NOT create until owner approves",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string" },
          assigned_owner: { type: "string", enum: ["cesar", "alexis", "shared"] },
          due_at: { type: ["string", "null"] },
          outcome: { type: "string" },
          evidence_required: { type: "string" },
        },
        required: ["title", "assigned_owner"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "propose_coaching_plan",
      description: "Draft coaching plan proposal for a barber — requires approval",
      parameters: {
        type: "object",
        properties: {
          barber_id: { type: "string" },
          goal: { type: "string" },
          support: { type: "string" },
          review_date: { type: ["string", "null"] },
        },
        required: ["barber_id", "goal", "support"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "draft_recruitment_message",
      description:
        "Refresh a respectful outreach draft for a recruit lead — does NOT send messages",
      parameters: {
        type: "object",
        properties: { prospect_id: { type: "string" } },
        required: ["prospect_id"],
        additionalProperties: false,
      },
    },
  },
];

export async function executeTool(
  owner: OwnerId,
  name: string,
  args: Record<string, unknown>,
  ctx?: { threadId?: string; runId?: string },
): Promise<ToolResult> {
  switch (name) {
    case "get_today_tasks":
      return getTodayTasks(owner);
    case "get_overdue_tasks":
      return getOverdueTasks(owner);
    case "get_performance":
      return getPerformance(owner, (args.barber_id as string | null) ?? null);
    case "get_latest_import":
      return getLatestImport(owner);
    case "get_pipeline":
      return getPipeline(
        owner,
        args.kind === "recruit" ? "recruit" : "content",
        (args.stage as string | null) ?? null,
      );
    case "get_checklist_templates":
      return getChecklistTemplates();
    case "get_agent_runs":
      return getAgentRuns(owner);
    case "search_approved_playbook":
      return searchApprovedPlaybook(owner, String(args.query ?? ""));
    case "get_knowledge":
      return getKnowledge(owner, args.query ? String(args.query) : undefined);
    case "get_competitor_evidence":
      return getCompetitorEvidence(owner);
    case "draft_owner_brief":
      return draftOwnerBriefTool(owner);
    case "propose_task":
      return proposeTask(owner, {
        title: String(args.title ?? "").trim(),
        assignedOwner: args.assigned_owner as OwnerId | "shared",
        dueAt: (args.due_at as string | null) ?? null,
        outcome: args.outcome ? String(args.outcome) : undefined,
        evidenceRequired: args.evidence_required ? String(args.evidence_required) : undefined,
        threadId: ctx?.threadId,
        runId: ctx?.runId,
      });
    case "propose_coaching_plan":
      return proposeCoachingPlan(owner, {
        barberId: String(args.barber_id ?? ""),
        goal: String(args.goal ?? ""),
        support: String(args.support ?? ""),
        reviewDate: (args.review_date as string | null) ?? null,
        threadId: ctx?.threadId,
      });
    case "draft_recruitment_message": {
      const lead = await ensureRecruitDraft(String(args.prospect_id ?? ""), owner);
      if (!lead) {
        return { ok: false, tool: "draft_recruitment_message", detail: "Prospect not found" };
      }
      return {
        ok: true,
        tool: "draft_recruitment_message",
        detail: "Draft ready — not sent. Copy from Pipelines → Recruitment.",
        data: { id: lead.id, draftOutreach: lead.draftOutreach },
        citations: [{ label: lead.name, id: lead.id }],
      };
    }
    default:
      return { ok: false, tool: name, detail: `Unknown or forbidden tool: ${name}` };
  }
}

export { filterPrivateTasks };
