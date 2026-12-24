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
  | "schedule_job"
  | "knowledge_accept"
  | "experiment";

export type KnowledgeVerificationState =
  | "proposed"
  | "accepted"
  | "corrected"
  | "rejected"
  | "stale";

export type KnowledgeSourceKind =
  | "owner_reported"
  | "staff_observation"
  | "public_snapshot"
  | "verified_import"
  | "draft_proposal"
  | "synthetic_demo";

export type KnowledgeFact = {
  id: string;
  stableKey: string;
  category: string;
  label: string;
  /** Canonical JSON-serializable value */
  value: unknown;
  previousValue?: unknown;
  valueType: "string" | "number" | "boolean" | "object" | "null";
  unit?: string | null;
  sourceKind: KnowledgeSourceKind;
  sourceId?: string | null;
  visibility: "shared" | "cesar";
  verificationState: KnowledgeVerificationState;
  effectiveDate: string;
  version: number;
  notes?: string | null;
  proposedAt: string;
  decidedBy?: OwnerId | null;
  decidedAt?: string | null;
  /** Isolated demo namespace — never mix into live assistant context */
  namespace: "live" | "demo" | "seed_inbox";
};

export type DecisionCategory = "DO" | "ADD" | "REMOVE" | "PIVOT" | "INSUFFICIENT_EVIDENCE";

/** Owner decision / experiment — distinct from tasks. */
export type DecisionRecord = {
  id: string;
  stableKey?: string | null;
  category: DecisionCategory;
  title: string;
  /** Observation vs interpretation vs recommendation */
  layer: "observation" | "interpretation" | "recommendation" | "decision";
  evidenceIds: string[];
  hypothesis: string | null;
  decisionOwner: OwnerId | "shared";
  proposedIntervention: string | null;
  kpi: string | null;
  measurementPeriodDays: number | null;
  /** Target, not a prediction */
  expectedTarget: string | null;
  effort: "low" | "medium" | "high" | null;
  dependency: string | null;
  confidence: "low" | "medium" | "high" | null;
  downside: string | null;
  reviewDate: string | null;
  status: "proposed" | "approved" | "active" | "kept" | "adjusted" | "stopped" | "rejected";
  baselineNote?: string | null;
  learningNote?: string | null;
  linkedTaskIds: string[];
  linkedProposalIds: string[];
  cesarPrivate?: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy: OwnerId | "system";
};

/** Owner-approved metric definition — required before mature retention calc. */
export type MetricPolicy = {
  metricDefinitionVersion: string;
  /** null until explicitly approved — blocks mature-cohort retention */
  retentionHorizonDays: number | null;
  retentionHorizonApprovedBy: OwnerId | null;
  retentionHorizonApprovedAt: string | null;
  notes?: string | null;
};

export type CompetitorEvidence = {
  id: string;
  stableKey: string;
  area: string;
  comparableService: string;
  advertisedPriceUsd: number | null;
  advertisedPriceBandUsd?: [number, number] | null;
  durationMinutes?: number | null;
  sourceUrl: string | null;
  accessedAt: string | null;
  sourceAgeDays?: number | null;
  bookingFunnel?: string | null;
  positioning?: string | null;
  notes?: string | null;
  visibility: "shared";
  verificationState: KnowledgeVerificationState;
  namespace: "live" | "demo" | "seed_inbox";
};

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
  /** SHA-256 of canonical JSON payload — rechecked at execution */
  payloadHash?: string | null;
  proposedBy: OwnerId | "system";
  proposedAt: string;
  expiresAt: string;
  state: ProposedActionState;
  decidedBy?: OwnerId | null;
  decidedAt?: string | null;
  executedAt?: string | null;
  executionResult?: string | null;
  /** Prior execution receipt for idempotent replay */
  executionReceiptId?: string | null;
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
  knowledge: KnowledgeFact[];
  decisions: DecisionRecord[];
  competitorEvidence: CompetitorEvidence[];
  metricPolicy: MetricPolicy;
  /** Last successful worker/tick heartbeat (ISO) — UI staleness check */
  workerHeartbeatAt?: string | null;
  updatedAt: string;
};
