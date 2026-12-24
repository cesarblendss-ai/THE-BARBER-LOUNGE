import { NextRequest, NextResponse } from "next/server";

import { getOwnerFromRequest, unauthorizedOwnerResponse } from "@/lib/owner-os/auth";
import { aggregateMetrics } from "@/lib/owner-os/metrics";
import { readOwnerStore } from "@/lib/owner-os/store";

export const runtime = "nodejs";

function weekStartYmd(d = new Date()): string {
  const x = new Date(d);
  const day = x.getDay();
  x.setDate(x.getDate() - day);
  return x.toISOString().slice(0, 10);
}

function addDaysYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(y, m - 1, d, 12);
  dt.setDate(dt.getDate() + days);
  return dt.toISOString().slice(0, 10);
}

export async function GET(request: NextRequest) {
  const owner = getOwnerFromRequest(request);
  if (!owner) return unauthorizedOwnerResponse();

  const store = await readOwnerStore();
  const thisWeek = weekStartYmd();
  const priorWeek = addDaysYmd(thisWeek, -7);
  const thisEnd = addDaysYmd(thisWeek, 6);
  const priorEnd = addDaysYmd(priorWeek, 6);

  const inRange = (date: string, start: string, end: string) => date >= start && date <= end;

  const byBarber = store.roster
    .filter((b) => b.active)
    .map((barber) => {
      const weekRows = store.metrics.filter(
        (m) => m.barberId === barber.id && inRange(m.date, thisWeek, thisEnd),
      );
      const priorRows = store.metrics.filter(
        (m) => m.barberId === barber.id && inRange(m.date, priorWeek, priorEnd),
      );
      return {
        barber,
        thisWeek: aggregateMetrics(weekRows),
        priorWeek: aggregateMetrics(priorRows),
        coaching:
          owner === "cesar" || owner === "alexis"
            ? store.coachingNotes.filter((n) => n.barberId === barber.id && n.ownerId === owner)
            : [],
      };
    });

  return NextResponse.json({
    owner,
    isDemo: store.isDemo,
    weekStart: thisWeek,
    priorWeekStart: priorWeek,
    roster: store.roster,
    byBarber,
    note:
      "Rebook% = confirmed next before leaving / eligible completed. Offer% = offers / eligible completed. Actual retention uses matured first-time cohorts only — null means unavailable, not zero.",
  });
}
