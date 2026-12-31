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
import { ABILITIES, isUltimate } from '../../data/abilities.js';
import { roadOf } from '../../data/roads.js';
import { BASIC_SUPPLIES, sheafOf } from '../../data/supply-basics.js';
import { ARENA_LEVEL, ARENA_HEROES, ARENA_FIELDS, ARENA_FIGHT, ARENA_MODES, ARENA_AFTER, ARENA_QUIET_MS, ARENA_KITS, arenaDealt, arenaJobs, ARENA_TARGETS, ARENA_ULTIMATES } from '../../data/arena.js';
import { wornRoleKey } from '../../data/hunt-roles.js';
import { COMBAT_BALANCE } from '../combat.js';
import { createRng, hashSeed } from '../rng.js';
import { charXpForLevel, skillXpForLevel } from '../xp.js';
import { memberSide } from '../member.js';
import { syncUnit } from '../combat-sim.js';
import { heroSetup, heroUnit } from '../hunt-spawn.js';
import { buildOn, standingBuild } from '../roads.js';
import { bigDefaults } from '../hunt/conditions.js';
import { makeWorld } from '../hunt/world-state.js';
import { gridOfMap } from '../hunt-ground.js';
import { freeNear } from '../hunt/grid.js';
import { stepSwing } from '../hunt/world-step.js';
import { flagsAt } from '../hunt/arena-flags.js';
import { syncParty } from '../hunt/road-rows.js';

/* the label of each party's side, in the order the parties are given */
const SIDES = Object.freeze(['a', 'b', 'c', 'd']);
const START_MS = 1800000000000;
const PLENTY = 1000000000;
const CUT_EVERY_MS = 4000;   // how often `cut` is asked
const SKILLS = Object.freeze(['melee', 'ranged', 'magic', 'defense']);

/* the store's runes and shots, free and without end: every hero casts at the same strength */
const STORE = Object.freeze(Object.fromEntries(BASIC_SUPPLIES.map((/** @type {any} */ b) => [b.id, Object.freeze({ kind: b.kind, price: 1, heals: b.heals || 0, mana: b.mana || 0, partner: b.partner, sheaf: sheafOf(b) })])));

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
/* ...and an Ultimate Ability on what it waits for against heroes (data/arena.js ARENA_ULTIMATES) */
const against = (bar) => bar.map((s) => { const x = ARENA_ULTIMATES[s.action.id]; return x ? { ...s, conditions: x.when, join: 'and' } : s; });

/** THE TALENTS OF A PICK: every point of ARENA_LEVEL on the tree it names (roads.js autoSpend), or on its weapon type's first one. */
export function arenaRoads({ weapon, road }) {
  const own = roadOf(road);
  return { auto: true, weapons: own && own.weapon === weapon ? { [weapon]: { follow: own.id } } : {}, hearth: {}, favored: null };
}

/* the pick's own bar, or its weapon type's suggested one when it names none, with the Ultimate Ability its tree teaches */
function barOf(pick, kit, roads) {
  const own = arenaBar(pick.bar);
  if (own.length) return own;
  const { steps } = standingBuild(buildOn(roads, pick.weapon), ARENA_LEVEL);
  return against(arenaBar(bigDefaults(ROLE_RULES[kit.role].filter((s) => ABILITIES[s.action.id].disciplines.includes(pick.weapon)), { d: pick.weapon, steps })));
}

/* one pick as an engine member: seat i of side `side` */
function memberOf(pick, side, i) {
  const kit = ARENA_KITS[pick.weapon], target = ARENA_TARGETS[pick.target] || ARENA_TARGETS.leader;
  const skills = Object.fromEntries(SKILLS.map((k) => [k, skillXpForLevel(k, ARENA_LEVEL)]));
  const roads = pick.roads || arenaRoads(pick);
  const hero = heroSetup({ weaponType: wornRoleKey(kit.equipment, ITEMS), options: {}, bar: barOf(pick, kit, roads), roads, level: ARENA_LEVEL });
  hero.settings = /** @type {any} */ ({ ...hero.settings, tmode: target.tmode, ...(target.first ? { tkind: target.first } : {}) });
  const s = memberSide({ key: side + ':' + i, seat: i, equipment: kit.equipment, skills, levelXp: charXpForLevel(ARENA_LEVEL), gold: 0, perks: null, hero, hp: PLENTY,
    huntSession: { id: 'arena', huntFromMs: START_MS, bag: kit.equipment.ammo ? { [kit.equipment.ammo]: { loaded: PLENTY } } : {}, basics: STORE, purse: 0 } }, { items: ITEMS });
  Object.assign(s.hs, { purse: PLENTY, free: true });
  return s.member;
}

/* one hero's unit on the sand */
function unitOf(m, id, { side, roles, dealt, job, spot, atMs }) {
  m.unitId = id;
  const u = heroUnit(id, { ...m.hero, ...m.snapshot(m.state), maxHp: m.state.playerMaxHp, maxMana: m.state.playerMaxMana, regenPm: m.state.regenPm }, roles, spot);
  Object.assign(u, { team: side, pocket: 0 });
  syncUnit(u, m, roles, atMs, 0);
  u.arenaPm = dealt;
  u.job = job;
  const big = m.hero.slots.map((r) => r.slot.action.id).find(isUltimate);
  if (big) u.cds = { ...(u.cds || {}), [big]: atMs + ARENA_FIGHT.ultimateMs, ...(ARENA_ULTIMATES[big] || {}).begins };
  return u;
}
const whole = (u) => { u.hp = u.maxHp; u.mana = u.maxMana; };

const share = (list) => list.reduce((n, u) => n + (u.alive ? u.hp / u.maxHp : 0), 0) / list.length;

/** A party as the fight reads it: its picks and the party it goes for where there is a choice. */
const partyOf = (p) => ({ heroes: p.heroes.slice(0, ARENA_HEROES), after: ARENA_AFTER.includes(p.after) ? p.after : ARENA_AFTER[0] });

/**
 * PLAY IT. `mode`: an ARENA_MODES id. `parties`: as many as it takes, each { heroes: up to four picks { weapon, target?, roads?, bar? },
 * after? } (data/arena.js). `seed`: any string. `cut`: asked as it plays; once it says true the fight is given up and null is answered. `jobs`: who does what where flags are carried (a test's own). `keep`: also answer every step, and every hero's Health at the start, whenever one comes back, and at the end (`snaps`). Answers { winner: the party's index | null (a draw), places:
 * each party's place, 1 the best, ms, why: 'fell' | 'score' | 'time', fromMs, heroes, events, track?, lives?, score? }.
 *
 * WHERE THE FALLEN COME BACK (`rules.backMs`: team deathmatch) a hero returns at the first step that long after its fall, whole, by its party's gate, as a new unit:
 * a unit falls once. `lives` tells which: [{ id, hero, atMs }], `hero` its place in `heroes`. `score` is the enemies each party has put down;
 * the first to `rules.toKills` wins, or the higher when time is up. Healing never fades there.
 */
export function arenaFight({ mode = 'duel', parties, seed, keep = false, cut = null, jobs = arenaJobs }) {
  const rules = ARENA_MODES[mode], field = ARENA_FIELDS[rules.field], sides = SIDES.slice(0, rules.parties), teams = parties.slice(0, rules.parties).map(partyOf);
  if (teams.length !== rules.parties) throw new Error('arena: ' + mode + ' takes ' + rules.parties + ' parties');
  const ground = { id: 'arena', arena: true, sides, turns: Object.fromEntries(sides.map((s, i) => [s, field.turns[i]])), fromMs: START_MS, start: field.starts.flat(), pockets: [{ room: field.room, spawns: [] }], route: [0], steady: !!rules.backMs };
  const members = [], units = [];
  teams.forEach(({ heroes: picks }, n) => {
    const side = sides[n], own = picks.map((p, i) => memberOf(p, side, i)), roles = own.map((m) => m.hero.role);
    own.forEach((m, i) => { members.push(m); units.push(unitOf(m, members.length, { side, roles, dealt: arenaDealt(mode, picks, i), job: jobs(picks)[i], spot: field.starts[n][i], atMs: START_MS })); });
    syncParty({ units }, own);
  });
  units.forEach(whole);
  const world = makeWorld({ ground: 'arena', swing: 0, leader: null, phase: 'fight', routeIdx: 0, nextId: units.length + 1, packs: [{ aggro: false, holder: null }], density: 0 });
  world.units = units;
  world.arena = { first: Object.fromEntries(sides.map((s, i) => [s, teams[i].after])), mark: {}, fell: {}, pressed: {}, whole: 0, ...(field.stands ? { flags: flagsAt(sides, field.stands), caps: Object.fromEntries(sides.map((s) => [s, 0])), told: [] } : {}) };
  world.arena.whole = units.reduce((n, u) => n + u.maxHp, 0) / sides.length;
  const seat = (m) => ({ hs: m.hs, slots: m.hero.slots, lead: false, build: m.hero.roads || null, stopRules: [], actionSet: m.hero.actionSet, range: m.hero.range,
    rollsVs: m.rollsVs, shotRolls: m.shotRolls, ammo: m.hero.ammo, arm: m.hero.arm || null, items: ITEMS, skills: m.state.skills });
  const heroes = Object.fromEntries(members.map((m) => [m.unitId, seat(m)]));
  const rng = createRng(hashSeed('arena', seed)), events = [], track = [], snaps = [], tick = COMBAT_BALANCE.tickMs, grid = GRIDS[rules.field];
  const own = sides.map((s) => units.filter((u) => u.team === s)), standing = () => own.filter((l) => l.some((u) => u.alive)).length;
  const now = units.slice(), lives = units.map((u, i) => ({ id: u.id, hero: i, atMs: 0 })), score = sides.map(() => 0), out = new Map();   // now: each hero's unit; out: the fallen and when each is back
  let ms = 0, next = units.length + 1, came = false, wonMs = null;   // wonMs: when the last kill a party needs lands
  const snap = () => { if (keep) snaps.push({ ms, units: Object.fromEntries(now.map((u) => [u.id, [u.role, u.hp, u.maxHp]])) }); };
  snap();
  /* the fallen counted for the party that put them down, and those whose time is up brought back */
  const count = () => now.map((u, i) => [u, i]).filter(([u, i]) => !u.alive && !out.has(i)).sort((a, b) => a[0].fellAtMs - b[0].fellAtMs).forEach(([u, i]) => {
    const at = u.fellAtMs - START_MS, by = sides.indexOf(u.fellTo);
    out.set(i, at + rules.backMs);
    if (by < 0 || by === Math.floor(i / ARENA_HEROES) || (wonMs !== null && at > wonMs)) return;
    if (rules.toKills && ++score[by] >= rules.toKills && wonMs === null) wonMs = at;
  });
  /* where flags are carried the score is the flags brought in, and the one that wins it ends it */
  const brought = () => sides.forEach((s, i) => { score[i] = world.arena.caps[s]; if (score[i] >= rules.toFlags) wonMs = world.arena.told.filter((e) => e.what === 'score').pop().atMs - START_MS; });
  const comeBack = () => now.forEach((u, i) => {
    const n = Math.floor(i / ARENA_HEROES);
    if (!out.has(i) || out.get(i) > ms) return;
    out.delete(i);
    const k = i % ARENA_HEROES, side = sides[n], m = memberOf(teams[n].heroes[k], side, k), mates = members.slice(n * ARENA_HEROES, (n + 1) * ARENA_HEROES), [x, y] = field.starts[n][k];
    const spot = freeNear(grid, x, y, 4, (a, b) => world.units.some((o) => o.alive && o.x === a && o.y === b)) || field.starts[n][k];
    const back = unitOf(m, next++, { side, roles: mates.map((o) => o.hero.role), dealt: arenaDealt(mode, teams[n].heroes, k), job: jobs(teams[n].heroes)[k], spot, atMs: START_MS + ms });
    members[i] = m; mates[k] = m; heroes[back.id] = seat(m); delete heroes[u.id];
    world.units = world.units.filter((o) => o.id !== u.id).concat(back);
    syncParty(world, mates); whole(back);
    now[i] = back; lives.push({ id: back.id, hero: i, atMs: ms }); came = true;
  });
  const over = () => (rules.backMs ? wonMs !== null : standing() < 2);
  /* a fight nobody is having is over: no blow, cast or flag for ARENA_QUIET_MS (every hero guarding its own flag) */
  const quiet = () => ms - Math.max(0, ...[events, world.arena.told || []].map((l) => (l.length ? l[l.length - 1].atMs - START_MS : 0))) >= ARENA_QUIET_MS;
  while (ms < rules.limitMs && !over() && !quiet()) {
    if (cut && ms % CUT_EVERY_MS === 0 && cut()) return null;
    const r = stepSwing(world, { atMs: START_MS + ms, swingMs: tick, rng, ground, grid, heroes });
    for (const e of r.events) events.push(e);
    if (keep) for (const t of r.track) track.push(t);
    ms += tick;
    if (rules.backMs) { count(); if (rules.toFlags) brought(); if (wonMs !== null) break; came = false; comeBack(); if (came) snap(); }
  }
  /* the kill that wins it ends it: what the rest of that step held never happened */
  if (wonMs !== null) { ms = wonMs; for (const l of [events, track, ...(world.arena.told ? [world.arena.told] : [])]) for (let i = l.length - 1; i >= 0; i--) if (l[i].atMs - START_MS > ms) l.splice(i, 1); }
  snap();
  /* the standing by the health they have left, then the fallen, the last to fall first */
  const mark = rules.backMs ? score.map((s) => [1, s]) : own.map((l) => (l.some((u) => u.alive) ? [1, share(l)] : [0, Math.max(...l.map((u) => u.fellAtMs))]));
  const ahead = (a, b) => a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]);
  const places = mark.map((m) => 1 + mark.filter((o) => ahead(o, m)).length), best = places.flatMap((p, i) => (p === 1 ? [i] : []));
  return { winner: best.length === 1 ? best[0] : null, places, ms, why: !over() ? 'time' : rules.backMs ? 'score' : 'fell', fromMs: START_MS, events, ...(keep ? { track, snaps } : {}), ...(rules.backMs ? { lives, score } : {}), ...(world.arena.told ? { flags: world.arena.told } : {}),
    heroes: now.map((u) => ({ id: u.id, party: sides.indexOf(u.team), role: u.role, hp: u.hp, maxHp: u.maxHp, alive: u.alive })) };
}
