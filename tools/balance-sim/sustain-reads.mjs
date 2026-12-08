// tools/balance-sim/sustain-reads.mjs — THE SUSTAIN READS OF ONE SETTLED WINDOW (Balance Lab phase 2; docs/design/redesign/07-balance-lab.md
// section 3.4: "most need counters the engine emits, not arithmetic in the tool").
//
// Shared by the cell runner (cell.mjs) and its browser twin (tools/balance-lab/lab-core.mjs), so the two read one source and the parity
// check holds them equal. Every number is the engine's own tally (src/core/hunt/tally.js, asked for its sustain block) on the settle's
// answer; this file only says which hero a number belongs to, where a window's HP anchors come from, and when a hero was short of mana
// at a party death.
//
//   sustainTotals(TALLY)                  a hero's running totals: the tally's sustain block (null on a tree from before the counters),
//                                         the hunted ms whose regeneration the answer cannot close, and shortAt { rule action: deaths }
//   noteSustainEvent(x, e)                a hero's mana waits and casts, kept for "short of mana at a death" (x: the hero's live state)
//   readSustainWindow(TALLY, out, c)      one window: the tally with each hero's HP anchors, folded into its totals; then each party death
//   sustainSummary(h)                     the hero's `sustain` field in the cell's answer (totals, so seeds add), or null
//
// HP ANCHORS. Both ends are read off the world, the engine's own HP: the unit book's at the window's start (out.units[id][2]) and the hero's
// unit in the world the window left (out.world, src/core/hunt/world-state.js) at its end, 0 at a death. Never the settle's delta.hp: that is
// the member's HP clamped under its state's max (hr-accrue accrue-hunt.js), and a cell that HOLDS its Level (cell.mjs holdLevel) re-seats the
// state at the held Level every window while the world keeps the hero at the max a Level gained inside an earlier window gave it (raise-only,
// combat-sim.js syncUnit). There the clamp cut HP no event moved and the window could not close: the Mill Cellar's LOW four at Level 1
// (hpPm 400) went 144 -> 160 in the world and 144 -> 150 in the settle, and the tally refused it. On a hunt that holds nothing the two agree
// (a Level is never lost inside a hunt, a death ends it, and hr_hunt_equip refuses a piece that lowers max HP). A hunt that ended another way
// this window has left the world (the hero goes home whole), so that window's regeneration is not read and its hunted time is booked as
// unread (`regenUnreadH`); so is a window whose answer carries no world for the hero.
// SHORT OF MANA AT A DEATH. A hero whose last word in the death explanation's window before a party death (src/data/hunt-tuning.js
// explainWindowMs, the window src/hunt-view/death-explain.js tells the player about) was a rule waiting for mana, with no cast of its own
// after that wait.
//
// PURE ESM. Bundled into the browser Lab (tools/balance-lab/build.mjs ALLOWED): it imports src/data and the world codec the settle it reads
// already bundles (hr-accrue accrue-hunt.js imports world-state.js).
import { HUNT_TUNING } from '../../src/data/hunt-tuning.js';
import { decodeStored } from '../../src/core/hunt/world-state.js';

const EXPLAIN_WINDOW_MS = HUNT_TUNING.explainWindowMs;

/* THE END ANCHOR (the header's HP ANCHORS): unit id -> its HP in the world the window left, a living hero's, else null. The world (JSON text
   or its object) is decoded once, on the first hero read; a world of another shape is none (decodeStored null), a malformed one throws. */
function worldEndHp(world) {
  let units = null;
  return (id) => {
    if (units === null) {
      const W = world ? decodeStored(typeof world === 'string' ? JSON.parse(world) : world) : null;
      units = new Map(W ? W.units.map((u) => [u.id, u]) : []);
    }
    const u = units.get(id);
    return u && u.alive === true && Number.isInteger(u.hp) ? u.hp : null;
  };
}

/** Does this tree's tally count sustain? */
export const sustainOn = (TALLY) => !!(TALLY && typeof TALLY.emptyTally === 'function' && TALLY.emptyTally().sustain);

/** A hero's running sustain totals. */
export function sustainTotals(TALLY) {
  return { sus: sustainOn(TALLY) ? TALLY.emptyTally().sustain : null, regenUnreadMs: 0, shortAt: {} };
}

/** A hero's live state learns its mana waits and casts (call for each event `e` the hero acted in). */
export function noteSustainEvent(x, e) {
  if (!x.waits) { x.waits = []; x.casts = []; }
  if (e.type === 'rule_wait' && e.why === 'mana') x.waits.push([e.atMs, String(e.rule_label || e.rule)]);
  else if (e.type === 'cast') x.casts.push(e.atMs);
}

/**
 * One settled window. `c` = { heroes: [hero totals with .key], byKey: { key: totals }, live: { key: live state }, unitKey: { unit id: key },
 * winFrom (the window's first instant) }. Totals carry .sus, .regenUnreadMs and .shortAt (sustainTotals).
 */
export function readSustainWindow(TALLY, out, c) {
  if (!sustainOn(TALLY)) return;
  const roster = { heroes: [], kinds: {}, sustain: true, hp: {} };
  for (const [id, b] of Object.entries(out.units || {})) roster.kinds[id] = b[0];
  const endHp = worldEndHp(out.world);
  for (const p of out.members) {
    const id = p.summary && p.summary.unitIdEver;
    if (!Number.isInteger(id)) continue;
    roster.heroes.push(id);
    const from = out.units && out.units[id] ? out.units[id][2] : null, died = ((p.summary && p.summary.deathLog) || []).length > 0;
    const to = died ? 0 : p.hunt && p.hunt.ended ? null : endHp(id);
    if (Number.isInteger(from) && Number.isInteger(to)) roster.hp[id] = [from, to];
    else if (c.byKey[p.key]) c.byKey[p.key].regenUnreadMs += (p.hunt && p.hunt.paid_ms) || 0;
  }
  const t = TALLY.tallyEvents(out.events || [], roster);
  for (const [id, s] of Object.entries(t.heroes)) { const k = c.unitKey[id]; if (k && c.byKey[k]) TALLY.addTally(c.byKey[k].sus, s.sustain); }
  for (const p of out.members) for (const dl of (p.summary && p.summary.deathLog) || []) {
    const at = Number.isInteger(dl.atMs) ? dl.atMs : c.winFrom;
    for (const h of c.heroes) {
      const x = c.live[h.key] || {};
      const w = (x.waits || []).filter(([a]) => a <= at && a >= at - EXPLAIN_WINDOW_MS).pop(), last = (x.casts || []).filter((a) => a <= at).pop();
      if (w && !(last >= w[0])) h.shortAt[w[1]] = (h.shortAt[w[1]] || 0) + 1;
    }
  }
  /* keep what a later window's death can still read: the waits inside its explanation window, and the last cast */
  for (const h of c.heroes) {
    const x = c.live[h.key];
    if (!x || !x.waits) continue;
    const keep = c.winFrom - EXPLAIN_WINDOW_MS;
    x.waits = x.waits.filter(([a]) => a >= keep);
    x.casts = x.casts.slice(-1);
  }
}

/** THE SUSTAIN METRICS of a list of cell answers (one a seed: { heroes: [{ hours, sustain }] }): healing received (food, spells,
    regeneration) over damage taken, regeneration's share of the healing received, and mana waits a hero-hour. Null when any hero carries no
    block (an answer from before the counters). The matrix (matrix-metrics.mjs cellMetrics) and the browser Lab (lab-v3.mjs liveMetrics) both
    read these, so the page and the matrix are one number. */
export function sustainMetrics(seeds) {
  const hs = seeds.flatMap((s) => s.heroes);
  if (!hs.length || hs.some((h) => !h.sustain)) return null;
  const add = (f) => hs.reduce((a, h) => a + f(h), 0);
  const r = (x, d) => Math.round(x * 10 ** d) / 10 ** d;
  const heal = add((h) => h.sustain.healIn.food + h.sustain.healIn.self + h.sustain.healIn.ally + h.sustain.healIn.regen);
  const taken = add((h) => h.sustain.takenBy.swing + h.sustain.takenBy.spell + h.sustain.takenBy.status), hours = add((h) => h.hours);
  return { sustainRatio: taken > 0 ? r(heal / taken, 3) : null, regenShare: heal > 0 ? r(add((h) => h.sustain.healIn.regen) / heal, 3) : null,
    manaWaitsPerH: hours > 0 ? r(add((h) => h.sustain.mana.waits) / hours, 2) : null };
}

/** The hero's `sustain` field: the tally's totals, the unread hours, the deaths it was short of mana at, its close calls (encounters under
    25% HP, the runner's count) and its encounters. Null on a tree from before the counters. */
export function sustainSummary(h, closeCalls, encounters) {
  if (!h.sus) return null;
  return { ...h.sus, regenUnreadH: Math.round((h.regenUnreadMs / 3600000) * 10000) / 10000, shortAt: h.shortAt, closeCalls, encounters };
}
