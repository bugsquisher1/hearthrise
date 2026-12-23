// ════════════════════════════════════════════════════════════════════════
// src/core/chest-odds.js — WHAT A PRESS AT THE HEARTH CHEST COMES TO, BEFORE IT IS MADE: the chance of a find for the first chest and for several
// opened together, how many finds they give, which find, and the Cinders in and out.
//
// PURE, and display only: the server rolls (hr_chest_open, 1163-chest-signatures.sql) and works every one of these out again itself. The rules are its
// own, read once here:
//   a chest's chance      base x Hearth's Warmth x boost, parts per million, at most a sure thing (hr_chest_chance_ppm; src/data/chests.js warmthPm)
//   inside one press      a chest with no find adds one step of Warmth for the next; a find puts it back to ×1
//   Cinders               each chest's boost is paid from what is held plus what the chests before it in the press gave, so n chests need
//                         n x cost less the (n - 1) payouts that come before the last (`upfront`); a chest's own payout never pays for itself
//   which find            the equipped type own_pm of the time, the others even; nothing equipped, all even (hr_chest_roll)
// `k` is a key row of the server's section (src/session/tower-sections.js: basePm, stokes, inside, gear, helmetPm); a boost is one of its rows.
// tests/chest-odds.mjs holds each to the newest SQL functions run on real Postgres.
// ════════════════════════════════════════════════════════════════════════
import { CINDERS, CHEST_LUCK, warmthPm } from '../data/chests.js';

const SURE = 1000000;
const NONE = Object.freeze({ n: 0, pm: 1000, cost: 0 });

/** The boosts a key offers, cheapest first: none, then the server's rows. */
export const boostsOf = (k) => [NONE].concat(k.stokes);
/** A boost row by its count, or null for one the server does not list. */
export const boostRow = (k, n) => boostsOf(k).find((b) => b.n === n) || null;

/** The chance the next chest finds a piece after `dry` chests without one, with `boost`, in parts per million. */
export const chancePpm = (k, dry, boost, luck = CHEST_LUCK) => Math.min(SURE, Math.floor((k.basePm * warmthPm(dry, luck) * boost.pm) / 1000));

/** The cheapest boost that makes the next chest a sure find, or null when none does. */
export const sureBoost = (k, dry, luck = CHEST_LUCK) => boostsOf(k).find((b) => chancePpm(k, dry, b, luck) >= SURE) || null;

/** The Cinders of `n` chests: { spent, found, net, upfront }, `upfront` what must be held before the press. */
export function cindersOf(k, boost, n) {
  const pays = k.inside[CINDERS] || 0, spent = boost.cost * n, found = pays * n;
  return { spent, found, net: found - spent, upfront: boost.cost + Math.max(0, (n - 1) * (boost.cost - pays)) };
}

/** The most chests up to `max` whose boost `held` Cinders pay for in full, every one of them. */
export function mostPaid(k, boost, held, max) {
  let n = 0;
  while (n < max && cindersOf(k, boost, n + 1).upfront <= held) n++;
  return n;
}

/** The dearest boost under `boost` that `held` Cinders pay for on all `n` chests (none, at the least). */
export const lowerBoost = (k, boost, held, n) => boostsOf(k).filter((b) => b.cost < boost.cost && cindersOf(k, b, n).upfront <= held).pop() || NONE;

/** How many finds `n` chests give: [chance of 0, of 1, ... of n], each 0..1. Every path is walked, for a find changes the chest after it. */
export function findSpread(k, dry, boost, n, luck = CHEST_LUCK) {
  let paths = new Map([[dry + '|0', 1]]);
  for (let i = 0; i < n; i++) {
    const next = new Map(), add = (key, p) => { if (p) next.set(key, (next.get(key) || 0) + p); };
    for (const [key, p] of paths) {
      const [d, finds] = key.split('|').map(Number), c = chancePpm(k, d, boost, luck) / SURE;
      add('0|' + (finds + 1), p * c);
      add((d + 1) + '|' + finds, p * (1 - c));
    }
    paths = next;
  }
  const out = Array(n + 1).fill(0);
  for (const [key, p] of paths) out[Number(key.split('|')[1])] += p;
  return out;
}

/** The chance of each chest in a row while none has found anything, up to the first sure one: parts per million. */
export function untilFind(k, dry, boost, n, luck = CHEST_LUCK) {
  const out = [];
  while (out.length < n && out[out.length - 1] !== SURE) out.push(chancePpm(k, dry + out.length, boost, luck));
  return out;
}

/** Each of `kinds`' share of one roll (0..1), `own` the hero's equipped one among them or null. */
export function sharesOf(kinds, own, ownPm) {
  const has = kinds.includes(own) && kinds.length > 1, rest = has ? (1 - ownPm / 1000) / (kinds.length - 1) : 1 / kinds.length;
  return kinds.map((id) => ({ id, own: has && id === own, share: has && id === own ? ownPm / 1000 : rest }));
}
