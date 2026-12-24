import type { OwnerOsStore } from "@/lib/owner-os/types";

/** Additive migration for stores created before agentic fields. */
export function migrateOwnerStore(store: OwnerOsStore): OwnerOsStore {
  return {
    ...store,
    proposals: store.proposals ?? [],
    notifications: store.notifications ?? [],
    agentRuns: store.agentRuns ?? [],
    threads: store.threads ?? [],
    playbook: store.playbook ?? [],
  };
}
