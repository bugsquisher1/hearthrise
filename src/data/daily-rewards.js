// ════════════════════════════════════════════════════════════════════════
// src/data/daily-rewards.js — THE PREMIUM DAILY REWARD (Tyler 2026-10-17: "premium characters only", a count that never resets, a training weapon first;
// Tyler 2026-12-29: "Premium only"). The source of truth; the server holds it as hr_daily_rewards (3593-daily-rewards.sql), row for row (tests/daily-reward.mjs).
//
// ONE REWARD A DAY FOR THE ACCOUNT, in this order, from the same press for every hero. A missed day costs nothing: the list waits where it stands, and after
// the last reward it starts again. The server owns the day (UTC), the count and the pay (hr_daily_claim); this file is what the window lists.
//
// WHAT A ROW PAYS: `pick`, one of the four training weapons, the player's choice; `item`, that item; or `ladder`, the account's own step of a line of goods,
// by its highest hero's Level, ten Levels a step (the jobs' own faces, src/data/trades.js), so a Level 60 party is never paid shrimp.
// WHY THESE: each has a use at every Level, and none is a thing of its own to grind for. No look: a Premium hero wears every wardrobe look already
// (hr_outfit_owned). No Gold or Platinum Key: their chests hold weapons of Level 60 and up, and Premium is bought. Training weapons are the bound ones.
//
//   DAILY_REWARDS          the 28, in order: { day, pick, item, ladder, qty }
//   dailyRow(n)            the row reward `n` (1 up, past 28 too) pays
//   dailyGives(row, level) the item it pays an account of that Level, [{ item, qty }]; a `pick` row the four to choose from
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════
import { KIT_FACES } from './trades.js';
import { TEMPER_KITS } from './temper.js';
import { ESSENCE } from './imbue-rules.js';
import { CINDERS } from './chests.js';
import { TRAINING_SKILLS, trainingGearId } from './training.js';

export const DAILY_HOURS = 12;
/** The four training weapons a `pick` row offers, by skill. */
export const DAILY_PICKS = Object.freeze(Object.fromEntries(TRAINING_SKILLS.map((s) => [s, trainingGearId(s, DAILY_HOURS, true)])));

/* a line of goods, one a step of ten Levels: Bronze is never tempered, so its first step takes Iron's salts */
export const DAILY_LADDERS = Object.freeze({
  meal: KIT_FACES.meal,
  drink: KIT_FACES.drink,
  salts: Object.freeze(TEMPER_KITS.map((id) => id || TEMPER_KITS[1])),
});
export const DAILY_STEP = 10;

const WEEKS = 4;
const week = (w) => [
  { pick: true, qty: 1 },
  { ladder: 'meal', qty: 100 + 50 * w },
  { ladder: 'drink', qty: 50 + 25 * w },
  { item: 'tower_key_bronze', qty: 1 },
  { ladder: 'salts', qty: 10 + 5 * w },
  { item: ESSENCE, qty: 10 + 5 * w },
  w === WEEKS - 1 ? { item: 'tower_key_silver', qty: 1 } : { item: CINDERS, qty: 50 + 25 * w },
];
export const DAILY_REWARDS = Object.freeze(Array.from({ length: WEEKS }, (_, w) => week(w)).flat()
  .map((r, i) => Object.freeze({ day: i + 1, pick: false, item: null, ladder: null, ...r })));

export const dailyRow = (n) => DAILY_REWARDS[(n - 1) % DAILY_REWARDS.length];

export function dailyGives(row, level) {
  if (row.pick) return TRAINING_SKILLS.map((s) => ({ item: DAILY_PICKS[s], qty: row.qty }));
  const line = row.ladder ? DAILY_LADDERS[row.ladder] : [row.item];
  return [{ item: line[Math.max(0, Math.min(line.length - 1, Math.floor((level - 1) / DAILY_STEP)))], qty: row.qty }];
}
