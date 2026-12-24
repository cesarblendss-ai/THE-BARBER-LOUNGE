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
  notes?: string | null;
  nextFollowUpAt?: string | null;
  inquiryCount: number | null;
  bookingCount: number | null;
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

export type RecruitLead = {
  id: string;
  name: string;
  stage: RecruitStage;
  owner: OwnerId;
  notes?: string | null;
  nextFollowUpAt?: string | null;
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
  updatedAt: string;
};
