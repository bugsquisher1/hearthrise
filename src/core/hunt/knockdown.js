// ════════════════════════════════════════════════════════════════════════
// src/core/hunt/knockdown.js — A BRUTE'S HEAVY HIT KNOCKS THE TANK DOWN (Tyler, 2026-12-25: "i want there to be instances where having an
// off tank or reaper are beneficial"). The numbers are the role's (src/data/monster-roles.js `knocks`) and the status's own time
// (src/data/statuses.js knocked_down); this file is the rule.
//
//   KD-1 WHO       a monster whose role knocks, on the Danger scale, with its MARKED wind-up: the player sees it coming, and an interrupt, a
//                  Parry or a step off the mark stops it. Only a tank falls, and only while another hero of its side stands.
//   KD-2 STAND FAST  a tank holding a guard its role row names in `heldBy` stays up. It is the shield's own answer.
//   KD-3 HOW OFTEN  once a tank every `everyMs`, whoever hits it, so a room of Brutes never keeps one on the ground.
//   KD-4 WHOM IT FREES  the `turns` nearest monsters on that tank take whom their role takes without it: another front fighter first
//                  (reachPick), else the back row, and turn back once the tank stands, as their role always has them (reaimOf).
// ════════════════════════════════════════════════════════════════════════
import { dangerOn } from './danger.js';
import { roleIdOf } from './monster-roles.js';
import { MONSTER_ROLES } from '../../data/monster-roles.js';
import { applyStatus, statusRow } from './status.js';
import { isAlly } from './sides.js';
import { livingHeroesOf } from './unit-index.js';
import { turnOff } from './targeting.js';

const KEY = '~k:down';
const wait = (h) => (h.cds && Number.isInteger(h.cds[KEY]) ? h.cds[KEY] : 0);

/** The heroes monster `u`'s marked wind-up just struck: a tank among them falls (KD-1 to KD-4). Answers how many fell. */
export function knockDown(inst, sc, u, struck) {
  if (!dangerOn(inst.world)) return 0;
  const id = roleIdOf(inst, u), row = id === null ? null : /** @type {any} */ (MONSTER_ROLES)[id].knocks;
  if (!row) return 0;
  let n = 0;
  for (const h of struck) {
    if (!h.alive || h.role !== 'tank' || wait(h) > sc.atMs) continue;
    if ((h.statuses || []).some((s) => s.left > 0 && row.heldBy.includes(s.s))) continue;
    if (!livingHeroesOf(inst).some((o) => o !== h && isAlly(o, h))) continue;
    applyStatus(inst, h, statusRow('knocked_down'), { u: u.id, maxHit: 1 }, sc);
    h.cds = Object.assign({}, h.cds || {}, { [KEY]: sc.atMs + row.everyMs });
    turnOff(inst, sc, h, row.turns);
    n++;
  }
  return n;
}
