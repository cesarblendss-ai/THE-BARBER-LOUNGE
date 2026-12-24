/** Owner Operating System — private Cesar / Alexis ops (not public). */

export type OwnerId = "cesar" | "alexis";

export type TaskStatus = "open" | "in_progress" | "blocked" | "done";
export type TaskCategory =
  | "operations"
  | "retention"
  | "floor"
  | "growth"
  | "content"
  | "recruiting"
  | "finance"
  | "system"
  | "shared";

export type Recurrence = "once" | "daily" | "weekly" | "sunday_review";

export type TaskEventType =
  | "created"
  | "status_changed"
  | "note_added"
  | "blocked"
  | "unblocked"
  | "completed"
  | "reopened"
  | "reassigned"
  | "evidence_added";

export type OwnerTask = {
  id: string;
  title: string;
  description?: string;
  assignee: OwnerId | "shared";
  createdBy: OwnerId;
  category: TaskCategory;
  status: TaskStatus;
  dueAt: string | null;
  recurrence: Recurrence;
  templateKey?: string | null;
  blockedReason?: string | null;
  blockedNextAction?: string | null;
  /** What proof is expected when marking done */
  evidenceRequired?: string | null;
  evidenceNotes?: string | null;
  completedAt?: string | null;
  verifiedBy?: OwnerId | null;
  /** Cesar-only private flag — never show on Alexis/shared screens */
  cesarPrivate?: boolean;
  history: TaskEvent[];
  createdAt: string;
  updatedAt: string;
};

export type TaskEvent = {
  id: string;
  at: string;
  by: OwnerId;
  type: TaskEventType;
  note?: string | null;
  fromStatus?: TaskStatus | null;
  toStatus?: TaskStatus | null;
};

export type BarberRosterEntry = {
  id: string;
  displayName: string;
  shortName: string;
  active: boolean;
  notes?: string | null;
};

export type BarberDayMetrics = {
  id: string;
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
  /** Retail / product units sold (manual or imported aggregate) */
  productsSold: number | null;
  approvedPhotos: number | null;
  /** Cohort: first-time clients in period who returned within returnWindowDays */
  firstTimeEligibleCohort: number | null;
  firstTimeReturnedInWindow: number | null;
  returnWindowDays: number | null;
  importedAt: string;
  importBatchId: string | null;
};

export type ImportBatch = {
  id: string;
  uploadedBy: OwnerId;
  uploadedAt: string;
  filename: string;
  rowCount: number;
  acceptedCount: number;
  duplicateCount: number;
  errorCount: number;
  previewHash: string;
  confirmed: boolean;
  errors: string[];
  isDemo: boolean;
  /** Server-held preview rows — confirm must use these, never client-supplied bodies */
  previewRows?: unknown[] | null;
};

export type ContentStage =
  | "idea"
  | "footage_received"
  | "edit"
  | "approved"
  | "scheduled"
  | "published";

export type AttributionSource = "instagram" | "google" | "referral" | "unknown";

export type ContentItem = {
  id: string;
  title: string;
  stage: ContentStage;
  source: AttributionSource;
  owner: OwnerId;
  /** Barber featured / who filmed — roster id or null for shop-wide */
  barberId?: string | null;
  notes?: string | null;
  nextFollowUpAt?: string | null;
  inquiryCount: number | null;
  bookingCount: number | null;
  /** Manual engagement — never invent; null = unknown */
  views: number | null;
  comments: number | null;
  createdAt: string;
  updatedAt: string;
  history: Array<{ at: string; by: OwnerId; note: string }>;
};

export type RecruitStage =
  | "lead"
  | "contacted"
  | "interview"
  | "fit_confirmed"
  | "agreement";

export type RecruitWorkSetting = "garage" | "shop" | "mobile" | "unknown";

export type RecruitLead = {
  id: string;
  name: string;
  stage: RecruitStage;
  owner: OwnerId;
  notes?: string | null;
  nextFollowUpAt?: string | null;
  /** Public Booksy-style price band for targeting — not verified income */
  priceBand?: string | null;
  workSetting?: RecruitWorkSetting | null;
  /** Public handle / area hint only — no client PII */
  publicHandle?: string | null;
  /** Did they answer outreach? Manual log only */
  replied?: boolean;
  /** Copy/paste draft — never auto-sent */
  draftOutreach?: string | null;
  sourceUrl?: string | null;
  createdAt: string;
  updatedAt: string;
  /** Never auto-send messages — log only */
  outreachLog: Array<{ at: string; by: OwnerId; note: string }>;
};

export type FinanceAggregate = {
  id: string;
  weekStart: string;
  label: string;
  amountCents: number | null;
  verifiedBy: OwnerId;
  verifiedAt: string;
  notes?: string | null;
  cesarPrivate?: boolean;
};

export type AccountabilityMiss = {
  id: string;
  weekStart: string;
  description: string;
  loggedBy: OwnerId;
  loggedAt: string;
  voluntaryContributionCents: number | null;
  bothOwnersApproved: boolean;
};

export type CoachingNote = {
  id: string;
  barberId: string;
  ownerId: OwnerId;
  weekStart: string;
  goal: string | null;
  ownerSupport: string | null;
  nextReviewAt: string | null;
  note: string;
  createdAt: string;
  updatedAt: string;
};

export type ProposedActionKind =
  | "create_task"
  | "coaching_plan"
  | "content_brief"
  | "recruitment_draft"
  | "weekly_review"
  | "schedule_job";

export type ProposedActionState =
  | "proposed"
  | "approved"
  | "rejected"
  | "executed"
  | "failed"
  | "expired";

export type ProposedAction = {
  id: string;
  kind: ProposedActionKind;
  title: string;
  summary: string;
  /** Immutable validated payload — revalidated at execution */
  payload: Record<string, unknown>;
  payloadVersion: number;
  proposedBy: OwnerId | "system";
  proposedAt: string;
  expiresAt: string;
  state: ProposedActionState;
  decidedBy?: OwnerId | null;
  decidedAt?: string | null;
  executedAt?: string | null;
  executionResult?: string | null;
  idempotencyKey: string;
  /** Never show Cesar-private proposals to Alexis */
  cesarPrivate?: boolean;
  sourceThreadId?: string | null;
  sourceRunId?: string | null;
};

export type NotificationKind =
  | "approval"
  | "overdue"
  | "import_error"
  | "missing_data"
  | "agent_result"
  | "decision";

export type OwnerNotification = {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  ownerId: OwnerId | "shared";
  href?: string | null;
  relatedId?: string | null;
  createdAt: string;
  readAt?: string | null;
  snoozedUntil?: string | null;
  cesarPrivate?: boolean;
};

export type AgentRunState =
  | "queued"
  | "running"
  | "waiting_approval"
  | "succeeded"
  | "failed";

export type AgentRun = {
  id: string;
  agent: "operations" | "performance" | "executive_review" | "assistant" | "growth" | "recruiting";
  trigger: "manual" | "schedule" | "import" | "chat";
  state: AgentRunState;
  ownerScope: OwnerId | "shared";
  startedAt: string;
  finishedAt?: string | null;
  inputSummary: string;
  outputSummary?: string | null;
  error?: string | null;
  attempts?: number;
  idempotencyKey?: string | null;
  scheduleId?: string | null;
  toolEvents: Array<{ at: string; tool: string; ok: boolean; detail: string }>;
  proposalIds: string[];
  simulated: boolean;
};

export type ScheduleJobKind = "daily_review" | "overdue_scan" | "weekly_performance";

/** Persistent schedule definitions — executed by worker tick / run-now, not browser setInterval. */
export type OwnerSchedule = {
  id: string;
  kind: ScheduleJobKind;
  label: string;
  /** Cron-like human label in America/Los_Angeles */
  cadenceLabel: string;
  ownerScope: OwnerId | "shared";
  enabled: boolean;
  /** ISO next eligible run (LA intent; stored as UTC ISO) */
  nextRunAt: string | null;
  lastRunAt?: string | null;
  lastRunId?: string | null;
  lastError?: string | null;
  /** Pause without deleting */
  paused?: boolean;
};

export type AssistantMessage = {
  id: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  at: string;
  toolName?: string | null;
  toolResultId?: string | null;
  proposalIds?: string[];
  citations?: Array<{ label: string; id: string }>;
  simulated?: boolean;
};

export type AssistantThread = {
  id: string;
  ownerId: OwnerId;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: AssistantMessage[];
  cesarPrivate?: boolean;
};

export type PlaybookEntry = {
  id: string;
  title: string;
  body: string;
  tags: string[];
  approvedBy: OwnerId;
  approvedAt: string;
  version: number;
  /** Shared ops facts only — never Christian rent / Cesar-private */
  visibility: "shared" | "cesar";
};

export type OwnerOsStore = {
  version: 1;
  isDemo: boolean;
  roster: BarberRosterEntry[];
  tasks: OwnerTask[];
  metrics: BarberDayMetrics[];
  importBatches: ImportBatch[];
  content: ContentItem[];
  recruits: RecruitLead[];
  financeAggregates: FinanceAggregate[];
  accountabilityMisses: AccountabilityMiss[];
  coachingNotes: CoachingNote[];
  /** Agentic extensions (additive; older stores migrate on read) */
  proposals: ProposedAction[];
  notifications: OwnerNotification[];
  agentRuns: AgentRun[];
  threads: AssistantThread[];
  playbook: PlaybookEntry[];
  schedules: OwnerSchedule[];
  updatedAt: string;
};
