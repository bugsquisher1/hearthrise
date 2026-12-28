// ============================================================
// src/core/hunt/monster-roles.js — MONSTER ROLES AND THE PARTY'S TWO ROWS (wave 2, lane/w2-roles-rows)
//
// Every number and word is src/data/monster-roles.js's (its header has the design). This file answers these questions, each only on
// the Danger scale (danger.js dangerOn): a tier hunt gets null / 0 / [] from every one, so it plays exactly as before.
//   roleOf      the role row monster unit `m` plays (its MONSTERS row's `role`, through the instance's one door), or null
//   rowOf       the row a hero stands in: its `row` setting, else front for a hero that fights beside its target, back for the rest
//   roleRange   the tiles a role shoots from (shooters.js rangeOf, on a row with no range of its own)
//   reachPick   whom a role's reach takes (shooters.js aimOf, the one door every monster's aim goes through), or null for no match
//   reaimOf     whom an engaged monster turns to, unheld, to keep to its reach (targeting.js chooseTargets, every sub-step)
//   splashOn    the other heroes a blow at `t` also lands on (damage.js resolveAttacks)
// Nothing here draws a die or persists a field: a role is read off the monster's row and a row off the hero's role and settings at
// every boundary (combat-sim.js syncUnit), so a viewed hunt and a closed one aim the same way on every runtime.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================

import { MONSTERS, monsterRangeOf } from '../../data/monsters.js';
import { MONSTER_ROLES, ROWS, CLOSE } from '../../data/monster-roles.js';
import { HUNT_ROLES, CHALLENGE } from '../../data/hunt-roles.js';
import { dangerOn } from './danger.js';
import { focusOrder } from './ground-danger.js';
import { inArea } from './leash.js';
import { cheb, dist2 } from './grid.js';
import { isEnemy, isAlly, isHero, isMonster, sideOf } from './sides.js';
import { livingOf } from './unit-index.js';
import { hasEffect } from './status-effects.js';

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/* THE BURNING TOWER IS THE SCALE WITH NO TOP (02-architecture.md package 3; lane/tower-boss-formula): a run ground (hunt-grounds.js
   TOWER_GROUNDS, `tower`) reads every role here as the scale does. Its rows carry their band's reach (src/core/hunt/tower.js towerMonsters). */
const rolesOn = (inst) => dangerOn(inst.world) || !!(inst.ground && inst.ground.tower === true);

/** The role row monster unit `m` plays on this instance's scale, or null (off the scale, a hero, or a row that names none). */
export function roleOf(inst, m) {
  if (!inst || !rolesOn(inst) || !isMonster(m)) return null;
  const row = (inst.monsters || MONSTERS)[m.kind];
  return row && typeof row.role === 'string' && own(MONSTER_ROLES, row.role) ? MONSTER_ROLES[row.role] : null;
}

/** The id of the role roleOf reads ('brute'), or null: what a worn imbuement's `target_role` names (src/core/imbue.js imbueRows). */
export function roleIdOf(inst, m) {
  return roleOf(inst, m) ? (inst.monsters || MONSTERS)[m.kind].role : null;
}

/** The class of monster unit `m` ('undead', src/data/monster-classes.js), or null: what a worn Slayer reads (src/core/imbue.js), on every ground. */
export function familyOf(inst, m) {
  const row = isMonster(m) ? ((inst && inst.monsters) || MONSTERS)[m.kind] : null;
  return row && typeof row.cls === 'string' ? row.cls : null;
}

/** A hero's row ('front' or 'back'): its own `row` setting when it names one, else front for a role that fights beside its target
    (hunt-roles.js `melee`), back for any other. A hero with no role row stands in the front. */
export function rowOf(u) {
  if (u && ROWS.includes(u.row)) return u.row;
  const r = u && HUNT_ROLES[u.role];
  return r && r.melee === false ? 'back' : 'front';
}

/** Does monster `m`'s role PIN a ranged hero it holds in melee (its row's `pins`; roles.js rangedPos)? Never off the scale. */
export const pinsOf = (inst, m) => { const r = roleOf(inst, m); return !!r && r.pins === true; };

/** May the close hold hero `h` now (roles.js rangedPos)? Always, but for a hero of a role in CLOSE.slipsAlone that hunts ALONE: no
    other living hero stands on its side (src/data/monster-roles.js CLOSE). Read off the world at the instant, as the pin itself is, so
    a viewed hunt and a closed one hold the same hero at the same sub-step. Pure. */
export function closeHolds(inst, h) {
  if (!CLOSE.slipsAlone.includes(h.role)) return true;
  for (const u of livingOf(inst, sideOf(h))) if (u !== h && isHero(u)) return true;
  return false;
}

/** The tiles a role shoots from on this instance (0: beside its target, or off the scale). */
export const roleRange = (inst, m) => { const r = roleOf(inst, m); return r ? r.range : 0; };

/* Monsters on hero `h` now (spread's count). */
const onHero = (inst, h) => { let n = 0; for (const u of inst.world.units) if (u.alive && isMonster(u) && u.target === h.id) n++; return n; };

/* Each reach as a comparison of two candidate heroes for monster `m` (negative: `a` first). Every one ends on the lower id, so the
   pick is the same on every runtime. */
const BEFORE = Object.freeze({
  front: (inst, m) => (a, b) => dist2(a, m) - dist2(b, m) || a.id - b.id,
  back: (inst, m) => (a, b) => dist2(b, m) - dist2(a, m) || a.id - b.id,
  weakest: () => (a, b) => a.maxHp - b.maxHp || a.hp - b.hp || a.id - b.id,
  spread: (inst, m) => (a, b) => onHero(inst, a) - onHero(inst, b) || dist2(a, m) - dist2(b, m) || a.id - b.id,
});
/* The row a reach keeps to (null: every hero). A swarm spreads over the FRONT row (02 package 4: only Shooters, Casters and Stalkers
   reach the back), so a second front hero shares it and a lone front takes it all. */
const ROW_OF_REACH = Object.freeze({ front: 'front', back: 'back', spread: 'front' });

/* Is `m` still held by a Challenge for its role? A role holds for `heldPm` of the Challenge's hold (absent: all of it): a stalker at 500
   breaks off once half the hold has run and dives again, until the tank's next Challenge (which waits for the hold to run out). */
const held = (role, m, inst) => m.holdMs > 0 && m.holdMs * 1000 > CHALLENGE.holdMs * (1000 - (Number.isInteger(role.heldPm) ? role.heldPm : 1000));

/**
 * WHOM ROLE `role`'S REACH TAKES for monster `m`: the first living enemy hero inside its pack's area by the reach's order (BEFORE),
 * kept to its row when the reach names one. Null when no hero stands in its area (the caller aims as it always did). Pure.
 * THE CLOSE (12-targets 8.9.1): a reach with no hero of its row in its area takes every row by its own order, never the puller by default,
 * so a four with no front seat takes the brutes and the swarm on its cloth (a back reach takes the farthest, as a shooter always did).
 * A hero that has SLIPPED AWAY (a status with `unseen`, the bow's Slip Away) or lies KNOCKED DOWN (knockdown.js) is taken only when no other hero
 * stands in the area.
 */
export function reachPick(inst, m, role) {
  const cmp = focusOrder(inst, m, role && BEFORE[role.reach] ? BEFORE[role.reach](inst, m) : null);
  if (!cmp) return null;
  const keep = ROW_OF_REACH[role.reach] || null;
  let best = null, any = null, slipped = null;
  for (const h of inst.world.units) {
    if (!isHero(h) || !h.alive || !isEnemy(m, h) || !inArea(inst, m.pocket, h.x, h.y)) continue;
    if (hasEffect(h, 'unseen') || hasEffect(h, 'stuns')) { if (!slipped || cmp(h, slipped) < 0) slipped = h; continue; }
    if (!any || cmp(h, any) < 0) any = h;
    if (keep && rowOf(h) !== keep) continue;
    if (!best || cmp(h, best) < 0) best = h;
  }
  const pick = best || any || slipped;
  return pick ? pick.id : null;
}

/* A row that names `keepsTarget` (monsters.js, the Culvert Bat) dives once: it keeps the hero it is on while that hero stands, so a
   Challenge that takes it has it for good. Its role's other rows turn as reaimOf says. */
const keepsTarget = (inst, m) => (inst.monsters || MONSTERS)[m.kind].keepsTarget === true;

/* Is `m` turned by a throw or a leap, its hold still running (statuses.js `kept`)? */
const keptOn = (m) => m.holdMs > 0 && Array.isArray(m.statuses) && m.statuses.some((st) => st.s === 'kept' && st.left > 0);

/** Would monster `m` turn off a tank the moment its hold ends: its role aims at the back row, whoever holds it (reaimOf). A Stalker's hold is its own (heldPm). */
export const wanders = (inst, m) => { const r = roleOf(inst, m); return !!r && r.reach === 'back' && !keepsTarget(inst, m); };

/* THE RUN IN (Tyler 2026-12-26: "the initial target is the 'first one in line'"): a pulled pack runs at the hero in front (pull-cycle.js startPull),
   and each monster looks round for the hero its role wants only once it can hit him: beside him, or as far off as it shoots from. */
const runsIn = (inst, m, h, role) => h.id === inst.world.leader && !m.queued && cheb(m, h) > Math.max(1, monsterRangeOf((inst.monsters || MONSTERS)[m.kind]) || role.range);

/**
 * A ROLE KEEPS TO ITS REACH (targeting.js chooseTargets, every sub-step): the hero monster `m` turns on now, or null to keep its target.
 * At its aim (aimOf) the hero its reach wants may still be walking in, outside the pack's area, and a Challenge takes it for a while;
 * so while it is not held (`held`: its role's share of a Challenge's hold) a monster whose target is not what its reach asks turns to
 * the hero that is, once one stands in its area: a front or back reach when its target is out of that row, a stalker when a hero with
 * less max HP than its target is there. A swarm keeps whom it was given (its count would turn it back and forth). Off the scale, held,
 * or nothing better: null. Pure.
 * THE CLOSE: a front reach with nobody of its row in its area keeps a hero it stands beside, else runs to the nearest. A back reach with no
 * back row keeps its target.
 */
export function reaimOf(inst, m) {
  const role = roleOf(inst, m);
  if (!role || role.reach === 'spread' || held(role, m, inst)) return null;
  if (keptOn(m)) return null;
  const cur = inst.world.units.find((u) => u.id === m.target && u.alive && isHero(u));
  if (cur && (keepsTarget(inst, m) || runsIn(inst, m, cur, role))) return null;
  const keep = ROW_OF_REACH[role.reach];
  /* (on a hero of its row it keeps it, whoever its reach would pick: asked first, the pick reads every hero) */
  if (cur && keep && rowOf(cur) === keep) return null;
  const pick = reachPick(inst, m, role);
  if (pick === null || pick === m.target) return null;
  if (!cur) return pick;
  const p = inst.world.units.find((u) => u.id === pick);
  if (keep) return rowOf(p) === keep || (keep === 'front' && cheb(m, cur) > 1) ? pick : null;
  return p.maxHp < cur.maxHp ? pick : null;
}

/** The largest blow monster `m` lands on the scale: `maxHit` (its row's, at the step) x its role's `maxHitPm` (absent: all of it). A role
    that reaches the back is sized against the back row, whose armor is not a front's. Off the scale `maxHit` as it is. */
export function roleMaxHit(inst, m, maxHit) {
  const role = roleOf(inst, m);
  return role && Number.isInteger(role.maxHitPm) ? Math.max(1, Math.floor((maxHit * role.maxHitPm) / 1000)) : maxHit;
}

/** The other living heroes a blow by monster `m` at hero `t` also lands on (its role's splash: within `r` tiles of `t`), in id order,
    with the share of the blow each takes; none off the scale or for a role with no splash. */
export function splashOn(inst, m, t) {
  const role = roleOf(inst, m);
  if (!role || !role.splash) return { pm: 0, heroes: [] };
  const heroes = inst.world.units.filter((h) => h !== t && h.alive && isHero(h) && isAlly(h, t) && cheb(h, t) <= role.splash.r).sort((a, b) => a.id - b.id);
  return { pm: role.splash.pm, heroes };
}
