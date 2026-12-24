import type { MetricPolicy, OwnerId } from "@/lib/owner-os/types";

export const DEFAULT_METRIC_POLICY: MetricPolicy = {
  metricDefinitionVersion: "tbl-metrics-v1",
  retentionHorizonDays: null,
  retentionHorizonApprovedBy: null,
  retentionHorizonApprovedAt: null,
  notes:
    "Retention horizon not owner-approved. 30d and 45d drafts are proposals only — mature cohort calc blocked.",
};

export function retentionPolicyReady(policy: MetricPolicy | null | undefined): boolean {
  return (
    policy != null &&
    policy.retentionHorizonDays != null &&
    policy.retentionHorizonDays > 0 &&
    policy.retentionHorizonApprovedBy != null &&
    Boolean(policy.retentionHorizonApprovedAt)
  );
}

export function approveRetentionHorizon(
  policy: MetricPolicy,
  days: number,
  owner: OwnerId,
): MetricPolicy {
  if (!Number.isInteger(days) || days <= 0) {
    throw new Error("Retention horizon must be a positive integer (days)");
  }
  return {
    ...policy,
    retentionHorizonDays: days,
    retentionHorizonApprovedBy: owner,
    retentionHorizonApprovedAt: new Date().toISOString(),
    notes: `Approved ${days}-day return horizon by ${owner}`,
  };
}
