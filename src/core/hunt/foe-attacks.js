// ============================================================
// src/core/hunt/foe-attacks.js — THE ATTACKS WITH A COUNTER, IN THE FIGHT (src/data/foe-attacks.js holds the rows and says what each field is)
//
// monster-spells.js runs an attack as it runs any spell: its cooldown, its first cast's wait, its wind-up and its landing. This file holds
// what only an attack does:
//   placed        what its cast carries: the Counter (`counter`), the hero a strike is aimed at (`t`), and `hide` while it can't be hit
//   ready         may it start now: its health line (`belowPm`)
//   takeTurn      one `turns` attack at a time in a fight: a start puts ATTACKS.gateMs on every other one's wait, whoever holds it
//   struckBy      whom a strike lands on: the hero it was aimed at (`aim: 'front'`: the tank), or (`aim: 'back'`) one who is not a tank, drawn as it lands
//   attackHit     the biggest blow its damage is a share of: the caster's, less where the Risk softens attacks (danger.js RISKS attackPm: Careful)
//   layAttack     the status its landing leaves, on every hero it reached or on its caster
//   bracedAgainst does hero h brace it: it holds its Counter's own status (Stand Fast's), so every hero the blow reaches takes the share
//   counterLands  a hero's cast reached a monster: the Counter ends the attack it is winding up, or takes its status off
//   counterLifts  a hero's cast reached the party: the Counter takes the party's status off, every hero's at once
//   answers       would this cast stop an attack now? Then its cooldown does not hold it back: a Counter is always ready for its own attack
//   noEffect      the wrong ability met an attack (Stagger at its wind-up, a Parry under its blow): it changes nothing, and says so
// Every one is a `counter` event (events.js), so the fight, the log and the Hunt Report read one line.
//
// NOTHING NEW IS PERSISTED: a wind-up is the caster's `cast`, a wait its `spellCds`, a state a row of `statuses`, all on the world already, so a
// viewed hunt and a closed one play the same attack and a settle cut never repeats or loses one.
//
// DICE: one `sc.rng.int` for a strike at the back row, as it lands. Nothing else draws.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================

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
import { rowOf } from './damage.js';
import { RISKS } from '../../data/danger.js';
import { dangerOn } from './danger.js';

/* the ability ids that counter something, so a cast of any other asks nothing here: what a status row names, and what an attack's row does */
const LIFTS = new Set(Object.values(STATUSES).map((s) => /** @type {any} */ (s).counter).filter(Boolean));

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
/* Whom a strike started at hero `t` is aimed at: `t`, or (`aim: 'front'`) the party's tank while one stands, the lowest id */
const aimedAt = (inst, u, sp, t) => (sp.aim === 'front' ? inst.world.units.find((h) => h.alive && isEnemy(u, h) && isTank(h)) || t : t);
/** What attack `sp`'s cast by `u` at hero `t` carries besides a spell's (persisted with it). */
export const placed = (inst, u, sp, t) => ({ counter: sp.counter, ...(sp.hides ? { hide: true } : {}), ...(sp.shape === 'strike' && sp.aim !== 'back' ? { t: aimedAt(inst, u, sp, t).id } : {}) });

/** May caster `u` start attack `sp` now? (its wait is monster-spells.js's) */
export const ready = (u, sp) => !(sp.belowPm > 0) || u.hp * 1000 < u.maxHp * sp.belowPm;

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
  const pm = inst.world && dangerOn(inst.world) ? RISKS[inst.world.risk].attackPm : undefined;
  return pm === undefined ? maxHit : Math.max(1, Math.round((maxHit * pm) / 1000));
}

/** The status attack `sp` of caster `u` leaves as it lands: on its caster ('self'), or on each hero it reached. `maxHit` is u's blow now. */
export function layAttack(inst, sc, u, sp, struck, maxHit) {
  if (!sp.lays) return;
  const row = statusRow(sp.lays);
  if (sp.shape === 'self') {
    if (sp.healPm > 0) layStack(inst, sc, u, row, u, Math.floor((u.maxHp * sp.healPm) / 1000), row.durationMs, false);
    else applyStatus(inst, u, row, { u: u.id, maxHit: 1, runeTier: 1 }, sc);
    return;
  }
  for (const h of struck) if (h.alive) applyStatus(inst, h, row, { u: u.id, maxHit: Math.max(1, Math.floor((maxHit * sp.tickPm) / 1000)), runeTier: 1 }, sc);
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
  const lifts = (h) => Array.isArray(h.statuses) && h.statuses.some((s) => s.left > 0 && STATUSES[s.s] && STATUSES[s.s].counter === row.id);
  const m = cx && cx.foe;
  if (m) return m.alive === true && ((!!m.cast && m.cast.counter === row.id) || lifts(m));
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
  const mine = list.filter((s) => STATUSES[s.s] && STATUSES[s.s].counter === ability);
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
  if (c && c.counter === ability && !attacksIn(inst, m).some(([id, sp]) => id === c.s && sp.bracePm > 0)) {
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
