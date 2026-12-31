// src/core/hunt/foe-attacks.js — THE ATTACKS WITH A COUNTER, IN THE FIGHT (rows: src/data/foe-attacks.js; each function's part:
// docs/design/bosses/attack-code.md). monster-spells.js runs an attack as any spell; this holds what only an attack does. Nothing new is
// persisted. DICE: one `sc.rng.int` for a strike at the back row, as it lands. PURE ESM, dual-runtime. No DOM, no clock, no Math.random.

import { ATTACKS } from '../../data/foe-attacks.js';
import { ABILITIES } from '../../data/abilities.js';
import { HUNT_ROLES } from '../../data/hunt-roles.js';
import { STATUSES } from '../../data/statuses.js';
import { castsOf, spellOn, hasCounter } from '../../data/monster-spells.js';
import { makeEvent } from './events.js';
import { applyStatus, layStack, statusRow } from './status.js';
import { unitById } from './movement.js';
import { isAlly, isEnemy, isHero, isMonster } from './sides.js';
import { hiding, castsCovering } from './marks.js';
import { staleIndex } from './unit-index.js';
import { landHit, rowOf } from './damage.js';
import { monsterMaxHit } from '../combat.js';
import { atTier } from './dial.js';
import { callIn } from './pull-cycle.js';
import { isAdd } from './leash.js';
import { RISKS } from '../../data/danger.js';
import { dangerOn, stanceOf } from './danger.js';

/** Is `ability` the Counter `counter` asks for: that one, or the wand's other half of its pair (abilities.js `pair`: a hero carries one of the two), or a Counter that took its place (`takes`)? */
export const meets = (ability, counter) => ability === counter || (!!ABILITIES[ability] && ABILITIES[ability].counter === true && !!counter && (ABILITIES[ability].pair === counter || ABILITIES[ability].takes === counter));

/* the ability ids that counter something, so a cast of any other asks nothing here: what a status row names, and what an attack's row does */
const NAMED = Object.values(STATUSES).map((s) => /** @type {any} */ (s).counter).filter(Boolean);
const LIFTS = new Set(Object.keys(ABILITIES).filter((id) => NAMED.some((c) => meets(id, c))));

/* the targets of a cast that reaches the party */
const MENDS = new Set(['ally', 'party']);

/* Monster `m`'s attacks with a Counter, [spell id, its row as m casts it] (monster-spells.js reads its spells the same way) */
function attacksIn(inst, m) {
  const row = m && isMonster(m) ? rowOf(inst, m.kind) : null;
  return row ? castsOf(row).map((id) => [id, spellOn(row, id)]).filter(([, sp]) => hasCounter(sp)) : [];
}
/* the attack of `list` that lays status `s`: its id is what a `counter` event names (the status's own id, once its row is gone) */
const laid = (list, s) => { const a = list.find(([, sp]) => sp.lays === s); return a ? a[0] : s; };

const say = (sc, u, m, spell, ability, ok) => sc.emit(makeEvent('counter', sc.atMs, { u: u ? u.id : null, t: m, spell, ability, ok }));

const isTank = (h) => !!HUNT_ROLES[h.role] && HUNT_ROLES[h.role].tank === true;
/* Whom a strike started at hero `t` is aimed at: `t`, or (`aim: 'front'`) the party's tank while one stands, the lowest id, or (`aim: 'weak'`)
   the hero with the least of its Health left who is not a tank, the lowest id */
const aimedAt = (inst, u, sp, t) => (sp.aim === 'front' ? inst.world.units.find((h) => h.alive && isEnemy(u, h) && isTank(h))
  : sp.aim === 'weak' ? inst.world.units.filter((h) => h.alive && isEnemy(u, h) && !isTank(h)).sort((a, b) => a.hp * b.maxHp - b.hp * a.maxHp || a.id - b.id)[0] : t) || t;
/** What attack `sp`'s cast by `u` at hero `t` carries besides a spell's (persisted with it). */
export const placed = (inst, u, sp, t) => ({ counter: sp.counter, ...(sp.hides ? { hide: true } : {}), ...(sp.shape === 'strike' && sp.aim !== 'back' ? { t: aimedAt(inst, u, sp, t).id } : {}) });

/** May caster `u` start attack `sp` now? (its wait is monster-spells.js's) */
export const ready = (inst, u, sp) => (!(sp.belowPm > 0) || u.hp * 1000 < u.maxHp * sp.belowPm) && (!(sp.abovePm > 0) || u.hp * 1000 > u.maxHp * sp.abovePm)
  && (sp.alone !== true || !inst.world.units.some((m) => m.alive && m.pocket === u.pocket && isAdd(inst, m)));

/** Caster `u` starts a `turns` attack: no other monster of the fight starts one for ATTACKS.gateMs. */
export function takeTurn(inst, u) {
  for (const m of inst.world.units) {
    if (m === u || !isMonster(m) || !m.alive || !m.spellCds) continue;
    for (const [id, sp] of attacksIn(inst, m)) if (sp.turns && !(m.spellCds[id] >= ATTACKS.gateMs)) m.spellCds = Object.assign({}, m.spellCds, { [id]: ATTACKS.gateMs });
  }
}

/** The hero a strike of `sp` from `u` lands on now, or null: the one it was aimed at while it stands, or one drawn from the living heroes who
    are not tanks (its target, with none). */
export function struckBy(inst, sc, u, sp) {
  const t = unitById(inst, sp.aim === 'back' ? u.target : u.cast.t);
  const aimed = t && t.alive && isEnemy(u, t) ? t : null;
  if (sp.aim !== 'back') return aimed;
  const back = inst.world.units.filter((h) => h.alive && isEnemy(u, h) && !isTank(h)).sort((a, b) => a.id - b.id);
  return back.length ? back[sc.rng.int(0, back.length - 1)] : aimed;
}

/** What attack damage in this fight is a share of: the caster's biggest normal blow `maxHit`, or the part of it the Risk lets an attack deal. */
export function attackHit(inst, maxHit) {
  const pm = inst.world && dangerOn(inst.world) ? RISKS[stanceOf(inst)].attackPm : undefined;
  return pm === undefined ? maxHit : Math.max(1, Math.round((maxHit * pm) / 1000));
}

/** The status attack `sp` of caster `u` leaves as it lands: on its caster ('self'), or on each hero it reached. `maxHit` is u's blow now. */
export function layAttack(inst, sc, u, sp, struck, maxHit) {
  if (sp.calls) callIn(inst, u.pocket, Array.from({ length: sp.count }, () => ({ monster: sp.calls, x: u.x, y: u.y })), sc);
  if (!sp.lays) return;
  const row = statusRow(sp.lays);
  if (sp.shape === 'self') {
    if (sp.healPm > 0) layStack(inst, sc, u, row, u, Math.floor((u.maxHp * sp.healPm) / 1000), row.durationMs, false);
    else applyStatus(inst, u, row, { u: u.id, maxHit: 1, runeTier: 1 }, sc);
    return;
  }
  for (const h of struck) if (h.alive) applyStatus(inst, h, row, { u: u.id, maxHit: Math.max(1, Math.floor((maxHit * (sp.tickPm || 0)) / 1000)), runeTier: 1 }, sc);
}

/**
 * A MIRROR (statuses.js `mirrors`): hero `u`'s ability of that element does monster `m` nothing and comes back at the caster, the attack's share
 * (`tickPm`) of m's blow. Its Counter goes through and takes the mirror off (counterLands). Draws nothing. Answers whether it was thrown back.
 */
export function thrownBack(inst, sc, u, m, element, ability) {
  if (!element || !ability || ability.dot || ability.id === 'basic' || !isHero(u) || !Array.isArray(m.statuses)) return false;
  const st = m.statuses.find((s) => s.left > 0 && STATUSES[s.s] && STATUSES[s.s].mirrors === element);
  if (!st || meets(ability.id, STATUSES[st.s].counter)) return false;
  const own = attacksIn(inst, m).find(([, sp]) => sp.lays === st.s);
  say(sc, u, m.id, own ? own[0] : st.s, ability.id, false);
  if (own) landHit(inst, sc, m, u, Math.max(1, Math.floor((attackHit(inst, monsterMaxHit(atTier(rowOf(inst, m.kind), inst.tier))) * own[1].tickPm) / 1000)), element, { id: own[0] }, false);
  return true;
}

/** Does hero `h` brace attack `sp`: it holds the status its Counter lays on its caster (abilities.js `selfStatus`)? */
export function bracedAgainst(h, sp) {
  const a = sp.bracePm > 0 && Object.prototype.hasOwnProperty.call(ABILITIES, sp.counter) ? ABILITIES[sp.counter] : null;
  return !!a && !!a.selfStatus && Array.isArray(h.statuses) && h.statuses.some((s) => s.s === a.selfStatus && s.left > 0);
}
/**
 * A COUNTER IS ALWAYS READY FOR THE ATTACK IT STOPS (abilities.js tryCast: its cooldown is not waited on, its mana and its lane are): does
 * hero `u`'s cast of `row` stop one now? A cast at a monster only at the one its slot's condition found (`cx.foe`), so a slot with no condition
 * never skips its cooldown; a stance only while the attack is winding up at its hero and the stance is not up. MEASURED on Chief Coppercap's two
 * (lab, Level 40, 4 seeds): saving Siege Bolt and Crack Plate for him cost their own damage, 8% less XP than never answering; ready for him, 8% more.
 */
export function answers(inst, u, row, cx) {
  if (row.counter !== true) return false;
  const lifts = (h) => Array.isArray(h.statuses) && h.statuses.some((s) => s.left > 0 && STATUSES[s.s] && meets(row.id, STATUSES[s.s].counter));
  const m = cx && cx.foe;
  if (m) return m.alive === true && ((!!m.cast && meets(row.id, m.cast.counter)) || lifts(m));
  if (row.selfStatus) return castsCovering(inst, [u]).some((c) => c.cast.counter === row.id) && !(u.statuses || []).some((s) => s.s === row.selfStatus && s.left > 0);
  return MENDS.has(row.target) && LIFTS.has(row.id) && inst.world.units.some((h) => h.alive && (h === u || isAlly(u, h)) && lifts(h));
}
/** The hero whose Parry stands on monster `u` now, or null. */
export function parrierOf(inst, u) {
  const st = (Array.isArray(u.statuses) ? u.statuses : []).find((s) => s.left > 0 && STATUSES[s.s] && /** @type {any} */ (STATUSES[s.s]).parry === true);
  return st && st.src !== null ? unitById(inst, st.src) || null : null;
}
/** The braced blow, said: `h` countered `u`'s attack `spell`. */
export const braced = (sc, h, u, spell, ability) => say(sc, h, u.id, spell, ability, true);
/** The wrong ability met `m`'s attack: No Effect. */
export const noEffect = (sc, u, m, spell, ability) => say(sc, u, m.id, spell, ability, false);

/* Take every status off `unit` that `ability` counters, a `status_off` each; answers the stacks it took */
function lift(unit, ability, sc) {
  const list = Array.isArray(unit.statuses) ? unit.statuses : [];
  const mine = list.filter((s) => STATUSES[s.s] && meets(ability, STATUSES[s.s].counter));
  if (!mine.length) return mine;
  unit.statuses = list.filter((s) => !mine.includes(s));
  for (const id of new Set(mine.map((s) => s.s))) sc.emit(makeEvent('status_off', sc.atMs, { t: unit.id, status: id }));
  return mine;
}

/**
 * HERO `u`'S CAST OF `ability` REACHED MONSTER `m` (abilities.js, after its hit): if it is the Counter of the attack m winds up, that attack
 * ends now (its `spell_end` says 'countered', its wait runs on from its start); if it is the Counter of a status an attack left on m, the
 * status goes. A crushing blow's wind-up is not ended: its Counter is braced under it (bracedAgainst). Draws nothing. Answers whether it
 * countered anything.
 */
export function counterLands(inst, sc, u, m, ability) {
  if (!m || m.alive !== true) return false;
  let did = false;
  const c = m.cast;
  if (c && meets(ability, c.counter) && !attacksIn(inst, m).some(([id, sp]) => id === c.s && sp.bracePm > 0)) {
    const hid = hiding(m);
    m.cast = null;
    if (hid) staleIndex(inst);
    sc.emit(makeEvent('spell_end', sc.atMs, { u: m.id, spell: c.s, why: 'countered', hits: 0 }));
    say(sc, u, m.id, c.s, ability, true);
    did = true;
  }
  if (LIFTS.has(ability)) for (const st of lift(m, ability, sc)) { say(sc, u, m.id, laid(attacksIn(inst, m), st.s), ability, true); did = true; }
  return did;
}

/** HERO `u`'S CAST OF `ability` REACHED THE PARTY: every living ally drops what an attack left on it that `ability` counters, at once
    (poison on the whole party is one attack: one `counter` event for each monster's). */
export function counterLifts(inst, sc, u, ability) {
  if (!LIFTS.has(ability)) return false;
  const from = new Map();
  for (const h of inst.world.units) {
    if (!isHero(h) || !h.alive || (h !== u && !isAlly(u, h))) continue;
    for (const st of lift(h, ability, sc)) from.set(st.src + ' ' + st.s, st);
  }
  for (const st of from.values()) say(sc, u, st.src === null ? u.id : st.src, laid(attacksIn(inst, unitById(inst, st.src)), st.s), ability, true);
  return from.size > 0;
}
