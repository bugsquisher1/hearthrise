// src/core/hunt/room-fall.js — THE RISK HOLDS IN A BOSS ROOM (spec BR-1, 12-targets 15.2; Tyler's RD-Q3 a: only Bold can die).
//
// A boss room plays on no Danger step: its Risk is the leader's, frozen on the instance (every member's hero.risk). On Careful and Steady the
// fight ends for everyone, a loss, at the first of: a hero under the stance's line (the holding tank on its own), or a blow that would kill,
// which leaves 1 HP. His fall first is the win: nobody falls back after it. Bold, or no Risk, fights to the end.
// `inst.room` is the rule for a swing (combat-sim.js), `inst.fell` that the party fell back in it: the swing stops (world-step.js), no later blow
// lands (damage.js) and everyone ends `fell_back` at their next boundary. Nothing is stored. PURE ESM; draws nothing.

import { RISKS } from '../../data/danger.js';
import { roomOf } from './boss-room.js';
import { riskOf, hurtOf } from './danger.js';
import { makeEvent } from './events.js';
import { isHero, isMonster } from './sides.js';

/** The rule of room `ground` for `heroes`, or null (no room, Bold, no Risk). */
export function roomFallOf(ground, heroes) {
  const room = roomOf(ground);
  const p = room ? riskOf(heroes.find((h) => !!h && h.lead === true) || heroes[0]) : null;
  const st = p ? RISKS[p.risk] : null;
  return st && st.breakOff !== false ? { risk: p.risk, fallPm: st.fallPm, monster: room.monster } : null;
}

/** A blow `r` that took hero `t` to 0: all but 1 HP. */
export function roomSave(inst, t, r) {
  if (!inst.room || !r.killed || !isHero(t)) return;
  t.hp = 1;
  r.dmg = Math.max(0, r.dmg - 1);
  r.killed = false;
}

/** HP fell on hero `u` by `source`'s blow: under the line while the boss stands, the fight is over, named as a ground's fall back is (danger.js
    pullEnds), at step 0. */
export function roomHurt(inst, sc, u, source) {
  const o = inst.room;
  if (!o || inst.fell || !isHero(u)) return;
  const { pm, seat, margin } = hurtOf(inst, u);
  if (margin >= o.fallPm || !inst.world.units.some((m) => m.alive && m.kind === o.monster)) return;
  inst.fell = true;
  sc.emit(makeEvent('danger', sc.atMs, { step: 0, to: 0, low: pm, why: 'fall', risk: o.risk, ...(seat === null ? {} : { hero: seat }),
    monster: (isMonster(source) && source.kind) || 'unknown' }));
}
