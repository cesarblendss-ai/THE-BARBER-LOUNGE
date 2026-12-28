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
  const owner = await getOwnerFromRequest(request);
  if (!owner) return unauthorizedOwnerResponse();

  const store = await readOwnerStore();
  const thisWeek = weekStartYmd();
  const priorWeek = addDaysYmd(thisWeek, -7);
  const thisEnd = addDaysYmd(thisWeek, 6);
  const priorEnd = addDaysYmd(priorWeek, 6);
  const barberId = request.nextUrl.searchParams.get("barberId");

  const inRange = (date: string, start: string, end: string) => date >= start && date <= end;

  const coachingFor = (id: string) =>
    store.coachingNotes
      .filter((n) => n.barberId === id && n.ownerId === owner)
      .sort((a, b) => b.weekStart.localeCompare(a.weekStart));

  if (barberId) {
    const barber = store.roster.find((b) => b.id === barberId);
    if (!barber) return NextResponse.json({ error: "Barber not found" }, { status: 404 });
    const weekRows = store.metrics.filter(
      (m) => m.barberId === barber.id && inRange(m.date, thisWeek, thisEnd),
    );
    const priorRows = store.metrics.filter(
      (m) => m.barberId === barber.id && inRange(m.date, priorWeek, priorEnd),
    );
    const latestImportAt =
      store.importBatches.find((b) => b.confirmed)?.uploadedAt ??
      store.metrics.find((m) => m.barberId === barber.id)?.importedAt ??
      null;
    return NextResponse.json({
      owner,
      isDemo: store.isDemo,
      weekStart: thisWeek,
      priorWeekStart: priorWeek,
      barber,
      thisWeek: aggregateMetrics(weekRows, store.metricPolicy),
      priorWeek: aggregateMetrics(priorRows, store.metricPolicy),
      coaching: coachingFor(barber.id),
      latestImportAt,
      metricPolicy: store.metricPolicy,
      note:
        "Rebook = confirmed next / eligible completed. Retention = matured first-time cohort only when horizon approved. Never equate the two.",
    });
  }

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
        thisWeek: aggregateMetrics(weekRows, store.metricPolicy),
        priorWeek: aggregateMetrics(priorRows, store.metricPolicy),
        coaching: coachingFor(barber.id),
      };
    });

  return NextResponse.json({
    owner,
    isDemo: store.isDemo,
    metricPolicy: store.metricPolicy,
    weekStart: thisWeek,
    priorWeekStart: priorWeek,
    roster: store.roster,
    byBarber,
    note:
      "Owner scorecard: products sold, clients rebooked (confirmed next visits), videos made. Null = unknown, not zero. Open a barber for rebook vs retention rates.",
  });
}
