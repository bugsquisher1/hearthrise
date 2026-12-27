// ════════════════════════════════════════════════════════════════════════
// src/core/hunt/help.js — A BACK-ROW HERO WITH ENEMIES ON IT IS NOT LEFT ALONE (Tyler, 2026-12-27, live at Muster Barrows: "ray hold kinda stuck over
// here til the other ones die, the off tank should be trying to help him i think")
//
// What happened: Cairn Wights go for the lowest max Health and break off a Challenge halfway (monster-roles.js stalker). The mage they were after kept
// its distance by walking away from the party, ended in a corner up to 12 tiles off, past the Challenge's 6, and no rule sent anybody there: the tank held
// the rest and the second front hero followed the tank's target.
//
//   HE-1 WHO     HUNTERS are the enemies after a back-row hero that fight from beside it and stand within HELP.near of it: no boss, and nothing that shoots.
//                The party's FRONT is the lap's holding tank, else the pull leader when it stands in the front row. With no front, nothing here applies.
//   HE-2 BACK UP a ranged hero with a hunter on it that is more than HELP.stray tiles from the front walks back to within HELP.gather of it, off every other
//                enemy's side, and while hunted it chooses its spots there first (roles.js rangedPos). A monster that pins holds it where it was caught; Chase
//                off, Distance 1 and keeping away stand as they did.
//   HE-3 GO      ONLY BY A RULE ON ITS BAR (Tyler, 2026-12-27: "melee classes/javelin should have to have an ability set to go help them so it's a decision
//                people need to make instead of it being automatic"): a front hero that isn't the front of HE-1 (a Melee DPS, a second tank, an off-tank), holds
//                no enemy itself and has an attack or a Challenge whose rule is "an enemy is attacking" that hero (condition-metrics.js enemy_attacking) goes to
//                the hunters of a hero more than HELP.far tiles from the front, the nearest such helper alone. Chase off or the back row: it stays.
//   HE-4 PULL    an attack with that rule turns what it hits onto its hero for HELP.holdMs: the one it is aimed at, or up to HELP.takes for one that hits or
//                pulls several (abilities.js effect). Never a boss, and never onto a back-row hero. An ability with a turning of its own (Pinning Throw, Shield Throw) keeps its own.
//
// No arena hero is ever moved or turned by this (sides.js isPlaced).
// PURE ESM, dual-runtime. No DOM, no clock, and it draws no die.
// ════════════════════════════════════════════════════════════════════════
import { ABILITIES, abilitySkill } from '../../data/abilities.js';
import { isBossRow } from '../../data/bosses.js';
import { HELP, SURROUND } from '../../data/hunt-roles.js';
import { MONSTERS } from '../../data/monsters.js';
import { levelOf } from '../xp.js';
import { cheb, dist2, los } from './grid.js';
import { rowOf } from './monster-roles.js';
import { goToNearest, leaderFor, standable } from './movement.js';
import { rangeOf } from './shooters.js';
import { isAlly, isPlaced } from './sides.js';
import { hasEffect } from './status-effects.js';
import { engaged, holderTank, looseOnAlly, roleOf } from './targeting.js';
import { livingHeroesOf } from './unit-index.js';

/** The hero `h`'s party gathers on (HE-1), or null: nobody stands in front, or it is `h` itself. */
export function frontOf(inst, h) {
  if (isPlaced(h)) return null;
  const k = holderTank(inst, h) || leaderFor(inst, h);
  return k && k.alive && k !== h && (roleOf(k).leads || rowOf(k) === 'front') ? k : null;
}

const isBoss = (inst, m) => isBossRow((inst.monsters || MONSTERS)[m.kind]);

/** The enemies that hunt hero `h` now (HE-1). */
export const huntersOf = (inst, h) => engaged(inst, h).filter((m) => m.target === h.id && m.alive && cheb(m, h) <= HELP.near && !rangeOf(inst, m)
  && !isBoss(inst, m));

/** HE-2: the front a hunted ranged hero `h` keeps to, or null. */
export const keepsTo = (inst, h) => { const k = frontOf(inst, h); return k && huntersOf(inst, h).length ? k : null; };

/** HE-2: what a tile costs a hunted hero for its distance from its front `k` (roles.js rangedPos `score`). */
export const strayCost = (k, x, y) => Math.max(0, cheb({ x, y }, k) - HELP.gather) * HELP.weightStray;

/** HE-2: hunted hero `h` walks back to its front `k`. True while it walks; `clear(x, y)`: a tile beside no other enemy and under no mark. */
export function backUp(inst, h, k, pocket, clear) {
  const near = (x, y) => cheb({ x, y }, k) <= HELP.gather && clear(x, y);
  if (h.spot && h.goal && h.path.length && h.goal[0] === h.spot[0] && h.goal[1] === h.spot[1] && near(h.goal[0], h.goal[1])) return true;
  if (cheb(h, k) <= HELP.stray) return false;
  const to = goToNearest(inst, h, (x, y) => near(x, y) && standable(inst, h, pocket, x, y) && los(inst.grid, { x, y }, k), null, SURROUND.wayRound);
  if (!to) return false;
  h.spot = [to[0], to[1]];
  return true;
}

/** What an ability must aim at for the rule to send its hero (HE-3). */
export const STRIKES = Object.freeze(['enemy', 'area', 'line', 'ring', 'taunt']);

/* The abilities on a bar with the rule "an enemy is attacking" somebody, and whom (kept by the bar itself: it is replaced, never changed in place). */
const SET = new WeakMap(), NONE = Object.freeze([]);
function setToHelp(h) {
  if (!h || !Array.isArray(h.slots)) return NONE;
  let list = SET.get(h.slots);
  if (!list) {
    list = h.slots.flatMap(({ slot: s }) => {
      const row = s.action.type === 'ability' ? ABILITIES[s.action.id] : null, c = row && STRIKES.includes(row.target) ? (s.conditions || []).find((x) => x.metric === 'enemy_attacking') : null;
      return c ? [{ id: s.action.id, who: c.subject || 'ranged', skill: abilitySkill(row), unlock: row.unlock || 0 }] : [];
    });
    SET.set(h.slots, list = list.length ? Object.freeze(list) : NONE);
  }
  return list;
}

/** Is hero `u` set to help ally `t` (HE-3), with ability `id` or, with none named, with any it has learned? */
export function isSetFor(inst, u, t, id) {
  const h = inst.heroes && inst.heroes[u.id];
  return setToHelp(h).some((s) => (id === undefined || s.id === id) && (s.who === 'ranged' ? !!roleOf(t) && !roleOf(t).melee : s.who === t.role) && (!s.unlock || !h.skills || levelOf(h.skills, s.skill) >= s.unlock));
}

/* Does hero `u` fight in front: a melee hero or an off-tank, not set to the back row? */
const inFront = (u) => { const r = roleOf(u); return !!r && (r.melee || r.leads) && (r.leads ? u.row !== 'back' : rowOf(u) === 'front'); };

/** Could hero `u` be sent to help: it stands in front, isn't the front `k` itself, and may leave its place (Chase)? */
export const couldHelp = (u, k) => inFront(u) && u !== k && u.alive && !!u.chase;

/* May it go now: free to walk, and nothing it would fight beside it is on it? */
const mayHelp = (inst, u, k) => couldHelp(u, k) && !hasEffect(u, 'stuns')
  && !engaged(inst, u).some((m) => m.target === u.id && !rangeOf(inst, m));

/** HE-3: the enemy front hero `u` goes to, off a back-row hero it helps, or null. The one it is on already comes first. */
export function helpFor(inst, u) {
  const r = roleOf(u);
  if (!r || !(r.melee || r.leads) || !u.chase || !setToHelp(inst.heroes && inst.heroes[u.id]).length) return null;
  const k = frontOf(inst, u);
  if (!k || !mayHelp(inst, u, k)) return null;
  let best = null;
  for (const t of livingHeroesOf(inst)) {
    if (t === u || t === k || !isAlly(t, u) || rowOf(t) !== 'back' || roleOf(t).leads || cheb(t, k) <= HELP.far || !isSetFor(inst, u, t)) continue;
    const on = huntersOf(inst, t);
    if (!on.length) continue;
    const mine = dist2(u, t);
    if (livingHeroesOf(inst).some((o) => o !== u && o !== t && (dist2(o, t) < mine || (dist2(o, t) === mine && o.id < u.id)) && isAlly(o, u) && isSetFor(inst, o, t) && mayHelp(inst, o, k))) continue;
    for (const m of on) {
      const s = m.id === u.target ? -1 : dist2(m, u);
      if (!best || s < best.s || (s === best.s && m.id < best.m.id)) best = { m, s };
    }
  }
  return best ? best.m : null;
}

/** HE-4: which enemies ability row `row` of hero `u` turns onto it: a test of one enemy, or null for none. */
export function pullsOff(inst, u, row) {
  if (isPlaced(u) || !inFront(u) || row.turnsMs || row.target === 'taunt' || !setToHelp(inst.heroes && inst.heroes[u.id]).some((s) => s.id === row.id)) return null;
  const by = new Map(livingHeroesOf(inst).map((a) => [a.id, a]));
  return (m) => !isBoss(inst, m) && looseOnAlly(inst, u, m) && isSetFor(inst, u, by.get(m.target), row.id);
}
