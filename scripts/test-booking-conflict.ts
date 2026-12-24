/**
 * Unit checks for booking-conflict helpers (no live Booksy required).
 * Run: npx tsx scripts/test-booking-conflict.ts
 */
import assert from "node:assert/strict";

import { parseClockDisplay } from "../src/lib/booksy-availability";

{
  assert.deepEqual(parseClockDisplay("10:00 AM"), { hour: 10, minute: 0 });
  assert.deepEqual(parseClockDisplay("11:45 AM"), { hour: 11, minute: 45 });
  assert.deepEqual(parseClockDisplay("1:00 PM"), { hour: 13, minute: 0 });
  assert.equal(parseClockDisplay("nope"), null);
}

console.log("test-booking-conflict: ok");
