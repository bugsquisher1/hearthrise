// ============================================================
// src/core/hunt/road-rows.js — WHAT THE TALENTS DO TO A BLOW, A HEAL AND A COST (src/data/roads.js, src/core/roads.js grantsOf)
//
// THEIR OWN TOTAL, OUTSIDE THE STEP LEDGER, as a Tavern round is: a plain share of the blow, so no Trait's or meal's cap takes it back, and
// amount.js and the older damage.js (the Tower, Krell's Hall, the Catacombs) land the same share.
//
//   a hero's blow    x (1 + own damage + what holds on this blow) x (1 + the party's)
//   a blow at a hero x (1 + own cut) x (1 + the party's cut) x (1 + how much weaker monsters are) x (1 + the cuts that hold now)
//
// Shares of one kind add up; the kinds multiply. OWN CUTS AND CONDITIONAL CUTS are held by LIMITS here; THE THREE PARTY SHARES (what allies
// take less, monsters deal less and allies deal more) count every source: `got`, the share statuses and Signatures already moved this blow,
// leaves the Talents only the room under the limit. A status past the limit alone stays as it is.
//
// WHO GIVES. Every hero of the party standing in the hunt (once a swing), wherever it stands: a hero whose hunt is over
// gives nothing from the next swing. Never persisted: `roads` on the unit, written at every boundary, absent with no build.
//
// CRITICAL CHANCE is damage here: 1% more crits is critMult - 1 of it, the average the scale already gives a basic attack.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random. Draws nothing.
// ============================================================

import { LEAP, TWICE, WAVE, ROAD_RULES, LIMITS, LINES, EFFECTS, LASTING_TYPE, ARMORED_ROLES } from '../../data/roads.js';
import { ABILITIES, isMove } from '../../data/abilities.js';
import { STATUSES } from '../../data/statuses.js';
import { COMBAT_BALANCE } from '../combat.js';
import { grantsOf, standingBuild } from '../roads.js';
import { sideOf } from './sides.js';
import { effectPm, isBare, wasPulled } from './status-effects.js';
import { targetedFoesOf } from './unit-index.js';

const BP = 10000;
const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const n = (v) => (Number.isInteger(v) ? v : 0);

/* the plain shares a unit carries by name, and those that hold on a condition */
const PLAIN = ['dodge', 'heal', 'healLow', 'healIn', 'shield', 'recov', 'food', 'hp', 'control', 'guard', 'cover', 'spread', 'leap', 'loop', 'rip', 'fling', 'fuse', 'dash', 'wave', 'pages', 'flame', 'supper'];
const ON_BLOW = Object.keys(EFFECTS).filter((k) => EFFECTS[k].to === 'self' && EFFECTS[k].good > 0 && (EFFECTS[k].when || k === 'basic' || k === 'bleed') && k !== 'healLow');

/** The grants of member hero `hero` at `level`, or null for one that was handed no build (hunt-spawn.js heroSetup `roads`). */
export const roadGrants = (hero, level) => (hero && hero.roads ? grantsOf(standingBuild(hero.roads, level)) : null);

/* THE FIRST ROAD STEPS (src/data/roads.js firstSteps): what the first few a hero learned on the weapon in its hands add to its blows on a starting
   ground (amount.js firstBonus). */
const firstOf = (g) => ROAD_RULES.firstStepBp * Math.min(ROAD_RULES.firstSteps, n(g.walked));

/**
 * WHAT EVERY HERO OF A PARTY PLAYS WITH: `list`, one grant (or null) a hero; answers one frozen record a hero, or null when no hero of the
 * party has a build:
 *   { dealt, crit, taken, party: { dealt, taken }, foes, mana, counter, lowTaken, packTaken, heal ... hp, first, on: { effect: bp } | null, types, roles, rolesBp }
 */
export function partyRoads(list) {
  if (!list.some(Boolean)) return null;
  const foes = Math.max(-LIMITS.foeDealt, list.reduce((a, g) => a + (g ? g.foes : 0), 0));
  return list.map((g, i) => {
    const self = g ? { ...g.self } : {}, party = { dealt: 0, taken: 0 };
    list.forEach((x, j) => {
      if (!x || j === i) return;
      for (const [k, bp] of Object.entries(x.allies)) {
        if (k === 'allyDealt') party.dealt += bp; else if (k === 'allyTaken') party.taken += bp;
        else self[EFFECTS[k].as] = n(self[EFFECTS[k].as]) + bp;
      }
    });
    const o = { dealt: n(self.dealt), crit: n(self.crit), taken: n(self.taken), party: Object.freeze(party), foes,
      mana: n(self.mana), counter: n(self.counter), lowTaken: n(self.lowTaken), packTaken: n(self.packTaken) };
    for (const k of PLAIN) o[k] = n(self[k]);
    const on = {};
    for (const k of ON_BLOW) if (self[k]) on[k] = self[k];
    return Object.freeze({ ...o, first: g ? firstOf(g) : 0, on: Object.keys(on).length ? Object.freeze(on) : null, types: g ? g.types : null, roles: g ? g.roles : null, rolesBp: g ? g.rolesBp : 0 });
  });
}

/* WHICH KIND OF ABILITY A HIT IS (its tag's id: abilities.js, status.js), 'basic' for a swing, null for a piece of neither (a carried
   overkill, a guard's share). Bleed is counted as itself, never as the ability that opened it. */
const KIND = new Map();
function kindOf(tag) {
  const id = tag && tag.id;
  if (!id || id === 'basic') return 'basic';
  let k = KIND.get(id);
  if (k === undefined) KIND.set(id, (k = own(ABILITIES, id) ? ABILITIES[id].type : own(LASTING_TYPE, id) ? LASTING_TYPE[id] : null));
  return k;
}
const isBleed = (id) => own(STATUSES, id) && STATUSES[id].key === 'bleed';
const roleOf = (inst, m) => { const row = inst.monsters && inst.monsters[m.kind]; return row ? row.role : null; };
const under = (u, pm) => u.maxHp > 0 && u.hp * 1000 < u.maxHp * pm;

/* DOES EFFECT `k` HOLD on this blow of hero `u` at monster `t` */
const HOLDS = {
  basic: (inst, u, t, tag) => kindOf(tag) === 'basic',
  bleed: (inst, u, t, tag) => !!tag && isBleed(tag.id),
  high: (inst, u) => u.maxHp > 0 && !under(u, LINES.healthy),
  mid: (inst, u) => under(u, LINES.wounded),
  shielded: (inst, u) => n(u.shield) > 0,
  exec: (inst, u, t) => under(t, LINES.low),
  fresh: (inst, u, t) => t.maxHp > 0 && !under(t, LINES.fresh),
  armored: (inst, u, t) => ARMORED_ROLES.includes(roleOf(inst, t)),
  bleeding: (inst, u, t) => Array.isArray(t.statuses) && t.statuses.some((s) => s.left > 0 && isBleed(s.s)),
  slowed: (inst, u, t) => effectPm(t, 'slowPm') > 0,
  affliction: (inst, u, t, tag) => !!tag && own(STATUSES, tag.id) && STATUSES[tag.id].affliction === true,
  cursed: (inst, u, t) => isBare(t),
  pulled: (inst, u, t) => wasPulled(t),
  resisting: (inst, u, t, tag, c) => (Number.isInteger(c.el) && c.el < 1000) || (Number.isInteger(c.weaponPm) && c.weaponPm < 1000),
  finisher: (inst, u, t, tag) => !!tag && own(ABILITIES, tag.id) && !!ABILITIES[tag.id].low,
  crowd: (inst, u) => targetedFoesOf(inst, sideOf(u)).length >= LINES.crowd,
};

/* A party share of `bp` beside what other sources already moved (`got`, a multiplier), held so both together stop at `limit` */
const beside = (bp, got, limit) => (bp < 0 ? Math.min(1, Math.max((BP + bp) / BP, (BP - limit) / BP / got)) : Math.max(1, Math.min((BP + bp) / BP, (BP + limit) / BP / got)));

/** WHAT HERO `u`'S BLOW AT MONSTER `t` IS MULTIPLIED BY. `c`: { tag, el, weaponPm, critMult? } (the hit's tag, the monster's answer to its element and to the weapon's type; what a rolled critical hit is worth, none off the scale); `got`: what a boon on the hero already makes of it. */
export function roadDealt(inst, u, t, c, got) {
  const r = u.roads;
  /* (Critical Chance is rolled on the scale, amount.js critChancePm; the called bosses' old chain rolls none for it and takes its mean) */
  let bp = r.dealt + (c.critMult ? 0 : Math.round(r.crit * (COMBAT_BALANCE.critMult - 1)));
  if (r.on) for (const k of Object.keys(r.on)) if (HOLDS[k](inst, u, t, c.tag, c)) bp += r.on[k];
  if (r.types) { const k = kindOf(c.tag); if (k && r.types[k]) bp += r.types[k]; }
  if (r.roles && r.roles.includes(roleOf(inst, t))) bp += r.rolesBp;
  return (Math.max(0, BP + bp) / BP) * (r.party.dealt ? beside(r.party.dealt, got || 1, LIMITS.allyDealt) : 1);
}

/** WHAT A MONSTER'S BLOW AT HERO `u` IS MULTIPLIED BY. `got`: { party, foes } what the hero's guard and the monster's own weakness already
    make of it. A tick whose monster has left counts as any blow. */
export function roadTaken(inst, u, got) {
  const r = u.roads;
  let when = 0;
  if (r.lowTaken && under(u, LINES.wounded)) when += r.lowTaken;
  if (r.packTaken && targetedFoesOf(inst, sideOf(u)).filter((m) => m.target === u.id).length >= LINES.pack) when += r.packTaken;
  return ((BP + r.taken) / BP) * (r.party.taken ? beside(r.party.taken, (got && got.party) || 1, LIMITS.allyTaken) : 1)
    * (r.foes ? beside(r.foes, (got && got.foes) || 1, LIMITS.foeDealt) : 1) * ((BP + Math.max(-LIMITS.lowTaken, when)) / BP);
}

/** WHAT HERO `u`'S HEAL OR SHELL IS MULTIPLIED BY. `c`: { to?, shell?, recovery? } (the hero it lands on; a shell; a Recovery ability's). */
export function roadHeal(u, c) {
  const r = u.roads;
  let bp = r.heal + (c.shell ? r.shield : 0) + (c.recovery ? r.recov : 0);
  if (r.healLow && !c.shell && c.to && under(c.to, LINES.mend)) bp += r.healLow;
  return Math.max(0, BP + bp) / BP;
}
/** A mana cost, a food's or a drink's restore: their multipliers. */
export const roadShare = (u, k) => (BP + u.roads[k]) / BP;

/** Maximum Health `maxHp` under a Talent share of `bp`, in whole numbers: the server's hr_vitals_of rounds the same way (2260-town-health-talents.sql). */
export const talentHp = (maxHp, bp) => Math.floor((maxHp * (BP + bp) + BP / 2) / BP);

/** WRITE HERO UNIT `u`'S TALENTS at a boundary (syncParty): `r`, its record of partyRoads, or null; `maxHp`, its maximum Health
    without them. A gain is raise-only in a hunt, as a Level's is, and a hero at full Health stays full; a Vow that costs Health
    (Light Harness) takes it at every boundary, since syncUnit writes the maximum without Talents just before. */
export function syncRoads(u, r, maxHp) {
  if (r) u.roads = r; else if (u.roads) delete u.roads;
  const mods = moveModsOf(r);
  if (mods) u.moveMods = mods; else if (u.moveMods && r) delete u.moveMods;
  if (!r || !r.hp) return;
  const full = u.hp >= u.maxHp, max = talentHp(maxHp, r.hp);
  u.maxHp = r.hp > 0 ? Math.max(u.maxHp, max) : max;
  if (full || u.hp > u.maxHp) u.hp = u.maxHp;
}

/** The Talents of the party as it stands, on every hero in the world, once each is synced at a boundary (combat-sim.js). */
export function syncParty(world, members) {
  if (!members.some((m) => m.hero.roads)) return;
  const at = [];
  for (const m of members) { const u = !m.left && m.unitId !== null ? world.units.find((x) => x.id === m.unitId) : null; if (u) at.push([m, u]); }
  const rows = partyRoads(at.map(([m, u]) => roadGrants(m.hero, u.heroLv)));
  at.forEach(([m, u], i) => syncRoads(u, rows ? rows[i] : null, m.state.playerMaxHp));
}

const MODS = new Map();
/** WHAT THE TALENTS CHANGE ON THE ABILITIES THEMSELVES, a modifier an id (talent-rows.js moddedRow), or null: every Counter's cooldown (`cdPm`),
    how much longer a Control ability holds (`statusMs`, `turnsMs`), and a Protection ability's guard (`guardPm`, its strength; `coverPm`, the
    strength the ally with the lowest Health gets it at), and how strong a copied Affliction lands (`spreadPm`), and the big moves: Anvil Drop's leap (`leap`), the ones that
    strike twice (`loop`, roads.js TWICE), the Circle's wave (`wave`). */
function moveModsOf(r) {
  if (!r || !(r.counter || r.control || r.guard || r.cover || r.spread || r.leap || r.wave || Object.keys(TWICE).some((k) => r[k]))) return null;
  const key = [r.counter, r.control, r.guard, r.cover, r.spread, r.leap, r.wave, ...Object.keys(TWICE).map((k) => r[k])].join();
  let m = MODS.get(key);
  if (m) return m;
  m = {};
  for (const a of Object.values(ABILITIES)) {
    /** @type {{ cdPm?: number, statusMs?: number, turnsMs?: number, spreadPm?: number, guardPm?: number, coverPm?: number, leap?: object, loop?: object, wave?: object }} */
    const o = {};
    if (r.counter && a.counter) o.cdPm = Math.round(r.counter / 10);
    if (r.control && a.type === 'control') {
      if (a.status) o.statusMs = Math.round((STATUSES[a.status].durationMs * r.control) / BP);
      if (a.turnsMs) o.turnsMs = Math.round((a.turnsMs * r.control) / BP);
    }
    if (r.leap && a.id === LEAP.of) o.leap = Object.freeze({ reach: LEAP.reach, r: LEAP.r, landMs: LEAP.landMs, turnsMs: LEAP.turnsMs, sharePm: Math.round(r.leap / 10) });
    /* (the axes are thrown with Windrow in Harrow's place too) */
    for (const [how, t] of Object.entries(TWICE)) if (r[how] && (how === 'loop' ? isMove(a.id, t.of) && a.disciplines.includes('dual_axe') : a.id === t.of)) o.loop = Object.freeze({ how, r: t.r || 0, ...(t.near ? { near: t.near, restPm: t.restPm } : {}), ...(t.clockMs ? { clockMs: t.clockMs } : { cdMs: t.cdMs }), ms: t.ms, sharePm: Math.round(r[how] / 10) });
    if (r.wave && a.id === WAVE.of) o.wave = Object.freeze({ r: WAVE.r, clockMs: WAVE.clockMs, ms: WAVE.ms, sharePm: Math.round(r.wave / 10) });
    if (r.spread && a.spreads) o.spreadPm = 1000 + Math.round(r.spread / 10);
    if (a.type === 'protection' && a.selfStatus) {
      const pm = Math.max(0, 1000 + Math.round(r.guard / 10));
      if (r.guard) o.guardPm = pm;
      if (r.cover) o.coverPm = Math.round((pm * Math.min(r.cover, BP)) / BP);
    }
    if (Object.keys(o).length) m[a.id] = Object.freeze(o);
  }
  MODS.set(key, Object.freeze(m));
  return m;
}
