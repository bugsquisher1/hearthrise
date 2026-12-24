// ════════════════════════════════════════════════════════════════════════
// src/core/carry-over.js — CARRY-OVER'S RULE AND QUOTE (systems, lane/flame-temper-build, 2026-11-22; 21-flame-temper-imbue-loot.md
// section 2.3; the levers are src/data/gear-steps.js CARRY, read through src/data/danger.js).
//
// A PIECE here is the trait_pieces row's shape (12-targets section 8, wave 4): { slot, tier, rarity, traits: [{ id, rank }], signature,
// escrow }. The server's job (hr_carry_over, owed with trait_pieces) reads both pieces from its own rows, never the client's, and asks
// this rule's SQL twin (hr_carry_fee, supabase/migrations/1063-flame-temper-catalogue.generated.sql) for the gold.
//
// A CARRIED TRAIT GROWS (lane/carry-rank, 2026-12-20; src/data/carry-ranks.js): its rank becomes the highest the new base's item Level
// holds, and never falls. The carry is priced at the rank it ends with, plus CARRY_RAISE for each rank gained.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random. Nothing rolls: no failure, no reroll (02 package 2).
// ════════════════════════════════════════════════════════════════════════
import { GEAR_STEPS, CARRY, TRAITS, traitSizeOf } from '../data/danger.js';
import { CARRY_RAISE, rankHeldAt } from '../data/carry-ranks.js';
import { wage, wagePrice } from '../data/wage.js';

const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

/** The fee in whole gold for Traits worth `steps` (the sum of their traitSteps) onto a base of item Level `itemLevel`, burned. */
export function carryFee(steps, itemLevel) {
  const s = Math.max(0, Math.floor(Number(steps) || 0));
  return s === 0 ? 0 : Math.ceil((s * CARRY.hoursPerStepPm * wage(Math.max(1, Math.floor(Number(itemLevel) || 1)))) / 1000);
}

/** The whole gold `gained` ranks cost a carry onto a base of item Level `itemLevel`, on top of carryFee; burned. */
export function raiseFee(gained, itemLevel) {
  return wagePrice(Math.max(0, Math.floor(Number(gained) || 0)) * CARRY_RAISE.hoursPm, itemLevel);
}

/**
 * Can `from`'s Traits move onto `to`, and at what price? { ok: false, why } with the server's refusal word, or
 * { ok: true, traits: [{ id, rank }] as they stand after the move, gained (ranks, all Traits), parts: { <ground>: count }, steps, fee, workPm }.
 * `to.itemLevel` (the new base's item Level) sets the ranks and prices the fee.
 */
export function carryQuote(from, to) {
  const f = from || {}, t = to || {};
  const traits = Array.isArray(f.traits) ? f.traits : [];
  if (f.signature) return { ok: false, why: 'signature' };
  if (f.escrow || t.escrow) return { ok: false, why: 'escrowed' };
  if (traits.length === 0) return { ok: false, why: 'no_trait' };
  if (Array.isArray(t.traits) && t.traits.length > 0) return { ok: false, why: 'not_plain' };
  if (GEAR_STEPS.carryOver.slot === 'same' && f.slot !== t.slot) return { ok: false, why: 'wrong_slot' };
  if (!(Number.isInteger(f.tier) && Number.isInteger(t.tier)) || t.tier - f.tier < GEAR_STEPS.carryOver.tierMin) return { ok: false, why: 'lower_tier' };
  const parts = {};
  const after = [];
  let steps = 0, gained = 0;
  for (const tr of traits) {
    const row = tr && own(TRAITS, tr.id) ? TRAITS[tr.id] : null;
    const was = tr ? Math.floor(Number(tr.rank)) : 0;
    if (!row || !(was >= 1 && was <= GEAR_STEPS.traitSteps.length)) return { ok: false, why: 'bad_trait' };
    /* (never past the last rank that adds anything: traitSizeOf `top`) */
    const rank = Math.max(was, Math.min(rankHeldAt(t.itemLevel), traitSizeOf(row).top || GEAR_STEPS.traitSteps.length));
    after.push({ id: tr.id, rank });
    gained += rank - was;
    parts[row.source] = (parts[row.source] || 0) + (rank - was) * CARRY_RAISE.parts + CARRY.partsBase + rank;
    steps += GEAR_STEPS.traitSteps[rank - 1];
  }
  return { ok: true, traits: after, gained, parts, steps, fee: carryFee(steps, t.itemLevel) + raiseFee(gained, t.itemLevel), workPm: CARRY.workPm };
}
