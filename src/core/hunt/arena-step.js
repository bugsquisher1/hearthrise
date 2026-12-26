// ============================================================
// src/core/hunt/arena-step.js — WHAT AN ARENA'S SUB-STEP DOES BEFORE ANYONE ACTS (world-step.js, on a ground with `arena: true`)
//
//   WHO ACTS FIRST   the engine acts in list order, so whoever stood first in the list struck first every swing: identical parties won
//                    up to 97% of their fights from that seat (2026-12-26). One draw a sub-step says which side acts first, then the
//                    two sides turn about, each its leader first.
//   WHO LEADS        each side's own (`inst.leads`, movement.js leaderFor): its first hero standing, in the order a pull is led.
//   HEALING FADES    from ARENA_FIGHT.fadeFromMs on every heal and shell is worth less (`fadePm` on every hero, heal-cut.js), so two
//                    sides that cannot kill each other still finish.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random. One draw a sub-step.
// ============================================================

import { ARENA_FIGHT } from '../../data/arena.js';
import { pickLeader } from './roles.js';
import { sideOf } from './sides.js';
import { staleIndex } from './unit-index.js';

/** The permille every heal and shell has lost `ms` into a fight. */
export function fadeAt(ms) {
  const f = ARENA_FIGHT;
  return Math.min(f.fadeMostPm, Math.max(0, Math.floor(((ms - f.fadeFromMs) * f.fadePerSecPm) / 1000)));
}

/** The sub-step's opening: the sides' order, their leaders and the fade. */
export function openStep(inst, sc) {
  const w = inst.world, two = [[], []], [a, b] = inst.ground.sides;
  for (const u of w.units) two[sideOf(u) === a ? 0 : 1].push(u);
  const leads = {};
  two.forEach((list, i) => {
    const id = pickLeader(list.filter((u) => u.alive)), lead = list.find((u) => u.id === id) || null;
    leads[i ? b : a] = lead;
    list.sort((x, y) => (y === lead) - (x === lead) || x.id - y.id);
  });
  if (sc.rng.chance(0.5)) two.reverse();
  const units = [];
  for (let i = 0; i < Math.max(two[0].length, two[1].length); i++) for (const list of two) if (list[i]) units.push(list[i]);
  w.units = units; staleIndex(inst);
  inst.leads = leads;
  const fade = fadeAt(sc.atMs - inst.ground.fromMs);
  if (fade > 0) for (const u of units) u.fadePm = fade;
}
