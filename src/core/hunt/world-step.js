// ============================================================
// src/core/hunt/world-step.js — ONE SWING OF THE HUNT (spec §1.1 engine contract)
//
// `stepSwing(world, swingCtx)` is what src/core/combat-sim.js
// simulateHuntSpan runs at every swing boundary (it replaced the single-foe
// `simulateTick`; there is still exactly one loop — AWAY-1, AWAY-12).
//
// A swing is swingMs / HUNT_TUNING.stepMs sub-steps. Each sub-step runs the
// modules in ONE fixed order (WS-02):
//   trail → respawn → phase AI (pull cycle, targets, roles, follow) →
//   movement → leash resets → attacks → monster spells → abilities → status ticks → consumables → stop rules →
//   dropped casts → corpses →
//   the closed "+XP" group
// Every hook takes (inst, sc): `inst` = { world, ground, grid, occ }, `sc` =
// { atMs, dtMs, swing, rng, emit(event), track(step) }. Draws come from
// `sc.rng` (the swing's `s` stream) in that order, units in id order.
//
// THE ONE PATH (spec §1.1 one-path table; lane S1, 2026-10-17). The
// single-foe swing, its kill and death hand-offs, its quiver and its spawn
// roll were deleted: every hero, solo or in a party, is a world unit;
// damage.js lands every blow and hands off every kill, abilities.js and
// consumables.js spend through the one supply resolver, xp-share.js splits
// the kill XP.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================

import { HUNT_TUNING } from '../../data/hunt-tuning.js';
import { MONSTERS } from '../../data/monsters.js';
import { recordTrail, followTrail, moveAll, occupancy } from './movement.js';
import { makeUnit } from './world-state.js';
import { holderOutside, resetPack } from './leash.js';
import { chooseTargets } from './targeting.js';
import { positionHeroes } from './roles.js';
import { respawnPacks, runPhase, clearCorpses, tickHeroes } from './pull-cycle.js';
import { openStep } from './arena-step.js';
import { resolveAttacks } from './damage.js';
import { castSpells, dropCasts } from './monster-spells.js';
import { castAbilities } from './abilities.js';
import { keepHelped, tickStatuses } from './status.js';
import { consume } from './consumables.js';
import { flushXpGroup } from './xp-share.js';
import { checkStopRules } from './conditions.js';
import { isHero } from './sides.js';
import { drainReactions } from './reactions.js';

/** How many sub-steps one swing of `swingMs` is; refuses a swing that is not a whole number of them. */
export function substepsOf(swingMs) {
  const s = HUNT_TUNING.stepMs;
  if (!Number.isInteger(swingMs) || swingMs <= 0 || swingMs % s !== 0) {
    throw new Error('world-step: a ' + swingMs + ' ms swing is not a whole number of ' + s + ' ms sub-steps');
  }
  return swingMs / s;
}

/* The sub-step order (WS-02). One list, so the order is stated once. */
const SUBSTEP = Object.freeze([
  (inst) => recordTrail(inst),
  respawnPacks,
  runPhase, chooseTargets, keepHelped, positionHeroes, (inst) => followTrail(inst),
  moveAll,
  (inst, sc) => { for (let p = 0; p < inst.world.packs.length; p++) if (holderOutside(inst, p)) resetPack(inst, p, sc); },
  resolveAttacks, castSpells, castAbilities,
  tickStatuses,
  consume,
  checkStopRules,
  dropCasts,
  clearCorpses,
  flushXpGroup,
]);

/* AN ARENA'S SUB-STEP (`arena: true` on the ground; src/core/arena/fight.js): the same fight with no hunt round it. No pull cycle, packs,
   leash, food, stop rule or XP: heroes regenerate, pick targets, move, strike, cast and tick. */
const ARENA_SUBSTEP = Object.freeze([openStep, tickHeroes, chooseTargets, positionHeroes, moveAll, resolveAttacks, castAbilities, tickStatuses]);

/* Run the world's sub-steps for one swing starting at `atMs`. */
function stepWorld(world, swingCtx, track, events) {
  if (!swingCtx.ground || !swingCtx.grid) throw new Error('world-step: a world needs its ground row and grid');
  const n = substepsOf(swingCtx.swingMs);
  /* `heroes`: the per-hero settings, bar and supply session the settle injects (spec §2 world-step).
     tier: the swing's dial (src/core/hunt/dial.js: the Danger scale step's, null = the rows as written); never persisted, so the world's shape doesn't move.
     makeUnit: how pull-cycle.js spawns a pack with every persisted field (it may not import world-state).
     monsters: the ONE door to a monster's row (combat-sim.js huntPlayOf), the catalogue when the settle names none. */
  /* indexed / ix: the sub-step's unit lists, read once (unit-index.js), dropped at every sub-step and by every writer. */
  /* xpPm: the session mode's share of a kill's XP (session-modes.js sessionPayOf, handed by combat-sim.js only when it is not the whole kill), read by
     the split (xp-share.js); absent, the whole kill, as every hunt.
     room: a boss room's fall back (room-fall.js), only in one on a Risk that falls back. fell: it did, in this swing. */
  /** @type {Record<string, any>} */
  const inst = { world, ground: swingCtx.ground, grid: swingCtx.grid, occ: null, atMs: 0, heroes: swingCtx.heroes || null, tier: swingCtx.tier || null, makeUnit,
    monsters: swingCtx.monsters || MONSTERS, indexed: true, ix: null, ...(Number.isInteger(swingCtx.xpPm) ? { xpPm: swingCtx.xpPm } : {}),
    room: swingCtx.room || null, fell: false, depthLimit: swingCtx.depthLimit ?? null };
  const atMs = Number(swingCtx.atMs);
  if (!Number.isInteger(atMs)) throw new Error('world-step: atMs must be an integer');
  /* xpMultOf: the per-hero XP multiplier hook (xp-share.js; server-read, absent = 1). */
  const sc = { atMs, dtMs: HUNT_TUNING.stepMs, swing: world.swing, rng: swingCtx.rng,
    ...(typeof swingCtx.xpMultOf === 'function' ? { xpMultOf: swingCtx.xpMultOf } : {}),
    ...(typeof swingCtx.accountOf === 'function' ? { accountOf: swingCtx.accountOf } : {}),   // whose hero a unit is (xp-share.js accountHook)
    emit: (ev) => { events.push(ev); }, track: (st) => { track.push(st); } };
  /* A DEATH STOPS THE SWING (Tyler 2026-10-19): the swing stops at the sub-step a hero dies. Its hunt ends
     at the next boundary (in a boss room every member's: combat-sim.js cascadeFrom; elsewhere a death sends
     only that hero home, hunt-sessions.js ENDS_ALONE), and until then nobody acts: a survivor no longer flees
     or fights on alone for the rest of the swing (live v0.2.23, Andy: "2nd char starts to run away after
     death") nor dies a second death the first one already ended. A survivor waits out the rest of that one
     swing (at most one swing interval) and hunts on from the next, one Risk safer (danger.js afterDeath). */
  const arena = inst.ground.arena === true;
  /* (an arena fights on: its fallen stay down and the rest finish the swing) */
  const heroes = arena ? [] : world.units.filter((u) => isHero(u) && u.alive);
  for (let i = 0; i < n; i++) {
    sc.atMs = atMs + i * HUNT_TUNING.stepMs;
    /* the sub-step's clock on the instance too, for a reader handed no context (talent-rows.js: a Roads row held "for 4 s" after a cast) */
    inst.atMs = sc.atMs;
    inst.ix = null;
    occupancy(inst);
    /* a hook's moments set off the heroes' reactions (react-queue.js), drained before the next hook (reactions.js): none queued, none run */
    for (const hook of (arena ? ARENA_SUBSTEP : SUBSTEP)) { hook(inst, sc); if (inst.reactQ) drainReactions(inst, sc); if (inst.fell) break; }
    if (heroes.some((u) => !u.alive)) break;
    if (inst.fell) break;
  }
  world.swing += 1;
  return inst.fell;
}

/**
 * ONE SWING of the instance: the world's sub-steps from `swingCtx.atMs`. A
 * solo hunt is a party of one (spec §1.1): there is no single-foe swing and no
 * second path. Answers the swing's `track`, world `events` and whether a boss room's party `fell` back in it (room-fall.js); every value a
 * swing moves (XP, gold, drops, falls, supplies) is read off those events by
 * the span (src/core/combat-sim.js) through src/core/hunt-rewards.js.
 */
export function stepSwing(world, swingCtx) {
  if (!world) throw new Error('stepSwing: a hunt swing needs its instance world');
  const track = []; const events = [];
  const fell = stepWorld(world, swingCtx, track, events);
  return { track, events, fell };
}
