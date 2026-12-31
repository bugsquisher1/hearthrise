// ============================================================
// src/core/hunt/trait-rules.js — A WORN TRAIT IN THE FIGHT: each Trait a RULE on a conditional step of the gear slice (systems,
// lane/traits-in-engine, 2026-11-23; docs/design/redesign/12-targets.md section 8, 14-trait-candidates.md, 19-power-ledger.md row 5;
// the 40 rows are src/data/traits.js, their sizes src/data/gear-steps.js).
//
// LIVE IN v0.3.0 (lane/traits-live): the engine plays the Traits a hero WEARS (`wornTraits` on its hero, [{ id, rank }]: the server's
// projection of the pieces it wears, hr_hunt_instance_read `worn_traits` while `trait_pieces` is on), and only that read hands one
// (tests/hunt-core/trait-rules.mjs live). The Lab and the tests hand them too. With none, a blow reads one empty check.
//
// A TRAIT IS A LEDGER ROW ON A CONDITION (src/core/power-ledger.js): while its `when` holds on a blow or a heal, its rank's steps
// (GEAR_STEPS.traitSteps, or its row's own `size`: a synergy Trait's go to the SYNERGY slice) join the hero's rows of the GEAR slice in its channel. Every Trait that
// holds adds its whole number (no limit on their sum: Tyler 2026-12-25), but for the key rule below:
//   offense  the hero's blow at a monster (amount.js blowAmount)     defense  a monster's blow at the hero
//   heal     the hero's heal or shell (amount.js healAmount)
// Every step count here is the budget x GEAR_STEPS.traitPower (gear-steps.js traitSizeOf): what a Trait lands, never what it is priced on.
// A TRADE (`trade`) is two rows on one `when`: offense + tradeSteps, defense (or heal, `trade: 'heal'`) - traitSteps (a cost: never clamped).
// THE KEY RULE (04 guard 3): of a hero's Traits of one key only the larger counts (by steps; a tie, the party-wide one, then the lower
// number), across the gear and synergy slices too, so two halves of one rule never make an always-on number. A hero's own Trait and its
// party-wide one of a key are both kept: the allies still get the second, and on the wearer the larger counts. A PARTY Trait (scope 'party') gives every living hero of the wearer's
// side its row while the wearer stands, counted once a party by the ledger's party rule (an ally's whole, outside its own cap).
// THE CONDITION is the bar's own (src/core/hunt/conditions.js holds, the evaluator a slot reads), read for the hero that gains the row at
// the blow's or the heal's instant, except where the bar reads its slot's own move and aim, which a Trait reads from the blow itself:
//   target_is_boss, effect_missing 'target'   the blow's other side: the monster struck (offense) or the monster striking (defense); a boss of any
//                                             kind, the Keepers of the Tower and the Catacombs too (src/data/bosses.js isBossRow)
//   target_weak / target_resists              the blow's own element answer on the monster (over 1000 weak, under it resists); a basic swing
//                                             of the weapon type the monster is weak to (its tag's answerPm) is weak as well
//   target_stacks             the struck monster's stacks, not the hero's own target's
//   THE TRAITS' OWN FIVE (no bar reads them): attackers, the monsters whose target the hero is; shielded, a shell on it; own_shield, one it cast
//                             itself; on_fire, the struck monster burns or stands on burning ground; own_alone, it is the hero's own target and no other hero's
//   front_pair, hauled        the hero and another living one both stand in the front row (monster-roles.js rowOf); the struck monster is the
//                             wearer's own Hauled one (statuses.js) with no Hunter's Mark running: of a mark and a pull only the larger counts
//   enemies_in_aoe                            the monsters the shaped cast that landed this blow covers (abilities.js `area`)
//   ally_hp_pct, effect_missing 'ally' on a heal   the heal's own target ('lowest': whoever it lands on; a role: only a hero of it)
// `move` narrows a Trait to one kind of blow: 'area' a shaped cast, 'spell' a cast that trains Magic (magicXpMult) or a caster's basic,
// 'ranged' a shot (a row that spends ammo, or a shooter's basic). A status tick is no move. `startMin` holds a running-low Trait off
// unless the hunt began with at least that much of its stock (the bag's `loaded`).
// A TRAIT THAT DOES SOMETHING (a row's `does`) is no step: syncTraits writes it on `traitRules.acts` and trait-acts.js plays it.
// THE EVENT a Trait changed names it: the blow's or the heal's own event carries `tr`, the ids of the Traits whose rows held on it,
// comma-joined, only when one did (src/render/source-names.js names each).
// Viewed and closed are one hunt: every condition reads state the world persists or the boundary writes (combat-sim.js syncUnit writes
// `traitRules` from the hero at every boundary, never persisted), at the sub-step's instant.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random. Draws nothing.
// ============================================================

import { GEAR_STEPS, TRAITS, traitSizeOf } from '../../data/gear-steps.js';
import { MONSTERS } from '../../data/monsters.js';
import { isBossRow } from '../../data/bosses.js';
import { ABILITIES } from '../../data/abilities.js';
import { STATUSES } from '../../data/statuses.js';
import { HUNT_ROLES } from '../../data/hunt-roles.js';
import { holds as barHolds, compare } from './conditions.js';
import { isHero, isAlly, isMonster, isFoe, isFoeOf } from './sides.js';
import { rowOf as standsIn } from './monster-roles.js';

const NONE = Object.freeze([]);
const own = (o, k) => !!o && typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const RANKS = GEAR_STEPS.traitSteps.length;
/* the most Traits one Trait slot's worn pieces carry: a Hearthforged piece's on each equip slot it fills (a ring Trait fits either ring) */
const PER_PIECE = Math.max(...Object.values(GEAR_STEPS.traitsByRarity));
const roomOf = (slot) => (own(GEAR_STEPS.traitSlots, slot) ? GEAR_STEPS.traitSlots[slot].length * PER_PIECE : 0);
const isParty = (id) => TRAITS[id].scope === 'party';
const stepsOf = (w) => traitSizeOf(TRAITS[w.id]).steps[w.rank - 1];
/* the key rule's order among Traits of one scope: the larger, then the lower number */
const better = (a, b) => (stepsOf(a) !== stepsOf(b) ? stepsOf(a) > stepsOf(b) : TRAITS[a.id].n < TRAITS[b.id].n);

/** THE TRAITS A HERO WEARS, AS THE ENGINE PLAYS THEM, from the server's list [{ id, rank }]: an unknown id, a rank outside 1 to 3 and a
    Trait past what its slot's pieces hold are dropped, then the key rule keeps one Trait a key, a party-wide one beside the hero's own. Frozen [{ id, rank }] by number, or null. */
export function wornTraitsOf(list) {
  if (!Array.isArray(list) || !list.length) return null;
  const perSlot = new Map(), byKey = new Map();
  for (const x of list) {
    const id = x && x.id, rank = x && x.rank;
    if (!own(TRAITS, id) || !Number.isInteger(rank) || rank < 1 || rank > RANKS) continue;
    const t = TRAITS[id], n = perSlot.get(t.slot) || 0;
    if (n >= roomOf(t.slot)) continue;
    perSlot.set(t.slot, n + 1);
    const k = t.key + (isParty(id) ? ' party' : ''), was = byKey.get(k), w = { id, rank };
    if (!was || better(w, was)) byKey.set(k, w);
  }
  const out = [...byKey.values()].sort((a, b) => TRAITS[a.id].n - TRAITS[b.id].n).map((w) => Object.freeze(w));
  return out.length ? Object.freeze(out) : null;
}

/* THE RULES A WORN LIST MAKES (cached on the list: one object a hero's projection): by channel the hero's own, and its party-wide ones.
   An entry is { id, t (the row), raises, steps } */
const RULES = new WeakMap();
function rulesOf(list) {
  let r = RULES.get(list);
  if (r) return r;
  /** @type {Record<string, any[]>} */
  const o = { offense: [], defense: [], heal: [], party: [] }, acts = {};
  for (const w of wornTraitsOf(list) || NONE) {
    const t = TRAITS[w.id], steps = stepsOf(w);
    if (t.does) { acts[t.does] = Object.freeze({ id: w.id, n: t.amounts[w.rank - 1], cap: t.capPct || 0 }); continue; }
    const put = (raises, n) => (t.scope === 'party' ? o.party : o[raises]).push(Object.freeze({ id: w.id, t, raises, steps: n, slice: traitSizeOf(t).slice }));
    if (t.trade) { put('offense', traitSizeOf(t).gain[w.rank - 1]); put(t.trade === 'heal' ? 'heal' : 'defense', -steps); } else put(t.raises, steps);
  }
  r = Object.freeze({ offense: Object.freeze(o.offense), defense: Object.freeze(o.defense), heal: Object.freeze(o.heal), party: Object.freeze(o.party),
    acts: Object.keys(acts).length ? Object.freeze(acts) : null });
  RULES.set(list, r);
  return r;
}

/** WRITE HERO `hero`'s WORN TRAITS ON UNIT `u` (combat-sim.js syncUnit, every boundary, never persisted): `traitRules`, or none of it. */
export function syncTraits(u, hero) {
  const list = hero && hero.wornTraits;
  const r = Array.isArray(list) && list.length ? rulesOf(list) : null;
  if (r && (r.offense.length || r.defense.length || r.heal.length || r.party.length || r.acts)) u.traitRules = r;
  else if (u.traitRules !== undefined) u.traitRules = undefined;
}

/* the heroes of the instance that wear a party-wide Trait: read once an instance (a hero's pieces never change inside one swing) */
function partyWearers(inst) {
  if (inst.traitParty) return inst.traitParty;
  /** @type {any[] | null} */
  let out = null;
  for (const u of inst.world.units) if (isHero(u) && u.traitRules && u.traitRules.party.length) (out || (out = [])).push(u);
  inst.traitParty = out || NONE;
  return inst.traitParty;
}

/* the blow's or the heal's context, as a Trait reads it (the header) */
function contextOf(inst, u, channel, c) {
  return {
    inst, u, channel, wearer: u,
    other: channel === 'offense' ? c.target || null : channel === 'defense' ? c.source || null : null,
    el: Number.isFinite(c.el) ? c.el : null, weaponPm: Number.isFinite(c.weaponPm) ? c.weaponPm : null, tag: c.tag || null, to: c.to || null,
    /* the bar's own context: no slot, no aim, the sub-step's instant */
    bar: { inst, u, h: inst.heroes ? inst.heroes[u.id] || null : null, slot: null, aim: null, ally: null, atMs: inst.atMs },
  };
}

/* is the blow of kind `kind` (the header's `move`) */
function moveIs(kind, cx) {
  const tag = cx.tag;
  if (tag && tag.dot) return false;
  const id = tag && typeof tag.id === 'string' ? tag.id : 'basic';
  const row = own(ABILITIES, id) ? ABILITIES[id] : null;
  const role = HUNT_ROLES[cx.u.role] || null;
  if (kind === 'area') return !!tag && Number.isInteger(tag.area) && tag.area > 0;
  if (kind === 'spell') return row ? row.magicXpMult > 0 : id === 'basic' && !!(role && role.basic && role.basic.magicXpMult > 0);
  if (kind === 'ranged') return row ? row.ammo > 0 : id === 'basic' && !!role && role.melee !== true && !role.basic;
  return false;
}

/* did the hunt begin with at least sm.value of the stock (`startMin`: only the loaded ammo has one) */
function startedWith(cx, sm) {
  const h = cx.bar.h, bag = h && h.hs && h.hs.bag;
  if (sm.subject !== 'ammo' || !h || !h.ammo || !bag || !own(bag, h.ammo)) return false;
  return Number.isInteger(bag[h.ammo].loaded) && bag[h.ammo].loaded >= sm.value;
}

const bool = (v, w) => v !== null && compare(w.op, v === true, w.value === true);
const pctOf = (x, w) => !!x && Number(x.maxHp) > 0 && compare(w.op, Math.floor(Number(x.hp) || 0) * 100, w.value * Math.floor(Number(x.maxHp)));
/* (a status that `countsAs` another holds for it: Poison is poisoned as Sickness is) */
const statusOn = (x, id) => !!x && Array.isArray(x.statuses) && x.statuses.some((st) => st.s === id || (!!STATUSES[st.s] && STATUSES[st.s].countsAs === id));

/* the row monster kind `kind` fights on in this instance (a run's Keeper is an ordinary kind whose row there says so), else the catalogue's */
const rowIn = (inst, kind) => { const rows = inst && inst.monsters && own(inst.monsters, kind) ? inst.monsters : MONSTERS; return own(rows, kind) ? rows[kind] : null; };

/* the statuses that burn a monster, on it or on the ground under it (a status with `ground` is a hero's, at its tile) */
const FIRES = Object.freeze(Object.keys(STATUSES).filter((s) => STATUSES[s].damageType === 'ember' && STATUSES[s].tick));
const inFire = (m, h) => isHero(h) && Array.isArray(h.statuses) && h.statuses.some((st) => FIRES.includes(st.s) && Array.isArray(st.at)
  && Math.max(Math.abs(m.x - st.at[0]), Math.abs(m.y - st.at[1])) <= STATUSES[st.s].ground.r);
const onFire = (inst, m) => (Array.isArray(m.statuses) && m.statuses.some((st) => FIRES.includes(st.s))) || inst.world.units.some((h) => inFire(m, h));

/* does condition `w` hold in Trait context `cx` (the header's readings, else the bar's own) */
function whenHolds(cx, w) {
  const units = cx.inst.world.units, m = isFoe(cx.other) ? cx.other : null;
  switch (w.metric) {
    case 'attackers': return compare(w.op, units.filter((x) => isFoeOf(cx.u, x) && x.alive === true && x.target === cx.u.id).length, w.value);
    case 'front_pair': return bool(standsIn(cx.u) === 'front' && units.some((h) => h !== cx.u && isHero(h) && h.alive === true && isAlly(h, cx.u) && standsIn(h) === 'front'), w);
    case 'hauled': return bool(m ? Array.isArray(m.statuses) && m.statuses.some((st) => st.s === 'hauled' && st.src === cx.wearer.id) && !(m.markPm > 0 && m.markUntil > cx.bar.atMs) : null, w);
    case 'shielded': return bool(Number(cx.u.shield) > 0, w);
    case 'own_shield': return bool(Number(cx.u.shield) > 0 && cx.u.shieldBy === cx.u.id, w);
    case 'on_fire': return bool(m ? onFire(cx.inst, m) : null, w);
    case 'own_alone': return bool(m ? cx.u.target === m.id && !units.some((h) => h !== cx.u && isHero(h) && isAlly(h, cx.u) && h.alive === true && h.target === m.id) : null, w);
    case 'target_stacks': return !!m && compare(w.op, Array.isArray(m.statuses) ? m.statuses.filter((x) => x.s === w.subject).length : 0, w.value);
    case 'enemies_in_aoe': return compare(w.op, cx.tag && Number.isInteger(cx.tag.area) ? cx.tag.area : 0, w.value);
    case 'target_weak': return bool(cx.channel === 'offense' && cx.el !== null ? (cx.el > 1000 || cx.weaponPm > 1000 || !!(cx.tag && cx.tag.answerPm > 1000)) : null, w);
    case 'target_resists': return bool(cx.channel === 'offense' && cx.el !== null ? cx.el < 1000 || (cx.weaponPm !== null && cx.weaponPm < 1000) : null, w);
    case 'target_is_boss': return bool(isMonster(cx.other) ? isBossRow(rowIn(cx.inst, cx.other.kind)) : null, w);
    case 'effect_missing': {
      const s = w.subject || 'target';
      if (s === 'self') break;
      const who = s === 'ally' ? (cx.channel === 'heal' ? cx.to : null) : cx.other;
      if (!who) return false;
      return w.op === 'has_effect' ? statusOn(who, w.value) : !statusOn(who, w.value);
    }
    case 'ally_hp_pct': {
      if (cx.channel !== 'heal' || w.subject === 'self') break;
      const t = cx.to;
      if (!t || !isHero(t) || (w.subject && w.subject !== 'lowest' && t.role !== w.subject)) return false;
      return pctOf(t, w);
    }
    default: break;
  }
  return barHolds(cx.bar, w);
}

function ruleHolds(cx, e) {
  const t = e.t;
  if (t.move && !moveIs(t.move, cx)) return false;
  if (t.startMin && !startedWith(cx, t.startMin)) return false;
  return whenHolds(cx, t.when);
}

/**
 * THE TRAIT ROWS THAT HOLD ON HERO `u` FOR ONE BLOW OR HEAL (amount.js, its one call a channel): pushed onto `rows` (the call's own fresh
 * array of the hero's other rows) as ledger rows of the gear slice, and their ids on `c.traits` (the event's `tr`). `c` is the amount's
 * context: { source, target, el, tag } of a blow, { to } of a heal. Answers `rows`, untouched when none holds or `u` is no living hero.
 */
export function withTraits(rows, inst, u, channel, c) {
  if (!inst || !inst.world || !isHero(u) || u.alive !== true) return rows;
  const mine = u.traitRules ? u.traitRules[channel] : NONE;
  const lent = partyWearers(inst);
  if (!mine.length && !lent.length) return rows;
  let cx = null;
  const take = (e, row) => {
    /* one key in both slices (an ally's party-wide Trait and this hero's own): the larger alone, as the ledger does inside one slice */
    const was = rows.findIndex((r) => r.key === e.t.key && r.slice !== e.slice && (r.slice === 'gear' || r.slice === 'synergy'));
    if (was >= 0 && rows[was].steps >= e.steps) return;
    if (was >= 0) rows.splice(was, 1);
    rows.push(row);
    const ids = c.traits || (c.traits = []);
    if (!ids.includes(e.id)) ids.push(e.id);
  };
  for (const e of mine) {
    if (!ruleHolds(cx || (cx = contextOf(inst, u, channel, c)), e)) continue;
    take(e, { slice: e.slice, raises: channel, steps: e.steps, key: e.t.key });
  }
  for (const w of lent) {
    if (w.alive !== true || (w !== u && !isAlly(w, u))) continue;
    for (const e of w.traitRules.party) {
      if (e.raises !== channel) continue;
      cx = cx || contextOf(inst, u, channel, c);
      cx.wearer = w;
      if (!ruleHolds(cx, e)) continue;
      take(e, { slice: e.slice, raises: channel, steps: e.steps, key: e.t.key, scope: 'party', worn: w === u });
    }
  }
  return rows;
}

/** Does hero `u` wear a Trait on the monsters it hauls (a Challenge, a pull): the cast that hauls lays the status only then (abilities.js). */
export const hauls = (u) => !!(u && u.traitRules) && u.traitRules.party.some((e) => e.t.when.metric === 'hauled');

/** The `tr` field of an event from a context's Trait ids (withTraits `c.traits`): { tr: 'a,b' }, or nothing. */
export const traitsField = (ids) => (Array.isArray(ids) && ids.length ? { tr: ids.join(',') } : {});
