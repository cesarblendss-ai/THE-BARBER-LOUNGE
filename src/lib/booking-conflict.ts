/**
 * Absolute rule: never create or accept a booking that conflicts with an
 * already-taken chair time. Fail closed when the live calendar cannot be verified.
 *
 * Standing rule (Cesar, 2026-12-23): no double bookings — ever.
 * See docs/team-memory/no-double-booking.md
 */

import { resolveBooksyStafferId } from "@/lib/booksy-handoff";
import {
  BOOKSY_ANY_STAFFER_ID,
  fetchBooksyTimeSlots,
  parseClockDisplay,
} from "@/lib/booksy-availability";
import { BOOKSY_SERVICE_VARIANT } from "@/lib/booksy";
import { normalizeBarberKey } from "@/lib/busy-blocks";

export type ConflictCheckResult =
  | { ok: true; source: "booksy" }
  | { ok: false; reason: "slot_taken" | "calendar_unavailable"; detail?: string };

/**
 * Re-check Booksy live open slots for this exact date + clock time + barber.
 * Returns calendar_unavailable (fail closed) if Booksy cannot be reached.
 */
export async function assertBooksySlotOpen(input: {
  slotDate: string;
  preferredTime: string;
  barberName?: string | null;
  serviceVariantId?: string | number;
}): Promise<ConflictCheckResult> {
  const clock = parseClockDisplay(input.preferredTime);
  if (!clock) {
    return { ok: false, reason: "slot_taken", detail: "unparseable_time" };
  }

  const barberKey = normalizeBarberKey(input.barberName);
  const stafferId = barberKey
    ? Number(resolveBooksyStafferId(barberKey) ?? NaN)
    : BOOKSY_ANY_STAFFER_ID;

  if (barberKey && !Number.isFinite(stafferId)) {
    // Named barber with no Booksy id — cannot safely verify; fail closed.
    return {
      ok: false,
      reason: "calendar_unavailable",
      detail: `no_booksy_staffer_id:${barberKey}`,
    };
  }

  const result = await fetchBooksyTimeSlots({
    stafferId: Number.isFinite(stafferId) ? stafferId : BOOKSY_ANY_STAFFER_ID,
    serviceVariantId: input.serviceVariantId ?? BOOKSY_SERVICE_VARIANT.signatureHaircut,
    startDate: input.slotDate,
    endDate: input.slotDate,
  });

  if (!result.ok) {
    console.error("[booking-conflict] Booksy verify failed — refusing book", result.error);
    return {
      ok: false,
      reason: "calendar_unavailable",
      detail: result.error,
    };
  }

  const day = result.days.find((d) => d.date === input.slotDate);
  const open = day?.slots.some((s) => s.hour === clock.hour && s.minute === clock.minute);
  if (!open) {
    return {
      ok: false,
      reason: "slot_taken",
      detail: "not_open_on_booksy",
    };
  }

  return { ok: true, source: "booksy" };
}
