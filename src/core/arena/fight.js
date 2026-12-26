// ============================================================
// src/core/arena/fight.js — ONE ARENA FIGHT: PARTIES OF FOUR, EACH AGAINST THE OTHERS, ON THE ONE ENGINE
//
// `arenaFight({ mode, parties, seed })` plays a fight whole and answers who won, how long it took and everything that happened in it. The
// same input is the same fight, on the server that judges it and in the browser that shows it.
//
// THE ONE ENGINE. The heroes are engine members like a hunt's (member.js memberSide, hunt-spawn.js heroSetup) and every swing is
// world-step.js stepSwing. The ground row carries `arena: true`, which leaves out what a hunt has round its fight (packs, food, stop
// rules, XP, hunt-session ends) and reads a hero's blow at a hero (amount.js rivalBlow). Each hero is placed on a side (`team`, sides.js).
//
// NOTHING OF IT GOES BACK TO A HERO. The caller hands choices, not heroes: a party is a list of picks, each a weapon type,
// its Talents and Action Bar and whom it goes for; the kit, the Level and the skills are data/arena.js's.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================

import { ITEMS } from '../../data/items.js';
import { ROLE_RULES } from '../../data/rule-subjects.js';
import { ABILITIES } from '../../data/abilities.js';
import { BASIC_SUPPLIES, sheafOf } from '../../data/supply-basics.js';
import { ARENA_LEVEL, ARENA_HEROES, ARENA_FIELDS, ARENA_MODES, ARENA_AFTER, ARENA_KITS, ARENA_DEALT, ARENA_TARGETS } from '../../data/arena.js';
import { wornRoleKey } from '../../data/hunt-roles.js';
import { COMBAT_BALANCE } from '../combat.js';
import { createRng, hashSeed } from '../rng.js';
import { charXpForLevel, skillXpForLevel } from '../xp.js';
import { memberSide } from '../member.js';
import { syncUnit } from '../combat-sim.js';
import { heroSetup, heroUnit } from '../hunt-spawn.js';
import { makeWorld } from '../hunt/world-state.js';
import { gridOfMap } from '../hunt-ground.js';
import { stepSwing } from '../hunt/world-step.js';
import { syncParty } from '../hunt/road-rows.js';

/* the label of each party's side, in the order the parties are given */
const SIDES = Object.freeze(['a', 'b', 'c', 'd']);
const START_MS = 1800000000000;
const PLENTY = 1000000000;
const SKILLS = Object.freeze(['melee', 'ranged', 'magic', 'defense']);

/* the store's runes and shots, free and without end: every hero casts at the same strength */
const STORE = Object.freeze(Object.fromEntries(BASIC_SUPPLIES.map((b) => [b.id, Object.freeze({ kind: b.kind, price: 1, heals: b.heals || 0, mana: b.mana || 0, partner: b.partner, sheaf: sheafOf(b) })])));

const GRIDS = Object.freeze(Object.fromEntries(Object.entries(ARENA_FIELDS).map(([k, f]) => [k, gridOfMap(f.map)])));

/* THE BAR AS THE ARENA PLAYS IT: the abilities alone (no food, drink or picked shot), each rune ability on its store rune. */
export function arenaBar(bar) {
  const out = [];
  for (const s of Array.isArray(bar) ? bar : []) {
    const a = s && s.action && s.action.type === 'ability' ? ABILITIES[s.action.id] : null;
    if (!a) continue;
    const action = { type: 'ability', id: a.id, ...(a.rune ? { store: BASIC_SUPPLIES.find((b) => b.partner === a.rune).id, own: [], onEmpty: 'store' } : {}) };
    out.push({ ...s, action });
  }
  return out;
}

/* the Talents of a pick that names none: every point on the suggested Road (roads.js autoSpend) */
const SUGGESTED = Object.freeze({ auto: true, weapons: Object.freeze({}), hearth: Object.freeze({}), favored: null });

/* the pick's own bar, or its weapon type's suggested one when it names none */
const barOf = (pick, kit) => { const own = arenaBar(pick.bar); return own.length ? own : arenaBar(ROLE_RULES[kit.role].filter((s) => ABILITIES[s.action.id].disciplines.includes(pick.weapon))); };

/* one pick as an engine member: seat i of side `side` */
function memberOf(pick, side, i) {
  const kit = ARENA_KITS[pick.weapon], target = ARENA_TARGETS[pick.target] || ARENA_TARGETS.leader;
  const skills = Object.fromEntries(SKILLS.map((k) => [k, skillXpForLevel(k, ARENA_LEVEL)]));
  const hero = heroSetup({ weaponType: wornRoleKey(kit.equipment, ITEMS), options: {}, bar: barOf(pick, kit), roads: pick.roads || SUGGESTED, level: ARENA_LEVEL });
  hero.settings = { ...hero.settings, tmode: target.tmode, ...(target.first ? { tkind: target.first } : {}) };
  const s = memberSide({ key: side + ':' + i, seat: i, equipment: kit.equipment, skills, levelXp: charXpForLevel(ARENA_LEVEL), gold: 0, perks: null, hero, hp: PLENTY,
    huntSession: { id: 'arena', huntFromMs: START_MS, bag: kit.equipment.ammo ? { [kit.equipment.ammo]: { loaded: PLENTY } } : {}, basics: STORE, purse: 0 } }, { items: ITEMS });
  s.hs.purse = PLENTY; s.hs.free = true;
  return s.member;
}

const share = (list) => list.reduce((n, u) => n + (u.alive ? u.hp / u.maxHp : 0), 0) / list.length;

/** A party as the fight reads it: its picks and the party it goes for where there is a choice. */
const partyOf = (p) => ({ heroes: p.heroes.slice(0, ARENA_HEROES), after: ARENA_AFTER.includes(p.after) ? p.after : ARENA_AFTER[0] });

/**
 * PLAY IT. `mode`: an ARENA_MODES id. `parties`: as many as it takes, each { heroes: up to four picks { weapon, target?, roads?, bar? },
 * after? } (data/arena.js). `seed`: any string. `keep`: also answer every step. Answers { winner: the party's index | null (a draw), places:
 * each party's place, 1 the best, ms, why: 'fell' | 'time', fromMs, heroes, events, track? }.
 */
export function arenaFight({ mode = 'duel', parties, seed, keep = false }) {
  const rules = ARENA_MODES[mode], field = ARENA_FIELDS[rules.field], sides = SIDES.slice(0, rules.parties), teams = parties.slice(0, rules.parties).map(partyOf);
  if (teams.length !== rules.parties) throw new Error('arena: ' + mode + ' takes ' + rules.parties + ' parties');
  const ground = { id: 'arena', arena: true, sides, turns: Object.fromEntries(sides.map((s, i) => [s, field.turns[i]])), fromMs: START_MS, start: field.starts.flat(), pockets: [{ room: field.room, spawns: [] }], route: [0] };
  const members = [], units = [];
  teams.forEach(({ heroes: picks }, n) => {
    const side = sides[n], own = picks.map((p, i) => memberOf(p, side, i)), roles = own.map((m) => m.hero.role);
    own.forEach((m, i) => {
      const snap = m.snapshot(m.state);
      m.unitId = members.length + 1;
      const u = heroUnit(m.unitId, { ...m.hero, ...snap, maxHp: m.state.playerMaxHp, maxMana: m.state.playerMaxMana, regenPm: m.state.regenPm }, roles, field.starts[n][i]);
      Object.assign(u, { team: side, pocket: 0 });
      syncUnit(u, m, roles, START_MS, 0);
      u.arenaPm = ARENA_DEALT[picks[i].weapon];
      members.push(m); units.push(u);
    });
    syncParty({ units }, own);
  });
  for (const u of units) { u.hp = u.maxHp; u.mana = u.maxMana; }
  const world = makeWorld({ ground: 'arena', swing: 0, leader: null, phase: 'fight', routeIdx: 0, nextId: units.length + 1, packs: [{ aggro: false, holder: null }], density: 0 });
  world.units = units;
  world.arena = { first: Object.fromEntries(sides.map((s, i) => [s, teams[i].after])), mark: {}, fell: {}, pressed: {}, whole: 0 };
  world.arena.whole = units.reduce((n, u) => n + u.maxHp, 0) / sides.length;
  const heroes = Object.fromEntries(members.map((m) => [m.unitId, { hs: m.hs, slots: m.hero.slots, lead: false, build: m.hero.roads || null, stopRules: [], actionSet: m.hero.actionSet, range: m.hero.range,
    rollsVs: m.rollsVs, shotRolls: m.shotRolls, ammo: m.hero.ammo, arm: m.hero.arm || null, items: ITEMS, skills: m.state.skills }]));
  const rng = createRng(hashSeed('arena', seed)), events = [], track = [], tick = COMBAT_BALANCE.tickMs, grid = GRIDS[rules.field];
  const own = sides.map((s) => units.filter((u) => u.team === s)), standing = () => own.filter((l) => l.some((u) => u.alive)).length;
  let ms = 0;
  while (ms < rules.limitMs && standing() > 1) {
    const r = stepSwing(world, { atMs: START_MS + ms, swingMs: tick, rng, ground, grid, heroes });
    for (const e of r.events) events.push(e);
    if (keep) for (const t of r.track) track.push(t);
    ms += tick;
  }
  /* the standing by the health they have left, then the fallen, the last to fall first */
  const mark = own.map((l) => (l.some((u) => u.alive) ? [1, share(l)] : [0, Math.max(...l.map((u) => u.fellAtMs))]));
  const ahead = (a, b) => a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]);
  const places = mark.map((m) => 1 + mark.filter((o) => ahead(o, m)).length), best = places.flatMap((p, i) => (p === 1 ? [i] : []));
  return { winner: best.length === 1 ? best[0] : null, places, ms, why: standing() > 1 ? 'time' : 'fell', fromMs: START_MS, events, ...(keep ? { track } : {}),
    heroes: units.slice().sort((a, b) => a.id - b.id).map((u) => ({ id: u.id, party: sides.indexOf(u.team), role: u.role, hp: u.hp, maxHp: u.maxHp, alive: u.alive })) };
}
