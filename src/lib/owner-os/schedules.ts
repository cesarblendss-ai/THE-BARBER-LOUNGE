import type { OwnerSchedule, ScheduleJobKind } from "@/lib/owner-os/types";

export function defaultSchedules(): OwnerSchedule[] {
  const now = new Date().toISOString();
  return [
    {
      id: "sched_daily_morning",
      kind: "daily_review",
      label: "Morning owner plan",
      cadenceLabel: "Daily 9:30 AM America/Los_Angeles",
      ownerScope: "shared",
      enabled: true,
      paused: false,
      nextRunAt: now,
    },
    {
      id: "sched_overdue",
      kind: "overdue_scan",
      label: "Overdue task scan",
      cadenceLabel: "Daily after open / on tick",
      ownerScope: "shared",
      enabled: true,
      paused: false,
      nextRunAt: now,
    },
    {
      id: "sched_weekly_perf",
      kind: "weekly_performance",
      label: "Weekly barber performance digest",
      cadenceLabel: "Sunday 7:30 PM America/Los_Angeles",
      ownerScope: "shared",
      enabled: true,
      paused: false,
      nextRunAt: now,
    },
  ];
}

export function advanceNextRun(kind: ScheduleJobKind, from = new Date()): string {
  const next = new Date(from);
  if (kind === "weekly_performance") next.setDate(next.getDate() + 7);
  else next.setDate(next.getDate() + 1);
  return next.toISOString();
}
