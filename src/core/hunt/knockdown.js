// ════════════════════════════════════════════════════════════════════════
// src/core/hunt/knockdown.js — A BRUTE'S HEAVY HIT KNOCKS THE TANK DOWN (Tyler, 2026-12-25: "i want there to be instances where having an
// off tank or reaper are beneficial"). The numbers are the role's (src/data/monster-roles.js `knocks`) and the status's own time
// (src/data/statuses.js knocked_down); this file is the rule.
//
//   KD-1 WHO       a monster whose role knocks, on the Danger scale, with its MARKED wind-up: the player sees it coming, and an interrupt, a
//                  Parry or a step off the mark stops it. Only a tank falls, and only while another hero of its side stands. Never in a World or Clan boss's room (`worldBoss`): its health
//                  is shared, and nobody's points for it were meant to move.
//   KD-2 STAND FAST  a tank holding a guard its role row names in `heldBy` stays up. It is the shield's own answer.
//   KD-3 HOW OFTEN  once a tank every `everyMs`, whoever hits it, so a room of Brutes never keeps one on the ground.
//   KD-4 WHO STEPS UP  the nearest other front fighter (a tank, a Melee DPS or an Off-Tank) standing gains Stepped Up (statuses.js), and the `turns`
//                  nearest monsters on the tank turn on it. With none, no monster turns: a party without one loses only the tank's time down.
// ════════════════════════════════════════════════════════════════════════
import { dangerOn } from './danger.js';
import { roleIdOf } from './monster-roles.js';
import { MONSTER_ROLES } from '../../data/monster-roles.js';
import { applyStatus, statusRow } from './status.js';
import { HUNT_ROLES } from '../../data/hunt-roles.js';
import { isAlly } from './sides.js';
import { dist2 } from './grid.js';
import { hasEffect } from './status-effects.js';
import { livingHeroesOf } from './unit-index.js';
import { turnOff } from './targeting.js';

const KEY = '~k:down';
const wait = (h) => (h.cds && Number.isInteger(h.cds[KEY]) ? h.cds[KEY] : 0);

/* a role that fights in front: hand to hand, or one that leads without a tank (hunt-roles.js `leads`) */
const fightsInFront = (h) => { const r = HUNT_ROLES[h.role]; return !!r && (r.melee || r.leads === true); };
/* WHO STEPS UP for the fallen `h` (KD-4): the nearest, ties by id, or null */
const nextInFront = (inst, h) => livingHeroesOf(inst).filter((o) => o !== h && isAlly(o, h) && fightsInFront(o) && !hasEffect(o, 'stuns'))
  .sort((a, b) => dist2(a, h) - dist2(b, h) || a.id - b.id)[0] || null;

/** The heroes monster `u`'s marked wind-up just struck: a tank among them falls (KD-1 to KD-4). Answers how many fell. */
export function knockDown(inst, sc, u, struck) {
  if (!dangerOn(inst.world) || (inst.ground && inst.ground.worldBoss === true)) return 0;
  const id = roleIdOf(inst, u), row = id === null ? null : /** @type {any} */ (MONSTER_ROLES)[id].knocks;
  if (!row) return 0;
  let n = 0;
  for (const h of struck) {
    if (!h.alive || h.role !== 'tank' || wait(h) > sc.atMs) continue;
    if ((h.statuses || []).some((s) => s.left > 0 && row.heldBy.includes(s.s))) continue;
    if (!livingHeroesOf(inst).some((o) => o !== h && isAlly(o, h))) continue;
    applyStatus(inst, h, statusRow('knocked_down'), { u: u.id, maxHit: 1 }, sc);
    h.cds = Object.assign({}, h.cds || {}, { [KEY]: sc.atMs + row.everyMs });
    const next = nextInFront(inst, h);
    if (next) { applyStatus(inst, next, statusRow('stepped_up'), { u: next.id, maxHit: 1 }, sc); turnOff(inst, sc, h, row.turns, next); }
    n++;
  }
  return n;
}
