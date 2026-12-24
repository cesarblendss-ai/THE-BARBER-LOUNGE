/**
 * Owner OS unit/smoke tests — formulas, null≠0, permissions, overdue, import duplicates, history.
 * Run: OWNER_CESAR_KEY=test-cesar OWNER_ALEXIS_KEY=test-alexis OWNER_OS_USE_DEMO=1 npx tsx scripts/test-owner-os.ts
 */
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import path from "node:path";

import {
  createOwnerSessionToken,
  parseOwnerSessionToken,
  verifyOwnerPassword,
} from "../src/lib/owner-os/auth";
import {
  actualRetentionRate,
  aggregateMetrics,
  offerRate,
  rebookRate,
  sumNullable,
} from "../src/lib/owner-os/metrics";
import {
  confirmImport,
  metricsIdempotencyKey,
  parseMetricsCsv,
  previewImport,
  readOwnerStore,
  updateTaskStatus,
  visibleTasksForOwner,
  writeOwnerStore,
} from "../src/lib/owner-os/store";
import { seedDemoOwnerStore } from "../src/lib/owner-os/seed";
import { isOverdue, tasksForHome } from "../src/lib/owner-os/today";

const CESAR_KEY = process.env.OWNER_CESAR_KEY || "test-cesar-key";
const ALEXIS_KEY = process.env.OWNER_ALEXIS_KEY || "test-alexis-key";
process.env.OWNER_CESAR_KEY = CESAR_KEY;
process.env.OWNER_ALEXIS_KEY = ALEXIS_KEY;
process.env.OWNER_OS_USE_DEMO = "1";
process.env.OWNER_OS_SIGNING_SECRET = process.env.OWNER_OS_SIGNING_SECRET || "test-signing-secret";

async function resetDemoStore() {
  const demoPath = path.join(process.cwd(), "data", "owner-os", "demo", "store.json");
  await fs.mkdir(path.dirname(demoPath), { recursive: true });
  await writeOwnerStore(seedDemoOwnerStore());
}

async function main() {
  console.log("Owner OS tests…");

  // --- metrics formulas / null ≠ 0 ---
  assert.equal(rebookRate({ confirmedImmediateNextVisits: 5, eligibleCompletedVisits: 10 }).value, 0.5);
  assert.equal(offerRate({ rebookingOffers: null, eligibleCompletedVisits: 10 }).value, null);
  assert.equal(offerRate({ rebookingOffers: 0, eligibleCompletedVisits: 10 }).value, 0);
  assert.equal(sumNullable([null, null]), null);
  assert.equal(sumNullable([null, 2, 3]), 5);
  assert.equal(
    actualRetentionRate({
      firstTimeReturnedInWindow: 2,
      firstTimeEligibleCohort: 4,
      returnWindowDays: 30,
    }).value,
    0.5,
  );
  assert.equal(
    actualRetentionRate({
      firstTimeReturnedInWindow: 2,
      firstTimeEligibleCohort: 4,
      returnWindowDays: null,
    }).value,
    null,
  );
  const agg = aggregateMetrics([
    {
      id: "a",
      date: "2026-12-22",
      barberId: "sebas",
      source: "t",
      eligibleCompletedVisits: 6,
      rebookingOffers: null,
      confirmedImmediateNextVisits: 3,
      newClients: 1,
      returningClients: 5,
      cancellations: null,
      noShows: 1,
      availableSlots: 8,
      contentPosted: 1,
      approvedPhotos: null,
      firstTimeEligibleCohort: 4,
      firstTimeReturnedInWindow: 2,
      returnWindowDays: 30,
      importedAt: new Date().toISOString(),
      importBatchId: null,
    },
  ]);
  assert.equal(agg.offer.value, null);
  assert.equal(agg.rebook.value, 0.5);
  assert.equal(agg.retention.value, 0.5);
  console.log("  ✓ metrics formulas + null≠0");

  // --- auth ---
  assert.equal(verifyOwnerPassword("cesar", CESAR_KEY), true);
  assert.equal(verifyOwnerPassword("cesar", "wrong"), false);
  assert.equal(verifyOwnerPassword("alexis", ALEXIS_KEY), true);
  const token = createOwnerSessionToken("alexis");
  assert.equal(parseOwnerSessionToken(token), "alexis");
  assert.equal(parseOwnerSessionToken("tampered.token.here"), null);
  console.log("  ✓ auth verify + signed session");

  await resetDemoStore();
  const store = await readOwnerStore();
  assert.equal(store.isDemo, true);

  // --- permission: cesarPrivate hidden from Alexis ---
  const cesarTasks = visibleTasksForOwner(store, "cesar");
  const alexisTasks = visibleTasksForOwner(store, "alexis");
  assert.ok(cesarTasks.some((t) => t.cesarPrivate));
  assert.ok(!alexisTasks.some((t) => t.cesarPrivate));
  console.log("  ✓ cesarPrivate permission filter");

  // --- overdue ---
  const overdue = store.tasks.find((t) => t.title.includes("Overdue"));
  assert.ok(overdue);
  assert.equal(isOverdue(overdue!), true);
  const homeAlexis = tasksForHome(alexisTasks, "alexis");
  assert.ok(homeAlexis.overdue.length >= 1);
  console.log("  ✓ overdue rules");

  // --- blocked requires reason + next ---
  const openTask = alexisTasks.find((t) => t.status === "open" && !t.cesarPrivate);
  assert.ok(openTask);
  let blockedThrew = false;
  try {
    await updateTaskStatus({
      taskId: openTask!.id,
      owner: "alexis",
      status: "blocked",
    });
  } catch {
    blockedThrew = true;
  }
  assert.equal(blockedThrew, true);

  const blocked = await updateTaskStatus({
    taskId: openTask!.id,
    owner: "alexis",
    status: "blocked",
    blockedReason: "No backup opener",
    blockedNextAction: "Text Sebas for cover",
  });
  assert.equal(blocked?.status, "blocked");
  assert.ok(blocked!.history.some((h) => h.type === "blocked"));

  const done = await updateTaskStatus({
    taskId: openTask!.id,
    owner: "alexis",
    status: "done",
    note: "Resolved",
  });
  assert.equal(done?.status, "done");
  assert.ok(done?.completedAt);
  assert.ok(done!.history.some((h) => h.type === "completed"));
  const historyLen = done!.history.length;
  await updateTaskStatus({
    taskId: openTask!.id,
    owner: "alexis",
    status: "open",
    note: "Reopened for audit",
  });
  const reopenedStore = await readOwnerStore();
  const reopened = reopenedStore.tasks.find((t) => t.id === openTask!.id);
  assert.ok((reopened?.history.length ?? 0) > historyLen);
  console.log("  ✓ blocked rules + completion history (no silent overwrite)");

  // --- CSV parse + duplicates ---
  const samplePath = path.join(process.cwd(), "scripts/fixtures/owner-os-metrics-sample.csv");
  const csv = await fs.readFile(samplePath, "utf8");
  const parsed = parseMetricsCsv(csv);
  assert.ok(parsed.rows.length >= 5);
  assert.equal(parsed.errors.length, 0);
  const nullOffer = parsed.rows.find((r) => r.barberId === "sebas");
  assert.equal(nullOffer?.rebookingOffers, null);

  const preview = await previewImport(csv, "cesar", "sample.csv");
  assert.ok(preview.batch.id);
  // Confirm once
  const batch1 = await confirmImport(preview.batch.id, preview.rows, "cesar");
  assert.ok(batch1);
  assert.ok((batch1!.acceptedCount ?? 0) > 0);

  // Second preview should detect duplicates
  const preview2 = await previewImport(csv, "cesar", "sample-again.csv");
  assert.ok(preview2.duplicates.length > 0);
  const batch2 = await confirmImport(preview2.batch.id, preview2.rows, "cesar");
  assert.equal(batch2?.acceptedCount, 0);
  assert.ok((batch2?.duplicateCount ?? 0) > 0);

  const key = metricsIdempotencyKey({
    date: "2026-12-22",
    barberId: "alexis",
    source: "booksy_agg",
  });
  assert.equal(typeof key, "string");
  assert.equal(key.length, 24);
  console.log("  ✓ CSV import preview/confirm + duplicate detection");

  console.log("\nAll Owner OS tests passed.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
