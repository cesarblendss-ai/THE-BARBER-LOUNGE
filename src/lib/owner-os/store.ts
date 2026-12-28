import { createHash, randomBytes } from "crypto";
import { promises as fs } from "fs";
import path from "path";

import { isOwnerOsDemoMode } from "@/lib/owner-os/auth";
import { ownerDb } from "@/lib/owner-os/database";
import { OwnerOsError } from "@/lib/owner-os/errors";
import { migrateOwnerStore } from "@/lib/owner-os/migrate";
import {
  buildRecruitOutreachDraft,
  dedupeKey,
  parseRecruitResearchCsv,
} from "@/lib/owner-os/recruit-research";
import { createEmptyOwnerStore, seedDemoOwnerStore } from "@/lib/owner-os/seed";
import type {
  BarberDayMetrics,
  ImportBatch,
  OwnerId,
  OwnerOsStore,
  OwnerTask,
  Recurrence,
  RecruitLead,
  TaskEvent,
  TaskStatus,
} from "@/lib/owner-os/types";

const DATA_DIR = path.join(process.cwd(), "data", "owner-os");
const LIVE_PATH = path.join(DATA_DIR, "store.json");
const DEMO_PATH = path.join(DATA_DIR, "demo", "store.json");

function storePath(): string {
  return isOwnerOsDemoMode() ? DEMO_PATH : LIVE_PATH;
}

async function ensureDir(filePath: string): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
}

/** Serialize store mutations so concurrent RMW cannot clobber each other. */
let storeOpChain: Promise<unknown> = Promise.resolve();

export async function withStoreMutation<T>(fn: () => Promise<T>): Promise<T> {
  const run = storeOpChain.then(fn, fn);
  storeOpChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

const revisions = new WeakMap<OwnerOsStore, number>();

function usesDatabase(): boolean {
  if (isOwnerOsDemoMode()) return false;
  if (process.env.OWNER_OS_DATABASE_URL) return true;
  if (process.env.VERCEL || process.env.VERCEL_ENV ||
      process.env.NODE_ENV === "production" ||
      ["1", "true"].includes(process.env.OWNER_OS_MAGIC_LINK_ENABLED ?? "")) {
    throw new OwnerOsError("not_connected", "Owner OS storage is unavailable");
  }
  return false;
}

async function readDatabaseStore(): Promise<OwnerOsStore> {
  const db = ownerDb();
  const fresh = JSON.stringify(createEmptyOwnerStore());
  await db.$executeRaw`INSERT INTO owner_os_workspace (id, payload) VALUES (1, ${fresh}::jsonb) ON CONFLICT (id) DO NOTHING`;
  const rows = await db.$queryRaw<{ payload: OwnerOsStore; revision: number }[]>`SELECT payload, revision FROM owner_os_workspace WHERE id = 1`;
  const row = rows[0];
  if (!row?.payload?.version || row.payload.isDemo !== false) throw new OwnerOsError("not_connected", "Invalid live Owner OS store");
  const store = migrateOwnerStore(row.payload);
  revisions.set(store, row.revision);
  return store;
}

async function writeOwnerStoreAtomic(store: OwnerOsStore): Promise<void> {
  if (usesDatabase()) {
    const revision = revisions.get(store);
    if (revision === undefined || store.isDemo !== false) throw new OwnerOsError("conflict", "Reload workspace before writing");
    store.updatedAt = new Date().toISOString();
    const count = await ownerDb().$executeRaw`UPDATE owner_os_workspace
      SET payload = ${JSON.stringify(store)}::jsonb, revision = revision + 1
      WHERE id = 1 AND revision = ${revision}`;
    if (count !== 1) throw new OwnerOsError("conflict", "Workspace changed. Reload and retry.");
    revisions.set(store, revision + 1);
    return;
  }
  const filePath = storePath();
  await ensureDir(filePath);
  store.updatedAt = new Date().toISOString();
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  const payload = `${JSON.stringify(store, null, 2)}\n`;
  await fs.writeFile(tmp, payload, "utf8");
  await fs.rename(tmp, filePath);
}

export async function readOwnerStore(): Promise<OwnerOsStore> {
  if (usesDatabase()) return readDatabaseStore();
  const filePath = storePath();
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as OwnerOsStore;
    if (!parsed.version) throw new Error("bad store");
    return migrateOwnerStore(parsed);
  } catch (err) {
    if (err instanceof Error && err.message.includes("quarantined")) throw err;
    try {
      const st = await fs.stat(filePath);
      if (st.size > 0) {
        const quarantine = `${filePath}.corrupt.${Date.now()}`;
        await fs.rename(filePath, quarantine);
        throw new Error(
          `Owner OS store corrupt — quarantined to ${path.basename(quarantine)}. Restore manually; refusing silent wipe.`,
        );
      }
    } catch (inner) {
      if (inner instanceof Error && inner.message.includes("quarantined")) throw inner;
    }
    const fresh = isOwnerOsDemoMode() ? seedDemoOwnerStore() : createEmptyOwnerStore();
    await writeOwnerStoreAtomic(fresh);
    return fresh;
  }
}

export async function writeOwnerStore(store: OwnerOsStore): Promise<void> {
  return withStoreMutation(async () => {
    await writeOwnerStoreAtomic(store);
  });
}

function advanceDueAt(dueAt: string | null, recurrence: Recurrence): string {
  const base = dueAt ? new Date(dueAt) : new Date();
  if (!Number.isFinite(base.getTime())) {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + 1);
    return fallback.toISOString();
  }
  const next = new Date(base);
  if (recurrence === "daily") {
    next.setDate(next.getDate() + 1);
  } else if (recurrence === "weekly") {
    next.setDate(next.getDate() + 7);
  } else if (recurrence === "sunday_review") {
    next.setDate(next.getDate() + 1);
    while (next.getDay() !== 0) next.setDate(next.getDate() + 1);
    next.setHours(19, 30, 0, 0);
  } else {
    next.setDate(next.getDate() + 1);
  }
  return next.toISOString();
}

function newId(prefix: string): string {
  return `${prefix}_${randomBytes(6).toString("hex")}`;
}

function event(
  by: OwnerId,
  type: TaskEvent["type"],
  extra: Partial<TaskEvent> = {},
): TaskEvent {
  return {
    id: newId("tev"),
    at: new Date().toISOString(),
    by,
    type,
    note: extra.note ?? null,
    fromStatus: extra.fromStatus ?? null,
    toStatus: extra.toStatus ?? null,
  };
}

export function visibleTasksForOwner(store: OwnerOsStore, owner: OwnerId): OwnerTask[] {
  return store.tasks.filter((t) => {
    if (t.cesarPrivate && owner !== "cesar") return false;
    return true;
  });
}

export async function updateTaskStatus(input: {
  taskId: string;
  owner: OwnerId;
  status: TaskStatus;
  note?: string;
  blockedReason?: string;
  blockedNextAction?: string;
  evidenceNotes?: string;
  verifiedBy?: OwnerId | null;
}): Promise<OwnerTask> {
  return withStoreMutation(async () => {
    const store = await readOwnerStore();
    const task = store.tasks.find((t) => t.id === input.taskId);
    if (!task) {
      throw new OwnerOsError("not_found", "Task not found");
    }
    // Permission failures must NOT masquerade as "Task not found" (prior UX bug).
    if (task.cesarPrivate && input.owner !== "cesar") {
      throw new OwnerOsError("forbidden", "Not authorized for this Cesar-private task");
    }
    if (task.assignee !== "shared" && task.assignee !== input.owner) {
      throw new OwnerOsError(
        "forbidden",
        `Not authorized: task assigned to ${task.assignee}`,
      );
    }

    if (input.status === "blocked") {
      if (!input.blockedReason?.trim() || !input.blockedNextAction?.trim()) {
        throw new OwnerOsError(
          "validation",
          "Blocked tasks require a reason and next action.",
        );
      }
    }

    if (input.status === "done") {
      const notes = (input.evidenceNotes ?? task.evidenceNotes ?? "").trim();
      if (!notes) {
        throw new OwnerOsError(
          "validation",
          task.evidenceRequired?.trim()
            ? `Completion requires evidence: ${task.evidenceRequired}`
            : "Completion requires evidence notes.",
        );
      }
      task.evidenceNotes = notes;
    }

    const from = task.status;
    task.status = input.status;
    task.updatedAt = new Date().toISOString();
    if (input.evidenceNotes != null && input.status !== "done") {
      task.evidenceNotes = input.evidenceNotes;
    }
    if (input.status === "blocked") {
      task.blockedReason = input.blockedReason!.trim();
      task.blockedNextAction = input.blockedNextAction!.trim();
      task.history.push(
        event(input.owner, "blocked", {
          note: `${task.blockedReason} → ${task.blockedNextAction}`,
          fromStatus: from,
          toStatus: "blocked",
        }),
      );
    } else if (input.status === "done") {
      task.completedAt = new Date().toISOString();
      task.verifiedBy = input.verifiedBy ?? input.owner;
      task.blockedReason = null;
      task.blockedNextAction = null;
      task.history.push(
        event(input.owner, "completed", {
          note: input.note ?? task.evidenceNotes ?? null,
          fromStatus: from,
          toStatus: "done",
        }),
      );
      if (task.recurrence !== "once") {
        const nextDue = advanceDueAt(task.dueAt, task.recurrence);
        const sibling: OwnerTask = {
          id: newId("tsk"),
          title: task.title,
          description: task.description,
          assignee: task.assignee,
          createdBy: input.owner,
          category: task.category,
          status: "open",
          dueAt: nextDue,
          recurrence: task.recurrence,
          templateKey: task.templateKey ?? null,
          evidenceRequired: task.evidenceRequired ?? "Photo or short note",
          evidenceNotes: null,
          blockedReason: null,
          blockedNextAction: null,
          completedAt: null,
          verifiedBy: null,
          cesarPrivate: task.cesarPrivate,
          history: [
            event(input.owner, "created", {
              note: `Next ${task.recurrence} occurrence after ${task.id}`,
              toStatus: "open",
            }),
          ],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        store.tasks.unshift(sibling);
      }
    } else {
      if (from === "blocked") {
        task.blockedReason = null;
        task.blockedNextAction = null;
      }
      task.completedAt = null;
      task.verifiedBy = null;
      task.history.push(
        event(input.owner, "status_changed", {
          note: input.note ?? null,
          fromStatus: from,
          toStatus: input.status,
        }),
      );
    }

    await writeOwnerStoreAtomic(store);
    return task;
  });
}

export function metricsIdempotencyKey(row: {
  date: string;
  barberId: string;
  source: string;
}): string {
  return createHash("sha256")
    .update(`${row.date}|${row.barberId}|${row.source}`)
    .digest("hex")
    .slice(0, 24);
}

export type ParsedMetricRow = {
  date: string;
  barberId: string;
  source: string;
  eligibleCompletedVisits: number | null;
  rebookingOffers: number | null;
  confirmedImmediateNextVisits: number | null;
  newClients: number | null;
  returningClients: number | null;
  cancellations: number | null;
  noShows: number | null;
  availableSlots: number | null;
  contentPosted: number | null;
  productsSold: number | null;
  approvedPhotos: number | null;
  firstTimeEligibleCohort: number | null;
  firstTimeReturnedInWindow: number | null;
  returnWindowDays: number | null;
};

function parseNullableInt(raw: string | undefined): number | null {
  if (raw == null) return null;
  const t = raw.trim();
  if (t === "" || t.toLowerCase() === "null" || t === "?") return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0) throw new Error(`Invalid number: ${raw}`);
  return Math.trunc(n);
}

export function parseMetricsCsv(csvText: string): {
  rows: ParsedMetricRow[];
  errors: string[];
} {
  const lines = csvText
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return { rows: [], errors: ["CSV needs a header and at least one data row"] };

  const header = splitCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const required = ["date", "barber_id", "source"];
  for (const col of required) {
    if (!header.includes(col)) {
      return { rows: [], errors: [`Missing required column: ${col}`] };
    }
  }

  const rows: ParsedMetricRow[] = [];
  const errors: string[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    const get = (name: string) => {
      const idx = header.indexOf(name);
      return idx >= 0 ? cols[idx] : undefined;
    };
    try {
      const date = (get("date") ?? "").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("date must be YYYY-MM-DD");
      const barberId = (get("barber_id") ?? "").trim();
      const source = (get("source") ?? "").trim() || "manual";
      if (!barberId) throw new Error("barber_id required");
      rows.push({
        date,
        barberId,
        source,
        eligibleCompletedVisits: parseNullableInt(get("eligible_completed_visits")),
        rebookingOffers: parseNullableInt(get("rebooking_offers")),
        confirmedImmediateNextVisits: parseNullableInt(get("confirmed_immediate_next_visits")),
        newClients: parseNullableInt(get("new_clients")),
        returningClients: parseNullableInt(get("returning_clients")),
        cancellations: parseNullableInt(get("cancellations")),
        noShows: parseNullableInt(get("no_shows")),
        availableSlots: parseNullableInt(get("available_slots")),
        contentPosted: parseNullableInt(get("content_posted") ?? get("videos_made")),
        productsSold: parseNullableInt(get("products_sold")),
        approvedPhotos: parseNullableInt(get("approved_photos")),
        firstTimeEligibleCohort: parseNullableInt(get("first_time_eligible_cohort")),
        firstTimeReturnedInWindow: parseNullableInt(get("first_time_returned_in_window")),
        returnWindowDays: parseNullableInt(get("return_window_days")),
      });
    } catch (error) {
      errors.push(`Row ${i + 1}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  return { rows, errors };
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === "," && !inQuotes) {
      out.push(cur);
      cur = "";
      continue;
    }
    cur += ch;
  }
  out.push(cur);
  return out;
}

export async function previewImport(
  csvText: string,
  owner: OwnerId,
  filename: string,
): Promise<{
  batch: ImportBatch;
  rows: ParsedMetricRow[];
  duplicates: string[];
}> {
  return withStoreMutation(async () => {
    const store = await readOwnerStore();
    const { rows, errors } = parseMetricsCsv(csvText);
    const existing = new Set(store.metrics.map((m) => metricsIdempotencyKey(m)));
    const duplicates: string[] = [];
    const seenInFile = new Set<string>();
    for (const row of rows) {
      const key = metricsIdempotencyKey(row);
      if (seenInFile.has(key) || existing.has(key)) {
        duplicates.push(`${row.date}/${row.barberId}/${row.source}`);
      }
      seenInFile.add(key);
    }

    const batch: ImportBatch = {
      id: newId("imp"),
      uploadedBy: owner,
      uploadedAt: new Date().toISOString(),
      filename,
      rowCount: rows.length,
      acceptedCount: 0,
      duplicateCount: duplicates.length,
      errorCount: errors.length,
      previewHash: createHash("sha256").update(csvText).digest("hex").slice(0, 16),
      confirmed: false,
      errors,
      isDemo: store.isDemo,
      previewRows: rows,
    };

    store.importBatches.unshift(batch);
    store.importBatches = store.importBatches.slice(0, 50);
    await writeOwnerStoreAtomic(store);

    const { previewRows: _omit, ...publicBatch } = batch;
    return { batch: publicBatch, rows, duplicates };
  });
}

export async function confirmImport(
  batchId: string,
  owner: OwnerId,
): Promise<ImportBatch | null> {
  return withStoreMutation(async () => {
    const store = await readOwnerStore();
    const batch = store.importBatches.find((b) => b.id === batchId);
    if (!batch || batch.uploadedBy !== owner) return null;
    if (batch.confirmed) return batch;
    const rows = (batch.previewRows ?? []) as ParsedMetricRow[];
    if (!rows.length) {
      throw new Error("Import batch has no server preview rows — re-run preview.");
    }

    let accepted = 0;
    let duplicates = 0;
    const existing = new Map(store.metrics.map((m) => [metricsIdempotencyKey(m), m]));

    for (const row of rows) {
      const key = metricsIdempotencyKey(row);
      if (existing.has(key)) {
        duplicates += 1;
        continue;
      }
      const metric: BarberDayMetrics = {
        id: key,
        ...row,
        productsSold: row.productsSold ?? null,
        importedAt: new Date().toISOString(),
        importBatchId: batch.id,
      };
      store.metrics.push(metric);
      existing.set(key, metric);
      accepted += 1;
    }

    batch.confirmed = true;
    batch.acceptedCount = accepted;
    batch.duplicateCount = duplicates;
    batch.previewRows = null;
    await writeOwnerStoreAtomic(store);
    return batch;
  });
}

/** Import ChatGPT/Cursor research CSV into recruitment prospects (no auto-send). */
export async function importRecruitResearch(
  csvText: string,
  owner: OwnerId,
): Promise<{
  accepted: number;
  duplicates: number;
  errors: string[];
  leads: RecruitLead[];
}> {
  return withStoreMutation(async () => {
    const { rows, errors } = parseRecruitResearchCsv(csvText);
    const store = await readOwnerStore();
    const existing = new Set(
      store.recruits.map((r) => dedupeKey({ name: r.name, publicHandle: r.publicHandle })),
    );
    const leads: RecruitLead[] = [];
    let duplicates = 0;
    const now = new Date().toISOString();

    for (const row of rows) {
      const key = dedupeKey(row);
      if (existing.has(key)) {
        duplicates += 1;
        continue;
      }
      const lead: RecruitLead = {
        id: newId("rec"),
        name: row.name,
        stage: "lead",
        owner,
        notes: row.notes,
        priceBand: row.priceBand,
        workSetting: row.workSetting,
        publicHandle: row.publicHandle,
        replied: false,
        sourceUrl: row.sourceUrl,
        draftOutreach: buildRecruitOutreachDraft(row),
        nextFollowUpAt: null,
        createdAt: now,
        updatedAt: now,
        outreachLog: [
          {
            at: now,
            by: owner,
            note: "Imported from research CSV — draft ready, not sent",
          },
        ],
      };
      store.recruits.unshift(lead);
      existing.add(key);
      leads.push(lead);
    }

    if (leads.length) {
      store.notifications.unshift({
        id: newId("ntf"),
        kind: "agent_result",
        title: `${leads.length} recruit prospects imported`,
        body: "Drafts ready — you send. Auto-text blocked until messaging approved.",
        ownerId: owner,
        href: "/owner/pipelines",
        createdAt: now,
      });
      await writeOwnerStoreAtomic(store);
    }

    return { accepted: leads.length, duplicates, errors, leads };
  });
}

export async function ensureRecruitDraft(
  leadId: string,
  owner: OwnerId,
): Promise<RecruitLead | null> {
  return withStoreMutation(async () => {
    const store = await readOwnerStore();
    const lead = store.recruits.find((r) => r.id === leadId);
    if (!lead) return null;
    lead.draftOutreach = buildRecruitOutreachDraft(lead);
    lead.updatedAt = new Date().toISOString();
    lead.outreachLog.push({
      at: lead.updatedAt,
      by: owner,
      note: "Outreach draft refreshed (not sent)",
    });
    await writeOwnerStoreAtomic(store);
    return lead;
  });
}

export { newId };
