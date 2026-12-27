// ============================================================
// src/core/arena/trial.js — ONE BOSS TRIAL FIGHT, AND A TRY OF FIVE, ON THE ONE ENGINE
//
// `trialFight` plays one hero and its three built-in allies against the week's boss until the hero or the shield
// in front of it falls, or TRIAL.fightMs is up. `trialTry` is five
// of them and their mean score. The same input is the same fight, on the server that judges it and in the browser that shows it.
//
// THE ONE ENGINE. The hero is a hunt member as the server's read makes one (hunt-settle.js memberInput), its allies are the arena's loaned kits at
// the group's Level, the boss stands on the stat formula (src/core/hunt/trial-rows.js). The fight is played a STEP at a time, the boss's blow handed
// in on the ground row, so the engine keeps no clock for it.
//
// THE SCORE (board):
//   damage    what the hero dealt, its ticks included
//   absorbed  what hit the hero, before anything it wears took from it; the blow that felled it left out
//   healing   HP the hero put back on anyone and what its shields took; food and drink left out
//
// NOTHING OF IT GOES BACK TO THE HERO: the caller hands a copy, and no event of a trial pays.
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================

import { ITEMS } from '../../data/items.js';
import { powSquare } from '../../data/wage.js';
import { ROLE_RULES } from '../../data/rule-subjects.js';
import { ABILITIES } from '../../data/abilities.js';
import { BASIC_SUPPLIES, sheafOf } from '../../data/supply-basics.js';
import { TRIAL, TRIAL_BOARDS, trialKitOf } from '../../data/trials.js';
import { wornRoleKey } from '../../data/hunt-roles.js';
import { COMBAT_BALANCE } from '../combat.js';
import { hashSeed } from '../rng.js';
import { charXpForLevel, skillXpForLevel } from '../xp.js';
import { memberSide } from '../member.js';
import { simulateHuntInstance } from '../combat-sim.js';
import { heroSetup } from '../hunt-spawn.js';
import { huntPlayOf } from '../hunt/play-rows.js';
import { trialGround } from '../hunt/trial-rows.js';
import { gridOfMap } from '../hunt-ground.js';
import { arenaBar } from './fight.js';

export const TRIAL_START_MS = 1800000000000;
export const TRIAL_PLENTY = 1000000000;
const SKILLS = Object.freeze(['melee', 'ranged', 'magic', 'defense']);
/** The store's runes, shots, food and drink, free and without end. */
export const TRIAL_STORE = Object.freeze(Object.fromEntries(BASIC_SUPPLIES.map((/** @type {any} */ b) => [b.id, Object.freeze({ kind: b.kind, price: 1, heals: b.heals || 0, mana: b.mana || 0, partner: b.partner, sheaf: sheafOf(b) })])));
const SUGGESTED = Object.freeze({ auto: true, weapons: Object.freeze({}), hearth: Object.freeze({}), favored: null });

/* a built-in ally as an engine input: its weapon type's loaned kit, suggested Talents and suggested abilities, at the group's Level */
function allyOf(weapon, group, i) {
  const kit = trialKitOf(weapon, group.gear);
  const bar = arenaBar(ROLE_RULES[kit.role].filter((s) => s.action.type === 'ability' && ABILITIES[s.action.id].disciplines.includes(weapon)));
  const hero = heroSetup({ weaponType: wornRoleKey(kit.equipment, ITEMS), options: {}, bar, roads: SUGGESTED, level: group.level });
  return { key: 'ally:' + i, seat: i + 1, _weaponType: wornRoleKey(kit.equipment, ITEMS), equipment: kit.equipment, skills: Object.fromEntries(SKILLS.map((k) => [k, skillXpForLevel(k, group.level)])), levelXp: charXpForLevel(group.level),
    gold: 0, perks: null, hero, hp: TRIAL_PLENTY, huntSession: { id: 'trial', huntFromMs: TRIAL_START_MS, bag: kit.equipment.ammo ? { [kit.equipment.ammo]: { loaded: TRIAL_PLENTY } } : {}, basics: TRIAL_STORE, purse: TRIAL_PLENTY } };
}

/** What the hero with unit id `id` scored in `events` on each board; `fell`: the last blow at it felled it. */
export function trialScores(events, id, fell) {
  const s = { damage: 0, absorbed: 0, healing: 0 };
  let last = 0;
  for (const e of events) {
    if (e.type === 'dmg') {
      if (e.u === id && e.t !== id) s.damage += e.amount;
      if (e.t === id && e.raw) { s.absorbed += e.raw; last = e.raw; }
      if (e.held && e.by === id) s.healing += e.held;
    } else if (e.type === 'heal' && e.u === id && !e.item) s.healing += e.amount;
  }
  if (fell) s.absorbed -= last;
  return s;
}

/**
 * ONE FIGHT. `hero()` a fresh engine input with its `hero` set (key, equipment, skills, levelXp, huntSession...), `room` a TRIAL_BOSSES row, `group` a
 * TRIAL_GROUPS row, `board` a TRIAL_BOARDS id, `seed` any string; `keep`: also answer every step; `stop()`: asked before every
 * step, true ends it with no answer (null); `rules`: another boards row, for tools/trials/table.mjs. Answers { score, scores, ms, ended: 'time' | 'fell', fell (the hero itself), heroId, events?, track?, chunks? (a step each: trial-clip.js) }.
 */
export function trialFight({ hero, room, group, board, seed, keep = false, stop = null, rules = TRIAL_BOARDS[board] }) {
  const b = rules, base = trialGround(room, group, board), grid = gridOfMap(room.map), monsters = huntPlayOf(base.id).monsters;
  const mine = hero(), inputs = [{ ...mine, seat: 0 }, ...b.allies.map((w, i) => allyOf(w, group, i))];
  /* the hero leads where the boss is meant for it; elsewhere the ally with the shield does */
  const leads = board === 'absorbed' ? 0 : 1 + b.allies.indexOf('shield');
  const sides = inputs.map((mi, i) => { const s = memberSide({ ...mi, hero: { ...mi.hero, lead: i === leads, stopRules: [], hold: null } }, { items: ITEMS, monsters }); s.hs.purse = TRIAL_PLENTY; return s; });
  const root = hashSeed('trial', seed), seedOf = (stream, i) => hashSeed(root, stream, i);
  const events = [], track = [], chunks = [];
  let world = null, at = TRIAL_START_MS, endMs = TRIAL_START_MS + TRIAL.fightMs, swing = 0, over = null;
  for (let step = 0; !over && step * TRIAL.stepMs < TRIAL.fightMs; step++) {
    if (stop && stop()) return null;
    const ground = { ...base, risePm: Math.round(b.blowPm * powSquare(1 + b.growPm / 1000, step)) };
    const r = simulateHuntInstance({ world, worldSwing: swing, nextSwingAtMs: at, members: sides.map((s) => s.member) },
      { tickMs: COMBAT_BALANCE.tickMs, seed: seedOf, ground, grid, monsters, items: ITEMS, toMs: TRIAL_START_MS + (step + 1) * TRIAL.stepMs });
    world = r.world; at = r.nextSwingAtMs; swing += r.swings;
    const ends = [sides[0].member.unitId, sides[leads].member.unitId];
    const first = events.length, moved = track.length;
    for (const e of r.events) {
      events.push(e);
      if (e.type === 'kill' && ends.includes(e.t)) { over = e; endMs = e.atMs; break; }
    }
    if (keep) {
      for (const t of r.track) if (t.atMs <= endMs) track.push(t);
      chunks.push({ fromMs: TRIAL_START_MS + step * TRIAL.stepMs, units: r.units, events: events.slice(first), track: track.slice(moved) });
    }
  }
  const heroId = sides[0].member.unitId, fell = !!over && over.t === heroId, scores = trialScores(events, heroId, fell);
  return { score: scores[board], scores, ms: endMs - TRIAL_START_MS, fell, ended: over ? 'fell' : 'time', heroId,
    ...(keep ? { events, track, chunks, startMs: TRIAL_START_MS, seats: Object.fromEntries(sides.map((s, i) => [s.member.unitId, [i, inputs[i]._weaponType || null, inputs[i].hero.role || null]])) } : {}) };
}

/** A TRY: TRIAL.fights fights from one seed, its score their mean, whole; `done`: the ones already played. Answers { score, fights: [{ score, ms, ended }] }; one stopped has no score (null) and the fights it finished. */
export function trialTry(o) {
  const fights = [...(o.done || [])];
  for (let i = fights.length; i < TRIAL.fights; i++) { const f = trialFight({ ...o, seed: o.seed + ':' + i }); if (!f) return { score: null, fights }; fights.push({ score: f.score, ms: f.ms, ended: f.ended }); }
  return { score: Math.round(fights.reduce((a, f) => a + f.score, 0) / fights.length), fights };
}
