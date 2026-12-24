import { retentionPolicyReady } from "@/lib/owner-os/metric-policy";
import type { BarberDayMetrics, MetricPolicy } from "@/lib/owner-os/types";

export type RateResult = {
  value: number | null;
  numerator: number | null;
  denominator: number | null;
  unavailableReason: string | null;
};

function assertNonNegativeCount(n: number | null, label: string): string | null {
  if (n == null) return null;
  if (!Number.isInteger(n) || n < 0) {
    return `${label}: counts must be nonnegative integers`;
  }
  return null;
}

function rate(numerator: number | null, denominator: number | null, label: string): RateResult {
  const nErr = assertNonNegativeCount(numerator, label);
  const dErr = assertNonNegativeCount(denominator, label);
  if (nErr || dErr) {
    return {
      value: null,
      numerator,
      denominator,
      unavailableReason: nErr ?? dErr,
    };
  }
  if (numerator == null || denominator == null) {
    return {
      value: null,
      numerator,
      denominator,
      unavailableReason: `${label}: missing numerator or denominator (null ≠ 0)`,
    };
  }
  if (denominator <= 0) {
    return {
      value: null,
      numerator,
      denominator,
      unavailableReason: `${label}: denominator is 0 — unavailable`,
    };
  }
  if (numerator > denominator) {
    return {
      value: null,
      numerator,
      denominator,
      unavailableReason: `${label}: numerator ${numerator} > denominator ${denominator} — rejected`,
    };
  }
  return {
    value: numerator / denominator,
    numerator,
    denominator,
    unavailableReason: null,
  };
}

/** Rebook % = confirmed next appointments before leaving / eligible completed visits */
export function rebookRate(
  row: Pick<BarberDayMetrics, "confirmedImmediateNextVisits" | "eligibleCompletedVisits">,
): RateResult {
  return rate(row.confirmedImmediateNextVisits, row.eligibleCompletedVisits, "rebook%");
}

/** Offer % = offers / eligible completed visits */
export function offerRate(
  row: Pick<BarberDayMetrics, "rebookingOffers" | "eligibleCompletedVisits">,
): RateResult {
  return rate(row.rebookingOffers, row.eligibleCompletedVisits, "offer%");
}

/**
 * Actual retention = returned-in-window / fully matured first-time cohort.
 * Requires owner-approved retention horizon on MetricPolicy — 30/45 drafts are not policy.
 */
export function actualRetentionRate(
  row: Pick<
    BarberDayMetrics,
    "firstTimeReturnedInWindow" | "firstTimeEligibleCohort" | "returnWindowDays"
  >,
  policy?: MetricPolicy | null,
): RateResult {
  if (!retentionPolicyReady(policy)) {
    return {
      value: null,
      numerator: row.firstTimeReturnedInWindow,
      denominator: row.firstTimeEligibleCohort,
      unavailableReason:
        "actual retention: retention horizon not owner-approved (30d/45d drafts are proposals only)",
    };
  }
  const approved = policy!.retentionHorizonDays!;
  if (row.returnWindowDays == null) {
    return {
      value: null,
      numerator: row.firstTimeReturnedInWindow,
      denominator: row.firstTimeEligibleCohort,
      unavailableReason: "actual retention: row return window not documented",
    };
  }
  if (row.returnWindowDays !== approved) {
    return {
      value: null,
      numerator: row.firstTimeReturnedInWindow,
      denominator: row.firstTimeEligibleCohort,
      unavailableReason: `actual retention: row window ${row.returnWindowDays}d ≠ approved ${approved}d — comparison unavailable`,
    };
  }
  return rate(
    row.firstTimeReturnedInWindow,
    row.firstTimeEligibleCohort,
    `actual retention (${approved}d)`,
  );
}

export function sumNullable(values: Array<number | null | undefined>): number | null {
  let any = false;
  let total = 0;
  for (const v of values) {
    if (v == null) continue;
    any = true;
    total += v;
  }
  return any ? total : null;
}

export function aggregateMetrics(
  rows: BarberDayMetrics[],
  policy?: MetricPolicy | null,
): {
  eligibleCompletedVisits: number | null;
  rebookingOffers: number | null;
  confirmedImmediateNextVisits: number | null;
  newClients: number | null;
  returningClients: number | null;
  cancellations: number | null;
  noShows: number | null;
  availableSlots: number | null;
  contentPosted: number | null;
  productsSold: number | null;
  approvedPhotos: number | null;
  firstTimeEligibleCohort: number | null;
  firstTimeReturnedInWindow: number | null;
  clientsRebooked: number | null;
  videosMade: number | null;
  metricDefinitionVersion: string | null;
  rebook: RateResult;
  offer: RateResult;
  retention: RateResult;
} {
  const eligibleCompletedVisits = sumNullable(rows.map((r) => r.eligibleCompletedVisits));
  const rebookingOffers = sumNullable(rows.map((r) => r.rebookingOffers));
  const confirmedImmediateNextVisits = sumNullable(rows.map((r) => r.confirmedImmediateNextVisits));
  const newClients = sumNullable(rows.map((r) => r.newClients));
  const returningClients = sumNullable(rows.map((r) => r.returningClients));
  const cancellations = sumNullable(rows.map((r) => r.cancellations));
  const noShows = sumNullable(rows.map((r) => r.noShows));
  const availableSlots = sumNullable(rows.map((r) => r.availableSlots));
  const contentPosted = sumNullable(rows.map((r) => r.contentPosted));
  const productsSold = sumNullable(rows.map((r) => r.productsSold));
  const approvedPhotos = sumNullable(rows.map((r) => r.approvedPhotos));
  // Group rates: sum compatible numerators / sum compatible denominators (not avg of %).
  const firstTimeEligibleCohort = sumNullable(rows.map((r) => r.firstTimeEligibleCohort));
  const firstTimeReturnedInWindow = sumNullable(rows.map((r) => r.firstTimeReturnedInWindow));
  const returnWindowDays =
    rows.find((r) => r.returnWindowDays != null)?.returnWindowDays ?? null;

  const base = {
    eligibleCompletedVisits,
    rebookingOffers,
    confirmedImmediateNextVisits,
    firstTimeEligibleCohort,
    firstTimeReturnedInWindow,
    returnWindowDays,
  };

  return {
    eligibleCompletedVisits,
    rebookingOffers,
    confirmedImmediateNextVisits,
    newClients,
    returningClients,
    cancellations,
    noShows,
    availableSlots,
    contentPosted,
    productsSold,
    approvedPhotos,
    firstTimeEligibleCohort,
    firstTimeReturnedInWindow,
    clientsRebooked: confirmedImmediateNextVisits,
    videosMade: contentPosted,
    metricDefinitionVersion: policy?.metricDefinitionVersion ?? null,
    rebook: rebookRate(base),
    offer: offerRate(base),
    retention: actualRetentionRate(base, policy),
  };
}

export function formatPct(rateResult: number | null | RateResult): string {
  if (rateResult == null) return "n/a";
  if (typeof rateResult === "object") {
    if (rateResult.value == null) return "n/a";
    return `${Math.round(rateResult.value * 1000) / 10}%`;
  }
  return `${Math.round(rateResult * 1000) / 10}%`;
}
