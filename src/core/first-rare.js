// ============================================================
// src/core/first-rare.js — A NEW HERO'S PITY (lane v0311-rare-rate, 2026-12-13; the dial is src/data/first-rare.js FIRST_RARE).
//
// freshPity() is the pity the server seeds a hero it makes (supabase/migrations/1366-first-rare-sooner.sql, tests/first-rare.mjs FR-3):
// the Rare's start in PITY_UNIT parts (src/data/party.js), no Very Rare. The Lab's lives read it (tools/balance-sim/life.mjs newHeroRoll).
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================
import { FIRST_RARE } from '../data/first-rare.js';
import { PITY_UNIT } from '../data/party.js';

/** A new hero's pity, { rarity: PITY_UNIT parts }. */
export function freshPity() {
  return { rare: Math.round((FIRST_RARE.owedPm * PITY_UNIT) / 1000), very_rare: 0 };
}
