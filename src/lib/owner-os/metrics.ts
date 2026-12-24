import type { BarberDayMetrics } from "@/lib/owner-os/types";

export type RateResult = {
  value: number | null;
  numerator: number | null;
  denominator: number | null;
  unavailableReason: string | null;
};

function rate(numerator: number | null, denominator: number | null, label: string): RateResult {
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
      unavailableReason: `${label}: denominator is 0 — no eligible completed visits`,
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
export function rebookRate(row: Pick<BarberDayMetrics, "confirmedImmediateNextVisits" | "eligibleCompletedVisits">): RateResult {
  return rate(row.confirmedImmediateNextVisits, row.eligibleCompletedVisits, "rebook%");
}

/** Offer % = offers / eligible completed visits */
export function offerRate(row: Pick<BarberDayMetrics, "rebookingOffers" | "eligibleCompletedVisits">): RateResult {
  return rate(row.rebookingOffers, row.eligibleCompletedVisits, "offer%");
}

/**
 * Actual retention = returned-in-window / fully matured first-time cohort.
 * Do not confuse with future booking (rebook%). Missing cohort fields → unavailable.
 */
export function actualRetentionRate(
  row: Pick<
    BarberDayMetrics,
    "firstTimeReturnedInWindow" | "firstTimeEligibleCohort" | "returnWindowDays"
  >,
): RateResult {
  if (row.returnWindowDays == null) {
    return {
      value: null,
      numerator: row.firstTimeReturnedInWindow,
      denominator: row.firstTimeEligibleCohort,
      unavailableReason: "actual retention: return window not documented",
    };
  }
  return rate(
    row.firstTimeReturnedInWindow,
    row.firstTimeEligibleCohort,
    `actual retention (${row.returnWindowDays}d)`,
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

export function aggregateMetrics(rows: BarberDayMetrics[]): {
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
  /** Alias for owners: clients rebooked = confirmed next visits */
  clientsRebooked: number | null;
  /** Alias for owners: videos made = content posted */
  videosMade: number | null;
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
    rebook: rebookRate(base),
    offer: offerRate(base),
    retention: actualRetentionRate(base),
  };
}

export function formatPct(rateResult: RateResult): string {
  if (rateResult.value == null) return "n/a";
  return `${Math.round(rateResult.value * 1000) / 10}%`;
}
