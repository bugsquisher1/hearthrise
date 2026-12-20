// ════════════════════════════════════════════════════════════════════════
// src/core/group-sinks.js — THE TWO PRICES OF src/data/group-sinks.js (lane/trait-reroll, 2026-12-19): what a reroll of a piece's Trait
// costs, and what the next share of a party's guide costs. Exact integers (BigInt), so the SQL twins (hr_reroll_fee, hr_guide_fee:
// tools/gen-group-sinks.mjs) answer the same whole gold at every pinned step. The server prices a press; these price nothing a client pays.
//
// PURE ESM, dual-runtime. No clock, no randomness.
// ════════════════════════════════════════════════════════════════════════
import { wage, wageStep } from '../data/wage.js';
import { REROLL, GUIDE_TERMS } from '../data/group-sinks.js';

/* ceil(hoursPm / 1000 x gold x (num / den) ^ n) */
function grown(hoursPm, gold, num, den, n) {
  const top = BigInt(hoursPm) * BigInt(gold) * BigInt(num) ** BigInt(n);
  const bot = 1000n * BigInt(den) ** BigInt(n);
  return Number((top + bot - 1n) / bot);
}

/** The gold the next reroll costs a piece of `itemLevel` whose Trait holds `rank`, rerolled `times` before; null for a rank with no price. */
export function rerollFee({ itemLevel, rank, times }, row = REROLL) {
  const hours = row.rankHoursPm[rank - 1];
  if (!Number.isInteger(hours) || !(Number.isInteger(times) && times >= 0) || !Number.isInteger(itemLevel)) return null;
  return grown(hours, wage(wageStep(itemLevel)), row.growthNum, row.growthDen, Math.min(times, row.growthMax));
}

/** The gold share `n` (1 for the first) of a guide costs a party whose highest hero is `level`; null past the last share. */
export function guideFee({ level, n }, row = GUIDE_TERMS) {
  if (!(Number.isInteger(n) && n >= 1 && n <= row.shares) || !Number.isInteger(level)) return null;
  return grown(row.shareHoursPm, wage(wageStep(level)), row.growthNum, row.growthDen, n - 1);
}
