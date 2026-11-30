// ════════════════════════════════════════════════════════════════════════
// src/session/hall-works-sections.js — THE HALL'S WORKS, READ SAFELY (lane/sw3-works-client; 12-targets 9.5, 11-build-audit SW-3).
//
// PURE. Reads the `hall_works` section (1099-hall-work-buy.sql hr_hall_works_view, the same on every hero of the account) and answers
// in the shape the House draws, or null when the server sent none (the House then shows no works and offers nothing):
//   { owned, count, open, missing, level, perDay, boughtToday, available, why,
//     next: { work, price } | null, last: { work, atMs } | null, rule: true | false | null }
// `rule` is the account's standing works rule (1103-works-rule-switch.sql): on, off, or null (never answered: no switch).
// Every number is the server's: the price is its quote at the company's top hero's Level, the gate (`open`, `available`, `why`) its own.
// Nothing is filled in; a malformed field reads as unknown, which turns the Buy off.
// ════════════════════════════════════════════════════════════════════════

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const count = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);
const WHY = Object.freeze(['works_complete', 'hall_incomplete', 'work_daily_cap', 'catalogue_missing']);

/** The server's clock as ms from a timestamptz the section sent, or null. */
function msOf(v) {
  const ms = typeof v === 'string' ? Date.parse(v) : Number.isFinite(v) ? v : NaN;
  return Number.isFinite(ms) ? ms : null;
}

/** `hall_works` as the House draws it, or null with no section. */
export function hallWorksOf(cs) {
  const w = cs && typeof cs.read === 'function' ? cs.read('hall_works') : null;
  if (!isObj(w)) return null;
  const owned = count(w.owned), total = count(w.count);
  if (owned === null || total === null) return null;
  const n = isObj(w.next) ? w.next : null;
  const next = n && count(n.work) === owned && count(n.price) !== null && n.price > 0 ? { work: n.work, price: n.price } : null;
  const l = isObj(w.last) ? w.last : null;
  const last = l && count(l.work) !== null && msOf(l.at) !== null ? { work: l.work, atMs: msOf(l.at) } : null;
  return {
    owned, count: total, open: w.open === true, missing: count(w.missing), level: count(w.level),
    perDay: count(w.per_day), boughtToday: count(w.bought_today),
    available: w.available === true && !!next, why: WHY.includes(w.why) ? w.why : null, next, last,
    rule: typeof w.rule === 'boolean' ? w.rule : null,
  };
}
