// ════════════════════════════════════════════════════════════════════════
// tests/_tick-mark.mjs — A HARNESS STARTS A TICK WINDOW AT A MARK EXACTLY AS THE EDGE DOES (lane/us-clock-class, 2026-12-05).
//
// The world tick's fence (hr_tick_settle) compares a window's start with the character's mark in MICROSECONDS: one microsecond
// early is `window_already_settled`, by design (the watermark CAS). A mark written by now() carries microseconds on PostgreSQL 17
// and, since lane/us-clock-replay, on every replay. The edge never re-spells a mark: it reads it off the fence's own refusal
// (probeWatermark) and binds a window that starts AT it with that text (tick-contract.js fenceWindowFrom, live since 11-01, the
// fix for 21.9 h of refusals after a set_activity), and the keyset cursor stays in SQL (hr_tick_cron_run). A harness that read
// the mark into a JS Date and bound `toISOString()` cut it to the millisecond and was refused where production is paid: the
// reds of run 47475933443 (world-tick-channel-arm A1-A3, -presence-signal S2/S3, -shadow-chain SC-4, -double-pay D5,
// one-town-work-cut OTW-GOLD). The rule, one place: read a mark as the fence spells it (markSql), start a window with
// windowFrom, which IS the shipped binding.
// ════════════════════════════════════════════════════════════════════════
import { fenceWindowFrom } from '../supabase/functions/hr-accrue/tick-contract.js';

/** SQL for a stored instant as the fence spells it (jsonb's ISO text, microseconds kept). */
export const markSql = (col) => `(to_jsonb(${col}) #>> '{}')`;

/** The start of a window `offMs` past a mark (its markSql text), bound as tick.js binds it: at the mark, the mark's own text. */
export function windowFrom(markText, offMs = 0) {
  const ms = Date.parse(markText);
  return fenceWindowFrom(new Date(ms + offMs).toISOString(), ms, markText);
}
