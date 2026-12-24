// ============================================================
// src/core/mold-roll.js — WHICH HERO FINDS A HEARTH MOLD (src/data/hearth-molds.js; docs/design/hearthforged.md).
//
// The Rares' own rule (src/core/trait-roll.js rollKillFor) at its own hours: every hero at a kill rolls alone, one die on its own server-only stream
// (seed domain `m:<unit>`), at chanceOf(MOLD.everyHours) over the heroes at the kill, times the Depth, the flame's Luck and the small party's share, then
// the bad-luck help (personal-loot.js), so no other draw of the kill moves and a window cut anywhere finds the same molds. A ground weekend does not
// touch it. It runs only when its caller hands the engine `moldDrops`, which the edge builds only from the server's read
// (hunt-settle.js moldDropsOf, the `hearth_molds` switch). With none, not one die is drawn.
//
// The find: { key, unit, ground, step, depth, atMs, kill }. Its recipe is the server's to draw where it lands.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================
import { MOLD } from '../data/hearth-molds.js';
import { chanceOf } from '../data/drop-hours.js';
import { killsHeadHour, depthOf, depthRarePm } from './drop-rate.js';
import { pityChance, pityAfter } from './personal-loot.js';

/** THE SWING'S ROLL: the server's `drops` ({ luckPm, pity, found, full }) with the swing's ground, step and odds, and each hero's stream, made once. */
export function moldSwing(drops, ground, step, streamOf) {
  const kills = drops && ground && Number.isInteger(step) ? killsHeadHour(ground) : null;
  const p = kills ? chanceOf(MOLD.everyHours, kills) : null;
  if (!p) return null;
  const streams = new Map();
  return { ground: ground.id, step, depth: depthOf(ground.id, step), p: p * (depthRarePm(ground.id, step) / 1000), drops,
    rngOf: (unit) => { if (!streams.has(unit)) streams.set(unit, streamOf(unit)); return streams.get(unit); } };
}

/** ONE HERO'S ROLL ON ONE KILL, `n` the heroes at it, `whole` a small party's share (danger.js wholePullPay). Pushes the find and answers it, or null.
    A hero whose account can hold no more molds (`drops.full`) rolls nothing and owes nothing. */
export function rollMoldFor(sw, key, unit, n, atMs, kill, whole = 1) {
  const { drops } = sw;
  if (!(n >= 1) || drops.full[key]) return null;
  const p = (sw.p / n) * ((1000 + (drops.luckPm[key] || 0)) / 1000) * whole, owed = drops.pity[key] || 0;
  const hit = sw.rngOf(unit).next() < pityChance(p, owed);
  drops.pity[key] = pityAfter(owed, p, hit);
  if (!hit) return null;
  const out = { key, unit, ground: sw.ground, step: sw.step, depth: sw.depth, atMs, kill };
  drops.found.push(out);
  return out;
}
