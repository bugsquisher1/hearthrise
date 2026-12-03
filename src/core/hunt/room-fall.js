// src/core/hunt/room-fall.js — THE RISK HOLDS IN A BOSS ROOM (spec BR-1, 12-targets 15.2; Tyler's RD-Q3 a: only Bold can die).
//
// A boss room (boss-room.js roomOf) plays on no Danger step, so its Risk is the leader's, frozen on the instance (every member's hero.risk, the
// step 0). On Careful and Steady the fight ends for everyone, as a loss, at the first of: a hero under the stance's line (the holding tank on
// its own, danger.js hurtOf), or a blow that would kill, which leaves its hero at 1 HP. The boss's fall first is the win: nobody falls back
// after it, and a blow that would kill still leaves 1 HP. Bold, or no Risk, fights to the end and can die.
// `inst.room` is the rule, for a swing (combat-sim.js hands it); `inst.fell` that the party fell back in it, which ends the swing there
// (world-step.js), lands no later blow (damage.js landHit) and ends everyone `fell_back` at their next boundary. Nothing is stored.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random. Draws nothing.

import { RISKS } from '../../data/danger.js';
import { roomOf } from './boss-room.js';
import { riskOf, hurtOf } from './danger.js';
import { makeEvent } from './events.js';
import { isHero, isMonster } from './sides.js';

/** The rule of the room `ground` is for `heroes` (their leader's Risk): { risk, fallPm, monster }, or null (no room, Bold, no Risk). */
export function roomFallOf(ground, heroes) {
  const room = roomOf(ground);
  const p = room ? riskOf(heroes.find((h) => !!h && h.lead === true) || heroes[0]) : null;
  const st = p ? RISKS[p.risk] : null;
  return st && st.breakOff !== false ? { risk: p.risk, fallPm: st.fallPm, monster: room.monster } : null;
}

/** A blow `r` that took hero `t` to 0 in such a room: it is left at 1 HP, and the blow took all but that 1. */
export function roomSave(inst, t, r) {
  if (!inst.room || !r.killed || !isHero(t)) return;
  t.hp = 1;
  r.dmg = Math.max(0, r.dmg - 1);
  r.killed = false;
}

/** HP fell on hero `u` by `source`'s blow: under the room's line while its boss stands, the fight is over. Its `danger` event names the hero's
    seat and the monster, as a ground's fall back does (danger.js pullEnds), at step 0: a room holds none. */
export function roomHurt(inst, sc, u, source) {
  const o = inst.room;
  if (!o || inst.fell || !isHero(u)) return;
  const { pm, seat, margin } = hurtOf(inst, u);
  if (margin >= o.fallPm || !inst.world.units.some((m) => m.alive && m.kind === o.monster)) return;
  inst.fell = true;
  sc.emit(makeEvent('danger', sc.atMs, { step: 0, to: 0, low: pm, why: 'fall', risk: o.risk, ...(seat === null ? {} : { hero: seat }),
    monster: (isMonster(source) && source.kind) || 'unknown' }));
}
