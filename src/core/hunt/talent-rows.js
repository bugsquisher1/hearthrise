// ============================================================
// src/core/hunt/talent-rows.js — A MOVE AS ITS HERO CASTS IT, AND THE CONDITIONS A HERO'S RULE HOLDS ON
//
// The boundary writes `moveMods` on a hero whose Talents change a move's cooldown (road-rows.js syncRoads, never persisted): this module reads it. A
// hero with none reads the shared rows.
//   rowFor(u, id), rowsFor(u)   THE MOVE AS THIS HERO CASTS IT: the ability row with its modifier applied, frozen and cached on the modifier;
//                            ABILITIES' own with none. src/core/hunt/abilities.js reads every bar row through it
//   holds(inst, u, when)     does a condition hold for hero `u` now, each read from state the world persists or the sub-step's clock
//                            (world-step.js inst.atMs), so a viewed and a closed hunt agree at every sub-step:
//     party / solo           another living hero shares the world (abilities.js aloneIn) / none does
//     near_fall              the hero's HP within NEAR_FALL_PM of its stance's fall-back line (danger.js RISKS fallPm; the Challenge holder's line
//                            x HOLDER.linePm), on the Danger scale only (off it there is no line)
//     shielded / taunting    the hero holds a shell / a living monster is held on it by its Challenge (holdMs)
//     cast:<move>:<ms>       the hero cast <move> within <ms> (its cooldown clock less the move's own cooldown as this hero casts it)
//   healInPm(inst, u)        THE HEALING `u` RECEIVES now, permille over its heals: its Talents' and its allies' (heal-cut.js healIn)
//   outPmFor(inst, u, row, t) what cast `row` of hero `u` lands on target `t`, permille: 1000 plus every per-target field of its `fx` that holds
//   nearFall(inst, u, hp)    is hero `u` near fall-back at `hp` (the `near_fall` condition, the reactions' crossing)
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================

import { ABILITIES, ABILITY_RULES } from '../../data/abilities.js';
import { HUNT_TUNING } from '../../data/hunt-tuning.js';
import { RISKS, HOLDER } from '../../data/danger.js';
import { HUNT_ROLES } from '../../data/hunt-roles.js';
import { LIMITS } from '../../data/roads.js';
import { holderTank } from './targeting.js';
import { rowOf as standsIn } from './monster-roles.js';
import { isHero, isAlly, isMonster, isFoeOf } from './sides.js';
import { skewered } from './signature-moves.js';

const STEP = HUNT_TUNING.stepMs;
/* near fall-back: within this many permille of HP over the stance's fall-back line (15 points) */
export const NEAR_FALL_PM = 150;
const NONE = Object.freeze([]);
const CACHE = new WeakMap();

/** Ability row `row` with modifier `mod` applied, frozen; the row itself for no modifier. `cdPm`: its cooldown, permille more or less; `statusMs`, `turnsMs`: how
    much longer its status and its hold run; `guardPm`, `coverPm`: its own status's strength, and the strength an ally gets it at; `spreadPm`: how strong an
    Affliction it copies lands; `leap`: how far it leaps and what its landing strikes; `loop`: thrown, struck twice, on its own
    cooldown or on a clock beside it (`clockMs`: shapeNow); `wave`: what a heal sends out besides (road-rows.js). */
export function moddedRow(row, mod) {
  if (!row || !mod) return row;
  let byRow = CACHE.get(mod);
  if (!byRow) CACHE.set(mod, (byRow = new Map()));
  const hit = byRow.get(row);
  if (hit) return hit;
  const o = { ...row };
  if (mod.cdPm) o.cdMs = Math.max(STEP, Math.round((row.cdMs * (1000 + mod.cdPm)) / 1000 / STEP) * STEP);
  if (mod.statusMs) o.statusMs = (row.statusMs || 0) + mod.statusMs;
  if (mod.turnsMs) o.turnsMs = row.turnsMs + mod.turnsMs;
  if (mod.guardPm !== undefined) o.guardPm = mod.guardPm;
  if (mod.coverPm) o.coverPm = mod.coverPm;
  if (mod.spreadPm) o.spreadPm = mod.spreadPm;
  if (mod.leap) o.leap = mod.leap;
  if (mod.loop) Object.assign(o, { loop: mod.loop }, mod.loop.cdMs ? { cdMs: mod.loop.cdMs } : {});
  if (mod.wave) o.wave = mod.wave;
  const out = Object.freeze(o);
  byRow.set(row, out);
  return out;
}

const WIDE = new WeakMap();
/** ROW `row` AS HERO UNIT `u` WOULD CAST IT AT `atMs`: a throw or a run (`loop.r`, roads.js LOOP, DASH) is a ring round the hero and a burst (`loop.near`, FLING) a
    square on its target while its own clock is up; the ordinary row until then. The bar's counts and the cast both ask here, so they never disagree. */
export function shapeNow(u, own, atMs) {
  const row = skewered(u, own);   // (a worn Signature's: signature-moves.js)
  const loop = row ? row.loop : null;
  if (!loop || !(loop.r || loop.near) || (u.cds && u.cds['~r:' + loop.how] > atMs)) return row;
  let wide = WIDE.get(row);
  if (!wide) WIDE.set(row, (wide = Object.freeze({ ...row, ...(loop.near ? { target: 'area', side: 2 * loop.near + 1 - ABILITY_RULES.areaSide } : { target: 'ring', r: loop.r }) })));
  return wide;
}

/** THE MOVE `id` AS HERO UNIT `u` CASTS IT (the header). */
export function rowFor(u, id) {
  const row = ABILITIES[id];
  const mods = u && u.moveMods;
  return mods && row && Object.prototype.hasOwnProperty.call(mods, id) ? moddedRow(row, mods[id]) : row;
}

const TABLES = new WeakMap();
/** THE WHOLE ROW TABLE AS HERO UNIT `u` CASTS IT: ABILITIES itself for a hero with no modifier, else a table whose modified ids read their
    moddedRow and every other id the shared row (its prototype), frozen and cached on the modifiers (one object a grant). */
export function rowsFor(u) {
  const mods = u && u.moveMods;
  if (!mods) return ABILITIES;
  let t = TABLES.get(mods);
  if (!t) {
    t = Object.create(ABILITIES);
    /* defined, not assigned: the shared table is frozen, so its rows are read-only properties on the prototype */
    for (const id of Object.keys(mods)) if (Object.prototype.hasOwnProperty.call(ABILITIES, id)) {
      Object.defineProperty(t, id, { value: moddedRow(ABILITIES[id], mods[id]), enumerable: true });
    }
    TABLES.set(mods, Object.freeze(t));
  }
  return t;
}

/* is monster `m` held on hero `u` by its Challenge */
const heldOn = (m, u) => !!m && m.alive === true && m.holdMs > 0 && m.target === u.id;

/** Does condition `when` hold for hero `u` now. */
export function holds(inst, u, when) {
  const units = inst && inst.world && Array.isArray(inst.world.units) ? inst.world.units : NONE;
  switch (when) {
    case 'party': return units.some((x) => x !== u && isAlly(u, x) && x.alive === true);
    case 'solo': return !units.some((x) => x !== u && isAlly(u, x) && x.alive === true);
    case 'near_fall': return nearFall(inst, u, u.hp);
    case 'shielded': return (u.shield | 0) > 0;
    case 'taunting': return units.some((m) => isFoeOf(u, m) && heldOn(m, u));
    default: break;
  }
  if (when.startsWith('cast:')) {
    const [, move, ms] = when.split(':');
    const until = u.cds && Number.isInteger(u.cds[move]) ? u.cds[move] : null;
    const row = rowFor(u, move);
    /* the sub-step's clock (world-step.js writes it on the instance); the cast was at the cooldown's end less the move's own cooldown */
    const at = inst && Number.isInteger(inst.atMs) ? inst.atMs : null;
    if (until === null || !row || at === null) return false;
    const castAt = until - row.cdMs;
    return at >= castAt && at - castAt <= Number(ms);
  }
  return false;
}

/** IS HERO `u` NEAR FALL-BACK at `hp` (the `near_fall` condition): within NEAR_FALL_PM of its stance's fall-back line, the Challenge
    holder's line x HOLDER.linePm (danger.js marginOf). On the Danger scale only: off it there is no line, so never. */
export function nearFall(inst, u, hp) {
  const st = inst && inst.world && RISKS[inst.world.risk];
  if (!st || !u || !(u.maxHp > 0)) return false;
  const line = holderTank(inst) === u ? Math.floor((st.fallPm * HOLDER.linePm) / 1000) : st.fallPm;
  return hp * 1000 < (line + NEAR_FALL_PM) * u.maxHp;
}

/* is any engaged monster winding up a spell now (monster-spells.js `cast`, its time left) */
const windingUp = (inst) => (inst && inst.world ? inst.world.units : NONE).some((m) => isMonster(m) && m.alive === true && m.cast && m.cast.left > 0);

/* THE PER-TARGET FIELDS a row's `fx` may carry: each a permille more (or less) of what a heal or a shell lands on a target it
   holds for. One table, so a new field is a row here. */
const ON_TARGET = Object.freeze({
  nearFallPm: (inst, u, t) => nearFall(inst, t, t.hp),
  notNearFallPm: (inst, u, t) => !nearFall(inst, t, t.hp),
  frontPm: (inst, u, t) => standsIn(t) === 'front',
  backPm: (inst, u, t) => standsIn(t) === 'back',
  selfPm: (inst, u, t) => t === u,
  othersPm: (inst, u, t) => t !== u,
  tankPm: (inst, u, t) => !!(HUNT_ROLES[t.role] && HUNT_ROLES[t.role].tank),
  tauntingPm: (inst, u, t) => holds(inst, t, 'taunting'),
  onWindupPm: (inst) => windingUp(inst),
});
/** WHAT CAST `row` OF HERO `u` LANDS ON TARGET `t`, permille of its number: 1000 plus every per-target field of its `fx` that holds, never
    under 0. 1000 for a row with none. */
export function outPmFor(inst, u, row, t) {
  const fx = row && row.fx;
  if (!fx || !t) return 1000;
  let pm = 1000;
  for (const k of Object.keys(ON_TARGET)) if (Number.isInteger(fx[k]) && ON_TARGET[k](inst, u, t)) pm += fx[k];
  return Math.max(0, pm);
}

/** THE HEALING HERO `u` RECEIVES NOW, permille over every heal it takes (heal-cut.js healIn), held to LIMITS.healIn. 0 with none. */
export function healInPm(inst, u) {
  const pm = u && isHero(u) && u.roads ? Math.round(u.roads.healIn / 10) : 0;
  return Math.max(-LIMITS.healIn / 10, Math.min(LIMITS.healIn / 10, pm));
}
