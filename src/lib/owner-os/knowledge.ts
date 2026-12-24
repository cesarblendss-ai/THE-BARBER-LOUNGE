import { createHash } from "crypto";
import { promises as fs } from "fs";
import path from "path";

import { OwnerOsError } from "@/lib/owner-os/errors";
import { newId, readOwnerStore, writeOwnerStore } from "@/lib/owner-os/store";
import type {
  CompetitorEvidence,
  DecisionRecord,
  KnowledgeFact,
  KnowledgeSourceKind,
  KnowledgeVerificationState,
  OwnerId,
} from "@/lib/owner-os/types";

const SEED_PATH = path.join(
  process.cwd(),
  "scripts",
  "fixtures",
  "Barber_Lounge_Operating_Knowledge_Seed.json",
);

type SeedFile = {
  seedId: string;
  facts: Array<{
    stableKey: string;
    category: string;
    label: string;
    value: unknown;
    valueType: KnowledgeFact["valueType"];
    unit?: string;
    sourceKind: KnowledgeSourceKind;
    visibility: "shared" | "cesar";
    verificationState: KnowledgeVerificationState;
    effectiveDate: string;
    notes?: string;
  }>;
  observations: Array<{
    stableKey: string;
    subject: string;
    label: string;
    value: string;
    sourceKind: KnowledgeSourceKind;
    visibility: "shared" | "cesar";
    verificationState: KnowledgeVerificationState;
    notes?: string;
  }>;
  competitors: Array<{
    stableKey: string;
    area: string;
    comparableService: string;
    advertisedPriceBandUsd?: [number, number];
    sourceKind: KnowledgeSourceKind;
    visibility: "shared";
    verificationState: KnowledgeVerificationState;
    sourceUrl: string | null;
    accessedAt: string | null;
    notes?: string;
  }>;
  recommendedExperiments: Array<{
    stableKey: string;
    category: DecisionRecord["category"];
    title: string;
    hypothesis: string;
    kpi: string;
    measurementPeriodDays: number;
    expectedTarget: string;
    effort: "low" | "medium" | "high";
    confidence: "low" | "medium" | "high";
    downside: string;
  }>;
};

export async function loadSeedFile(): Promise<SeedFile> {
  const raw = await fs.readFile(SEED_PATH, "utf8");
  return JSON.parse(raw) as SeedFile;
}

function factId(stableKey: string, namespace: string) {
  return `kf_${createHash("sha256").update(`${namespace}|${stableKey}`).digest("hex").slice(0, 16)}`;
}

/** Preview seed into inbox namespace — does not auto-accept. Idempotent by stableKey. */
export async function previewImportKnowledgeSeed(owner: OwnerId): Promise<{
  added: number;
  skipped: number;
  facts: KnowledgeFact[];
  competitors: CompetitorEvidence[];
  experimentDrafts: number;
}> {
  const seed = await loadSeedFile();
  const store = await readOwnerStore();
  const namespace = store.isDemo ? "demo" : "seed_inbox";
  let added = 0;
  let skipped = 0;
  const now = new Date().toISOString();

  for (const f of seed.facts) {
    const id = factId(f.stableKey, namespace);
    if (store.knowledge.some((k) => k.id === id || k.stableKey === f.stableKey)) {
      skipped += 1;
      continue;
    }
    store.knowledge.push({
      id,
      stableKey: f.stableKey,
      category: f.category,
      label: f.label,
      value: f.value,
      valueType: f.valueType,
      unit: f.unit ?? null,
      sourceKind: f.sourceKind,
      sourceId: seed.seedId,
      visibility: f.visibility,
      verificationState: "proposed",
      effectiveDate: f.effectiveDate,
      version: 1,
      notes: f.notes ?? null,
      proposedAt: now,
      namespace: store.isDemo ? "demo" : "seed_inbox",
    });
    added += 1;
  }

  for (const o of seed.observations) {
    const stableKey = o.stableKey;
    const id = factId(stableKey, namespace);
    if (store.knowledge.some((k) => k.id === id || k.stableKey === stableKey)) {
      skipped += 1;
      continue;
    }
    store.knowledge.push({
      id,
      stableKey,
      category: "observation",
      label: o.label,
      value: o.value,
      valueType: "string",
      sourceKind: o.sourceKind,
      sourceId: seed.seedId,
      visibility: o.visibility,
      verificationState: "proposed",
      effectiveDate: now.slice(0, 10),
      version: 1,
      notes: o.notes ?? `subject:${o.subject}`,
      proposedAt: now,
      namespace: store.isDemo ? "demo" : "seed_inbox",
    });
    added += 1;
  }

  let competitorAdded = 0;
  for (const c of seed.competitors) {
    if (store.competitorEvidence.some((x) => x.stableKey === c.stableKey)) {
      skipped += 1;
      continue;
    }
    store.competitorEvidence.push({
      id: newId("comp"),
      stableKey: c.stableKey,
      area: c.area,
      comparableService: c.comparableService,
      advertisedPriceUsd: null,
      advertisedPriceBandUsd: c.advertisedPriceBandUsd ?? null,
      sourceUrl: c.sourceUrl,
      accessedAt: c.accessedAt,
      notes: c.notes ?? null,
      visibility: "shared",
      verificationState: "proposed",
      namespace: store.isDemo ? "demo" : "seed_inbox",
    });
    competitorAdded += 1;
  }

  let experimentDrafts = 0;
  for (const e of seed.recommendedExperiments) {
    if (store.decisions.some((d) => d.stableKey === e.stableKey)) {
      skipped += 1;
      continue;
    }
    store.decisions.push({
      id: newId("dec"),
      stableKey: e.stableKey,
      category: e.category,
      title: e.title,
      layer: "recommendation",
      evidenceIds: [],
      hypothesis: e.hypothesis,
      decisionOwner: "shared",
      proposedIntervention: e.title,
      kpi: e.kpi,
      measurementPeriodDays: e.measurementPeriodDays,
      expectedTarget: e.expectedTarget,
      effort: e.effort,
      dependency: null,
      confidence: e.confidence,
      downside: e.downside,
      reviewDate: null,
      status: "proposed",
      linkedTaskIds: [],
      linkedProposalIds: [],
      createdAt: now,
      updatedAt: now,
      createdBy: owner,
    });
    experimentDrafts += 1;
  }

  store.notifications.unshift({
    id: newId("ntf"),
    kind: "missing_data",
    title: "Knowledge seed ready for review",
    body: `${added} facts queued · ${experimentDrafts} experiment drafts · accept/reject in Knowledge`,
    ownerId: "shared",
    href: "/owner/knowledge",
    createdAt: now,
  });

  await writeOwnerStore(store);
  return {
    added: added + competitorAdded,
    skipped,
    facts: store.knowledge.filter((k) => k.verificationState === "proposed"),
    competitors: store.competitorEvidence,
    experimentDrafts,
  };
}

export function visibleKnowledge(owner: OwnerId, facts: KnowledgeFact[]): KnowledgeFact[] {
  return facts.filter((f) => {
    if (f.visibility === "cesar" && owner !== "cesar") return false;
    return true;
  });
}

/** Only accepted (or corrected) facts enter assistant context. Demo namespace labeled. */
export function approvedKnowledgeForAssistant(
  owner: OwnerId,
  facts: KnowledgeFact[],
  isDemo: boolean,
): KnowledgeFact[] {
  return visibleKnowledge(owner, facts).filter((f) => {
    if (f.verificationState !== "accepted" && f.verificationState !== "corrected") return false;
    if (!isDemo && f.namespace === "demo") return false;
    return true;
  });
}

export async function decideKnowledgeFact(input: {
  factId: string;
  owner: OwnerId;
  decision: "accepted" | "rejected" | "corrected";
  correctedValue?: unknown;
  note?: string;
}): Promise<KnowledgeFact> {
  const store = await readOwnerStore();
  const fact = store.knowledge.find((f) => f.id === input.factId);
  if (!fact) throw new OwnerOsError("not_found", "Knowledge fact not found");
  if (fact.visibility === "cesar" && input.owner !== "cesar") {
    throw new OwnerOsError("forbidden", "Not authorized for Cesar-private knowledge");
  }
  if (fact.verificationState === "rejected" && input.decision !== "corrected") {
    throw new OwnerOsError("conflict", "Rejected fact — create a new proposal to revive");
  }

  const previous = fact.value;
  if (input.decision === "corrected") {
    if (input.correctedValue === undefined) {
      throw new OwnerOsError("validation", "correctedValue required");
    }
    fact.previousValue = previous;
    fact.value = input.correctedValue;
    fact.verificationState = "corrected";
    fact.version += 1;
  } else if (input.decision === "accepted") {
    fact.verificationState = "accepted";
  } else {
    fact.verificationState = "rejected";
  }
  fact.decidedBy = input.owner;
  fact.decidedAt = new Date().toISOString();
  if (input.note) fact.notes = [fact.notes, input.note].filter(Boolean).join(" · ");

  // Invalidate derived recommendations that cited this key
  for (const d of store.decisions) {
    if (d.evidenceIds.includes(fact.id) && d.status === "proposed") {
      d.updatedAt = new Date().toISOString();
      d.learningNote = `Knowledge ${fact.stableKey} changed — re-review recommendation`;
    }
  }

  await writeOwnerStore(store);
  return fact;
}

/** Paste meeting note → candidate fact + task proposals (deterministic extract, not live AI). */
export async function extractCandidatesFromNote(
  owner: OwnerId,
  text: string,
): Promise<{ factIds: string[]; proposalHints: string[] }> {
  const trimmed = text.trim();
  if (trimmed.length < 8) throw new OwnerOsError("validation", "Note too short");
  if (/password|api[_-]?key|ssn|client phone|customer email/i.test(trimmed)) {
    throw new OwnerOsError(
      "validation",
      "Refusing note that looks like credentials or client PII",
    );
  }

  const store = await readOwnerStore();
  const now = new Date().toISOString();
  const id = newId("kf");
  store.knowledge.push({
    id,
    stableKey: `note.${createHash("sha256").update(trimmed).digest("hex").slice(0, 12)}`,
    category: "meeting_note",
    label: `Meeting note (${now.slice(0, 10)})`,
    value: trimmed.slice(0, 2000),
    valueType: "string",
    sourceKind: "owner_reported",
    visibility: "shared",
    verificationState: "proposed",
    effectiveDate: now.slice(0, 10),
    version: 1,
    notes: "Extracted from pasted note — review before accept",
    proposedAt: now,
    namespace: store.isDemo ? "demo" : "seed_inbox",
  });

  const hints: string[] = [];
  if (/rebook|next appointment/i.test(trimmed)) {
    hints.push("Propose coaching: next-appointment offer script");
  }
  if (/recruit|garage|booth/i.test(trimmed)) {
    hints.push("Propose recruit pipeline follow-up");
  }
  if (/hours|booksy|google/i.test(trimmed)) {
    hints.push("Propose hours listing verification task");
  }

  await writeOwnerStore(store);
  return { factIds: [id], proposalHints: hints };
}
