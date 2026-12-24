import type { OwnerId, OwnerTask } from "@/lib/owner-os/types";

function startOfLocalDay(d = new Date()): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function endOfLocalDay(d = new Date()): Date {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

function startOfWeek(d = new Date()): Date {
  const x = startOfLocalDay(d);
  const day = x.getDay(); // 0 Sun
  x.setDate(x.getDate() - day);
  return x;
}

export function isOverdue(task: OwnerTask, now = new Date()): boolean {
  if (task.status === "done") return false;
  if (!task.dueAt) return false;
  return new Date(task.dueAt).getTime() < now.getTime();
}

export function isDueToday(task: OwnerTask, now = new Date()): boolean {
  if (!task.dueAt) return false;
  const due = new Date(task.dueAt).getTime();
  return due >= startOfLocalDay(now).getTime() && due <= endOfLocalDay(now).getTime();
}

export function isInWeekToDate(task: OwnerTask, now = new Date()): boolean {
  if (!task.dueAt) return false;
  const due = new Date(task.dueAt).getTime();
  return due >= startOfWeek(now).getTime() && due <= endOfLocalDay(now).getTime();
}

export function tasksForHome(tasks: OwnerTask[], owner: OwnerId, now = new Date()) {
  const scoped = tasks.filter((t) => {
    if (t.cesarPrivate && owner !== "cesar") return false;
    if (t.assignee === "shared") return true;
    if (t.assignee === owner) return true;
    // Shared Sunday / approvals visible to both
    return t.category === "shared" || t.category === "finance";
  });

  const openish = scoped.filter((t) => t.status !== "done");
  const today = openish.filter((t) => isDueToday(t, now) || (isOverdue(t, now) && isDueToday({ ...t, dueAt: now.toISOString() }, now)));
  const overdue = openish.filter((t) => isOverdue(t, now));
  const week = openish.filter((t) => isInWeekToDate(t, now));
  const nextDue = [...openish]
    .filter((t) => t.dueAt && !isOverdue(t, now))
    .sort((a, b) => new Date(a.dueAt!).getTime() - new Date(b.dueAt!).getTime())
    .slice(0, 8);

  const doneThisWeek = scoped.filter(
    (t) =>
      t.status === "done" &&
      t.completedAt &&
      new Date(t.completedAt).getTime() >= startOfWeek(now).getTime(),
  );

  return {
    today: openish.filter((t) => isDueToday(t, now)),
    overdue,
    weekToDateOpen: week,
    nextDue,
    doneThisWeek,
    blocked: openish.filter((t) => t.status === "blocked"),
  };
}
