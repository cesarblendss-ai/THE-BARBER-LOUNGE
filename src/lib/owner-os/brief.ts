import { approvedKnowledgeForAssistant } from "@/lib/owner-os/knowledge";
import { retentionPolicyReady } from "@/lib/owner-os/metric-policy";
import { aggregateMetrics, formatPct } from "@/lib/owner-os/metrics";
import { readOwnerStore, visibleTasksForOwner } from "@/lib/owner-os/store";
import { isOverdue, tasksForHome } from "@/lib/owner-os/today";
import type { OwnerId } from "@/lib/owner-os/types";

export type BriefPriority = {
  id: string;
  title: string;
  why: string;
  href?: string;
  kind: "task" | "approval" | "data_gap" | "experiment" | "knowledge";
};

export type OwnerBrief = {
  owner: OwnerId;
  generatedAt: string;
  simulated: boolean;
  isDemo: boolean;
  workerStale: boolean;
  workerHeartbeatAt: string | null;
  priorities: BriefPriority[];
  queueCount: number;
  metricsNote: string;
  knowledgeGaps: string[];
  citations: Array<{ label: string; id: string }>;
};

const WORKER_STALE_MS = Number(process.env.OWNER_OS_WORKER_STALE_MS ?? 36 * 60 * 60 * 1000);

/** Deterministic owner morning brief — no live model required. */
export async function draftOwnerBrief(owner: OwnerId): Promise<OwnerBrief> {
  const store = await readOwnerStore();
  const home = tasksForHome(visibleTasksForOwner(store, owner), owner);
  const executable = [...home.overdue, ...home.today].filter((t) => t.status !== "blocked");
  const blocked = home.blocked;
  const pendingApprovals = store.proposals.filter(
    (p) => p.state === "proposed" && !(p.cesarPrivate && owner !== "cesar"),
  );
  const proposedKnowledge = store.knowledge.filter(
    (k) =>
      k.verificationState === "proposed" && !(k.visibility === "cesar" && owner !== "cesar"),
  );
  const openExperiments = store.decisions.filter(
    (d) =>
      (d.status === "proposed" || d.status === "active") &&
      !(d.cesarPrivate && owner !== "cesar"),
  );

  const priorities: BriefPriority[] = [];
  const citations: OwnerBrief["citations"] = [];

  for (const t of executable.slice(0, 3)) {
    priorities.push({
      id: t.id,
      title: t.title,
      why: isOverdue(t) ? "Overdue — clear with evidence" : "Due today",
      href: "/owner",
      kind: "task",
    });
    citations.push({ label: t.title, id: t.id });
  }

  if (owner === "alexis") {
    const floor = executable.find((t) => /floor|towel|opener|bathroom|fridge/i.test(t.title));
    if (floor && !priorities.some((p) => p.id === floor.id) && priorities.length < 3) {
      priorities.push({
        id: floor.id,
        title: floor.title,
        why: "Floor / opener accountability",
        href: "/owner",
        kind: "task",
      });
    }
    const coaching = openExperiments.find((d) => /rebook|coach|next-appointment/i.test(d.title));
    if (coaching && priorities.length < 3) {
      priorities.push({
        id: coaching.id,
        title: coaching.title,
        why: "Rebooking coaching target (recommendation — not auto-work)",
        href: "/owner/knowledge",
        kind: "experiment",
      });
    }
  } else {
    const growth = pendingApprovals[0];
    if (growth && priorities.length < 3) {
      priorities.push({
        id: growth.id,
        title: growth.title,
        why: "Approval needed",
        href: "/owner/inbox",
        kind: "approval",
      });
    }
    const recruit = store.recruits.filter((r) => !r.replied).length;
    if (recruit > 0 && priorities.length < 3) {
      priorities.push({
        id: "recruit_gap",
        title: `${recruit} recruit prospect(s) without reply`,
        why: "Pipeline follow-up — drafts only, no auto-send",
        href: "/owner/pipelines",
        kind: "data_gap",
      });
    }
    const hours = proposedKnowledge.find((k) => k.stableKey.includes("hours"));
    if (hours && priorities.length < 3) {
      priorities.push({
        id: hours.id,
        title: "Verify hours listing vs owner 10–7 decision",
        why: "Public mismatch risk — accept/correct knowledge first",
        href: "/owner/knowledge",
        kind: "knowledge",
      });
    }
  }

  while (priorities.length < 3 && proposedKnowledge[priorities.length]) {
    const k = proposedKnowledge[priorities.length];
    priorities.push({
      id: k.id,
      title: `Review knowledge: ${k.label}`,
      why: "Proposed fact awaiting accept/correct/reject",
      href: "/owner/knowledge",
      kind: "knowledge",
    });
  }

  const policyReady = retentionPolicyReady(store.metricPolicy);
  const weekRows = store.metrics;
  let metricsNote: string;
  if (!weekRows.length) {
    metricsNote = "No verified aggregate import yet — rates unavailable (null).";
  } else {
    const agg = aggregateMetrics(weekRows, store.metricPolicy);
    const rebook = formatPct(agg.rebook);
    const retention = policyReady
      ? formatPct(agg.retention)
      : "blocked until retention horizon approved";
    metricsNote = `Imported rows ${weekRows.length} · rebook ${rebook} · retention ${retention} · source demo/import as labeled`;
  }

  const knowledgeGaps: string[] = [];
  if (!policyReady) {
    knowledgeGaps.push("Retention horizon not owner-approved — mature cohort calc blocked");
  }
  if (proposedKnowledge.length) {
    knowledgeGaps.push(`${proposedKnowledge.length} knowledge item(s) in review inbox`);
  }
  if (blocked.length) {
    knowledgeGaps.push(`${blocked.length} blocked task(s) retained in inbox, excluded from executable top-3`);
  }

  const heartbeat = store.workerHeartbeatAt ?? null;
  const workerStale =
    !heartbeat || Date.now() - new Date(heartbeat).getTime() > WORKER_STALE_MS;

  // Touch approved knowledge so brief is source-backed when available
  const approved = approvedKnowledgeForAssistant(owner, store.knowledge, store.isDemo);
  for (const a of approved.slice(0, 5)) {
    citations.push({ label: a.label, id: a.id });
  }

  return {
    owner,
    generatedAt: new Date().toISOString(),
    simulated: true,
    isDemo: store.isDemo,
    workerStale,
    workerHeartbeatAt: heartbeat,
    priorities: priorities.slice(0, 3),
    queueCount: executable.length,
    metricsNote,
    knowledgeGaps,
    citations,
  };
}
