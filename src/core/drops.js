// ============================================================
// src/core/drops.js — ONE definition of what a drop's chance means, and
// one seeded walk of a monster's drop table.
//
// Wave 4 moved "rare = 0.05" out of three copy-pasted literals; this
// moves it out of legacy.js entirely so the Edge Function that pays an
// offline kill uses the same bands the client's loot preview draws.
//
// PURE ESM. No DOM, no window, no timers, no Math.random.
// ============================================================

import { LOOT_BANDS, REVEAL_BANDS } from '../data/loot-bands.js';
import { cutOfDrop } from '../data/gear-cuts.js';

export const DROP_BAND_MAX = { rare: 0.05, uncommon: 0.15, common: 1.0 };

export function dropBand(ch) {
  if (ch >= 1) return 'always';
  if (ch <= DROP_BAND_MAX.rare) return 'rare';
  if (ch <= DROP_BAND_MAX.uncommon) return 'uncommon';
  return 'common';
}

/**
 * A row's band: its own (`band`, src/data/loot-bands.js), which every walked ground's row names; an
 * unbanded row (the old roster's lucky and salvage finds, the tutorial's seeded fixtures) reads its odds.
 */
export function bandOf(row) {
  if (row && LOOT_BANDS.includes(row.band)) return row.band;
  return dropBand(row ? row.ch : 0);
}

/**
 * The effective chance of one drop row after every multiplier.
 * Guaranteed drops (ch >= 1) are deliberately untouched — a 100% drop
 * cannot be made "more than certain", and letting a buff scale it would
 * silently turn a guarantee into a multi-roll.
 *
 * @param {{ id?: string, ch: number, band?: string }} row
 * @param {{ dropMult?: number, dropBuff?: number, featuredMult?: number, depthPm?: number, share?: number }} [mods]
 *   featuredMult  a ground weekend's dial at the kill (src/core/live-events.js findMultFor): the Rare band's rows alone, never a Trophy,
 *            a key, a cache or plain loot. Absent: 1
 *   depthPm  the Danger scale's depth on the kill's own table, permille (src/core/hunt/danger.js dangerDial dropPm; absent off the scale)
 *   share    PERSONAL LOOT (src/core/hunt/took-part.js, hunt-rewards.js): the heroes rolling this kill, each at 1 / share of the row's whole
 *            chance after every multiplier and the cap, a guarantee's too, so the kill's expected drops are the row's in any party
 *            (21-flame-temper-imbue-loot.md section 4.2). Absent or 1: the row's whole chance, exactly as before
 */
export function effectiveDropChance(row, mods) {
  const m = mods || {};
  const share = Number.isInteger(m.share) && m.share > 1 ? m.share : 1;
  return share === 1 ? wholeDropChance(row, m) : wholeDropChance(row, m) / share;
}

/* The row's WHOLE chance on a kill, every multiplier and the cap applied (a guarantee untouched): effectiveDropChance before a share. */
function wholeDropChance(row, m) {
  if (row.ch >= 1) return Math.min(1, row.ch);
  const dropMult = m.dropMult == null ? 1 : m.dropMult;
  const dropBuff = m.dropBuff || 0;
  const featured = m.featuredMult == null || row.band !== 'rare' ? 1 : m.featuredMult;
  const depth = Number.isFinite(m.depthPm) && m.depthPm > 0 ? m.depthPm / 1000 : 1;
  return Math.min(0.95, row.ch * dropMult * (1 + dropBuff) * featured * depth);
}

/**
 * Walk a drop table with an injected RNG. Returns what dropped plus the
 * narrative events the caller should surface — the client turns these
 * into combat-log lines and toasts, the server puts them in the intent
 * envelope's `events[]` (design §2). Core never notifies anything.
 *
 * `fits` (optional; src/core/prize-fit.js lootShareOf, the roller's own way under personal loot): (row) => the share of the row's chance this
 * roller lands, 0 to 1 (or true / false). A row it refuses draws its die like any row and lands nothing, and a part share lands when the same
 * die fell inside that part of the chance, so the stream after it never depends on what the roller wears (12-targets section 33). Absent: every row lands.
 *
 * @returns { dropped: {id:qty}, events: [{type:'drop', id, band, rare}] }
 */
export function rollDropTable(drops, mods, rng, fits) {
  const dropped = {};
  const events = [];
  if (!Array.isArray(drops)) return { dropped, events };
  const fit = typeof fits === 'function' ? fits : null;
  /* ONE ROLL A ROW A KILL: how deep the hunt is moves the chance (depthPm), never the number of rolls; a row the roller's way refuses
     still draws its die (the draw first, then the fit) */
  for (const d of drops) {
    const p = effectiveDropChance(d, mods);
    const u = landed(p, rng);
    const share = fit ? Number(fit(d)) || 0 : 1;
    if (u === null || u >= share) continue;
    /* A PLAIN PIECE LANDS IN ITS CUT (src/data/gear-cuts.js cutOfDrop): where the die fell inside the chance picks it, so no draw is added
       and the stream after it is the same; a row no cut fits lands itself */
    const id = cutOfDrop(d.id, u / share);
    dropped[id] = (dropped[id] || 0) + 1;
    events.push(dropEvent(id === d.id ? d : { ...d, id }));
  }
  return { dropped, events };
}

/* rng.land(p) (src/core/rng.js: rng.chance(p) answering where in [0, 1) the landing die fell inside the chance, the same one draw), or for an
   rng that has no `land` (a stand-in that watches the chances asked) rng.chance(p) itself, landing at 0: the standard piece. */
function landed(p, rng) {
  if (typeof rng.land === 'function') return rng.land(p);
  return rng.chance(p) ? 0 : null;
}

/**
 * The event of ONE landed unit of row `d`, rolled (rollDropTable) or dealt (hunt-rewards.js payPersonal: a guarantee under personal loot).
 * Only a Rare or Trophy row earns the "Rare drop" moment and the party's rare roll (REVEAL_BANDS); a Scarce piece is a standard drop at any odds.
 */
export function dropEvent(d) {
  const band = bandOf(d);
  return ({ type: 'drop', id: d.id, band, rare: REVEAL_BANDS.includes(band) });
}

/** A prize table's whole roll: the sum of its rows' slices (src/data/boss-halls.js: at most 1; the generator refuses more). */
export function prizeChance(rows) {
  let sum = 0;
  for (const d of Array.isArray(rows) ? rows : []) sum += Math.max(0, Number(d && d.ch) || 0);
  return sum;
}

/**
 * What each prize row is worth on ONE roll, in the rows' order: [{ id, ch }] (a wiki formula; the hall page shows these numbers).
 *   an everyday roll:        ch = the row's own slice
 *   a hero's FIRST roll:     a row marked `first` takes its slice plus its share of the roll's empty part,
 *                            ch = slice + (1 - sum of every slice) x slice / (sum of the `first` rows' slices),
 *                            so a piece always lands; a row not marked keeps its own slice (a unique piece's odds never move).
 * A table with no `first` row rolls its first roll like any other.
 * `fits` (src/core/prize-fit.js prizeFitOf, the hero's own; a first roll only): the rows the sure roll may land. A row that does not fit
 * is worth 0 on it, and the `first` rows that fit share everything the fitting rows leave, so the sure roll still always lands a piece,
 * one the hero can use. A fit no `first` row passes narrows nothing (the plain sure roll). The everyday roll never reads it.
 */
export function prizeSlices(rows, first, fits) {
  const fit = first === true && typeof fits === 'function' ? fits : null;
  const list = (Array.isArray(rows) ? rows : []).map((d) => ({ id: d && d.id, ch: Math.max(0, Number(d && d.ch) || 0), sure: !!d && d.first === true, ok: !fit || fit(d) === true }));
  if (fit && !list.some((d) => d.sure && d.ok)) for (const d of list) d.ok = true;
  const sum = list.reduce((s, d) => s + (d.ok ? d.ch : 0), 0), sure = list.reduce((s, d) => s + (d.sure && d.ok ? d.ch : 0), 0);
  const empty = first === true && sure > 0 ? Math.max(0, 1 - sum) : 0;
  return list.map((d) => ({ id: d.id, ch: !d.ok ? 0 : d.sure && empty ? d.ch + (empty * d.ch) / sure : d.ch }));
}

/**
 * A KEYED HALL'S DAILY PRIZE (src/data/boss-halls.js): ONE roll over the boss's rows. Each row's `ch` is its SLICE of that one roll, so
 * the rows are exclusive (a hero takes one piece or none) and no multiplier moves them: what a row says is what a hero's roll is.
 * `first`: this is the hero's first roll on the boss, ever (the server's word): the sure roll (prizeSlices), the last `first` row taking
 * whatever a rounding leaves. ALWAYS ONE DRAW, whatever lands, so the seeded stream after it never depends on the table.
 * `fits`: the hero's own fit on a first roll (prizeSlices), so the sure roll lands a piece of its way.
 *
 * @returns the row's event { type: 'drop', id, band, rare }, or null when the roll lands past the last slice
 */
export function rollPrize(rows, rng, first, fits) {
  const u = rng.next();
  const list = Array.isArray(rows) ? rows : [];
  const slices = prizeSlices(list, first, fits);
  const hit = (d) => { const band = bandOf(d); return { type: 'drop', id: d.id, band, rare: REVEAL_BANDS.includes(band) }; };
  let edge = 0;
  for (let i = 0; i < list.length; i++) {
    edge += slices[i].ch;
    if (u < edge) return hit(list[i]);
  }
  /* a sure roll never lands nothing: a draw past the last edge (float dust under 1) is the last `first` row's that the roll could land */
  if (first === true) for (let i = list.length - 1; i >= 0; i--) if (list[i] && list[i].first === true && slices[i].ch > 0) return hit(list[i]);
  return null;
}
