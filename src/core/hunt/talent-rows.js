// ============================================================
// src/core/hunt/talent-rows.js — A HERO'S ROADS IN THE FIGHT: the move rows it casts and the ledger rows that hold on a blow
// (systems, lane/roads-sample, 2026-11-23; docs/design/redesign/17-talent-tree.md v3, src/core/talents.js grantsOf).
//
// The settle writes a hero's grants on its unit at every boundary (src/core/combat-sim.js syncUnit, never persisted, like the gear
// values): `ledger` (rows that always hold), `talentWhen` (rows on a condition), `moveMods` (each move's modifier), `tauntHoldMs` and
// `tauntRadius` (the Challenge's hold and reach). This module reads them; a hero with none reads exactly as before, so every hunt with
// the switch off (no build projected) plays bit for bit as it did.
//
//   rowFor(u, id)            THE MOVE AS THIS HERO CASTS IT: the ability row with its modifier applied (cooldown, mana and every version's
//                            mana, what it lands, its status's time, its tiles, a heal past full as a shield, party-only lifted), frozen and
//                            cached on the modifier; ABILITIES[id] itself with none. src/core/hunt/abilities.js reads every bar row through it
//   withTalentRows(inst, u, rows)   the hero's conditional rows that hold now, appended to the party's aura rows on it: auras.js
//                            auraRowsOn calls it, so danger.js powerPm reads both at every blow through its one call (no new seam there)
//
// THE CONDITIONS a step row holds on (src/data/talents.js WHEN), each read from state the world persists, the boundary writes or the
// sub-step's clock (world-step.js inst.atMs), so a viewed and a closed hunt agree at every sub-step:
//   party / solo      another living hero shares the world (abilities.js aloneIn) / none does
//   near_fall         the hero's HP within NEAR_FALL_PM of its stance's fall-back line (danger.js RISKS fallPm: 15 points over it,
//                     17 section 5; the Challenge holder's line x HOLDER.linePm), on the Danger scale only (off it there is no line)
//   shielded          the hero holds a shell
//   taunting          a living monster is held on the hero by its Challenge (holdMs)
//   cast:<move>:<ms>  the hero cast <move> within <ms> (its cooldown clock less the move's own cooldown as this hero casts it)
//
// THE ENGINE PIECES' READERS (lane/talent-effects; the Roads, Signatures and Traits share them, src/data/talents.js effect kinds):
//   row.fx                   a modded row's piece fields (MOD_FX: heal over time, a second target, per-target output, mana returns, a
//                            status's strength, a patch), read by abilities.js and heal-rules.js; absent on a row with none
//   healInPm(inst, u)        THE HEALING `u` RECEIVES now, permille over its heals: its own `heal_in` rows whose condition holds, and the
//                            `warded` rows of the hero whose shell it holds, added, held to TALENT_RULES.healInCapPm (heal-cut.js healIn)
//   outPmFor(inst, u, row, t) what cast `row` of hero `u` lands on target `t`, permille: 1000 plus every per-target field that holds
//   nearFall(inst, u, hp)    is hero `u` near fall-back at `hp` (the `near_fall` condition, the reactions' crossing)
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================

import { ABILITIES } from '../../data/abilities.js';
import { HUNT_TUNING } from '../../data/hunt-tuning.js';
import { RISKS, HOLDER } from '../../data/danger.js';
import { CHALLENGE, HUNT_ROLES } from '../../data/hunt-roles.js';
import { TALENT_RULES, MOD_FX } from '../../data/talents.js';
import { holderTank } from './targeting.js';
import { rowOf as standsIn } from './monster-roles.js';
import { isHero, isAlly, isMonster } from './sides.js';
import { grantsOf, standingBuild } from '../talents.js';

const STEP = HUNT_TUNING.stepMs;
/* near fall-back: within this many permille of HP over the stance's fall-back line (17 section 5: 15 points) */
export const NEAR_FALL_PM = 150;
const NONE = Object.freeze([]);
const CACHE = new WeakMap();

const scaled = (n, f) => Math.max(1, Math.floor((n * f) / 1000000));
const scaleBase = (b, f) => (Array.isArray(b) ? Object.freeze(b.map((x) => scaled(x, f))) : Number.isInteger(b) ? scaled(b, f) : b);
/* a mana cost with modifier `mod`: a share off takes at least 1 a talent that saves it (`manaSavers`: core/talents.js grantsOf), and a move that
   costs mana always costs at least 1 */
const manaOf = (m, mod) => {
  const share = Math.round((m * (1000 + (mod.manaPm || 0))) / 1000);
  const n = (mod.manaPm < 0 && mod.manaSavers > 0 ? Math.min(share, m - mod.manaSavers) : share) + (mod.mana || 0);
  return Math.max(m > 0 ? 1 : 0, n);
};

/** Ability row `row` with modifier `mod` (src/core/talents.js grantsOf `mods`) applied, frozen. The row itself for no modifier. */
export function moddedRow(row, mod) {
  if (!row || !mod) return row;
  let byRow = CACHE.get(mod);
  if (!byRow) CACHE.set(mod, (byRow = new Map()));
  const hit = byRow.get(row);
  if (hit) return hit;
  const o = { ...row };
  if (mod.cdMs || mod.cdPm) o.cdMs = Math.max(STEP, Math.round(((row.cdMs * (1000 + (mod.cdPm || 0))) / 1000 + (mod.cdMs || 0)) / STEP) * STEP);
  if (mod.mana || mod.manaPm || mod.manaSavers) {
    o.mana = manaOf(row.mana, mod);
    /* (the unmodified costs, for the scale: amount.js manaOn keeps a saving a whole mana after it sizes the cost to the hero's Level) */
    if (o.mana < row.mana) o.manaFull = row.mana;
    if (Array.isArray(row.versions)) {
      o.versions = Object.freeze(row.versions.map((m) => manaOf(m, mod)));
      if (o.versions.some((m, i) => m < row.versions[i])) o.versionsFull = row.versions;
    }
  }
  /* what it lands: 1000 + outPm, in millionths, on every share and its beginner's floor */
  const f = (1000 + (mod.outPm || 0)) * 1000;
  if (f !== 1000000 && f > 0) {
    for (const k of ['hitPm', 'healPm', 'shieldPm', 'healHpPm']) if (Number.isInteger(row[k])) o[k] = scaled(row[k], f);
    if (row.base !== undefined) o.base = scaleBase(row.base, f);
  }
  if (mod.statusMs && row.status) o.statusMs = Math.max(0, (row.statusMs || 0) + mod.statusMs);
  if (mod.r && row.target === 'ring') o.r = Math.max(1, (Number.isInteger(row.r) ? row.r : 1) + mod.r);
  if (mod.radius && Number.isInteger(row.radius)) o.radius = Math.max(1, row.radius + mod.radius);
  if (mod.maxHits && Number.isInteger(row.maxHits)) o.maxHits = Math.max(1, row.maxHits + mod.maxHits);
  if (mod.overShieldPm) o.overShieldPm = Math.max(0, (row.overShieldPm || 0) + mod.overShieldPm);
  if (mod.solo && row.party === true) delete o.party;
  /* THE PIECES (MOD_FX): carried on the row as `fx`, read where the cast lands (abilities.js, heal-rules.js) */
  /* (over the pieces the row is born with, abilities.js `fx`: Dig In's heal over time, Clear Spring's cleanse) */
  let fx = null;
  for (const k of MOD_FX) if (mod[k] !== undefined) (fx || (fx = {}))[k] = mod[k];
  if (fx) Object.assign(o, { fx: Object.freeze({ ...(row.fx || {}), ...fx }) });
  const out = Object.freeze(o);
  byRow.set(row, out);
  return out;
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
    case 'taunting': return units.some((m) => isMonster(m) && heldOn(m, u));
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

/* THE PER-TARGET FIELDS (src/data/talents.js MOD_FX): each a permille more (or less) of what a heal or a shell lands on a target it
   holds for. One table, so a new field is a row here and in the data's list. */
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

/** THE HEALING HERO `u` RECEIVES NOW, permille over every heal it takes (heal-cut.js healIn): its own `heal_in` rows (scope self) whose
    condition holds, and the `warded` rows of the living hero whose shell it holds, added and held to TALENT_RULES.healInCapPm. 0 with none. */
export function healInPm(inst, u) {
  if (!u || !isHero(u)) return 0;
  let pm = u.roads ? Math.round(u.roads.healIn / 10) : 0;   // (the Talents' own and their allies', road-rows.js)
  for (const r of Array.isArray(u.healIn) ? u.healIn : NONE) if (r.scope !== 'warded' && (!r.when || holds(inst, u, r.when))) pm += r.pm;
  if ((u.shield | 0) > 0 && Number.isInteger(u.shieldBy) && inst && inst.world) {
    const by = inst.world.units.find((x) => x.id === u.shieldBy);
    for (const r of by && by.alive === true && Array.isArray(by.healIn) ? by.healIn : NONE) if (r.scope === 'warded') pm += r.pm;
  }
  return Math.max(-TALENT_RULES.healInCapPm, Math.min(TALENT_RULES.healInCapPm, pm));
}

/* THE GRANTS A BOUNDARY WRITES ON A UNIT (never persisted): the step rows, the move rows, the Challenge's reach, hold and full hold, the
   reactions (reactions.js), the healing received, and the unit rules (Hold Fast's no-switch, Bodyguard's share, Still Mind's regen) */
/* each by name (tests/hunt-core/fast-units.mjs) */
const UNIT_RULE_WRITE = Object.freeze({
  noSwitch: (u, v) => { if (v !== undefined) u.noSwitch = v; else if (u.noSwitch !== undefined) delete u.noSwitch; },
  guardPm: (u, v) => { if (v !== undefined) u.guardPm = v; else if (u.guardPm !== undefined) delete u.guardPm; },
  guardR: (u, v) => { if (v !== undefined) u.guardR = v; else if (u.guardR !== undefined) delete u.guardR; },
  stillMs: (u, v) => { if (v !== undefined) u.stillMs = v; else if (u.stillMs !== undefined) delete u.stillMs; },
  stillRegenPm: (u, v) => { if (v !== undefined) u.stillRegenPm = v; else if (u.stillRegenPm !== undefined) delete u.stillRegenPm; },
});
const UNIT_RULES = Object.keys(UNIT_RULE_WRITE);
const TALENT_KEYS = ['ledger', 'talentWhen', 'moveMods', 'tauntHoldMs', 'tauntRadius', 'tauntFull', 'reacts', 'healIn', ...UNIT_RULES];

/** WRITE HERO `m`'s GRANTS ON UNIT `u` at Level `level` (combat-sim.js syncUnit, every boundary): the header's fields from
    src/core/talents.js grantsOf, or none of them for a hero with no build.
    The build is the one the standing rule holds at `level` (src/core/talents.js standingBuild: the hero's `standing`, none with the
    setting off), so a Level's point plays from the swing it arrives, as the commit that credits the Level writes it. */
export function syncTalents(u, hero, level) {
  if (!hero || !hero.talents) {
    /* (a hero with the Talents of 2026-12-23 keeps its Counters' cooldown: road-rows.js syncRoads writes and clears it) */
    for (const k of TALENT_KEYS) if (u[k] !== undefined && !(k === 'moveMods' && hero && hero.roads)) delete u[k];
    return;
  }
  const g = grantsOf(standingBuild(hero.talents, hero.discipline, hero.standing || null, level), hero.discipline, level);
  u.ledger = g.ledger;
  if (g.when.length) u.talentWhen = g.when; else if (u.talentWhen) delete u.talentWhen;
  if (Object.keys(g.mods).length) u.moveMods = g.mods; else if (u.moveMods) delete u.moveMods;
  const ch = g.mods.challenge;
  if (ch && ch.holdMs) u.tauntHoldMs = Math.max(STEP, CHALLENGE.holdMs + ch.holdMs); else if (u.tauntHoldMs !== undefined) delete u.tauntHoldMs;
  if (ch && ch.tauntRadius) u.tauntRadius = Math.max(1, CHALLENGE.radius + ch.tauntRadius); else if (u.tauntRadius !== undefined) delete u.tauntRadius;
  if (ch && ch.holdAll) u.tauntFull = true; else if (u.tauntFull !== undefined) delete u.tauntFull;
  if (g.reacts.length) u.reacts = g.reacts; else if (u.reacts) delete u.reacts;
  if (g.healIn.length) u.healIn = g.healIn; else if (u.healIn) delete u.healIn;
  for (const k of UNIT_RULES) UNIT_RULE_WRITE[k](u, g.unit[k]);
}

/** `rows` (the party's auras on hero `u`, auras.js auraRowsOn) with `u`'s own conditional Roads rows that hold now appended: `rows` itself
    when none holds (or for a monster or a dead hero). */
export function withTalentRows(inst, u, rows) {
  const when = isHero(u) && u.alive === true && Array.isArray(u.talentWhen) ? u.talentWhen : NONE;
  let out = null;
  for (const r of when) if (holds(inst, u, r.when)) (out || (out = rows.slice())).push(r);
  return out || rows;
}
