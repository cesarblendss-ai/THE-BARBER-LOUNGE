/**
 * One-shot Owner OS schedule tick.
 * Persist results in data/owner-os. Not a production cron — run locally or via approved CI.
 *
 *   OWNER_OS_USE_DEMO=1 OWNER_OS_SIGNING_SECRET=test-signing-secret npx tsx scripts/owner-os-worker.ts
 */
import { tickDueSchedules } from "../src/lib/owner-os/jobs";

async function main() {
  const owner = (process.env.OWNER_OS_WORKER_AS ?? "alexis") as "cesar" | "alexis";
  const result = await tickDueSchedules(owner);
  console.log(
    JSON.stringify(
      {
        asOwner: owner,
        ran: result.ran.map((r) => ({
          id: r.id,
          agent: r.agent,
          state: r.state,
          scheduleId: r.scheduleId,
          idempotencyKey: r.idempotencyKey,
          outputSummary: r.outputSummary,
          error: r.error,
        })),
        skipped: result.skipped,
      },
      null,
      2,
    ),
  );
  const failed = result.ran.filter((r) => r.state === "failed");
  if (failed.length) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
