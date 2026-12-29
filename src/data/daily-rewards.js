// ════════════════════════════════════════════════════════════════════════
// src/data/daily-rewards.js — THE PREMIUM DAILY REWARD, FEED THE HEARTH (Tyler 2026-12-29: "Premium only", "can't we make daily rewards for logging in a little
// more fun", then the pick of this version). The source of truth; the server holds it as hr_daily_rewards (3593-daily-rewards.sql), row for row (tests/daily-reward.mjs).
//
// ONE REWARD A DAY FOR THE ACCOUNT, CHOSEN FROM THAT DAY'S FEW, from the same press for every hero. Seven days, then the first again. A missed day costs nothing: the week
// waits where it stands. Never random: every reward is on screen before the press. The server owns the day (UTC), the count and the pay (hr_daily_claim).
//
// WHAT A REWARD IS: `pick`, the flame it burns with in the Great Hearth (data/hearth.js, gold-sinks.js), which is also what the press sends; `item`, that item; or
// `ladder`, the account's own step of a line of goods, by its highest hero's Level, ten Levels a step (the jobs' own faces, src/data/trades.js), so a Level 60 party is
// never paid shrimp.
// WHY THESE: each has a use at every Level, and none is a thing of its own to grind for. Day 1 is a training weapon (Tyler 2026-10-17). No look: a Premium hero wears every
// wardrobe look already (hr_outfit_owned). No Gold or Platinum Key: their chests hold weapons of Level 60 and up, and Premium is bought. Training weapons are the bound ones.
//
//   DAILY_REWARDS          the week, in order: { day, choices: [{ pick, item, ladder, qty }] }
//   dailyRow(n)            the day reward `n` (1 up, past 7 too) falls on
//   dailyGives(row, level) what it offers an account of that Level: [{ pick, item, qty }]
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════
import { KIT_FACES } from './trades.js';
import { TEMPER_KITS } from './temper.js';
import { ESSENCE } from './imbue-rules.js';
import { CINDERS } from './chests.js';
import { TRAINING_SKILLS, trainingGearId } from './training.js';

export const DAILY_HOURS = 12;
/* a line of goods, one a step of ten Levels: Bronze is never tempered, so its first step takes Iron's salts */
export const DAILY_LADDERS = Object.freeze({
  meal: KIT_FACES.meal,
  drink: KIT_FACES.drink,
  salts: Object.freeze(TEMPER_KITS.map((id) => id || TEMPER_KITS[1])),
});
export const DAILY_STEP = 10;

/* the flames a day burns with, by place: honey, blue (marsh gas) and emerald; a training weapon's day has a fourth, so it burns the Hearth's own powders and the blue */
const gold = (r) => ({ pick: 'honey', ...r }), blue = (r) => ({ pick: 'marsh', ...r }), green = (r) => ({ pick: 'borax', ...r });
const WEAPON_FLAMES = Object.freeze(['cinnabar', 'borax', 'marsh', 'quicklime']);
const weapons = TRAINING_SKILLS.map((s, i) => ({ pick: WEAPON_FLAMES[i], item: trainingGearId(s, DAILY_HOURS, true), qty: 1 }));

const WEEK = [
  weapons,
  [gold({ ladder: 'meal', qty: 80 }), blue({ ladder: 'salts', qty: 10 }), green({ item: CINDERS, qty: 50 })],
  [gold({ ladder: 'drink', qty: 30 }), blue({ ladder: 'salts', qty: 10 }), green({ item: ESSENCE, qty: 15 })],
  [gold({ ladder: 'meal', qty: 150 }), blue({ item: 'tower_key_bronze', qty: 1 }), green({ item: ESSENCE, qty: 25 })],
  [gold({ ladder: 'drink', qty: 30 }), blue({ ladder: 'salts', qty: 10 }), green({ item: CINDERS, qty: 50 })],
  [gold({ ladder: 'meal', qty: 80 }), blue({ item: ESSENCE, qty: 15 }), green({ item: CINDERS, qty: 75 })],
  [gold({ ladder: 'drink', qty: 75 }), blue({ item: 'tower_key_silver', qty: 1 }), green({ ladder: 'salts', qty: 30 })],
];
export const DAILY_REWARDS = Object.freeze(WEEK.map((choices, i) => Object.freeze({ day: i + 1, choices: Object.freeze(choices.map((c) => Object.freeze({ item: null, ladder: null, ...c }))) })));

export const dailyRow = (n) => DAILY_REWARDS[(n - 1) % DAILY_REWARDS.length];

export function dailyGives(row, level) {
  const step = Math.floor((level - 1) / DAILY_STEP);
  return row.choices.map((c) => {
    const line = c.ladder ? DAILY_LADDERS[c.ladder] : [c.item];
    return { pick: c.pick, item: line[Math.max(0, Math.min(line.length - 1, step))], qty: c.qty };
  });
}
