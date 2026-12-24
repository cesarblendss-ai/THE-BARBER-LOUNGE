import { randomBytes } from "crypto";

import type {
  OwnerOsStore,
  OwnerTask,
  TaskEvent,
} from "@/lib/owner-os/types";

function id(prefix: string): string {
  return `${prefix}_${randomBytes(4).toString("hex")}`;
}

function isoDaysFromToday(offset: number, hour = 18): string {
  const d = new Date();
  d.setHours(hour, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  return d.toISOString();
}

function hist(by: "cesar" | "alexis", type: TaskEvent["type"], note?: string): TaskEvent {
  return {
    id: id("tev"),
    at: new Date().toISOString(),
    by,
    type,
    note: note ?? null,
    fromStatus: null,
    toStatus: type === "created" ? "open" : null,
  };
}

/** Proposed checklist templates — not completed tasks. */
export const CHECKLIST_TEMPLATES = {
  alexis_daily: [
    "Select named opener and backup for the floor",
    "Verify five clean hot towels ready (when available), fridge stock, bathroom trash, shop readiness",
    "Post one focus on whiteboard / crew chat",
    "Verify rebooking practice + family checkout; coach as needed",
    "End-day operations review",
  ],
  cesar_daily: [
    "Confirm towel supply / laundry schedule",
    "Review content production + bookings from Instagram / Google",
    "Collect approved photos only",
    "Pursue experienced-barber recruiting",
    "Review Dot data availability and improve Owner OS",
  ],
  alexis_weekly: [
    "Review performance for every active barber",
    "One coaching check-in + one goal per barber",
    "Two shop inspection checks",
    "Resolve one documented operational bottleneck",
  ],
  cesar_weekly: [
    "Target three shop Reels (subject to footage/consent)",
    "Track inquiry-to-booking",
    "One acquisition / recruitment experiment",
    "One automation / process improvement",
    "Document one repeatable system",
  ],
  shared_sunday: [
    "Confirm checklist completion status",
    "Enter verified finance aggregates only",
    "Set Monday / Tuesday executive priorities after client coverage confirmed",
  ],
} as const;

export function createEmptyOwnerStore(): OwnerOsStore {
  return {
    version: 1,
    isDemo: false,
    roster: [
      { id: "cesar", displayName: "Cesar Silva", shortName: "Cesar", active: true },
      { id: "alexis", displayName: "Alexis Franco", shortName: "Alexis", active: true },
      { id: "sebas", displayName: "Sebastian Guardado", shortName: "Sebas", active: true },
      { id: "rami", displayName: "Ramiro Almaraz", shortName: "Rami", active: true },
      { id: "sunny", displayName: "Soni Vilingia", shortName: "Sunny", active: true },
      {
        id: "lou",
        displayName: "Loublendzz",
        shortName: "Lou",
        active: true,
        notes: "Shadow training only if Lou agrees",
      },
    ],
    tasks: buildTemplateTasks({ demo: false }),
    metrics: [],
    importBatches: [],
    content: [],
    recruits: [],
    financeAggregates: [],
    accountabilityMisses: [],
    coachingNotes: [],
    proposals: [],
    notifications: [],
    agentRuns: [],
    threads: [],
    playbook: [
      {
        id: "pb_shared_ops",
        title: "Shared ops standards",
        body: "Named opener and backup daily. Five clean hot towels when available. Rebooking offered before cape off. Family checkout verified. No blanket employee-style controls over independent barbers.",
        tags: ["ops", "floor", "rebook"],
        approvedBy: "alexis",
        approvedAt: new Date().toISOString(),
        version: 1,
        visibility: "shared",
      },
      {
        id: "pb_growth",
        title: "Growth content rules",
        body: "Use approved footage/consent only. Track Instagram, Google, referral, unknown. Never invent social metrics or publish automatically.",
        tags: ["content", "growth"],
        approvedBy: "cesar",
        approvedAt: new Date().toISOString(),
        version: 1,
        visibility: "shared",
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

export function seedDemoOwnerStore(): OwnerOsStore {
  const base = createEmptyOwnerStore();
  base.isDemo = true;
  base.tasks = buildTemplateTasks({ demo: true });
  base.metrics = [
    {
      id: "demo_m1",
      date: "2026-12-22",
      barberId: "alexis",
      source: "demo_csv",
      eligibleCompletedVisits: 8,
      rebookingOffers: 7,
      confirmedImmediateNextVisits: 5,
      newClients: 2,
      returningClients: 6,
      cancellations: 1,
      noShows: 0,
      availableSlots: 10,
      contentPosted: 0,
      approvedPhotos: 1,
      firstTimeEligibleCohort: null,
      firstTimeReturnedInWindow: null,
      returnWindowDays: 30,
      importedAt: new Date().toISOString(),
      importBatchId: null,
    },
    {
      id: "demo_m2",
      date: "2026-12-22",
      barberId: "sebas",
      source: "demo_csv",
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
  ];
  base.content = [
    {
      id: id("cnt"),
      title: "[DEMO] Shop vibe reel — approved cut footage only",
      stage: "edit",
      source: "instagram",
      owner: "cesar",
      notes: "Demo item — not real footage claim",
      nextFollowUpAt: isoDaysFromToday(1),
      inquiryCount: null,
      bookingCount: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      history: [{ at: new Date().toISOString(), by: "cesar", note: "Seeded demo" }],
    },
  ];
  base.recruits = [
    {
      id: id("rec"),
      name: "[DEMO] Experienced barber lead",
      stage: "contacted",
      owner: "cesar",
      notes: "Demo only — no outbound message sent",
      nextFollowUpAt: isoDaysFromToday(2),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      outreachLog: [
        {
          at: new Date().toISOString(),
          by: "cesar",
          note: "Logged interest only — messaging never automatic",
        },
      ],
    },
  ];
  base.coachingNotes = [
    {
      id: id("coach"),
      barberId: "sebas",
      ownerId: "alexis",
      weekStart: "2026-12-22",
      goal: "Offer rebook before cape off",
      ownerSupport: "Role-play two checkouts Tuesday",
      nextReviewAt: isoDaysFromToday(7),
      note: "[DEMO] Owner-only coaching note",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];
  base.updatedAt = new Date().toISOString();
  return base;
}

function buildTemplateTasks(opts: { demo: boolean }): OwnerTask[] {
  const prefix = opts.demo ? "[DEMO] " : "";
  const tasks: OwnerTask[] = [];

  const push = (
    title: string,
    assignee: OwnerTask["assignee"],
    category: OwnerTask["category"],
    recurrence: OwnerTask["recurrence"],
    templateKey: string,
    dueOffset: number,
    createdBy: "cesar" | "alexis",
  ) => {
    tasks.push({
      id: id("tsk"),
      title: `${prefix}${title}`,
      assignee,
      createdBy,
      category,
      status: "open",
      dueAt: isoDaysFromToday(dueOffset, assignee === "shared" ? 17 : 20),
      recurrence,
      templateKey,
      blockedReason: null,
      blockedNextAction: null,
      evidenceNotes: null,
      completedAt: null,
      verifiedBy: null,
      cesarPrivate: false,
      history: [hist(createdBy, "created", "Seeded from checklist template")],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  };

  for (const title of CHECKLIST_TEMPLATES.alexis_daily) {
    push(title, "alexis", "operations", "daily", "alexis_daily", 0, "alexis");
  }
  for (const title of CHECKLIST_TEMPLATES.cesar_daily) {
    push(title, "cesar", "growth", "daily", "cesar_daily", 0, "cesar");
  }
  for (const title of CHECKLIST_TEMPLATES.alexis_weekly) {
    push(title, "alexis", "retention", "weekly", "alexis_weekly", 3, "alexis");
  }
  for (const title of CHECKLIST_TEMPLATES.cesar_weekly) {
    push(title, "cesar", "content", "weekly", "cesar_weekly", 3, "cesar");
  }
  for (const title of CHECKLIST_TEMPLATES.shared_sunday) {
    push(title, "shared", "shared", "sunday_review", "shared_sunday", 3, "cesar");
  }

  // Overdue example for demo Today view
  if (opts.demo) {
    tasks.push({
      id: id("tsk"),
      title: "[DEMO] Overdue: confirm Monday Dec 28 executive coverage",
      assignee: "shared",
      createdBy: "cesar",
      category: "shared",
      status: "open",
      dueAt: isoDaysFromToday(-1, 12),
      recurrence: "once",
      templateKey: null,
      history: [hist("cesar", "created")],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }

  // Cesar-only private — never on Alexis / shared screens (e.g. personal rent follow-ups)
  tasks.push({
    id: id("tsk"),
    title: `${prefix}Private Cesar follow-up (not shared)`,
    description: "Cesar handles personally — not for team/shared boards",
    assignee: "cesar",
    createdBy: "cesar",
    category: "finance",
    status: "open",
    dueAt: isoDaysFromToday(2, 11),
    recurrence: "once",
    templateKey: null,
    cesarPrivate: true,
    history: [hist("cesar", "created", "cesarPrivate seeded")],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  return tasks;
}
