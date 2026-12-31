// ============================================================
// src/core/hunt/arena-step.js — WHAT AN ARENA'S SUB-STEP DOES BEFORE ANYONE ACTS (world-step.js, on a ground with `arena: true`)
//
// An arena holds two or more sides (`ground.sides`, one a party), every side against every other. `world.arena` is the fight's own record
// (src/core/arena/fight.js makes it): { first, mark, fell, pressed }, each by side.
//
//   WHO ACTS FIRST   the engine acts in list order, so whoever stood first in the list struck first every swing: identical parties won
//                    up to 97% of their fights from that seat (2026-12-26). One draw a sub-step says which side acts first, then the
//                    sides turn about, each its leader first.
//   WHO LEADS        each side's own (`inst.leads`, movement.js leaderFor): its first hero standing, in the order a pull is led.
//   WHOM A PARTY     with three sides or more each party is after ONE other (`mark`; targeting.js puts its heroes first) as its
//   GOES FOR         player chose (`first`, data/arena.js ARENA_AFTER): the nearest until that one has fallen, or the weakest or the
//                    strongest, looked at again every ARENA_FIGHT.markMs.
//   SURROUNDED       a party two or three others are after takes less from every blow (`pressed`, amount.js rivalBlow), so nobody is out
//                    of the fight for being picked first.
//   THE SPOILS       the party whose blow put another's last hero down gets part of its health back.
//   HEALING FADES    from ARENA_FIGHT.fadeFromMs on every heal and shell is worth less (`fadePm` on every hero, heal-cut.js), so
//                    sides that cannot kill each other still finish. (Not in a fight that ends on a score: `ground.steady`.)
//   NOBODY IS HELD   a Stun, a fear or a shape holds a hero ARENA_FIGHT.heldMs at most.
//   FOR LONG
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random. One draw a sub-step.
// ============================================================

import { ARENA_FIGHT } from '../../data/arena.js';
import { STATUSES } from '../../data/statuses.js';
import { makeEvent } from './events.js';
import { pickLeader } from './roles.js';
import { flagStep } from './arena-flags.js';
import { sideOf } from './sides.js';
import { staleIndex } from './unit-index.js';

/** The permille every heal and shell has lost `ms` into a fight. */
export function fadeAt(ms) {
  const f = ARENA_FIGHT, off = 1000 - f.healPm;
  return ms <= f.fadeFromMs ? off : Math.min(f.fadeMostPm, off + Math.floor(((ms - f.fadeFromMs) * f.fadePerSecPm) / 1000));
}

const mean = (list, k) => list.reduce((n, u) => n + u[k], 0) / list.length;
const health = (list) => list.reduce((n, u) => n + u.hp, 0);

/* the side `own` goes for among `others` (each its living heroes): its player's choice of those it can reach without turning its back on a
   fight (ARENA_FIGHT.markTiles), else the nearer. (Chosen across the whole field, a party after the weakest left its fight, was struck from
   behind all the way and came last in 60 fights of 60.) */
function markFor(own, others, first, whole) {
  const x = mean(own, 'x'), y = mean(own, 'y'), far = (l) => { const dx = mean(l, 'x') - x, dy = mean(l, 'y') - y; return dx * dx + dy * dy; };
  const key = first === 'weakest' ? (l) => (health(l) * 1000 <= whole * ARENA_FIGHT.weakPm ? health(l) : whole) : () => 0;
  const all = others.map((l) => ({ side: sideOf(l[0]), key: key(l), far: far(l) })), near = all.filter((o) => o.far <= ARENA_FIGHT.markTiles * ARENA_FIGHT.markTiles);
  return (near.length ? near : all.map((o) => ({ ...o, key: 0 }))).sort((a, b) => a.key - b.key || a.far - b.far)[0].side;
}

/* a side whose last hero is down: when, and the party that did it gets its share of health */
function countFallen(a, sides, all, sc) {
  sides.forEach((side, i) => {
    if (a.fell[side] !== undefined || all[i].some((u) => u.alive)) return;
    a.fell[side] = sc.atMs;
    const last = all[i].reduce((x, u) => (u.fellAtMs > x.fellAtMs ? u : x)), to = sides.findIndex((s) => s === last.fellTo);
    if (sides.length < 3 || to < 0) return;
    for (const u of all[to]) if (u.alive && u.hp < u.maxHp) {
      const n = Math.min(u.maxHp - u.hp, Math.floor((u.maxHp * ARENA_FIGHT.spoilsPm) / 1000));
      u.hp += n; sc.emit(makeEvent('heal', sc.atMs, { u: u.id, t: u.id, amount: n, ability: 'spoils' }));
    }
  });
}

/* what holds a hero still, cut to the arena's longest */
export function cutHolds(units) {
  const long = (st) => st.left > ARENA_FIGHT.heldMs && !!STATUSES[st.s] && (STATUSES[st.s].stuns === true || STATUSES[st.s].flees === true);
  for (const u of units) if (Array.isArray(u.statuses) && u.statuses.some(long)) u.statuses = u.statuses.map((st) => (long(st) ? { ...st, left: ARENA_FIGHT.heldMs } : st));
}

/** The sub-step's opening: the fallen, the sides' order, their leaders and marks, and the fade. */
export function openStep(inst, sc) {
  const w = inst.world, sides = inst.ground.sides, a = w.arena, all = sides.map((s) => w.units.filter((u) => sideOf(u) === s));
  countFallen(a, sides, all, sc);
  cutHolds(w.units);
  const leads = {}, up = all.map((list) => list.filter((u) => u.alive));
  all.forEach((list, i) => {
    const id = pickLeader(up[i]), lead = list.find((u) => u.id === id) || null;
    leads[sides[i]] = lead;
    list.sort((x, y) => Number(y === lead) - Number(x === lead) || x.id - y.id);
  });
  if (sides.length > 2) {
    const after = {}, again = (sc.atMs - inst.ground.fromMs) % ARENA_FIGHT.markMs === 0;
    sides.forEach((s, i) => {
      if (!up[i].length) { delete a.mark[s]; return; }
      if (a.mark[s] === undefined || a.fell[a.mark[s]] !== undefined || (again && a.first[s] !== 'nearest')) { const others = up.filter((l, j) => j !== i && l.length); if (others.length) a.mark[s] = markFor(up[i], others, a.first[s], a.whole); }
      after[a.mark[s]] = (after[a.mark[s]] || 0) + 1;
    });
    for (const s of sides) a.pressed[s] = ARENA_FIGHT.surroundedPm[Math.min(after[s] || 0, ARENA_FIGHT.surroundedPm.length - 1)];
    inst.marks = a.mark;
  }
  /* (either way round: turning one way only, the side before another in the list would act first three times in four) */
  const n = sides.length, draw = sc.rng.int(0, 2 * n - 1), turn = Array.from({ length: n }, (_, k) => all[(draw + (draw < n ? k : n - k)) % n]), units = [];
  for (let i = 0; i < Math.max(...all.map((l) => l.length)); i++) for (const l of turn) if (l[i]) units.push(l[i]);
  w.units = units; staleIndex(inst);
  inst.leads = leads;
  if (a.flags) flagStep(inst, sc, Object.fromEntries(sides.map((s, i) => [s, up[i]])));
  const fade = fadeAt(inst.ground.steady ? 0 : sc.atMs - inst.ground.fromMs);
  if (fade > 0) for (const u of units) u.fadePm = fade;
}
