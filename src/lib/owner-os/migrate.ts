import { defaultSchedules } from "@/lib/owner-os/schedules";
import type { OwnerOsStore } from "@/lib/owner-os/types";

/** Additive migration for stores created before agentic / ops-metric fields. */
export function migrateOwnerStore(store: OwnerOsStore): OwnerOsStore {
  return {
    ...store,
    proposals: store.proposals ?? [],
    notifications: store.notifications ?? [],
    agentRuns: store.agentRuns ?? [],
    threads: store.threads ?? [],
    playbook: store.playbook ?? [],
    schedules: store.schedules?.length ? store.schedules : defaultSchedules(),
    metrics: (store.metrics ?? []).map((m) => ({
      ...m,
      productsSold: m.productsSold ?? null,
    })),
    tasks: (store.tasks ?? []).map((t) => ({
      ...t,
      evidenceRequired: t.evidenceRequired ?? null,
    })),
    importBatches: (store.importBatches ?? []).map((b) => ({
      ...b,
      previewRows: b.previewRows ?? null,
    })),
    content: (store.content ?? []).map((c) => ({
      ...c,
      barberId: c.barberId ?? null,
      views: c.views ?? null,
      comments: c.comments ?? null,
    })),
    recruits: (store.recruits ?? []).map((r) => ({
      ...r,
      priceBand: r.priceBand ?? null,
      workSetting: r.workSetting ?? "unknown",
      publicHandle: r.publicHandle ?? null,
      replied: r.replied ?? false,
      draftOutreach: r.draftOutreach ?? null,
      sourceUrl: r.sourceUrl ?? null,
    })),
  };
}
