// tests/hunt-core/sewer.mjs — THE MILLRACE SEWER AND ITS TUTORIAL, PLAYED (week plan item 17). Run by run-all.mjs.
//
//   sewer-on-the-map       every seat and spawn of both grounds stands on open floor of its
//                          world map, and every spawn is also listed in the map's `spawns`
//   formation-rows         the six sewer rows pass the roster audit on the formation band,
//                          walk at their own speed, and only the Rat King is a boss
//   one-king               the Rat King's hall carries no party mark (one kind of hunt) and stands on every hero's route
//   sewer-full-party-loop  a four-hero party plays the real core (stepSwing) on the real map:
//                          every pocket is pulled in route order, the Rat King dies, nobody wipes
//   tutorial-walk-through  each step is doable from the start kit plus the steps before it; one hero walks the whole
//                          chain in order (the 2026-10-25 curriculum); no solo wall; no town section is a wall
//   tutorial-bar-chain     every starting weapon on its real default bar, and a bar set to Carried runes only: Your action bar,
//                          Why it waits, Spells need runes, Eat on time (Configure action's own waste), Order matters; "Tell your hero when" regression
//   why-it-waits           the card's words on each caster's real default bar, from the server's slots; passed by where nothing waits
//   tutorial-town-chain    sell or keep, Blessings (the server's numbers), Tamsin's weight per role, paid, setups
//   tutorial-reactive      ate, drank, a beating, more heroes, hunt together, upgrades, storage, stamina, a death,
//                          paid Blessings, juice, a house, own runes: each on its own fact and worded from it
//   work-first-hour        town work in the first hour: Send one to cook at Sewer minute 20, Cook food, Back to your party, the first house
//   first-hour-roads       the redesign's first hour on the rebuilt chain: the Roads off and on (a Talent point home from the Cellar, nothing else
//                          moved), the recruits gathered one named invite at a time, Tamsin's party task, the Risk pick, the depth, a fall
//                          back explained, and a Blessing only on Bold (lane/first-hour-rewrite, 2026-11-23)
//   (first-dangerous-run, the first Dangerous run's card and "How hard can you hunt?", left with the tiers: lane/retire-tier-chain 2026-11-26,
//    12-targets 8.4 item 4)
//   tutorial-second-hero   a second hero skips the knowledge cards and keeps the ones that set its own state
//   tutorial-no-wall       no Got it recorder or shell facts: never a wall; no card names an empty slot
//   tutorial-never-backward  town -> Thicket -> town -> Sewer -> town -> Cellar, reloading between:
//                          the pointer never moves back (#58, Andy 10-22)
//   unlocks-a-player-can-get  a skill's or a Level's next unlock (src/data/skill-unlocks.js) names only pieces a player can get, gear by the hero's Level
//   what-next-hall-gold    idle gold names the hall (newcomer audit v0.3.10): the House the purse covers leads What next, then the open works' next
//                          work at the server's quote; never uncovered, hidden, or without the hall_works section
//   coach-hold             a card the server finishes stays up long enough to read; the player's own press moves it at once
//   coach-and-work-truth   the audit's L1 (2026-11-29): no ring without its card's words, none on a dead control, a finished job's Collect, no dead Buy
//   coach-ring             the gold ring is on the control the card names (icon, then inside its window); the icon row draws its own
//   coach-folds            the coach minimizes to its title, stays so through a re-render and a reload,
//                          marks the tab on a new card, opens to its full text (Tyler 2026-10-24)
//
//   --only a,b             run those cases and their mutants alone; --cases: the cases without mutants (CI runs everything)
//   --batch a:b            (the file's own child) mutants a..b-1 alone: the parent runs them 40 to a process, each heap freed
//
// The loop case prints its measured clear times and kills (the evidence a balance claim needs).
import { readFileSync, readdirSync, mkdtempSync, cpSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { loadCore, makeReport, ROOT } from './fixtures/h1.js';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';
import { caughtBy, missWhy } from '../_mutant-verdict.mjs';
import { openManifest } from '../../src/data/world/art-budget.js';
import { casesDone } from '../_mutant-batch.mjs';
import { wornByRole } from '../_role-wear.mjs';

const V = sourceQuery(ROOT);
const SEWER = ['drain_rat', 'sump_slime', 'culvert_bat', 'cistern_spider', 'kobold_tosher', 'rat_king'];

async function load(root) {
  const M = await loadCore(root);
  const imp = (p) => import(pathToFileURL(join(root, p)).href + V);
  M.maps = await imp('src/data/world/maps/index.js');
  M.terrain = await imp('src/data/world/terrain.js');
  M.mapc = await imp('src/world/core/map-compile.js');
  M.sets = await imp('src/data/world/atlas-sets.js');
  M.audit = await imp('src/data/monster-audit.js');
  M.tut = await imp('src/data/hunt-tutorial.js');
  M.path = await imp('src/data/the-path.js');
  M.hunts = await imp('src/data/hunts.js');
  M.danger = await imp('src/data/danger.js');
  M.recruits = await imp('src/data/recruits.js');
  M.hl = await imp('src/shell/hunt-list.js');
  M.cm = { ...await imp('src/data/condition-metrics.js'), ...await imp('src/data/checks/condition-metrics.js') };
  M.kit = await imp('src/data/start-kit.js');
  M.xp = await imp('src/core/xp.js');
  M.supplies = await imp('src/data/supplies.js');
  M.roles = { ...await imp('src/data/hunt-roles.js'), ...await imp('src/data/checks/hunt-roles.js') };
  M.hs = await imp('src/core/hunt-spawn.js');
  M.ws = await imp('src/core/hunt/world-step.js');
  M.basics = await imp('src/data/supply-basics.js');
  M.art = await imp('src/data/monster-art.js');
  M.cond = await imp('src/core/hunt/conditions.js');
  M.vit = await imp('src/core/vitals.js');
  M.gathering = await imp('src/data/gathering.js');
  M.trades = await imp('src/data/trades.js');
  M.tally = await imp('src/data/tally-tasks.js');
  M.items = await imp('src/data/items.js');
  M.abilities = { ...await imp('src/data/abilities.js'), ...await imp('src/data/checks/abilities.js') };
  M.rules = await imp('src/data/rule-subjects.js');
  M.blessings = await imp('src/data/blessings.js');
  /* the ONE Blessing's price (lane/level-costs): hours of the wage at the hero's Level */
  M.wage = await imp('src/core/wage.js');
  M.sessions = await imp('src/data/hunt-sessions.js');
  M.coreModel = await imp('src/data/core-model.js');
  M.runes = { ...await imp('src/data/runes.js'), ...await imp('src/data/checks/runes.js') };
  M.consumables = { ...await imp('src/data/consumables.js'), ...await imp('src/data/checks/consumables.js') };
  return M;
}

/* The walkable mask of a world map (sprites are not needed: only solid MATERIALS and solid props block,
   read from every atlas the renderer loads). */
/* THE SERVER STATES THE LEVEL (hr_state_of's `level` block: xp, level, into, need) and the client reads only that
   (src/session/character-sections.js levelOf; lane/c-level-from-server). A hand-built envelope here states it too, on the
   curve of the modules under test, as hr_level_block does on the server's. */
const srvLevel = (M, xp) => { const level = M.xp.charLevelFromXp(xp), lo = M.xp.charXpForLevel(level); return { xp, level, into: xp - lo, need: M.xp.charXpForLevel(level + 1) - lo }; };

function maskOf(M, mapId) {
  const row = M.maps.mapRowOf(mapId);   // shipped or staged (hunts.js `staged`): every ground's grid is checked
  if (!row) return null;
  const sprites = {};
  for (const set of M.sets.ATLAS_SETS) {
    Object.assign(sprites, openManifest(JSON.parse(readFileSync(join(M.root, 'assets/world/atlas-' + set + '.json'), 'utf8'))).sprites);
  }
  const map = M.mapc.compileMap(row, { materials: M.terrain.MATERIALS, sprites, openClasses: M.terrain.OPEN_CLASSES, lights: {} });
  return { row, map, open: (x, y) => x >= 0 && y >= 0 && x < map.w && y < map.h && map.mask[y * map.w + x] === 0 };
}

/* The hunt grid of a world map: walk = open floor; sight is blocked by rock, not by water. */
function gridOf(M, mapId) {
  const m = maskOf(M, mapId);
  const opaque = (x, y) => { const mat = M.terrain.MATERIALS[m.map.ground[y * m.map.w + x]]; return !!(mat && mat.solid && !mat.flat); };
  return M.grid.makeGrid(m.map.w, m.map.h, (x, y) => m.open(x, y), opaque);
}

/* The party the sim measured (combat-data.js HEROES, BALANCE_RULINGS): role, basic max hit, its element. */
const PARTY = [
  { role: 'tank', maxHit: 9, element: '', bar: ['challenge', 'flame_strike', 'power_strike'], disc: 'shield' },
  { role: 'ranger', maxHit: 8, element: '', bar: ['hunters_mark', 'flame_volley', 'precision_shot'], ammo: 'iron_bolts' },
  { role: 'mage', maxHit: 7, element: '', bar: ['fireball', 'arcane_barrier'] },
  { role: 'healer', maxHit: 5, element: 'poison', bar: ['greater_mend', 'circle_of_renewal', 'green_sickness'] },
];

function session(M, p) {
  return M.AR.newHuntSession({
    id: 'sewer-' + p.role, huntFromMs: 0, bag: { chalked_fire_rune: { loaded: 400 }, chalked_water_rune: { loaded: 400 }, chalked_earth_rune: { loaded: 100 }, chalked_poison_rune: { loaded: 400 }, ...(p.ammo ? { [p.ammo]: { loaded: 2000 } } : {}) },
    slots: [{ item: '*heal_shop', on: true, conditions: [] }, { item: '*mana_shop', on: true, conditions: [] }],
    /* The REAL tier-1 store rows (supply-basics.js), so the supply bill is the game's. */
    basics: Object.fromEntries(['salted_shrimp', 'thin_turnip_juice', 'plain_iron_bolts'].map((id) => {
      const b = M.basics.BASIC_INDEX[id];
      return [id, { kind: b.kind, price: b.price, heals: b.heals || 0, mana: b.mana || 0, partner: b.partner }];
    })),
    purse: 1000000, goldFloor: 0, supplySource: 'mine', onEmpty: 'switch',
  });
}

/* THE ARMOUR each role wears in the measurement (six armour slots: src/data/core-model.js ARMOUR_SLOTS):
   the tank in plate, the casters in cloth, the ranger in leather. Vitals come from Level + armour
   (src/core/vitals.js), never from the role. */
const ARMOUR = Object.freeze({ tank: [6, 0], melee_dps: [6, 0], ranger: [0, 0], mage: [0, 6], healer: [0, 6] });

/** Play a ground for `swings` with `party` at Level `level`; answers what happened, pocket by pocket. */
function playSewer(M, party, swings, seed, groundId, level) {
  const ground = M.grounds.HUNT_GROUNDS[groundId || 'millrace_sewer'];
  const grid = gridOf(M, ground.map);
  const L = level || 12;
  const world = M.hs.newHuntWorld(ground, grid, party.map((p) => ({ role: p.role, maxHp: M.vit.maxHpFor(L, ARMOUR[p.role][0]),
    acc: p.acc || 850, maxHit: p.maxHit, def: 0, element: p.element })));
  const heroes = {};
  party.forEach((p, i) => {
    const u = world.units[i];
    u.mana = u.maxMana = M.vit.maxManaFor(L, ARMOUR[p.role][1]);
    /* Each ability slot as a player's new slot starts: its own trigger WRITTEN on it (conditions.js suggestedConditions;
       Tyler 2026-10-23: no hidden default stands behind a slot, so a bare id would fire whenever it is ready). */
    const bar = p.bar.map((id) => ({ action: { type: 'ability', id }, conditions: M.cond.suggestedConditions({ type: 'ability', id }), join: 'and' }));
    heroes[u.id] = { hs: session(M, p), slots: M.cond.heroSlots(bar, null), actionSet: 'hunt', range: M.roles.HUNT_ROLES[p.role].range, ammo: p.ammo || null };
  });
  const out = { pulls: [], kills: {}, wipes: 0, falls: 0, kingDead: false, swings: 0, loops: 0 };
  let pullAt = null;
  for (let s = 0; s < swings; s++) {
    const r = M.ws.stepSwing(world, { fight: false, ground, grid, heroes, swingMs: 2000, atMs: s * 2000,
      rng: M.rng.createRng(M.rng.hashSeed('sewer', seed, s)) });
    for (const ev of r.events) {
      if (ev.type === 'pull') { pullAt = ev.atMs; out.pulls.push({ pocket: ev.pocket, at: ev.atMs, clearS: null }); }
      if (ev.type === 'kill') {
        const t = world.units.find((u) => u.id === ev.t);
        if (t && t.side === 'mon') { out.kills[t.kind] = (out.kills[t.kind] || 0) + 1; if (t.kind === 'rat_king') out.kingDead = true; }
        if (t && t.side === 'hero') out.falls++;
      }
      if (ev.type === 'wipe') out.wipes++;
    }
    out.swings = s + 1;
    out.loops = world.runs || 0;
    if (out.loops >= 1) break;
  }
  for (let i = 0; i < out.pulls.length; i++) {
    const next = out.pulls[i + 1];
    out.pulls[i].clearS = next ? Math.round((next.at - out.pulls[i].at) / 1000) : null;
  }
  void pullAt;
  /* Supplies spent (store gold + own lines at book value) and loot value (coin mean + drop chance x book value). */
  let supply = 0;
  out.bought = {};
  for (const h of Object.values(heroes)) {
    supply += 1000000 - h.hs.purse;
    for (const [id, n] of Object.entries((h.hs.tally && h.hs.tally.bought) || {})) out.bought[id] = (out.bought[id] || 0) + n;
    for (const [id, l] of Object.entries(h.hs.bag)) {
      supply += (l.loaded - l.left) * ((M.ITEMS[id] && M.ITEMS[id].v) || 0);
      out.used = out.used || {};
      out.used[id] = (out.used[id] || 0) + Math.round((l.loaded - l.left) * 3600 / (out.swings * 2));
    }
  }
  /* The same consumption at the RULED prices (BALANCE_RULINGS round 2: runes 6 g, bolts 1 g, mana 0.06 g a
     point; food at the sim's Ham, 3 g for 70 HP): the bill the sewer's income is balanced against. */
  let ruled = 0;
  for (const h of Object.values(heroes)) {
    for (const [id, l] of Object.entries(h.hs.bag)) ruled += (l.loaded - l.left) * (id === 'chalked_fire_rune' ? 6 : 1);
  }
  for (const [id, n] of Object.entries(out.bought)) {
    const b = M.basics.BASIC_INDEX[id];
    ruled += b.kind === 'mana' ? n * b.mana * 0.06 : b.kind === 'heal' ? n * b.heals * 3 / 70 : n * 1;
  }
  let coin = 0, common = 0, rare = 0;
  for (const [kind, n] of Object.entries(out.kills)) {
    const m = M.MONSTERS[kind];
    coin += n * (m.gp[0] + m.gp[1]) / 2;
    /* rare = under 5%, or the boss's chase item (the Crown Shard is the profit, whatever its rate) */
    for (const d of m.drops) {
      const val = n * d.ch * M.ITEMS[d.id].v;
      if (d.ch < 0.05 || (m.boss && d.ch < 1 && d.id === 'crown_shard')) rare += val; else common += val;
    }
  }
  const perH = 3600 / (out.swings * 2);
  Object.assign(out, { ruledH: Math.round(ruled * perH), supplyH: Math.round(supply * perH), coinH: Math.round(coin * perH), commonH: Math.round(common * perH),
    rareH: Math.round(rare * perH), kingsH: +(perH * (out.kills.rat_king || 0)).toFixed(1) });
  return out;
}

/* ── THE TUTORIAL'S FACTS, AS THE SERVER STATES THEM (src/session/tutorial-sections.js tutorialFactsOf's shape) ──
   tutKit: a fresh hero of a starting weapon set: the bar the server SHOWS it (the engine's heroSlots: the role's
   defaults its discipline keeps, then the kit's START_BAR; hr_hunt_settings_view is pinned equal by conditions.mjs)
   with the server's struck state for a hero carrying no rune (a rune spell is `usable` only when its slot names the
   store's rune: hr_hunt_settings_view), and the server's store rows (supply-basics.js, as hr_hunt_basic_supplies). */
function tutKit(M, role, weapon, shield) {
  const w = weapon || M.kit.START_EQUIPMENT.weapon;
  const sh = weapon ? shield || null : M.kit.START_EQUIPMENT.shield;
  const key = M.roles.wornRoleKey(Object.assign({ weapon: w }, sh ? { shield: sh } : {}), M.items.ITEMS);
  const discipline = M.roles.ROLE_KEYS[key].discipline;
  const r = role || M.roles.roleForWeapon(key, null);
  const allowed = (id) => !!M.abilities.ABILITIES[id] && M.abilities.ABILITIES[id].disciplines.includes(discipline);
  const shown = M.cond.heroSlots([], r, allowed).filter((x) => x.rule !== 'd_attack').map((x) => x.slot);
  const slots = shown.map((s) => {
    const a = s.action.type === 'ability' ? M.abilities.ABILITIES[s.action.id] : null;
    return { type: s.action.type, id: s.action.id, store: s.action.store || null, conditions: s.conditions, enabled: true,
      usable: !a || !a.rune || !!s.action.store, count: s.action.type === 'consume' && !M.basics.BASIC_INDEX[s.action.id] ? M.kit.START_INVENTORY[s.action.id] || 0 : null };
  });
  const rows = M.basics.BASIC_SUPPLIES.filter((b) => ['heal', 'mana', 'ammo'].includes(b.kind));
  return { role: r, weapon: w, discipline, slots,
    store: rows.map((b) => ({ id: b.id, kind: b.kind, partner: b.partner || null, amount: b.heals || b.mana || 0, price: b.price })),
    storeRows: rows.map((b) => ({ id: b.id, kind: b.kind, partner: b.partner || null, heals: b.heals || 0, mana: b.mana || 0, price: b.price })) };
}
/* THE PLAYER SET A RUNE SPELL TO CARRIED RUNES ONLY, carrying none: no default bar is struck (rule-subjects.js), so a struck slot is this.
   Each id takes its own slot if the bar holds it, else goes in the first slot after the abilities; the server's struck state follows. */
function carriedOnly(T, ids) {
  const slots = T.slots.slice();
  for (const id of ids) {
    const row = { type: 'ability', id, store: null, conditions: [], enabled: true, usable: false, count: null };
    const at = slots.findIndex((s) => s.type === 'ability' && s.id === id);
    if (at >= 0) slots[at] = { ...slots[at], store: null, usable: false };
    else slots.splice(slots.filter((s) => s.type === 'ability').length, 0, row);
  }
  return { ...T, slots };
}
/* Tamsin's tally as the coach reads it (tutorial-sections.js): `held` [[task, kills, done]], `paid` [task] of the last day. */
function tallyFact(held, paid, weight = true) {
  return { held: held.length, paid: paid.length, weight, paidTasks: paid.slice(),
    tasks: Object.fromEntries(held.map(([task, kills, done, target]) => [task, { kills, target: target || 25, done: !!done }])) };
}
/* The facts of that hero at Level L, in town, everything else fresh (`more` overrides). */
function tutAt(M, T, L, more) {
  const lr = M.blessings.BLESSING;
  return { levelXp: M.xp.charXpForLevel(L), charLevel: L, skillLevel: L, tradeXp: { farming: 0, cooking: 0 }, skillXp: { melee: 0 }, huntId: null, endReason: null,
    visited: new Set(), unitKinds: new Set(), self: 0, name: 'Corliss', slots: T.slots, stored: [], discipline: T.discipline, role: T.role,
    stance: M.rules.ROLE_DEFAULTS[T.role].stance, store: T.store, carried: { ...M.kit.START_INVENTORY }, bag: { ...M.kit.START_INVENTORY },
    stacks: Object.keys(M.kit.START_INVENTORY).length, bagCap: 100, bankStacks: 0, lootRules: {}, weapon: T.weapon,
    blessings: { held: 0, of: 1, freeUntil: lr.freeUntilLevel, best: lr.cutPm, prices: [M.wage.blessingPrice(L)] },
    death: null, supplies: [], huntMs: 0, hpMax: M.vit.maxHpFor(L, 0), presets: 0, landPlanted: false, land: { ready: {} }, home: null, gold: 500,
    staminaMs: 8 * 3600000, tally: tallyFact([], [], false), inParty: false, partied: false,
    read: new Set(), roster: null, slotsOwned: null, playLimit: null, sellable: 0, upgrades: [], ...(more || {}) };
}
/* ONE HERO WALKS THE CHAIN: at each step the card the facts put up, then the press (or the server's change) that
   finishes it, until no card is left. [{ id, card, facts }] ending { id: null }. `extra` rides on every step's facts
   (a roster, `read: undefined` = no Got it recorder). */
function walkChain(M, T, extra) {
  let f = tutAt(M, T, 1, extra);
  const out = [];
  const set = (more) => { f = { ...f, ...more }; };
  const L = (n) => set({ levelXp: M.xp.charXpForLevel(n), charLevel: n, skillLevel: n, hpMax: M.vit.maxHpFor(n, 0),
    blessings: { ...f.blessings, prices: [M.wage.blessingPrice(n)] } });
  const press = {
    back_down: () => set({ huntId: 'mill_cellar', endReason: null }),
    to_the_cellar: () => set({ huntId: 'mill_cellar', visited: new Set([...f.visited, 'mill_cellar']) }),
    plant_land: () => set({ tradeXp: { ...(f.tradeXp || {}), farming: 28 }, landPlanted: true }),
    bless: () => set({ blessings: { ...f.blessings, held: f.blessings.of, prices: [] } }),
    talent_point: () => set({ talents: { ...f.talents, left: 0 } }),
    into_the_thicket: () => set({ huntId: 'meadowbrook_thicket', endReason: null, visited: new Set([...f.visited, 'meadowbrook_thicket']) }),
  };
  /* THE SEWER BETWEEN THE CELLAR AND THE THICKET (owner 2026-12-22): once town has no card left the hero goes below (its party's cards on the way are
     kept-cards-at-their-moment'), and comes home at the Thicket's floor. */
  const below = () => {
    if (f.huntId === 'millrace_sewer') { L(M.HUNTS.meadowbrook_thicket.band[0]); set({ huntId: null, endReason: 'left', supplies: [] }); return true; }
    if (f.huntId || f.charLevel < M.HUNTS.millrace_sewer.band[0] || f.visited.has('millrace_sewer')) return false;
    set({ huntId: 'millrace_sewer', endReason: null, visited: new Set([...f.visited, 'millrace_sewer']) });
    return true;
  };
  for (let n = 0; n < 60; n++) {
    const c = M.tut.currentCard(f);
    /* THE MILL CELLAR IS SILENT BETWEEN ITS DOORS (Tyler 2026-12-25; tutorial-once TO-15, first-day FD-ROOMS hold its three doors): the hero walks it once and is sent home at its exit */
    if (!c && f.huntId === 'mill_cellar') { L(5); set({ huntId: null, endReason: 'outgrown', sellable: 5 }); continue; }
    if (!c && below()) continue;
    out.push({ id: c ? c.id : null, card: c ? M.tut.cardFor(c, f) : null, facts: f });
    if (!c || !press[c.id]) break;
    press[c.id]();
  }
  return out;
}

/* What next as a player can read it: the card's goal and the ones behind its More. */
const whatNext = (g) => (g ? [g.text, ...(g.also || [])].join(' ') : '');
const cases = {
  'return-with-no-stamp': async (M) => {
    /* Played 2026-11-04: a hero left hunting with the tab killed seconds after Enter came back ten hours later to "Your hero just ate". No stamp, so no recap and no markBack, and the just-now cards spoke. */
    const { backWithNoStamp } = await import(pathToFileURL(join(M.root, 'src/shell/away-recap.js')).href + V);
    const make = (ms, stamp, ended) => { const e = { state: { level_xp: 5000 }, level: srvLevel(M, 5000), hunt: { session_id: 's1', hunt_id: 'meadowbrook_thicket', ended: !!ended, session: {}, hero: { hp_max: 170 }, pose: { units: [] } },
      hunt_analyzer: { hunt_ms: ms, session: {}, hero: { kills: 5, xp: 10, gold: 1, loot: [], supplies: [] } } };
      const writes = []; return { read: (k) => e[k], record: { residue: stamp ? { awaySeen: stamp } : {} }, setResidue: (k, v) => { writes.push([k, v]); return true; }, writes }; };
    const old = make(36000000);
    if (!backWithNoStamp(old) || old.writes.length !== 1 || old.writes[0][0] !== 'coach' || old.writes[0][1].back !== 's1') return 'a ten-hour hunt no stamp covers is not marked as a return: ' + JSON.stringify(old.writes);
    if (backWithNoStamp(make(300000))) return 'a five-minute hunt read as a return, so a hero watching its first hunt loses the first-meal card';
    if (backWithNoStamp(make(36000000, { s: 's1', at: 1 }))) return 'a hunt with a stamp is the recap\'s to mark, not this';
    if (backWithNoStamp(make(36000000, null, true))) return 'an ended hunt was marked as a return';
    if (!readFileSync(join(M.root, 'src/shell/alerts.js'), 'utf8').includes('else if (judged) backWithNoStamp(cs);')) return 'the alerts scan never asks';
    return null;
  },
  'what-next-one-goal': async (M) => {
    /* WHAT NEXT IS ONE GOAL (played 2026-11-04, Level 17: eight sentences, the Farm first and the third hero not named; blind 20-hour panel: "a five-sentence paragraph"). The walk-through, one lone sword
       and shield through the hours as played: at each stop the first goal is the one the card says, and the others wait behind More. Prices are the server's, passed in. */
    const roster = (n) => Array.from({ length: n }, (_, i) => ({ slot: i, level: 10, name: 'H' + i, open: i === 0, hunting: false }));
    /* THE STAMINA LINE (lane/w-wage): the server's `time_blocks` quote of a Level 20 hero's first hunting block, its price from the one
       rule (src/core/wage.js blockPrice: hours of the hero's wage) and its length from the bought-time row, so no price here goes stale */
    const { blockPrice } = await import(pathToFileURL(join(M.root, 'src/core/wage.js')).href + V);
    const { TIME_BLOCKS } = await import(pathToFileURL(join(M.root, 'src/data/time-blocks.js')).href + V);
    const BLOCK = { available: true, price: blockPrice({ kind: 'hunt', level: 20, n: 1 }), blockMs: TIME_BLOCKS.hunt.blockMin * 60000 };
    const TOP_UP = 'Press + beside stamina to buy ' + BLOCK.blockMs / 3600000 + 'h for ' + BLOCK.price.toLocaleString('en-US') + ' gp';
    const at = (charLevel, more) => M.tut.nextGoal({ charLevel, role: 'tank', skillLevel: charLevel, defenseXp: 90, land: { planted: 0, ready: {} }, inParty: false, gold: 0, slotsOwned: 2, roster: roster(2), visited: new Set(), staminaMs: 28800000, refill: null, tally: { held: 1 }, home: null,
      /* the ground the Hunts window recommends (src/shell/hunt-list.js advisedHunt: the server's pay) */
      advised: charLevel < 5 ? 'mill_cellar' : 'wickstead', ...more });
    const THICKET = 'meadowbrook_thicket', WICK = 'wickstead', GLADE = 'mosslight_glade', WARRENS = 'coppercap_warrens', CUT = 'bellstone_cut';
    const walk = [
      /* Level, the facts of the stop, what the card's one line must say. EVERY LINE IS A PRESS (owner 2026-12-23): no gear, ground or price that only time brings */
      ['one hero, the recruits ready', 10, { roster: roster(1), gold: 15000, visited: new Set([THICKET]), recruits: { ready: true, count: 3, level: 10 } }, 'Open Heroes and recruit 3 heroes'],
      ['the Glade five Levels up: the ground the list recommends', 11, { gold: 15000, visited: new Set([THICKET, WICK]) }, 'Open Hunts and start Wickstead'],
      ['the Glade at its Level, unwalked', 16, { gold: 15000, visited: new Set([THICKET, WICK]) }, 'Open Hunts and start Mosslight Glade for better equipment'],
      ['the Glade walked, 41k: never the Farmstead its logs are short of', 17, { gold: 41172, visited: new Set([THICKET, WICK, GLADE, WARRENS]), home: { owned: true, next: { name: 'Farmstead', gold: 2500, items: [{ id: 'normal_log', qty: 40 }] } } }, 'Open Hunts and start Wickstead'],
      ['the same, its logs in the bag', 17, { gold: 41172, visited: new Set([THICKET, WICK, GLADE, WARRENS]), bag: { normal_log: 40 }, home: { owned: true, next: { name: 'Farmstead', gold: 2500, items: [{ id: 'normal_log', qty: 40 }] } } }, 'Buy the Farmstead in the House'],
      ['out of stamina, gold in hand', 20, { gold: BLOCK.price + 3000, visited: new Set([GLADE, WARRENS]), staminaMs: 60000, refill: BLOCK }, TOP_UP],
      /* Bellstone Cut (24-35) opened between the Glade and the Warrens (v0.3.21): its iron is the best a 27 may walk to */
      ['the Cut unwalked', 27, { gold: 1000, visited: new Set([GLADE, WARRENS]) }, 'Open Hunts and start Bellstone Cut for better equipment'],
      ['no task held, past the Sewer', 27, { gold: 1000, visited: new Set([GLADE, WARRENS]), tally: { held: 0, paid: 0, weight: true } }, 'Take a task on Tamsin\'s Tally (Q)'],
    ];
    for (const [what, lv, more, want] of walk) {
      const g = at(lv, more);
      if (!g || g.text !== want) return what + ' (Level ' + lv + '): the card reads ' + JSON.stringify(g && g.text) + ', wanted ' + JSON.stringify(want);
      if (!Array.isArray(g.also) || g.also.includes(g.text)) return what + ': the rest of the goals read ' + JSON.stringify(g.also);
      if (!/^goal_[a-z0-9_]+$/.test(g.id)) return what + ': the id ' + g.id + ' is not a coach key';
    }
    /* the walk's every stop is doable with what the stop holds: each ground it names is a real, open, row; a press it names is a real window */
    for (const hunt of [GLADE, CUT, WARRENS]) if (!M.HUNTS[hunt] || M.HUNTS[hunt].staged) return hunt + ' is named and not open';
    /* the empty land, which led the card for a hunter, waits behind every goal with a press */
    const hunter = at(17, { gold: 41172, visited: new Set([GLADE, WARRENS]) });
    if (/Plant a seed/.test(hunter.text) || !hunter.also.some((t) => /^Plant a seed on the Farm/.test(t))) return 'empty land reads ' + JSON.stringify(hunter);
    /* ready crops are named after the day's goals (12-targets 24.2, QA pass 16 B: "Harvest 5 Turnip plots" led seven mornings; a harvest is a
       press with nothing to decide, so it never stands over a goal) */
    const ripe = at(17, { gold: 41172, visited: new Set([GLADE, WARRENS]), land: { planted: 2, ready: { turnip: 2 } } });
    if (/^Harvest/.test(ripe.text) || !ripe.also.some((x) => /^Harvest 2 Turnip plots on the Farm/.test(x))) return 'ready crops read ' + JSON.stringify([ripe.text, ...ripe.also]);
    /* a hunting hero is told no hunt, and with the land planted it is told nothing */
    if (at(12, { huntId: WICK, land: { planted: 2, ready: {} } }) !== null) return 'mid-hunt with nothing to press the card reads ' + JSON.stringify(at(12, { huntId: WICK, land: { planted: 2, ready: {} } }));
    /* a stamina quote the purse can't pay, or a hero with plenty left, says nothing */
    const tops = (more) => whatNext(at(20, { visited: new Set([GLADE, WARRENS]), refill: BLOCK, ...more })).includes('beside stamina');
    if (tops({ gold: BLOCK.price - 1, staminaMs: 60000 }) || tops({ gold: BLOCK.price + 3000, staminaMs: 1800000 })
        || tops({ gold: BLOCK.price + 3000, staminaMs: 60000, refill: { available: false, why: 'block_limit', price: null, blockMs: BLOCK.blockMs } })
        || !tops({ gold: BLOCK.price, staminaMs: 60000 })) return 'the stamina line speaks at the wrong time';
    /* the card draws one goal and keeps the rest behind More; shut until pressed */
    const { coachHtml, actCoach } = await import(pathToFileURL(join(M.root, 'src/shell/launcher-coach.js')).href + V);
    const reader = { read: () => null, record: { residue: {} }, setResidue: () => {} };
    const html = coachHtml(reader, hunter, false);
    if (!/<span class="hs-coach-text">Open Hunts and start Wickstead/.test(html) || !/data-hs-act="coach-more"/.test(html) || !/class="hs-coach-also" hidden/.test(html) || !html.includes('Plant a seed on the Farm')) return 'the card draws ' + html;
    /* More works where What next stands (played 11-04: in town the card sits inside the row's <nav>, so a press on More reached nothing), and stays open through a repaint of that row */
    const also = { hidden: true }, more = { textContent: 'More', setAttribute() {} };
    const ptr = { getAttribute: () => hunter.id, classList: { toggle() { throw new Error('toggled the window line'); } }, querySelector: (q) => (q === ':scope > .hs-coach-more' ? more : q === ':scope > .hs-coach-also' ? also : null) };
    const row = { querySelector: (q) => (q === '.hs-pointer' ? ptr : null) };
    actCoach({ character: reader }, row, 'coach-more', { type: 'click' });
    if (also.hidden || more.textContent !== 'Less') return 'More in the town row leaves the goals shut';
    if (/class="hs-coach-also" hidden/.test(coachHtml(reader, hunter, false))) return 'a repaint of the row shuts the goals More opened';
    actCoach({ character: reader }, row, 'coach-more', { type: 'click' });
    if (!also.hidden || more.textContent !== 'More' || !/class="hs-coach-also" hidden/.test(coachHtml(reader, hunter, false))) return 'Less leaves the goals open';
    return null;
  },
  'what-next-hall-gold': async (M) => {
    /* IDLE GOLD NAMES THE HALL (newcomer audit v0.3.10, 2026-12-13: 300,000 to 700,000 gold by day two and nothing pointed at the House deed or
       the works, which 1228 opens with it). What next names the House the moment the purse covers it, ahead of the step up and the party, and
       once the works are open, the next work at the server's quote; never one the purse does not cover, never a work without the server's hall_works
       section, never with the House hidden. Every price is the data's own (the catalogue the server is generated from). */
    const imp = (p) => import(pathToFileURL(join(M.root, p)).href + V);
    const SH = await imp('src/data/shops.js'), W = await imp('src/data/wage.js'), HW = await imp('src/data/hall-works.js');
    const HOUSE = SH.SHOP_OFFERS.find((o) => o.id === 'property.homestead');
    const houseGold = HOUSE.cost.find((c) => c.kind === 'currency').amount, workGold = W.wagePrice(HW.HALL_WORKS.firstPm, 20);
    if (HOUSE.cost.length !== 1) return 'the House deed asks more than gold: ' + JSON.stringify(HOUSE.cost);
    const THICKET = 'meadowbrook_thicket', WICK = 'wickstead';
    const shut = { owned: 0, count: 8, open: false, missing: 1, next: { work: 0, price: workGold } };
    const open = { ...shut, open: true, missing: 0 };
    const house = { owned: false, next: { name: 'House', gold: houseGold, items: [] } };
    const farm = { owned: true, next: { name: 'Farmstead', gold: 270000, items: [{ id: 'normal_log', qty: 40 }] } };
    const at = (more) => M.tut.nextGoal({ charLevel: 11, role: 'tank', skillLevel: 11, defenseXp: 90, land: null, inParty: false, gold: 500000, roster: [], visited: new Set([THICKET, WICK]),
      staminaMs: 28800000, refill: null, tally: { held: 1 }, advised: WICK, home: house, works: shut, ...more });
    const all = (g) => (g ? [g.text, ...g.also] : []);
    const step = 'Open Hunts and start Wickstead';
    /* day two, 500,000 gold, no House: the House leads, over the step up */
    const day2 = at();
    if (!day2 || day2.text !== 'Buy the House for 2 more farm plots and a Training Dummy (E)' || !day2.also.includes(step)) return 'day two with ' + houseGold + ' covered reads ' + JSON.stringify(all(day2));
    if (all(day2).filter((x) => /House/.test(x)).length !== 1) return 'the House is said twice: ' + JSON.stringify(all(day2));
    /* short of it: the House is not named (it is no goal yet), the step up leads */
    const short = at({ gold: houseGold - 1 });
    if (all(short).some((x) => /House/.test(x)) || short.text !== step) return 'one gold short reads ' + JSON.stringify(all(short));
    /* a deed whose materials are not in the bag is no press yet */
    if (at({ home: farm }).text !== step) return 'the Farmstead leads the line: ' + JSON.stringify(all(at({ home: farm })));
    /* the House hidden (the Path has not opened it): nothing is built in it. No hall_works section: no work is named */
    if (at({ shown: (id) => id !== 'house' }).text !== step) return 'a hidden House leads the line';
    if (all(at({ home: farm, works: null })).some((x) => /decoration/.test(x))) return 'with no hall_works section a hall work is named';
    /* what is wrong now still comes first: no armor */
    if (at({ defenseXp: 0 }).text !== 'Buy gloves or a belt in the Shop to train Defense') return 'the hall goal stands over the armor line';
    /* THE WORKS, OPEN: the next work at the server's quote is the last thing named, a look and never the lead (2026-12-23); short of it, no work line at all */
    const want = 'Add a decoration to the House for ' + workGold.toLocaleString('en-US') + ' gp (E)';
    const built = at({ home: farm, works: open, gold: workGold + 1000 });
    if (!built || built.text !== step || built.also[built.also.length - 1] !== want) return 'the works open with ' + workGold + ' covered reads ' + JSON.stringify(all(built));
    if (all(at({ home: farm, works: open, gold: workGold - 1 })).some((x) => /decoration/.test(x))) return 'a work the purse does not cover is named';
    if (!/^goal_[a-z0-9_]+$/.test(built.id) || built.id === day2.id) return 'the hall goal ids ' + JSON.stringify([day2.id, built.id]);
    /* FROM THE SERVER'S SECTIONS (tutorial-sections.js pointerCardOf): the House owned, the works open, the purse past the work's quote */
    const { pointerCardOf } = await imp('src/session/tutorial-sections.js');
    const S = M.HUNTS.millrace_sewer.band[0];
    const env = { state: { level_xp: M.xp.charXpForLevel(S), gold: workGold + 1000, gold_v: 1 }, level: srvLevel(M, M.xp.charXpForLevel(S)),
      hunt: { session_id: 's-x', hunt_id: 'mill_cellar', ended: true, session: {}, hero: {}, pose: { units: [] } },
      hunt_bests: { min_ms: 600000, grounds: { meadowbrook_thicket: { solo: { xp_h: 1, balance_h: 1 } } } },
      hunt_settings: { preset: 1, slots: [], bar: [], role: 'tank' }, skills: { melee: { xp: 0, level: S } },
      farm_land: { cap: 2, plot_level: 1, deeds: 0, upgrade: null, plots: [] },
      tally: { held: [], recent: [], paid_today: 0, per_day: 3, held_max: 3, weight: 'heavy', order: [] },
      home: { tier: 1, tiers: [{ offer: 'property.homestead', name: 'House', tier: 1, need: 0, owned: true, gold: houseGold, items: [] }], rooms: [] },
      hall_works: { owned: 0, count: 8, open: true, missing: 0, level: S, per_day: 5, bought_today: 0, available: true, why: null, next: { work: 0, price: workGold } } };
    const card = pointerCardOf({ read: (k) => env[k] });
    if (!card || !all(card).includes(want)) return 'from the server\'s sections What next reads ' + JSON.stringify(card && all(card));
    return null;
  },
  'sewer-on-the-map': (M) => {
    for (const g of Object.values(M.grounds.HUNT_GROUNDS)) {
      const m = maskOf(M, g.map);
      if (!m) return g.id + ': map ' + g.map + ' is not a world map';
      if (!m.row.hunts.includes(g.hunt)) return g.id + ': map ' + g.map + ' does not render hunt ' + g.hunt;
      for (const [x, y] of g.start) if (!m.open(x, y)) return g.id + ': seat ' + x + ',' + y + ' is not open floor';
      for (const p of g.pockets) {
        for (const s of p.spawns) {
          if (!m.open(s.x, s.y)) return g.id + ': ' + s.monster + ' at ' + s.x + ',' + s.y + ' is not open floor';
        }
      }
    }
    return null;
  },
  'formation-rows': (M) => {
    const bad = M.audit.auditRoster(M.MONSTERS);
    if (bad.length) return 'roster audit: ' + bad.join('; ');
    for (const id of SEWER) {
      const m = M.MONSTERS[id];
      if (!m) return id + ' is not a monster row';
      if (m.formation !== true) return id + ' is not a formation row';
      if (!Number.isInteger(m.speed) || m.speed <= 0) return id + ' has no speed';
      if ((m.boss === true) !== (id === 'rat_king')) return id + ': only the Rat King is a boss';
      for (const d of m.drops) if (!M.ITEMS[d.id]) return id + ' drops unknown item ' + d.id;
    }
    /* every monster a pocket spawns has walk art that exists */
    /* a monster drawn with a sim unit (HUNT_WALK_ART) needs that unit in the PixelLab manifest; one ported
       straight into the world atlases (the cellar's Hive Wasp, the 10-18 grounds) needs its own 8-facing walk there */
    const units = JSON.parse(readFileSync(join(M.root, 'prototypes/hunt-sim-assets/manifest.json'), 'utf8')).units;
    const atlas = {};
    for (const set of M.sets.ATLAS_SETS) Object.assign(atlas, openManifest(JSON.parse(readFileSync(join(M.root, 'assets/world/atlas-' + set + '.json'), 'utf8'))).sprites);
    const walks = (id) => !!(atlas[id] && atlas[id].anims.walk && ['s', 'e', 'n', 'w', 'se', 'sw', 'ne', 'nw'].every((d) => (atlas[id].anims.walk.dirs[d] || []).length));
    /* the OPEN grounds: a staged one has no art yet by definition (forest-cave.mjs staged-until-art holds it hidden) */
    for (const g of Object.values(M.grounds.OPEN_GROUNDS)) {
      for (const p of g.pockets) for (const s of p.spawns) {
        const key = M.art.HUNT_WALK_ART[s.monster];
        /* a body that wears another's sprite (HUNT_ART_ALIAS, the scene's spriteOf) walks in that one's art */
        const worn = Object.prototype.hasOwnProperty.call(M.art.HUNT_ART_ALIAS, s.monster) ? M.art.HUNT_ART_ALIAS[s.monster] : s.monster;
        if (key ? !units[key] : !walks(worn)) return g.id + ': ' + s.monster + ' has no walk art (PixelLab manifest or a loaded atlas)';
      }
    }
    return M.MONSTERS.rat_king.drops.some((d) => d.id === 'crown_shard') ? null : 'the Rat King does not drop the Crown Shard';
  },
  /* THE KING'S HALL IS WALKED BY ANYONE (Tyler 2026-11-08: one difficulty for every group; 2026-12-12: one kind of hunt, the company's four): his pocket
     carries no party mark (forParty, retired: no warning, no party ground) and stands on the route every hero walks; he spawns at his row's HP for any
     party (conditions.mjs one-pack). */
  'one-king': (M) => {
    const sewer = M.grounds.HUNT_GROUNDS.millrace_sewer;
    const hall = sewer.pockets.findIndex((p) => p.spawns.some((s) => s.monster === 'rat_king'));
    if (hall < 0 || 'forParty' in sewer.pockets[hall]) return 'the Rat King\'s hall is still marked for a party';
    return sewer.route.includes(hall) ? null : 'the Rat King\'s hall is off the route';
  },
  'sewer-full-party-loop': (M) => {
    /* The mechanics claim (route order, the boss dies, nobody dies) at Level 30. Measured 2026-10-19 on the
       designer's CORE_NUMBERS (monster damage x12, ability heals and shields still FLAT, its line 99): L30 / L40
       clear with no death; L12-L25 lose a hero (L12 at the Cistern Spider, L16-L25 to the Rat King), so the
       band's top half needs the abilities pass before a band-level claim can stand here (handed to the designer). */
    const r = playSewer(M, PARTY, 600, 1, 'millrace_sewer', 30);
    const order = r.pulls.map((p) => p.pocket).join(',');
    console.log('    full party: pulls ' + r.pulls.map((p) => p.pocket + '@' + Math.round(p.at / 1000) + 's' + (p.clearS != null ? '/' + p.clearS + 's' : '')).join(' ')
      + ' | loop ' + r.swings * 2 + 's | falls ' + r.falls + ' wipes ' + r.wipes
      + ' | g/h supply ' + r.supplyH + ' coin ' + r.coinH + ' common ' + r.commonH + ' rare ' + r.rareH + ' | kings/h ' + r.kingsH);
    if (!order.startsWith('0,1,2,3,4,5')) return 'the pulls went ' + order + ', not the route 0..5';
    if (!r.kingDead) return 'the Rat King never died';
    if (r.wipes) return r.wipes + ' wipe(s) in a full-party loop';
    return null;
  },
  'cellar-first-kill': (M) => {
    /* The first hunt on the real core: four fresh Level 1 heroes (Tyler 2026-12-26: they start together), each with a weak swing (60% to hit,
       max 2), kill a rat of the first room inside two minutes and nobody dies. */
    const weak = (role) => ({ role, maxHit: 2, acc: 600, element: '', bar: [] });
    const r = playSewer(M, ['tank', 'healer', 'ranger', 'melee_dps'].map(weak), 60, 1, 'mill_cellar', 1);
    console.log('    first hunt: pulls ' + r.pulls.map((p) => p.pocket + '@' + Math.round(p.at / 1000) + 's').join(' ') + ' | kills ' + JSON.stringify(r.kills) + ' | falls ' + r.falls);
    if (!(r.kills.cellar_rat >= 1)) return 'a fresh party killed no rat in the cellar in two minutes';
    return r.falls ? 'a fresh hero died in the cellar' : null;
  },
  /* A CARD THAT ASKS NEVER WALLS (first-hour play 2026-10-31): a hero who only watches gets Cash in at the Thicket's floor,
     the skipped lessons come back in the Thicket (Tyler: the bar is taught during combat), and each has its Got it. A bow
     with nothing loaded says so before the wait for a first kill that would never come. */
  /* THE CARDS TODAY'S PHONE SCREENS BORROW, AND THE EIGHT THAT STAY: each at its own moment, and not before it. The first day itself is the
     quests' (tests/quests.mjs, tests/first-steps-world.mjs). */
  'kept-cards-at-their-moment': async (M) => {
    const imp = (p) => import(pathToFileURL(join(M.root, p)).href + V);
    const K = tutKit(M), SEWER_L = M.HUNTS.millrace_sewer.band[0], THICKET_L = M.HUNTS.meadowbrook_thicket.band[0];
    const id = (f) => (M.tut.currentCard(f) || {}).id || null;
    const home = (L, more) => tutAt(M, K, L, { visited: new Set(['mill_cellar', 'millrace_sewer']), ...(more || {}) });
    const alone = (cid, f) => ({ ...f, hid: new Set(M.tut.HUNT_TUTORIAL.map((r) => r.id).filter((x) => x !== cid)) });
    const only = (cid, f) => id(alone(cid, f)) === cid;
    /* a new hero is sent to the Cellar, and the fight there is never talked over, at any Level */
    if (id(tutAt(M, K, 1)) !== 'to_the_cellar') return 'a new hero starts on ' + id(tutAt(M, K, 1));
    for (const L of [1, 2, SEWER_L, THICKET_L + 1]) {
      const f = tutAt(M, K, L, { huntId: 'mill_cellar', visited: new Set(['mill_cellar']), talents: { left: 1 }, staminaMs: 60000 });
      if (id(f)) return 'in the Mill Cellar at Level ' + L + ' the card ' + id(f) + ' stands over the fight';
    }
    /* back down: under the Sewer's floor, never at it */
    const cellar = (L, more) => tutAt(M, K, L, { visited: new Set(['mill_cellar']), ...(more || {}) });
    if (!only('back_down', cellar(SEWER_L - 1))) return 'home from the Cellar at Level ' + (SEWER_L - 1) + ' the hero is not sent back down';
    if (only('back_down', cellar(SEWER_L))) return 'at the Sewer\'s own Level the hero is still sent back to the Cellar';
    if (only('back_down', cellar(SEWER_L - 1, { partyTop: 40 }))) return 'a party with a Level 40 hero is sent to a Cellar it cannot enter';
    if (M.tut.HUNT_TUTORIAL.find((c) => c.id === 'back_down').start !== 'mill_cellar') return 'Back Down does not start the Cellar';
    /* the recruits: ready, in town, and only for a hero who has hunted */
    const rec = { ready: true, count: 3, level: 5 };
    if (id(home(5, { recruits: rec, roster: [{ slot: 0 }] })) !== 'recruit_town') return 'three recruits wait and the card is ' + id(home(5, { recruits: rec, roster: [{ slot: 0 }] }));
    if (only('recruit_town', home(5, { recruits: { ...rec, ready: false }, roster: [{ slot: 0 }] }))) return 'recruits not ready are offered';
    if (only('recruit_town', home(5, { recruits: rec, roster: [{ slot: 0 }, { slot: 1 }] }))) return 'an account with two heroes is offered the recruits again';
    /* a party in town goes below first, at its Level and not under it; past it, it is not sent back */
    const four = (L, more) => cellar(L, { inParty: true, ...(more || {}) });
    if (id(four(SEWER_L)) !== 'go_below') return 'a party in town at Level ' + SEWER_L + ' is on ' + id(four(SEWER_L));
    if (only('go_below', four(SEWER_L - 1))) return 'a party under the Sewer\'s Level is sent into it';
    if (only('go_below', home(SEWER_L, { inParty: true }))) return 'a party home from the Sewer is sent there as if it were new';
    /* the second trip's food and the third's task: a party, home from the Sewer, one lesson a trip */
    const party = (L, more) => home(L, { inParty: true, carried: { ...M.kit.START_INVENTORY, raw_rat_meat: 6 }, ...(more || {}) });
    if (!only('cook_first', party(SEWER_L))) return 'rat meat in the bag and no word on cooking it';
    if (only('cook_first', party(SEWER_L, { carried: { ...M.kit.START_INVENTORY } }))) return 'cooking is asked with nothing to cook';
    if (only('cook_first', party(SEWER_L, { tradeXp: { farming: 0, cooking: 9 } }))) return 'a party that has cooked is asked to cook';
    if (!only('sewer_task', party(SEWER_L))) return 'the Rat King task is never offered';
    if (only('sewer_task', party(SEWER_L, { tally: tallyFact([['sewer_rat_king', 0]], []) }))) return 'the Rat King task is held and still asked for';
    if (only('sewer_task', party(SEWER_L, { lesson: 'food' }))) return 'two lessons on one trip to town';
    if (only('sewer_task', { ...party(SEWER_L), inParty: false })) return 'a lone hero is sent for the party\'s task';
    /* Talent Points: from Level 2, only while a point is left, never without the server's section */
    const tp = (left, L = 3, more) => home(L, { talents: { left }, ...(more || {}) });
    if (!only('talent_point', tp(1)) || only('talent_point', tp(0)) || only('talent_point', tp(1, 1)) || only('talent_point', home(3))) return 'Talent Points come at the wrong moment: ' + [only('talent_point', tp(1)), only('talent_point', tp(0)), only('talent_point', tp(1, 1)), only('talent_point', home(3))].join();
    const tc = M.tut.HUNT_TUTORIAL.find((c) => c.id === 'talent_point');
    if (M.tut.coachWindow(tc) !== 'character' || M.tut.coachTab(tc) !== 'talents') return 'Talent Points point at ' + M.tut.coachWindow(tc) + '/' + M.tut.coachTab(tc);
    /* the farm: each EMPTY plot, with a seed in the bag, in town; one harvest and it is known */
    const farm = (land, more) => home(5, { land, landPlanted: true, tradeXp: { farming: 28, cooking: 0 }, ...(more || {}) });
    const T1 = { ready: {}, empty: 1 };
    if (!only('plant_land', farm(T1))) return 'one plot planted, one bare, seeds held: no word on the bare one';
    if (only('plant_land', farm({ ready: {}, empty: 0 }))) return 'every plot planted and the farm card is still up';
    if (only('plant_land', farm(T1, { bag: { ...M.kit.START_INVENTORY, turnip_seed: 0 } }))) return 'no seed left and the farm card is still up';
    if (only('plant_land', farm(T1, { tradeXp: { farming: M.gathering.CROPS.turnip.xp, cooking: 0 } }))) return 'a farm harvested once is taught again';
    if (only('plant_land', farm(null, { landPlanted: null }))) return 'with no field from the server, a hero with Farming XP is asked to plant';
    if (only('plant_land', farm(T1, { huntId: 'millrace_sewer' }))) return 'the farm is asked for in a hunt';
    if (only('plant_land', farm(T1, { visited: new Set(['mill_cellar']) }))) return 'a party ready for the Sewer is taught the farm before it';
    if (M.tut.coachIcon(M.tut.HUNT_TUTORIAL.find((c) => c.id === 'plant_land'), () => false) !== 'farm') return 'the farm card does not ring the Farm\'s icon';
    /* the Burning Tower: Level 10, offered by the server, never climbed */
    const L10 = M.tut.TOWER_LEVEL;
    if (L10 !== 10) return 'the Burning Tower card opens at Level ' + L10;
    if (!only('burning_tower', home(10, { towerBest: 0 })) || only('burning_tower', home(9, { towerBest: 0 })) || only('burning_tower', home(10, { towerBest: null })) || only('burning_tower', home(10, { towerBest: 23 }))) return 'the Burning Tower card comes at the wrong moment';
    if (only('burning_tower', home(10, { towerBest: 0, read: new Set(['burning_tower']) }))) return 'Got It does not pass the Burning Tower card';
    /* a Blessing only where a hero can die: Depth Limit 26, never 25; under the free Level it costs nothing */
    const lim = (limit, more) => home(SEWER_L, { danger: { limit, held: {}, playing: null }, ...(more || {}) });
    if (!only('bless', lim(26)) || only('bless', lim(25))) return 'the Blessing card: at Depth Limit 26 ' + only('bless', lim(26)) + ', at 25 ' + only('bless', lim(25));
    if (!only('bless', lim(25, { death: { xp: 5, saved: null } }))) return 'a hero who has died is never told of Blessings';
    if (only('bless', lim(26, { blessings: { ...home(SEWER_L).blessings, held: 1 } }))) return 'a Blessed hero is asked to bless';
    const bc = M.tut.cardFor(M.tut.HUNT_TUTORIAL.find((c) => c.id === 'bless'), lim(26));
    if (bc.title !== 'Bless Before Going Deeper' || bc.text !== 'Open the Shop, go to Services and press Bless. A Blessing reduces the XP lost on death.') return 'the Blessing card reads ' + JSON.stringify([bc.title, bc.text]);
    /* in a hunt: stamina nearly out, food that will run out within the hour, a bow with nothing loaded */
    const out = (more) => home(5, { huntId: 'millrace_sewer', ...(more || {}) });
    if (!only('stamina_low', out({ staminaMs: 59 * 60000 })) || only('stamina_low', out({ staminaMs: 61 * 60000 })) || only('stamina_low', out()) || only('stamina_low', home(5, { staminaMs: 60000 }))) return 'Low Stamina comes at the wrong moment';
    const ate = (n, left, min) => out({ supplies: [{ item: 'cooked_shrimp', source: 'own', count: n }], carried: { ...M.kit.START_INVENTORY, cooked_shrimp: left }, huntMs: min * 60000 });
    if (!only('first_eat', ate(6, 5, 60)) || only('first_eat', ate(6, 7, 60)) || only('first_eat', ate(5, 1, 60))) return 'Low Food: with 5, 7 and too few meals it reads ' + [ate(6, 5, 60), ate(6, 7, 60), ate(5, 1, 60)].map((f) => only('first_eat', f)).join();
    if (only('first_eat', { ...ate(6, 5, 60), slots: [] })) return 'Low Food is said of a bar with no food on it';
    const B = tutKit(M, null, 'practice_bow', null), bow = (more) => tutAt(M, B, 1, { ammo: null, ...(more || {}) });
    const load = M.tut.cardFor(M.tut.currentCard(bow()), bow());
    if (load.id !== 'to_the_cellar' && load.id !== 'load_shot') return 'a bow with nothing loaded is on ' + load.id;
    const lt = M.tut.cardFor(M.tut.HUNT_TUTORIAL.find((c) => c.id === 'load_shot'), bow());
    if (!only('load_shot', bow()) || !lt.text.includes('press Bronze Arrows, then Add to Action Bar.') || !lt.hooks.some((h) => h.includes('data-item="bronze_arrows"'))) return 'a bow with nothing loaded in town reads ' + JSON.stringify(lt);
    if (!only('load_shot_hunt', bow({ huntId: 'millrace_sewer' }))) return 'a bow with nothing loaded in a hunt is told nothing';
    for (const [why, f] of [['loaded', bow({ ammo: 'bronze_arrows' })], ['with no worn set sent', bow({ ammo: undefined })], ['with arrows on the bar', bow({ slots: [...B.slots, { type: 'attack_with_item', id: 'bronze_arrows', conditions: [], enabled: true, usable: true, count: 50 }] })], ['a sword', tutAt(M, K, 1, { ammo: null })]]) {
      if (only('load_shot', f)) return why + ', the hero is told it has nothing to shoot';
    }
    /* the bag at 80 of 100 stacks, once the top bar shows Storage */
    const P = await imp('src/session/path-sections.js');
    const shown = (level) => (w) => P.windowShownFor(w, { level, events: new Set(['start', 'first_leave']) });
    if (!only('storage', home(5, { stacks: 80 })) || only('storage', home(5, { stacks: 79 }))) return 'Inventory Nearly Full: at 80 of 100 ' + only('storage', home(5, { stacks: 80 })) + ', at 79 ' + only('storage', home(5, { stacks: 79 }));
    /* with nowhere to record a Got It, a card that ends on one is passed by, never a wall */
    if (only('storage', home(5, { stacks: 90, read: null })) || only('stamina_low', out({ staminaMs: 60000, read: null }))) return 'with no record of Got It a card that ends on one is shown for good';
    if (P.windowShownFor('storage', { level: 4, events: new Set(['start']) }) !== false) return 'CONTROL: the Path shows Storage at Level 4';
    for (const r of M.tut.HUNT_TUTORIAL) {
      const w = M.tut.coachWindow(r);
      if (w && M.tut.currentCard({ ...alone(r.id, home(5, { stacks: 90 })), shown: (x) => x !== w })) return r.id + ' points at ' + w + ', which the top bar hides';
    }
    if (typeof shown(5)('hunts') !== 'boolean') return 'CONTROL: the Path answers nothing for Hunts';
    /* the Thicket: at its Level and not before; a hero past it, or home from further on, is never sent back */
    const TOWER = (await imp('src/data/tower.js')).TOWER_RULES.hunt;
    const thick = (L, more) => cellar(L, { ...(more || {}) });
    if (!only('into_the_thicket', thick(THICKET_L)) || only('into_the_thicket', thick(THICKET_L - 1))) return 'Into the Thicket at Level ' + THICKET_L + ' ' + only('into_the_thicket', thick(THICKET_L)) + ', a Level under ' + only('into_the_thicket', thick(THICKET_L - 1));
    if (only('into_the_thicket', thick(THICKET_L, { visited: new Set(['wickstead']) })) || only('into_the_thicket', thick(12))) return 'a hero past the Thicket is sent back to it';
    if (only('into_the_thicket', thick(THICKET_L, { huntId: TOWER }))) return 'a hero on a Burning Tower climb is sent to the Thicket';
    /* with no town section sent at all the way on still opens */
    if (!only('into_the_thicket', { ...thick(THICKET_L), tally: null, blessings: null, land: null, bag: null, carried: null, stacks: null, staminaMs: null })) return 'with no town sections the way to the Thicket is walled';
    return null;
  },
  /* THE NUMBERS THE OLD CARDS HELD, asked of the data the quests and windows read now */
  'first-day-numbers': async (M) => {
    const imp = (p) => import(pathToFileURL(join(M.root, p)).href + V);
    const T = M.tally.tallyTask, want = { cellar_giant_rats: 2, thicket_gray_whelps: 10, thicket_gray_wolves: 18, thicket_briarcoats: 12 };
    for (const [task, n] of Object.entries(want)) if (T(task).count !== n || !(T(task).gold > 0)) return 'Tamsin asks ' + T(task).count + ' for ' + task + ' and pays ' + T(task).gold + ' gp, want ' + n + ' and some gold';
    if (M.tut.validate().length) return 'the cards do not hold together: ' + M.tut.validate().join('; ');
    /* a Level 1 helmet in every weight, and each role's weight is one that role wears */
    const { WEIGHT_FOR_ROLE } = await imp('src/data/hunt-roles.js');
    const helmets = Object.entries(M.items.ITEMS).filter(([, it]) => it.slot === 'helmet' && it.reqLv <= 1);
    for (const role of ['tank', 'melee_dps', 'ranger', 'mage', 'healer']) {
      const w = WEIGHT_FOR_ROLE[role], piece = helmets.find(([, it]) => M.coreModel.ARMOUR_WEIGHT[it.armourClass] === w);
      if (!piece || !wornByRole(piece[0], role)) return 'a ' + role + ' is given ' + w + ' armor, which costs its style (' + (piece && piece[0]) + ')';
    }
    if (!Object.keys(M.kit.START_INVENTORY).some((x) => M.consumables.CONSUMABLES[x] && M.consumables.CONSUMABLES[x].kind === 'food' && M.kit.START_INVENTORY[x] > 0)) return 'the start kit carries no food';
    /* the Weighhouse opens at the Level and the bench its migrations set, and at neither one below */
    const W = M.path, gate = readFileSync(join(M.root, MARKET_SQL[0]), 'utf8');
    if (!gate.includes('min_skill_level int not null default ' + W.WEIGHHOUSE_BENCH)) return 'the Weighhouse opens at a bench of ' + W.WEIGHHOUSE_BENCH + ', and its migration does not';
    const dir = join(ROOT, 'supabase/migrations'), levels = new Set();
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.sql'))) {
      for (const m of readFileSync(join(dir, f), 'utf8').matchAll(/min_level int not null default (\d+)|alter column min_level set default (\d+)|^update public\.hr_market_config set (?:[a-z_]+ = [a-z0-9]+, )*min_level = (\d+)/gm)) levels.add(Number(m[1] || m[2] || m[3]));
    }
    if (!levels.has(W.WEIGHHOUSE_LEVEL)) return 'the Weighhouse opens at Level ' + W.WEIGHHOUSE_LEVEL + ', and no migration sets it (' + [...levels].join(', ') + ')';
    /* the bench is the best MAKING trade: gathering opens nothing */
    const { benchLevelOf } = await imp('src/session/trade-sections.js');
    const bench = (trades) => benchLevelOf({ read: (k) => (k === 'trade_jobs' && trades ? { trades: Object.fromEntries(Object.entries(trades).map(([t, level]) => [t, { xp: 1, level }])), job: null } : undefined) });
    if (bench({ smithing: 31, cooking: 4, mining: 60 }) !== 31 || bench({ mining: 60 }) !== null || bench(null) !== null) return 'the bench reads ' + JSON.stringify([bench({ smithing: 31, mining: 60 }), bench({ mining: 60 }), bench(null)]);
    const cm = M.hunts.HUNT_INDEX.mill_cellar && (await imp('src/data/hunt-grounds.js')).HUNT_GROUNDS;
    if (!cm || !Object.values(cm).some((g) => g.hunt === 'mill_cellar' && Number.isInteger(g.endsAtLevel) && g.endsAtLevel >= M.HUNTS.millrace_sewer.band[0])) return 'the Mill Cellar ends before the Sewer opens';
    return null;
  },
  /* every fact a card or the What Next line reads is one the shell or the server's reader states: an unknown one reads as nothing, for good */
  'every-fact-is-stated': (M) => {
    const code = readFileSync(join(M.root, 'src/data/hunt-tutorial.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const said = ['src/session/tutorial-sections.js', 'src/shell/launcher-coach.js'].map((p) => readFileSync(join(M.root, p), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')).join('\n');
    const asked = new Set([...code.matchAll(/\b(?:f|facts)\.([a-zA-Z]+)\b/g)].map((m) => m[1]));
    const missing = [...asked].filter((k) => !new RegExp('[{,(\\s]' + k + '\\s*[:,]').test(said));
    if (missing.length) return 'the cards read facts nobody states: ' + missing.join(', ');
    return asked.size >= 20 ? null : 'only ' + asked.size + ' facts were read';
  },
  /* THE COACH STAYS UP WITH CHAT OPEN (designer 2026-11-10: with Chat open the screen said nothing at minute 9). Chat is the one window that does not
     take the card's place, in town under the icon row and in a hunt under the hunt bar; any other open window still does. */
  'coach-beside-chat': async (M) => {
    const imp = (p) => import(pathToFileURL(join(M.root, p)).href + V);
    const { pointerFor, coachCovered } = await imp('src/shell/launcher-coach.js');
    const { SHELL_WINDOWS } = await imp('src/data/shell-windows.js');
    const env = { state: { level_xp: M.xp.charXpForLevel(3) }, level: { xp: M.xp.charXpForLevel(3), level: 3, into: 0, need: 1 }, talents: { live: true, level: 3, auto: false, hand: 'shield', points: { road: 1, hearth: 0, both: 0 }, weapons: {} }, hunt_settings: { preset: 1, slots: [] }, hunt: { session_id: 's1', hunt_id: 'millrace_sewer', ended: false, session: {}, hero: {}, pose: { units: [] } } };
    const cs = { read: (k) => env[k], record: { residue: {} }, setResidue: () => true };
    const ctx = (open) => ({ character: cs, glyphs: {}, hud: { isShown: () => false }, wm: { isOpen: (id) => open.includes(id), openIds: () => open, rows: () => SHELL_WINDOWS.slice(), row: (w) => SHELL_WINDOWS.find((r) => r.id === w) } });
    const card = (open, hunting) => (/data-tutorial="([a-z0-9_]+)"/.exec(pointerFor(ctx(open), hunting)) || [])[1] || null;
    const alone = card([], true);
    if (!alone) return 'no card to test with';
    for (const hunting of [true, false]) {
      if (card(['chat'], hunting) !== card([], hunting)) return 'with Chat open ' + (hunting ? 'in a hunt' : 'in town') + ' the coach shows ' + card(['chat'], hunting) + ', not ' + card([], hunting);
      if (card(['inventory'], hunting) !== null) return 'the card is drawn over an open bag';
      if (card(['chat', 'inventory'], hunting) !== null) return 'the card is drawn over an open bag beside Chat';
    }
    const beside = SHELL_WINDOWS.filter((r) => r.besideCoach).map((r) => r.id);
    if (beside.join() !== 'chat') return 'the windows the card stays up beside are ' + beside.join(', ') + ', the ruling names Chat alone';
    if (coachCovered({ openIds: () => [], rows: () => SHELL_WINDOWS.slice() }) !== false) return 'with no window open the card is covered';
    return null;
  },
  /* THE STARTING BARS (designer 2026-11-05): a style's default bar is what a hero sees until its first Save, and nothing on it is struck. It carries the
     food the start kit holds, and a player's own "Carried runes only", with none, is what the server strikes. Then the same through the real envelope. */
  'starting-bars': async (M) => {
    const sets = { tank: [M.kit.START_EQUIPMENT.weapon, M.kit.START_EQUIPMENT.shield], sword: ['practice_sword'], hammer: ['practice_club'], axes: ['practice_hatchets'],
      bow: ['practice_bow'], crossbow: ['practice_crossbow'], mage: ['practice_wand', 'practice_spellbook'], healer: ['practice_staff'] };
    for (const [set, [weapon, shield]] of Object.entries(sets)) {
      const K = tutKit(M, null, weapon, shield), struck = K.slots.filter((s) => s.usable === false);
      if (struck.length) return set + ': the default bar holds a struck slot: ' + struck.map((s) => s.id).join();
      if (!K.slots.some((s) => s.type === 'consume' && M.kit.START_INVENTORY[s.id] > 0)) return set + ': the food in the start kit is not on the bar';
      if (!K.slots.some((s) => s.type === 'consume' && M.basics.BASIC_INDEX[s.id])) return set + ': no Shop food stands behind it';
    }
    const T = carriedOnly(tutKit(M, null, 'practice_hatchets'), ['rend']);
    if (T.slots.filter((s) => s.usable === false).map((s) => s.id).join() !== 'rend') return 'Rend on Carried runes only, with none, is not the struck slot';
    const { tutorialFactsOf } = await import(pathToFileURL(join(M.root, 'src/session/tutorial-sections.js')).href + V);
    const env = { state: { level_xp: M.xp.charXpForLevel(5) }, level: srvLevel(M, M.xp.charXpForLevel(5)),
      hunt_settings: { preset: 0, role: T.role, discipline: T.discipline, stance: 'balanced', store: T.storeRows, bar: [],
        slots: T.slots.map((s) => ({ action: { type: s.type, id: s.id }, conditions: s.conditions, join: 'and', usable: s.usable, count: s.count })) } };
    const f = tutorialFactsOf({ read: (k) => env[k], slot: 0 }, { read: ['talent_point'], roster: [{ slot: 0, name: 'x' }] });
    if (!f || f.slots.length !== T.slots.length || f.slots.findIndex((s) => s.usable === false) !== T.slots.findIndex((s) => s.usable === false)) return 'through the envelope the struck slot is lost: ' + JSON.stringify(f && f.slots.map((s) => s.usable));
    if (!(f.read instanceof Set) || !f.read.has('talent_point')) return 'through the envelope what was read is lost';
    return null;
  },
  'coach-and-work-truth': async (M) => {
    /* THE PLAYTHROUGH AUDIT'S LANE L1 (2026-11-29): no ring without its words, no dead Buy. */
    const imp = (p) => import(pathToFileURL(join(M.root, p)).href + V);
    const { ringCoach } = await imp('src/shell/launcher-coach.js');
    const { renderLaunchers } = await imp('src/shell/launcher.js');
    const { SHELL_WINDOWS } = await imp('src/data/shell-windows.js');
    const { patchWorkBlocksPane } = await imp('src/shell/windows/time-rule-pane.js');
    const card = (id) => M.tut.HUNT_TUTORIAL.find((c) => c.id === id);
    const el = () => ({ a: {}, parentElement: null, getClientRects: () => [1], closest: () => null, hasAttribute(n) { return n in this.a; },
      getAttribute(n) { return n in this.a ? this.a[n] : null; }, setAttribute(n, v) { this.a[n] = String(v); }, removeAttribute(n) { delete this.a[n]; },
      classList: { on: new Set(), contains(c) { return this.on.has(c); }, toggle(c, v) { if (v) this.on.add(c); else this.on.delete(c); } }, textContent: '' });
    /* R-04: Leave hunt under an open Tally window that hides the card is never rung; with the card on screen it is */
    const leave = el();
    const root = (card) => ({ querySelector: (q) => (q.includes('data-hs-act="leave"') ? leave : q.startsWith('.hs-pointer') ? card : null), querySelectorAll: () => (leave.a['data-coach-ring'] !== undefined ? [leave] : []) });
    const env = { state: { level_xp: 0 }, level: srvLevel(M, 0), hunt_settings: { preset: 1, slots: [] } };
    const ctx = { character: { read: (k) => env[k] }, wm: { isOpen: () => false, openIds: () => ['tally'], rows: () => [] } };
    if (ringCoach(ctx, card('load_shot_hunt'), [root(null)]) || leave.hasAttribute('data-coach-ring')) return 'R-04: Leave hunt is rung while no card says why';
    if (ringCoach(ctx, card('load_shot_hunt'), [root({})]) !== leave) return 'R-04: with its card on screen Leave hunt is not rung';
    const rows = SHELL_WINDOWS.filter((r) => r.launcher !== false);
    const row = (open) => renderLaunchers({ character: { read: (k) => env[k] }, glyphs: {}, hud: { isShown: () => false },
      wm: { isOpen: (id) => open.includes(id), openIds: () => open, rows: () => rows, row: (id) => rows.find((r) => r.id === id) } });
    /* the first card is the welcome, with its own press (Tyler 2026-12-25): no icon is rung before the tutorial's own button starts it */
    if (/data-coach-ring/.test(row([])) || !/data-hs-act="coach-start"/.test(row([]))) return 'R-04: a fresh hero\'s first card has no press of its own, or an icon is rung beside it';
    if (/data-coach-ring/.test(row(['tally']))) return 'R-04: with a window over the coach, an icon is rung with no card';
    /* R-10: a block the server will not sell today hides Buy and says why in words that match "10 h of 10 h" */
    const els = new Map();
    const pane = { ...el(), querySelector: (q) => { if (!els.has(q)) els.set(q, el()); return els.get(q); }, querySelectorAll: () => [] };
    const cs = { read: (k) => (k === 'time_blocks' ? { work: { available: false, why: 'day_ending', block_ms: 7200000, bought: 0, per_day: 4, left_ms: 36000000, cap_ms: 36000000 } } : null) };
    patchWorkBlocksPane({ querySelector: (q) => (q === '.hw-work-blocks' ? pane : null) }, { character: cs }, { pending: false });
    const ask = els.get('[data-hs-act="wblock-ask"]'), said = els.get('.hw-wblock-quote');
    if (!ask || !ask.hasAttribute('hidden')) return 'R-10: a work block the server will not sell shows a dead Buy';
    if (!said || /Not enough of today/.test(said.textContent) || !/2h/.test(said.textContent)) return 'R-10: the day_ending line reads ' + JSON.stringify(said && said.textContent);
    return null;
  },
  'tutorial-no-wall': (M) => {
    /* NEVER A WALL: without the shell's Got it recorder, every card that finishes on a read is passed by; with the shell's
       facts absent (no roster, no sellable, no upgrades) the chain still runs to its end; every stated card names only real
       slots and says no placeholder. */
    const T = tutKit(M, 'tank');
    const steps = walkChain(M, T, { read: undefined });
    const ids = steps.map((s) => s.id);
    if (ids[ids.length - 1] !== null) return 'without the shell\'s facts the chain stops at ' + ids[ids.length - 2];
    /* (a card that ASKS for a press still asks: Got it is only its way past where a read can be recorded, first-hour play 2026-10-31) */
    const reads = M.tut.HUNT_TUTORIAL.filter((r) => JSON.stringify(r.done).includes('"read"') && !r.done.asks).map((r) => r.id);
    if (ids.some((id) => reads.includes(id))) return 'without a recorder the coach shows ' + ids.filter((id) => reads.includes(id)).join(', ');
    for (const s of walkChain(M, T).concat(steps)) {
      if (!s.card) continue;
      if (/\{|undefined|NaN|null|\s\s/.test(s.card.text)) return s.id + ' says: ' + s.card.text;
      /* every slot a card names holds what it speaks of; "A spell costs runes" names the EMPTY slot to put its spell in */
      for (const [, n] of s.card.text.matchAll(/[Ss]lots? (\d+)/g)) {
        const held = !!(s.facts.slots && s.facts.slots[Number(n) - 1]);
        if (s.id === 'first_spell' || s.id === 'add_skill' ? held : !held) return s.id + ' names slot ' + n + (held ? ', which is taken' : ', which is empty');
      }
    }
    return null;
  },
  'tutorial-launcher-card': async (M) => {
    /* The launcher draws the card the SERVER's envelope puts the character on, not always the first one. */
    const imp = (p) => import(pathToFileURL(join(M.root, p)).href + V);
    const { renderLaunchers } = await imp('src/shell/launcher.js');
    const env = (levelXp, hunt, slots) => ({ state: { level_xp: levelXp }, level: srvLevel(M, levelXp),
      ...(hunt ? { hunt: { session_id: 's1', hunt_id: hunt, ended: false, session: {}, hero: {}, pose: { units: [] } } } : {}),
      hunt_settings: { preset: 1, slots: slots || [] } });
    /* `opts.open`: window ids open; `opts.bar`: the hunt top bar is on screen (it draws the card itself). */
    const cardOf = (e, opts = {}) => {
      const ctx = { character: { read: (k) => e[k] }, glyphs: {}, hud: { isShown: (id) => id === 'hunt-topbar' && !!opts.bar },
        wm: { isOpen: (id) => (opts.open || []).includes(id), openIds: () => opts.open || [], rows: () => [], row: () => null } };
      const m = /data-tutorial="([a-z_]+)"/.exec(renderLaunchers(ctx));
      return m ? m[1] : null;
    };
    /* Gate v0.2.23 P1: no card over an open window (any window), none in the launcher row during a hunt. */
    if (cardOf(env(0), { open: ['inventory'] })) return 'the launcher draws the card over an open window';
    /* (the Thicket, no armor worn: the one next step that stands in a hunt; the Cellar says nothing at all) */
    const bare = { ...env(M.xp.charXpForLevel(M.HUNTS.meadowbrook_thicket.band[0] + 1), 'meadowbrook_thicket'), skills: { defense: { xp: 0, level: 1 } } };
    if (!cardOf(bare)) return 'CONTROL: a hero with no armor in the Thicket has no card for the hunt bar to draw';
    if (cardOf(bare, { bar: true })) return 'the launcher draws the card in a hunt, over the hunt bar';
    const floor = M.xp.charXpForLevel(M.HUNTS.millrace_sewer.band[0]);
    const got = [cardOf(env(0)), cardOf(env(0, 'mill_cellar')), cardOf(env(floor, 'mill_cellar')), cardOf(env(M.xp.charXpForLevel(M.HUNTS.meadowbrook_thicket.band[0])))].join(',');
    /* (out of the cellar with no town section, no bar and no shell facts sent: every town card it cannot see is passed) */
    const want = 'to_the_cellar,,,into_the_thicket';
    if (got !== want) return 'the launcher showed ' + got + ', wanted ' + want;
    /* AFTER THE GUIDE (owner 2026-12-23: a next step is a press): in town the pointer sends the hero to the ground the Hunts window recommends,
       and in a hunt with nothing to press it is not drawn. A hero past the solo chain's last ground (the Thicket's top) is past every solo card. */
    const L = M.HUNTS.meadowbrook_thicket.band[1] + 1;
    /* the player has set the bar (a conditioned slot, shown and stored), so the guide is done */
    const eat = { action: { type: 'consume', id: 'cooked_shrimp' }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 60 }], join: 'and' };
    const sewerEnv = { ...env(M.xp.charXpForLevel(L), 'millrace_sewer'), hunt_settings: { preset: 1, slots: [eat], bar: [eat], role: 'tank' },
      skills: { melee: { xp: 0, level: 11 } },
      /* what the server says each ground pays this hero (12-targets 22.5): Wickstead most */
      gold_estimate: { level: L, grounds: { millrace_sewer: { open: 0, pay: 500, xp: 1, gold: 1 }, wickstead: { open: 0, pay: 700, xp: 1, gold: 1 } } } };
    const drawn = (e) => renderLaunchers({ character: { read: (k) => e[k] }, glyphs: {}, hud: { isShown: () => false }, wm: { isOpen: () => false, openIds: () => [], rows: () => [], row: () => null } });
    const inTown = { ...sewerEnv, hunt: { ...sewerEnv.hunt, ended: true } }, html = drawn(inTown);
    const goal = (/data-tutorial="([a-z0-9_]+)"/.exec(html) || [])[1] || '';
    if (goal !== 'goal_hunt_wickstead' || !html.includes('Open Hunts and start Wickstead')) return 'after the guide (Level ' + L + ', in town) the pointer shows ' + (goal || 'nothing') + ': ' + html;
    if (/data-tutorial=/.test(drawn(sewerEnv))) return 'in the Sewer with nothing to press the pointer still stands: ' + drawn(sewerEnv);
    /* PAST THE THICKET, NO CHAIN CARD (lane/c-hollow-proofs 2026-11-20: in a hunt with no town section every town lesson is passed anyway, so the
       mutant that drops the solo cap escaped once its plant could load): each chain card the walk meets, asked of its own facts at Level L, is passed by */
    for (const s of walkChain(M, tutKit(M, 'tank'))) {
      const c = s.id && M.tut.HUNT_TUTORIAL.find((r) => r.id === s.id);
      if (!c || c.party || c.reactive) continue;
      const past = M.tut.currentCard({ ...s.facts, charLevel: L, levelXp: M.xp.charXpForLevel(L), skillLevel: L });
      if (past && past.id === c.id) return 'the chain card ' + c.id + ' is asked of a hero at Level ' + L + ', past the Thicket';
    }
    /* nothing a later Level brings is a step: no gear, no ground ahead, no skill unlock, no party to look for */
    if (/Next gear|Better gear|Next at |Level \d+|Find a party/.test(html)) return 'the pointer names what no press reaches yet: ' + html;
    /* Defense at 0 XP (no armour worn: the fresh-hero play, 117 kills) points at the Shop's gloves and belts (designer
       2026-10-22, the outfitter); once Defense has XP the line is gone. */
    const withDef = (xp) => renderLaunchers({ character: { read: (k) => ({ ...sewerEnv, skills: { ...sewerEnv.skills, defense: { xp, level: 1 } } })[k] }, glyphs: {},
      hud: { isShown: () => false }, wm: { isOpen: () => false, openIds: () => [], rows: () => [], row: () => null } });
    if (!withDef(0).includes('Buy gloves or a belt in the Shop')) return 'Defense at 0 XP: the what-next line does not point at the Shop\'s armour: ' + withDef(0);
    if (withDef(40).includes('Buy gloves or a belt in the Shop')) return 'Defense training: the what-next line still asks for armour';
    /* A TRAINING SESSION RUNNING (lane/a-training-leftovers: a Melee session at the yard read "Your Defense isn't training"): never the armour line, nor any hunt. */
    const withTrain = (skill) => renderLaunchers({ character: { read: (k) => ({ ...inTown, skills: { ...sewerEnv.skills, defense: { xp: 0, level: 1 } },
      training: { skills: ['melee', 'ranged', 'magic', 'defense'], max_hours: 12, quotes: [{ skill, level: 20, fee_h: 170, xp_h: 30000, hours_to_next: 2 }],
        run: { skill, where: 'yard', since: '2026-11-15T20:00:00.000Z', fee_h: 170, paid: 170 }, last_stop: null } })[k] }, glyphs: {},
      hud: { isShown: () => false }, wm: { isOpen: () => false, openIds: () => [], rows: () => [], row: () => null } });
    for (const skill of ['melee', 'defense']) if (/data-tutorial=/.test(withTrain(skill))) return 'a hero in training is sent somewhere: ' + withTrain(skill);
    /* THE LAND IS THE ACCOUNT'S (2026-12-14-shared-farm). v0.2.35 gate: Fingerguns, 0 Farming XP, was told "Nothing
       grows on your farm yet" over 5 READY turnips the other heroes planted. The line reads the server's `farm_land`
       field, never this hero's Farming XP: empty land asks for a seed (any hero), ready plots ask for the harvest
       (any hero may take it), a field that is only growing says nothing, and no field yet says nothing (fail safe). */
    const plot = (i, crop, ready) => ({ i, crop, ready, ready_in_s: ready ? 0 : 3600, waterable: false, regrows_left: null, by: 1, by_name: 'Andy', extra: false });
    const field = (plots) => ({ cap: 5, plot_level: 1, deeds: 0, upgrade: null, plots });
    const withLand = (xp, land) => {
      const e = { ...sewerEnv, skills: { ...sewerEnv.skills, farming: { xp, level: 1 } }, ...(land ? { farm_land: land } : {}) };
      return renderLaunchers({ character: { read: (k) => e[k] }, glyphs: {}, hud: { isShown: () => false }, wm: { isOpen: () => false, openIds: () => [], rows: () => [], row: () => null } });
    };
    const fiveReady = field([0, 1, 2, 3, 4].map((i) => plot(i, 'turnip', true)));
    const seen = withLand(0, fiveReady);
    if (/Nothing is growing/.test(seen)) return 'a 0-Farming-XP hero on land holding 5 ready turnips is told nothing grows: ' + seen;
    if (!seen.includes('Harvest 5 Turnip plots on the Farm (J)')) return 'ready turnips on the shared land: no harvest line: ' + seen;
    if (!withLand(28, field([])).includes('Plant a seed on the Farm (J)')) return 'empty land, a hero who has farmed: no plant line: ' + withLand(28, field([]));
    if (!withLand(0, field([])).includes('Plant a seed on the Farm (J)')) return 'empty land, a hero who never farmed: no plant line';
    if (withLand(0, field([plot(0, 'turnip', false)])).includes('Farm (J)')) return 'land only growing: the what-next line still names the Farm: ' + withLand(0, field([plot(0, 'turnip', false)]));
    if (withLand(0, null).includes('Farm (J)')) return 'no farm_land from the server yet: the what-next line claims the land';
    const mixed = withLand(0, field([plot(0, 'potato', true), plot(1, 'carrot', true), plot(2, 'carrot', true), plot(3, 'turnip', false)]));
    if (!mixed.includes('Harvest 2 Carrot plots and 1 Potato plot on the Farm (J)')) return 'two ready crops: the harvest line does not name both: ' + mixed;
    if (!withLand(0, field([plot(0, 'wheat', true)])).includes('Harvest 1 Wheat plot on the Farm (J)')) return 'one ready plot: ' + withLand(0, field([plot(0, 'wheat', true)]));
    /* The coach reads the field with no clock: the Farm window's countdown starts from the clock that first opens it. */
    const fs = await import(pathToFileURL(join(M.root, 'src/session/farm-sections.js')).href + V);
    const late = field([plot(0, 'turnip', false)]);
    const lateEnv = { ...sewerEnv, farm_land: late };
    renderLaunchers({ character: { read: (k) => lateEnv[k] }, glyphs: {}, hud: { isShown: () => false }, wm: { isOpen: () => false, openIds: () => [], rows: () => [], row: () => null } });
    const win = fs.farmLandOf({ read: (k) => lateEnv[k] }, 5000);
    if (!win || win.seenAt !== 5000) return 'the coach stamped the Farm window\'s countdown clock (seenAt ' + (win && win.seenAt) + ', wanted 5000)';
    return null;
  },
  'unlocks-a-player-can-get': async (M) => {
    /* Tyler 2026-10-24 ("I think all gear should just be hero level"): every next unlock names a piece a player can get (catalogue-coherence.js
       reachableSources: the copy audit found five that no one could), gear under the hero's Level at that Level, and a skill keeps its supplies. */
    const imp = (p) => import(pathToFileURL(join(M.root, p)).href + V);
    const U = await imp('src/data/skill-unlocks.js'), { reachableSources } = await imp('src/data/catalogue-coherence.js'), { ITEMS } = await imp('src/data/items.js');
    const reach = reachableSources(), byName = new Map(Object.entries(ITEMS).map(([id, it]) => [it.n, id])), { MATERIAL_TIERS } = await imp('src/data/gear-tiers.js');
    const iron = U.nextUnlocks('level', MATERIAL_TIERS[1].level - 1);
    if (!iron || iron.level !== MATERIAL_TIERS[1].level || !iron.all.some((x) => x.name === ITEMS.iron_sword.n)) return 'the Iron Sword is not what Level ' + MATERIAL_TIERS[1].level + ' opens: ' + JSON.stringify(iron);
    let named = 0;
    for (const skill of ['level', 'melee', 'ranged', 'magic', 'defense']) for (let L = 1; L <= 120; L++) {
      const n = U.nextUnlocks(skill, L);
      for (const { name } of n ? n.all : []) {
        const id = byName.get(name), it = ITEMS[id];
        named++;
        if (!id || !reach.has(id)) return skill + ' at ' + L + ' names ' + name + ', which no player can get';
        if (it.reqLv !== n.level || (it.slot && it.slot !== 'ammo') !== (skill === 'level')) return skill + ' at ' + L + ' names ' + id + ' (' + it.reqSkill + ' ' + it.reqLv + ')';
      }
    }
    return named > 100 ? null : 'only ' + named + ' unlocks were read';
  },
  'coach-folds': async (M) => {
    /* Tyler 2026-10-24 ("need an option to minimize 'whats next'"): the coach folds to its title, stays folded
       through a re-render and a reload (the residue `coach`, through the real allowlist), marks the folded tab when
       the card changes without opening it, and opens to the full text; the hunt bar redraws it on each change. */
    const imp = (p) => import(pathToFileURL(join(M.root, p)).href + V);
    const { renderLaunchers } = await imp('src/shell/launcher.js'); const { placeCoach } = await imp('src/shell/launcher-coach.js');
    const { residueOf, RESIDUE_FIELDS } = await imp('src/session/residue.js');
    if (!RESIDUE_FIELDS.includes('coach')) return 'the coach fold is not on the residue allowlist';
    const env = (hunt) => ({ state: { level_xp: 0 }, level: srvLevel(M, 0), hunt_settings: { preset: 1, slots: [] },
      ...(hunt ? { hunt: { session_id: 's1', hunt_id: hunt, ended: false, session: {}, hero: {}, pose: { units: [] } } } : {}) });
    /* a character as the client holds it: the envelope's sections and the residue, written through setResidue */
    const hero = (e, residue) => {
      const cs = { read: (k) => e[k], record: { residue: residueOf(residue) },
        setResidue(f, v) { if (!RESIDUE_FIELDS.includes(f)) return false; cs.record = { residue: { ...cs.record.residue, ...residueOf({ [f]: v }) } }; return true; } };
      return cs;
    };
    const ctxOf = (cs) => ({ character: cs, glyphs: {}, hud: { isShown: () => false }, wm: { isOpen: () => false, openIds: () => [], rows: () => [], row: () => null } });
    const draw = (cs) => renderLaunchers(ctxOf(cs));
    const press = (cs, act) => renderLaunchers.act(ctxOf(cs), { ownerDocument: null, querySelector: () => null }, act, { type: 'click' });
    const FULL = 'Send your party in to clear them out. Your heroes fight on their own.';
    let cs = hero(env(), {});
    if (!draw(cs).includes(FULL) || !draw(cs).includes('data-hs-act="coach-min"')) return 'the coach shows no minimize control: ' + draw(cs);
    if (typeof renderLaunchers.act !== 'function') return 'the launcher row answers no coach press';
    press(cs, 'coach-min');
    const folded = (html) => html.includes('is-min') && html.includes('data-hs-act="coach-open"') && !html.includes(FULL);
    if (!folded(draw(cs))) return 'minimized, the coach still shows its text: ' + draw(cs);
    if (!folded(draw(cs))) return 'a re-render opened the folded coach';
    if (!draw(cs).includes('>The First Hunt</button>')) return 'the folded tab does not show the title: ' + draw(cs);
    if (draw(cs).includes('hs-coach-new')) return 'a fresh fold already carries the new mark';
    /* a reload: the server's residue bag read into a fresh session (JSON, through the allowlist) */
    cs = hero(env(), JSON.parse(JSON.stringify(cs.record.residue)));
    if (!folded(draw(cs))) return 'after a reload the coach is open again: ' + draw(cs);
    /* the next card (the Thicket, no armor worn): marked, still folded, its title on the tab */
    const before = draw(cs);
    const deepXp = M.xp.charXpForLevel(M.HUNTS.meadowbrook_thicket.band[0] + 1);
    const later = { ...env('meadowbrook_thicket'), state: { level_xp: deepXp }, level: srvLevel(M, deepXp), skills: { defense: { xp: 0, level: 1 } } };
    cs = hero(later, cs.record.residue);
    const marked = draw(cs);
    if (!folded(marked) || !marked.includes('hs-coach-new') || marked.includes('>The First Hunt</button>')) return 'a new card while folded: no mark, or it opened: ' + marked;
    /* the hunt bar (built once) redraws the coach when the fold or the card changes, and only then */
    let node = null, inserts = 0;
    const attrOf = (h, a) => (new RegExp(a + '="([^"]+)"').exec(h) || [])[1] || null;
    /* the same card again keeps its box and re-reads its words (launcher-coach.js sameCardWords, through ownerDocument's template):
       this stub's template finds no card in it, so the words are left as they are; what is counted here is the box's draws */
    const ownerDocument = { createElement: () => ({ innerHTML: '', content: { querySelector: () => null } }) };
    const bar = { querySelector: () => node, insertAdjacentHTML: (pos, h) => { inserts++;
      node = { key: attrOf(h, 'data-coach'), getAttribute: (a) => attrOf(h, a), querySelector: () => null, ownerDocument, remove: () => { node = null; } }; } };
    placeCoach(bar, before); placeCoach(bar, before);
    placeCoach(bar, marked);
    if (inserts !== 2 || !node || !/:new$/.test(node.key)) return 'the hunt bar did not redraw the coach on a new card (' + inserts + ' draws, ' + (node && node.key) + ')';
    press(cs, 'coach-open');
    const open = draw(cs);
    if (open.includes('is-min') || open.includes('hs-coach-new') || !open.includes('Buy gloves or a belt in the Shop')) return 'opened, the coach is not its full text: ' + open;
    press(cs, 'coach-min');
    if (draw(cs).includes('hs-coach-new')) return 'opening did not clear the mark';
    placeCoach(bar, draw(cs));
    if (inserts !== 3 || /:new$/.test(node.key)) return 'the hunt bar kept the stale coach after a fold (' + node.key + ')';
    return null;
  },
  /* THE COACH STANDS ASIDE IN A HUNT (the panel 2026-10-31): open, then its title alone once it has had its time; the player's
     own press on the tab opens it for good; in town it stays open. */
  'coach-rests-in-a-hunt': async (M) => {
    const imp = (p) => import(pathToFileURL(join(M.root, p)).href + V);
    const { pointerFor, COACH_HUNT_OPEN_MS } = await imp('src/shell/launcher-coach.js');
    let t = 1000;
    const env = { state: { level_xp: M.xp.charXpForLevel(3) }, level: { xp: M.xp.charXpForLevel(3), level: 3, into: 0, need: 1 }, level: srvLevel(M, M.xp.charXpForLevel(3)), hunt_settings: { preset: 1, slots: [] }, hunt: { session_id: 's1', hunt_id: 'mill_cellar', ended: false, session: {}, hero: {}, pose: { units: [] } } };
    const cs = { read: (k) => env[k], record: { residue: {} }, setResidue: (k, v) => { cs.record = { residue: { ...cs.record.residue, [k]: v } }; return true; } };
    const ctx = { character: cs, glyphs: {}, now: () => t, hud: { isShown: () => false }, wm: { isOpen: () => false, openIds: () => [], rows: () => [], row: () => null } };
    const key = (hunting) => (/data-coach="([a-z0-9_:]+)"/.exec(pointerFor(ctx, hunting)) || [])[1] || null;
    /* THE FIRST FIGHT IS NOT TALKED OVER (Tyler 2026-12-25): at Level 3 in the Cellar no card stands under the hunt bar */
    if (key(true)) return 'at Level 3 in the Cellar the card ' + key(true) + ' stands under the hunt bar';
    /* past it (the Thicket's floor, in the Thicket) the card stands aside as before */
    const past = M.HUNTS.meadowbrook_thicket.band[0] + 1;
    env.state = { level_xp: M.xp.charXpForLevel(past) }; env.level = srvLevel(M, M.xp.charXpForLevel(past));
    env.hunt = Object.assign({}, env.hunt, { hunt_id: 'meadowbrook_thicket' });
    env.talents = { live: true, level: 3, auto: false, hand: 'shield', points: { road: 1, hearth: 0, both: 0 }, weapons: {} };   /* a Talent Point to spend: the card that stands in a hunt */
    const first = key(true);
    if (!first || first.includes(':')) return 'a new card in a hunt is not open: ' + first;
    t += 60 * 60000;
    if (key(true) !== first + ':min') return 'an hour on, the card under the hunt bar still reads ' + key(true);
    if (key(false) !== first) return 'the town coach folded by itself: ' + key(false);
    cs.setResidue('coach', { seen: first });
    if (key(true) !== first) return 'the player opened it and it folded again: ' + key(true);
    if (!(COACH_HUNT_OPEN_MS >= 10000)) return 'a card has too little time to be read: ' + COACH_HUNT_OPEN_MS;
    return null;
  },
  'coach-hold': async (M) => {
    /* A CARD THE PLAYER FINISHED GIVES WAY AT ONCE (Enter, Save, out of a hunt), on the display clock (ctx.now). */
    const imp = (p) => import(pathToFileURL(join(M.root, p)).href + V);
    const { pointerFor } = await imp('src/shell/launcher-coach.js');
    let t = 1000;
    const env = { state: { level_xp: 0 }, level: srvLevel(M, 0), hunt_settings: { preset: 1, slots: [] } };
    const hero = () => ({ read: (k) => env[k] });
    let cs = hero();
    const shown = (c) => (/data-tutorial="([a-z0-9_]+)"/.exec(pointerFor({ character: c || cs, glyphs: {}, now: () => t,
      hud: { isShown: () => false }, wm: { isOpen: () => false, openIds: () => [], rows: () => [], row: () => null } })) || [])[1] || null;
    if (shown() !== 'to_the_cellar') return 'a fresh hero is shown ' + shown();
    /* finished by the player: the next card at once, its own moment already here */
    const first = { state: env.state, level: env.level };
    env.state = { level_xp: M.xp.charXpForLevel(M.HUNTS.meadowbrook_thicket.band[0]) }; env.level = srvLevel(M, env.state.level_xp);
    if (shown() !== 'into_the_thicket') return 'past the Cellar card, the next one waits: ' + shown();
    Object.assign(env, first); cs = hero();
    /* Enter: the Cellar says nothing, at once and whatever Level the server's first answer holds */
    env.hunt = { session_id: 's1', hunt_id: 'mill_cellar', ended: false, session: {}, hero: {}, pose: { units: [] } };
    for (const L of [1, 2, 4]) {
      env.state = { level_xp: M.xp.charXpForLevel(L) }; env.level = srvLevel(M, env.state.level_xp);
      if (shown()) return 'after Enter, at Level ' + L + ', the coach shows ' + shown();
    }
    env.hunt = { ...env.hunt, hunt_id: 'millrace_sewer' }; env.state = { level_xp: M.xp.charXpForLevel(M.HUNTS.millrace_sewer.band[0]) }; env.level = srvLevel(M, env.state.level_xp);
    /* a Talent Point, spent by the player: the card gives way at once */
    t += 600000;
    env.talents = { live: true, level: 3, auto: false, hand: 'shield', points: { road: 1, hearth: 0, both: 0 }, weapons: {} };
    if (shown() !== 'talent_point') return 'with a Talent Point to spend the coach shows ' + shown();
    env.talents = { live: true, level: 3, auto: false, hand: 'shield', points: { road: 0, hearth: 0, both: 0 }, weapons: {} };
    if (shown() === 'talent_point') return 'a point the player spent is held over: ' + shown();
    /* out of the hunt, the player's own press, the same */
    env.state = { level_xp: M.xp.charXpForLevel(M.HUNTS.meadowbrook_thicket.band[0]) }; env.level = srvLevel(M, env.state.level_xp);
    env.hunt = Object.assign({}, env.hunt, { ended: true });
    if (shown() !== 'into_the_thicket') return 'out of the hunt the coach shows ' + shown();
    return null;
  },
  'coach-ring': async (M) => {
    /* Every card rings the real control it names (the Huntera quick start; designer playtest 2026-10-24: no card rang
       anything): the window's icon while it is closed, then the control inside it, deepest first; the bar's food slot
       until its own Configure action is open, then Save. The icon row draws its ring itself, as the last attribute. */
    const imp = (p) => import(pathToFileURL(join(M.root, p)).href + V);
    const { renderLaunchers } = await imp('src/shell/launcher.js'); const { ringPlan } = await imp('src/shell/launcher-coach.js');
    const { SHELL_WINDOWS } = await imp('src/data/shell-windows.js');
    const card = (id) => M.tut.HUNT_TUTORIAL.find((s) => s.id === id);
    for (const [a, row] of Object.entries(M.tut.TUTORIAL_ANCHORS)) {
      const w = row.window && SHELL_WINDOWS.find((r) => r.id === row.window);
      if (row.window && !w) return 'anchor ' + a + ' points into no window ' + row.window;
      if (row.icon && (!w || w.launcher === false)) return 'anchor ' + a + ' starts at an icon ' + row.window + ' does not have';
    }
    /* a card whose controls live in a window shows inside it */
    if (M.tut.coachWindow(card('storage')) !== 'inventory' || M.tut.coachWindow(card('plant_land')) !== 'farm' || M.tut.coachWindow(card('stamina_low')) !== null) return 'the card-in-window map is wrong';
    const at = (open, more) => ({ open: (id) => id === open, configuring: null, weight: null, ...more });
    const first = (id, a) => ringPlan(typeof id === 'string' ? card(id) : id, a)[0] || '';
    const want = [
      ['to_the_cellar', at(null), '.hs-launchers [data-hs-open="hunts"]'],
      ['to_the_cellar', at('hunts'), '.hw-hunt-enter[data-hunt="mill_cellar"]'],
      ['into_the_thicket', at('hunts'), '.hw-hunt-enter[data-hunt="meadowbrook_thicket"]'],
      ['load_shot_hunt', at(null), '[data-hs-act="leave"]'],
      ['plant_land', at(null), '.hs-launchers [data-hs-open="farm"]'],
      ['plant_land', at('farm'), '[data-crop="turnip"] [data-hs-act="sow"]'],
      ['cook_first', at(null), '.hs-launchers [data-hs-open="skills-trade"]'],
      ['talent_point', at(null), '.hs-launchers [data-hs-open="talents"]'],
      ['sewer_task', at(null), '.hs-launchers [data-hs-open="tally"]'],
      /* a first Take asks for the weight that suits, so it is rung; the picker only while the Take is off */
      ['sewer_task', at('tally', { weight: false }), '[data-hs-act="take"][data-task="sewer_rat_king"]'],
      ['sewer_task', at('tally', { weight: true }), '[data-hs-act="take"][data-task="sewer_rat_king"]'],
    ];
    for (const [id, a, sel] of want) if (!first(id, a).includes(sel)) return id + ' rings ' + JSON.stringify(first(id, a)) + ', wanted ' + sel;
    if (!ringPlan(card('sewer_task'), at('tally', { weight: false })).some((q) => q.includes('.ht-weights'))) return 'with the Take off and no weight the picker is never rung';
    if (!ringPlan(card('to_the_cellar'), at('hunts')).some((q) => q.includes('.hw-hunt[data-hunt="mill_cellar"]'))) return 'Hunts open on a phone list: the Mill Cellar line is never ringed';
    /* a card on the bar's stamina rings that hook (the bar draws it: lane/b-action-bar-fix) */
    if (first('stamina_low', at(null)) !== '[data-coach-hook="stamina"]') return 'Low Stamina rings ' + JSON.stringify(first('stamina_low', at(null)));
    /* the bar card: the slot that holds the food (its own menu once that is open), and nothing inside Configure action: no Save is rung for a slot nobody was
       asked to change (played 2026-10-25) */
    const slot = (type, id, conditions) => ({ type, id, store: null, conditions: conditions || [], enabled: true, usable: true, count: null });
    const bar = { slots: [slot('ability', 'challenge'), slot('ability', 'power_strike'), slot('consume', 'cooked_shrimp', [{ metric: 'self_hp_pct', op: 'lt', value: 60 }])] };
    const fed = { ...bar, supplies: [{ item: 'cooked_shrimp', source: 'own', count: 1 }], carried: { cooked_shrimp: 19 } };
    const EDIT = '[data-hs-widget="action-bar"] .hi-menu.is-open[data-slot="2"] [data-x="edit"]', onSlot = (c) => { const p = ringPlan(c, at(null)); return p[0] === EDIT && p[1] === '[data-hs-widget="action-bar"] .hb-slot[data-slot="2"]:not(.is-empty)'; };
    const ate = M.tut.cardFor(card('first_eat'), fed);
    if (!ate || !onSlot(ate)) return 'Low Food rings ' + (ate && first(ate, at(null)));
    if (ringPlan(ate, at('configure-action', { configuring: 2 })).length) return 'Low Food rings ' + JSON.stringify(ringPlan(ate, at('configure-action', { configuring: 2 }))) + ' inside Configure action';
    if (M.tut.cardFor(card('first_eat'), { ...fed, slots: [] })) return 'no food on the bar, yet Low Food is said';
    /* the icon row: a fresh hero's welcome has its own press, so no icon is rung; nor with Hunts open */
    const env = { state: { level_xp: 0 }, level: srvLevel(M, 0), hunt_settings: { preset: 1, slots: [] } };
    const rows = SHELL_WINDOWS.filter((r) => r.launcher !== false);
    const row = (open) => renderLaunchers({ character: { read: (k) => env[k] }, glyphs: {}, hud: { isShown: () => false },
      wm: { isOpen: (id) => open.includes(id), openIds: () => open, rows: () => rows, row: (id) => rows.find((r) => r.id === id) } });
    const town = row([]);
    if (/data-coach-ring/.test(town)) return 'a fresh hero\'s icon row rings ' + (town.match(/data-hs-open="[a-z-]+"[^>]*data-coach-ring/g) || []).join();
    env.level = srvLevel(M, M.xp.charXpForLevel(8));   // sent to the Thicket: the Hunts icon carries the ring, once, last attribute
    if ((row([]).match(/data-coach-ring/g) || []).length !== 1 || !/data-hs-open="hunts"[^>]*data-key="H" data-coach-ring="">/.test(row([]))) return 'a Level 8 hero\'s Hunts icon is not ringed: ' + row([]);
    if (/data-coach-ring/.test(row(['hunts']))) return 'with Hunts open an icon is still ringed';
    return null;
  },
  'tutorial-got-it-moves-on': async (M) => {
    const imp = (p) => import(pathToFileURL(join(M.root, p)).href + V);
    const L = await imp('src/shell/launcher-coach.js');
    const { tutorialFactsOf } = await imp('src/session/tutorial-sections.js');
    const { residueOf } = await imp('src/session/residue.js');
    const reads = (d) => d.kind === 'read' || (d.kind === 'any' && d.of.some(reads));
    const id = (c) => (c ? c.id : null);
    let swept = 0;
    for (const role of ['tank', 'mage', 'ranger']) {
      for (const step of walkChain(M, tutKit(M, role))) {
        const c = M.tut.currentCard(step.facts);
        if (!c || c.gotIt || reads(c.done)) continue;
        const without = M.tut.currentCard(step.facts, M.tut.HUNT_TUTORIAL.filter((r) => r.id !== c.id));
        const hidden = M.tut.currentCard({ ...step.facts, hid: new Set([c.id]) });
        if (id(hidden) !== id(without)) return role + ': with "' + c.title + '" hidden the coach is on ' + id(hidden) + ', the chain\'s next is ' + id(without);
        swept++;
      }
    }
    if (swept < 6) return 'the walk met only ' + swept + ' cards a Got it hides: the sweep proves nothing';
    const T = tutKit(M, 'tank');
    const RATS = 'cellar_giant_rats';
    const town = (more) => tutAt(M, T, 3, { visited: new Set(['mill_cellar']), read: new Set(['styles']), bag: { ...M.kit.START_INVENTORY, bones: 12 },
      tally: tallyFact([], [RATS]), land: { ready: {}, empty: 2 }, ...(more || {}) });
    /* (re-aimed from Feed the Hearth, which left with the old Inner Flame skill, lane/cloud-retire-flame-skill 2026-12-05) */
    if (id(M.tut.currentCard(town())) !== 'plant_land') return 'in town with 12 Bones the coach is on ' + id(M.tut.currentCard(town())) + ', want Plant your land';
    const after = M.tut.currentCard(town({ hid: new Set(['plant_land']) }));
    if (id(after) !== 'back_down') return 'Plant your land hidden with Got it, the coach is on ' + id(after) + ', want Back down';
    /* the shell's own readers carry the hidden set: residue coach.hid -> coachFactsOf -> the chain's facts */
    const cs = { slot: 0, read: () => undefined, record: { data: {}, residue: residueOf({ coach: { hid: ['plant_land'], hidIn: 'none:town' } }) }, setResidue: () => true };
    const sh = L.coachFactsOf(cs, null);
    if (!(sh.hid instanceof Set) || !sh.hid.has('plant_land')) return 'the shell hands the chain no hidden cards: ' + JSON.stringify(sh.hid && [...sh.hid]);
    /* a hero the facts can read (an empty envelope answers no facts at all, and `f &&` made this line vacuous: lane/c-hollow-proofs found its
       mutant escaping once the plant could load) */
    const f = tutorialFactsOf({ slot: 0, read: (k) => ({ state: { level_xp: M.xp.charXpForLevel(5) }, level: srvLevel(M, M.xp.charXpForLevel(5)) })[k] }, sh);
    if (!f || !(f.hid instanceof Set && f.hid.has('plant_land'))) return 'the coach\'s facts drop the hidden cards: ' + JSON.stringify(f && f.hid && [...f.hid]);
    /* GOT IT MEANS LATER, NOT NEVER (retention dive 2026-11-20, R5: Got it at Level 1 hid "Back Down" and "Into the Thicket" for good): a hide
       holds for the visit it was pressed on. Pressed in hunt s1, it holds in s1; back in town from s1, or in the next hunt, the card shows again. */
    const hunt = (session, ended) => ({ session_id: session, hunt_id: 'mill_cellar', ended, session: {}, hero: {}, pose: { units: [] } });
    let res = residueOf({ coach: { read: ['bar_intro'] } });
    const hero = (h) => ({ slot: 0, read: (k) => (k === 'hunt' ? h : undefined), record: { data: {}, residue: res }, setResidue: (k, v) => { res = residueOf({ ...res, [k]: v }); return true; } });
    if (!L.markCoachHid(hero(hunt('s1', false)), { id: 'back_down' })) return 'Got it on "Back Down" recorded no hide';
    const hidIn = (h) => [...(L.coachFactsOf(hero(h), null).hid || [])].join();
    if (hidIn(hunt('s1', false)) !== 'back_down') return 'in the hunt Got it was pressed in, the hidden cards are ' + JSON.stringify(hidIn(hunt('s1', false)));
    if (hidIn(hunt('s1', true)) !== '') return 'back in town from that hunt "Back Down" is still hidden: ' + JSON.stringify(hidIn(hunt('s1', true)));
    if (hidIn(hunt('s2', false)) !== '') return 'in the next hunt "Back Down" is still hidden: ' + JSON.stringify(hidIn(hunt('s2', false)));
    return null;
  },
};

const mutants = [
  /* IDLE GOLD NAMES THE HALL (newcomer audit v0.3.10) */
  { name: 'What next never names the hall\'s gold goal early', case: 'what-next-hall-gold',
    edits: [['src/data/hunt-tutorial.js', "  if (work) add('work', 'house', work, {", "  if (false) add('work', 'house', work, {"]] },
  { name: 'What next names a hall work the purse does not cover', case: 'what-next-hall-gold',
    edits: [['src/data/hunt-tutorial.js', 'Number.isSafeInteger(f.gold) && f.gold >= n.price ?', 'Number.isSafeInteger(f.gold) ?']] },
  { name: 'the coach never reads the server\'s hall_works section', case: 'what-next-hall-gold',
    edits: [['src/session/tutorial-sections.js', 'works: hallWorksOf(cs), busy:', 'busy:']] },
  /* THE SPELL OFFER IS ONE THE HERO CAN CAST NOW (retention dive 2026-11-20, dead moment E) */
  { name: 'a card hidden with Got it stays hidden on every later visit', case: 'tutorial-got-it-moves-on',
    edits: [['src/shell/launcher-coach.js', 'Array.isArray(r.hid) && r.hidIn === visitOf(cs) ? r.hid : []', 'Array.isArray(r.hid) ? r.hid : []']] },
  /* GOT IT NEVER HOLDS THE CHAIN (2026-11-18) */
  { name: 'a card hidden with Got it holds every card after it again', case: 'tutorial-got-it-moves-on',
    edits: [['src/data/hunt-tutorial.js', '    if (facts.hid instanceof Set && facts.hid.has(r.id) && !r.stays) continue;\n', '']] },
  { name: 'the shell hands the chain no hidden cards', case: 'tutorial-got-it-moves-on',
    edits: [['src/shell/launcher-coach.js', '    hid: coachHidOf(cs),\n', '    hid: null,\n']] },
  { name: 'the coach\'s facts drop the hidden cards', case: 'tutorial-got-it-moves-on',
    edits: [['src/session/tutorial-sections.js', "    hid: hid ? new Set(Array.from(hid).filter((id) => typeof id === 'string' && ID.test(id))) : null,\n", '    hid: null,\n']] },
  { name: 'a hidden card passes by the cards after it too', case: 'tutorial-got-it-moves-on',
    edits: [['src/data/hunt-tutorial.js', '    if (facts.hid instanceof Set && facts.hid.has(r.id) && !r.stays) continue;\n', '    if (facts.hid instanceof Set && facts.hid.size && rows.indexOf(r) >= Math.min(...[...facts.hid].map((h) => rows.findIndex((x) => x.id === h)).filter((i) => i >= 0))) continue;\n']] },
  { name: 'any open window hides the coach again, Chat too', case: 'coach-beside-chat',
    edits: [['src/shell/launcher-coach.js', '  return open.some((id) => !beside.has(id));', '  return true;']] },
  { name: 'Chat is not marked as a window the card stays up beside', case: 'coach-beside-chat',
    edits: [['src/data/shell-windows.js', "object: 'plain', besideCoach: true,", "object: 'plain',"]] },
  { name: 'the card is drawn over every open window', case: 'coach-beside-chat',
    edits: [['src/shell/launcher-coach.js', "  if (!cs || coachCovered(ctx.wm)) return '';", "  if (!cs) return '';"]] },
  { name: 'the what-next line never sees Defense (no armour hint)', case: 'tutorial-launcher-card',
    edits: [['src/session/tutorial-sections.js', 'defenseXp: sk && sk.defense ? sk.defense.xp : null', 'defenseXp: null']] },
  { name: 'the farm line keys off this hero\'s Farming XP again, not the shared land (v0.2.35 "Nothing grows" over ready crops)', case: 'tutorial-launcher-card',
    edits: [['src/session/tutorial-sections.js', 'land: landOf(cs),',
      'land: sk && sk.farming ? { planted: sk.farming.xp > 0 ? 1 : 0, ready: {} } : null,']] },
  { name: 'the what-next line never sees the land (no farm hint)', case: 'tutorial-launcher-card',
    edits: [['src/session/tutorial-sections.js', 'land: landOf(cs),', 'land: null,']] },
  { name: 'ready crops on the land are never named', case: 'tutorial-launcher-card',
    edits: [['src/data/hunt-tutorial.js', '  if (ready && ready.words.length) add(', '  if (false) add(']] },
  { name: 'the coach stamps the Farm window\'s countdown clock', case: 'tutorial-launcher-card',
    edits: [['src/session/farm-sections.js', '  return parse(read(cs, \'farm_land\'));\n', '  return farmLandOf(cs, 0);\n']] },
  { name: 'nothing to aim at after the guide (no what-next line)', case: 'tutorial-launcher-card',
    edits: [['src/session/tutorial-sections.js', '  if (card) return cardFor(card, f);\n', '  return card && cardFor(card, f);\n']] },
  { name: 'the launcher shows only the first card', case: 'tutorial-launcher-card',
    edits: [['src/shell/launcher-coach.js', 'card = pastRested(ctx, cardNow(ctx, cs, sh), without)',
      "card = pastRested(ctx, pointerCardOf(cs, sh) && { id: 'to_the_cellar', title: 'a', text: 'b' }, without)"]] },
  { name: 'the pointer is drawn over an open window', case: 'tutorial-launcher-card',
    edits: [['src/shell/launcher-coach.js', 'coachCovered(ctx.wm)', 'ctx.wm.row(ctx.wm.openIds()[0] || "") && ctx.wm.row(ctx.wm.openIds()[0]).modal']] },
  { name: 'the launcher keeps the pointer in a hunt (over Leave hunt)', case: 'tutorial-launcher-card',
    edits: [['src/shell/launcher.js', "(ctx.hud && ctx.hud.isShown('hunt-topbar') ? '' : pointerFor(ctx))", 'pointerFor(ctx)']] },
  { name: 'an unlock no player can get is named (the copy audit\'s five)', case: 'unlocks-a-player-can-get',
    edits: [['src/data/skill-unlocks.js', "|| it.reqSkill === LEVEL_REQ) && reach.has(id)) add(", '|| it.reqSkill === LEVEL_REQ)) add(']] },
  { name: 'weapons stay on their style skill (the Iron Sword never reaches the Level line)', case: 'unlocks-a-player-can-get',
    edits: [['src/data/gear-tiers.js', "whatever the style (LEVEL_REQ, Tyler 2026-10-24). */\n        reqSkill: LEVEL_REQ,", "whatever the style (LEVEL_REQ, Tyler 2026-10-24). */\n        reqSkill: 'melee',"]] },
  { name: 'the coach fold is not kept (off the residue allowlist: open again after a reload)', case: 'coach-folds',
    edits: [['src/session/residue.js', '  coach: sanitizeCoach,', '']] },
  { name: 'a new card never marks the folded coach', case: 'coach-folds',
    edits: [['src/shell/launcher-coach.js', 'fresh: min && !!card && r.seen !== card.id', 'fresh: false']] },
  { name: 'the hunt bar redraws the coach on a new card only (a fold in a hunt does nothing)', case: 'coach-folds',
    edits: [['src/shell/launcher-coach.js', '/data-coach="([a-z0-9_:]+)"/', '/data-tutorial="([a-z0-9_]+)"/'],
      ['src/shell/launcher-coach.js', "have.getAttribute('data-coach') !== key", "have.getAttribute('data-tutorial') !== key"],
      ['src/shell/launcher-coach.js', "have.getAttribute('data-coach') === key", "have.getAttribute('data-tutorial') === key"]] },
  { name: 'the coach never rests in a hunt', case: 'coach-rests-in-a-hunt',
    edits: [['src/shell/launcher-coach.js', "return card ? coachHtml(cs, card, false, !!hunting && restsNow(ctx, card), keylessOn(ctx)) : '';", "return card ? coachHtml(cs, card) : '';"]] },
  { name: 'a sewer spawn moved into the wall', case: 'sewer-on-the-map',
    edits: [['src/data/grounds/dens.js', " 055174a2", " 005174a2"]] },
  { name: 'a sewer monster with no walk art', case: 'formation-rows',
    edits: [['src/data/monster-art.js', "kobold_tosher: 'kobold', ", "kobold_tosher: 'kobold_unported', "]] },
  { name: 'the Rat King loses his boss flag', case: 'formation-rows',
    edits: [['src/data/monsters.js', "family: 'Vermin', formation: true, boss: true,", "family: 'Vermin', formation: true,"]] },
  { name: 'the cellar pocket holds a monster a fresh hero cannot kill', case: 'cellar-first-kill',
    edits: [['src/data/hunt-grounds.js', "pocket([12, 4, 21, 10], ['cellar_rat', 16, 7], ['cellar_rat', 17, 6], ['cellar_rat', 17, 8], ['cellar_rat', 18, 7], ['cellar_rat', 19, 6], ['cellar_rat', 19, 8]),", "pocket([12, 4, 21, 10], ['rat_king', 16, 7]),"]] },
  { name: 'the King\'s hall is kept for a party again', case: 'one-king',
    edits: [['src/data/hunt-grounds.js', "      filled(box([51, 17, 57, 29], [54, 24], ['rat_king', 'drain_rat', 'drain_rat'], ['drain_rat', 'drain_rat', 'drain_rat', 'drain_rat', 'drain_rat'])),", "      { ...filled(box([51, 17, 57, 29], [54, 24], ['rat_king', 'drain_rat', 'drain_rat'], ['drain_rat', 'drain_rat', 'drain_rat', 'drain_rat', 'drain_rat'])), forParty: 2 },"],
      ['src/data/checks/hunt-grounds.js', "    if (p && p.forParty !== undefined) bad('pocket ' + i + ' forParty is retired: one kind of hunt (Tyler 2026-12-12)');", '']] },
  /* A NEXT STEP IS A PRESS (owner 2026-12-23, "Next gear at Level 8: Graypelt Cloak (Meadowbrook Thicket)": "this is a bad next step") */
  { name: 'a ground of a later Level is a next step', case: 'what-next-one-goal',
    edits: [['src/data/hunt-tutorial.js', 'const better = step && step.band[0] <= facts.charLevel && ', 'const better = step && ']] },
  { name: 'a deed whose materials are short is a next step', case: 'what-next-one-goal',
    edits: [['src/data/hunt-tutorial.js', ' || deed.items.some((x) => !(f.bag && f.bag[x.id] >= x.qty))) return null;', ') return null;']] },
  { name: 'a hunting hero is sent to a hunt', case: 'what-next-one-goal',
    edits: [['src/data/hunt-tutorial.js', 'town = !facts.huntId && facts.busy !== true;', 'town = facts.busy !== true;']] },
  { name: 'a hero in training is sent to a hunt', case: 'tutorial-launcher-card',
    edits: [['src/data/hunt-tutorial.js', 'town = !facts.huntId && facts.busy !== true;', 'town = !facts.huntId;']] },
  { name: 'What next is a paragraph again (panel 2026-11-03)', case: 'what-next-one-goal',
    edits: [['src/data/hunt-tutorial.js', 'text: goals[0].text, readKey: goals[0].key, ...goals[0].way, also: goals.slice(1).map((g) => g.text) }', "text: goals.map((g) => g.text).join(' '), readKey: goals[0].key, ...goals[0].way, also: [] }"]] },
  { name: 'the better gear names a ground already hunted', case: 'what-next-one-goal',
    edits: [['src/data/hunt-tutorial.js', 'const better = step && step.band[0] <= facts.charLevel && !(facts.visited instanceof Set && facts.visited.has(step.hunt)),', 'const better = step && step.band[0] <= facts.charLevel,']] },
  /* THE RETIRED REFILL (lane/w-wage; R8 215f80457 moved the line to bought blocks): a stamina line that still reads the refill's 4 h quote
     (`restoreMs`) never names the block the server sells */
  { name: 'the stamina line reads the retired refill quote, not the block', case: 'what-next-one-goal',
    edits: [['src/data/hunt-tutorial.js', '!Number.isSafeInteger(q.blockMs)', '!Number.isSafeInteger(q.restoreMs)'],
      ['src/data/hunt-tutorial.js', 'hours: Math.round(q.blockMs / 3600000)', 'hours: Math.round(q.restoreMs / 3600000)']] },
  { name: 'the stamina line offers what the purse cannot pay', case: 'what-next-one-goal',
    edits: [['src/data/hunt-tutorial.js', 'if (!Number.isSafeInteger(f.gold) || f.gold < q.price) return null;\n', '']] },
  { name: 'More reaches nothing in the town row (played 11-04)', case: 'what-next-one-goal',
    edits: [['src/shell/launcher-coach.js', "const p = el.querySelector('.hs-pointer'), b = p && p.querySelector(':scope > .hs-coach-more');", "const p = el.querySelector(':scope > .hs-pointer'), b = p && p.querySelector(':scope > .hs-coach-more');"]] },
  { name: 'a repaint shuts the goals More opened', case: 'what-next-one-goal',
    edits: [['src/shell/launcher-coach.js', 'const open = !!also && ALSO_OPEN.get(cs) === card.id;', 'const open = false;']] },
  { name: 'a return with no stamp keeps its old cards (played 11-04)', case: 'return-with-no-stamp',
    edits: [['src/shell/alerts.js', ' else if (judged) backWithNoStamp(cs);', '']] },
  { name: 'a young hunt reads as a return', case: 'return-with-no-stamp',
    edits: [['src/shell/away-recap.js', ' || a.sessionMs < AWAY_MIN_MS) return false;', ') return false;']] },
  { name: 'a stamped hunt is marked twice over', case: 'return-with-no-stamp',
    edits: [['src/shell/away-recap.js', '(was && was.s === h.sessionId) || !a', '!a']] },
  { name: 'the coach keeps its goals to itself', case: 'what-next-one-goal',
    edits: [['src/shell/launcher-coach.js', "const also = Array.isArray(card.also) && card.also.length ? card.also : null;", "const also = null;"]] },
  { name: 'the town lessons are asked of a hero past the Thicket', case: 'tutorial-launcher-card',
    edits: [['src/data/hunt-tutorial.js', '    if (past && !r.reactive) continue;\n', '']] },
  { name: 'a card the player finished stays up (Save looks ignored)', case: 'coach-hold',
    edits: [['src/shell/launcher-coach.js', '  if (!had || had.card.id === card.id) return show(card, had ? had.since : now);\n', '  if (!had || had.card.id === card.id) return show(card, had ? had.since : now);\n  if (had) return had.card;\n']] },
  { name: 'Low Stamina speaks in the last minute, not the last hour', case: 'kept-cards-at-their-moment',
    edits: [['src/data/hunt-sessions.js', 'export const STAMINA_LOW_MIN = 60;', 'export const STAMINA_LOW_MIN = 1;']] },
  { name: 'the Cellar is talked over again', case: 'kept-cards-at-their-moment',
    edits: [['src/data/hunt-tutorial.js', '  if (facts.huntId === CELLAR) return null;   // the Mill Cellar is a fight\n', '']] },
  { name: 'no ring on the icon a card starts at', case: 'coach-ring',
    edits: [['src/data/hunt-tutorial.js', 'return a && a.icon && !open(a.window) ? a.window : null;', 'return null;']] },
  { name: 'the bar ring stays on the slot while its Configure action is open', case: 'coach-ring',
    edits: [['src/shell/launcher-coach.js', "if (!(open('configure-action') && at.configuring === card.barSlot)) return", 'if (true) return']] },
  { name: 'the icon row draws no ring of its own (a repaint drops it)', case: 'coach-ring',
    edits: [['src/shell/launcher.js', "data-key=\"' + esc(key) + '\"' + (ringed ? ' data-coach-ring=\"\"' : idle ?", "data-key=\"' + esc(key) + '\"' + (idle ?"]] },
  /* lane/b-tutorial-cards (the 2026-10-25 curriculum) */
  { name: 'the bar card rings no slot', case: 'coach-ring',
    edits: [['src/data/hunt-tutorial.js', 'barSlot: Number.isInteger(said.barSlot) ? said.barSlot : null, textIn', 'barSlot: null, textIn']] },
  { name: 'a read card shows with no Got it recorder (a wall until lane 2): an unrecorded read is "not read"', case: 'kept-cards-at-their-moment',
    edits: [['src/data/hunt-tutorial.js', '  read: (p, f, c) => (f.read instanceof Set ? f.read.has(c.id) : null),', '  read: (p, f, c) => (f.read instanceof Set ? f.read.has(c.id) : false),']] },
  { name: 'a "Got it, or X" card walls the coach until X (an unknown read reads as false in any)', case: 'kept-cards-at-their-moment',
    edits: [['src/data/hunt-tutorial.js', "    return said.includes(null) ? null : false;", '    return false;']] },
  { name: "a hero who skipped the Sewer is still taught the farm first", case: 'kept-cards-at-their-moment',
    edits: [['src/data/hunt-tutorial.js', "lesson_time: (p, f) => f.charLevel < HUNT_INDEX[p.hunt].band[0] || reached(f, p.hunt),", "lesson_time: () => true,"]] },
  { name: "a bow with nothing loaded says nothing", case: 'kept-cards-at-their-moment',
    edits: [['src/data/hunt-tutorial.js', "no_shot: (p, f) => (f.ammo === undefined || !Array.isArray(f.slots) || !f.carried ? null : !canShoot(f)),", "no_shot: () => false,"]] },
  { name: "Low Food comes after too few meals", case: 'kept-cards-at-their-moment',
    edits: [['src/data/hunt-tutorial.js', "const FOOD_LESSON_EATS = 6;", "const FOOD_LESSON_EATS = 3;"]] },
  { name: "two lessons on one trip to town", case: 'kept-cards-at-their-moment',
    edits: [['src/data/hunt-tutorial.js', "    if (r.lesson && !facts.huntId && facts.lesson && facts.lesson !== r.lesson) continue;\n", ""]] },
  { name: "Depth Limit 25 asks for a Blessing", case: 'kept-cards-at-their-moment',
    edits: [['src/data/hunt-tutorial.js', "f.danger.limit > SAFE_DEPTH ||", "f.danger.limit >= SAFE_DEPTH ||"]] },
  { name: "the Burning Tower card opens early", case: 'kept-cards-at-their-moment',
    edits: [['src/data/hunt-tutorial.js', "export const TOWER_LEVEL = 10;", "export const TOWER_LEVEL = 9;"]] },
  { name: "one planted plot ends the farm card", case: 'kept-cards-at-their-moment',
    edits: [['src/data/hunt-tutorial.js', "return f.land.empty === 0 ||", "return f.landPlanted === true ||"]] },
  { name: "a card that cannot be stated truly is shown anyway", case: 'kept-cards-at-their-moment',
    edits: [['src/data/hunt-tutorial.js', "    if (stated(r, facts)) return r;\n", "    return r;\n"]] },
  { name: "a card points at a window the top bar hides", case: 'kept-cards-at-their-moment',
    edits: [['src/data/hunt-tutorial.js', "    if (!windowShown(facts, coachWindow(r))) continue;\n", ""]] },
  { name: "a default bar shows a struck slot (the Mage's Frost Lance names no store rune)", case: 'starting-bars',
    edits: [['src/data/rule-subjects.js', "const storeOf = (id) => { const r = ABILITIES[id]; const b = r && r.rune ?", "const storeOf = (id) => { const r = ABILITIES[id]; const b = r && r.rune && id !== 'frost_lance' ?"]] },
  { name: "the envelope reader drops the server's struck state", case: 'starting-bars',
    edits: [['src/session/tutorial-sections.js', "  enabled: s.enabled !== false, usable: s.usable !== false,", "  enabled: s.enabled !== false, usable: true,"]] },
  { name: "the shell's Got It reads never reach the coach", case: 'starting-bars',
    edits: [['src/session/tutorial-sections.js', "    read: read ? new Set(Array.from(read).filter((id) => typeof id === 'string' && ID.test(id))) : null,", "    read: null,"]] },
  { name: "a gathering trade opens the Weighhouse", case: 'first-day-numbers',
    edits: [['src/session/trade-sections.js', "&& TRADES[id].stage === 'make')", ")"]] },
  { name: "a card reads a fact nobody states", case: 'every-fact-is-stated',
    edits: [['src/session/tutorial-sections.js', "    towerBest: towerFact(cs),\n", ""]] },
];

/* fixtures/h1.js `plant`, widened to the world engine and its manifests (the map cases read them):
   a mutant that cannot load would read as caught, so every path this file imports is copied. It had drifted (lane/c-hollow-proofs
   2026-11-20): with no src/hunt-view, src/net or src/social, no market migrations and no alpha envelope, 90 of its mutants "were caught" by Cannot find
   module / ENOENT, their cases unrun; a throw is no catch now (tests/_mutant-verdict.mjs), so a missing path reads HARNESS. */
const MARKET_SQL = ['supabase/migrations/2027-03-03-market-bench-gate.sql', 'supabase/migrations/2027-02-13-market-eligibility.sql'];
function plant(edits) {
  const root = mkdtempSync(join(tmpdir(), 'hunt-sewer-'));
  for (const d of ['src/core', 'src/data', 'src/world', 'src/session', 'src/shell', 'src/render', 'src/utils', 'src/hunt-view', 'src/net', 'src/social', 'assets/world', 'prototypes/hunt-sim-assets/manifest.json', ...MARKET_SQL, 'tests/fixtures/alpha-envelope.json']) cpSync(join(ROOT, d), join(root, d), { recursive: true });
  cpSync(join(ROOT, 'src/build-info.js'), join(root, 'src/build-info.js'));
  for (const [file, from, to] of edits) {
    const f = join(root, file);
    const src = readFileSync(f, 'utf8');
    const n = src.split(from).length - 1;
    if (n !== 1) throw new Error('plant: ' + file + ' has ' + n + ' copies of the anchor ' + JSON.stringify(from.slice(0, 60)));
    writeFileSync(f, src.replace(from, to));
  }
  return { root, done: () => rmSync(root, { recursive: true, force: true }) };
}

const R = makeReport('hunt-core/sewer');
const M = await load(ROOT);
if (process.argv.includes('--report')) {
  /* The party-size table (evidence, not a gate): each composition, 3 seeds, one loop or 20 sim-minutes. */
  const comps = { full: PARTY, 'tank+mage': [PARTY[0], PARTY[2]], 'tank+healer': [PARTY[0], PARTY[3]],
    'solo tank': [PARTY[0]], 'solo ranger': [PARTY[1]], 'solo mage': [PARTY[2]], 'solo healer': [PARTY[3]] };
  for (const [name, party] of Object.entries(comps)) {
    for (const seed of [1, 2, 3]) {
      const r = playSewer(M, party, 600, seed);
      console.log(name.padEnd(12) + ' s' + seed + ' pulls ' + r.pulls.map((p) => p.pocket + (p.clearS != null ? ':' + p.clearS : '')).join(' ')
        + ' | ' + (r.loops ? 'loop ' + r.swings * 2 + 's' : 'no loop in ' + r.swings * 2 + 's') + ' king ' + (r.kingDead ? 'dead' : 'alive')
        + ' falls ' + r.falls + ' wipes ' + r.wipes + ' | g/h supply ' + r.supplyH + ' (ruled ' + r.ruledH + ') coin ' + r.coinH + ' common ' + r.commonH + ' rare ' + r.rareH
        + ' | bought ' + JSON.stringify(r.bought) + ' | own lines/h ' + JSON.stringify(r.used));
    }
  }
  process.exit(0);
}
/* --only a,b: those cases and their mutants alone (a lane re-checking the cases it touched; CI runs them all). */
const ONLY = process.argv.includes('--only') ? new Set(String(process.argv[process.argv.indexOf('--only') + 1] || '').split(',')) : null;
/* --batch a:b (this file's own child): mutants a..b-1 alone, no cases. Every mutant imports its planted copy of the module tree (about
   10 MB of heap each, never freed: an ES module stays cached), so ~180 of them in one process passed CI's 2 GB default heap (run
   45005524881: heap out of memory). The parent runs them in batches of MUTANT_BATCH, each in a fresh process whose heap is freed.
   Twenty since lane/nightly-red-1128: a batch of 40 held 824 MB on GitHub's Node 20, 80% of run-all's 1,024 MB heap budget. */
const MUTANT_BATCH = 20;
const batchArg = process.argv.includes('--batch') ? String(process.argv[process.argv.indexOf('--batch') + 1] || '') : null;
const [bFrom, bTo] = batchArg ? batchArg.split(':').map(Number) : [0, Infinity];
if (!batchArg) {
  for (const [cn, fn] of Object.entries(cases)) {
    if (ONLY && !ONLY.has(cn)) continue;
    let why = null;
    try { why = await fn(M); } catch (e) { why = 'threw ' + (e && e.stack || e); }
    R.ok(!why, cn + ': ' + why);
  }
}
casesDone(R);
const chosen = [];
mutants.forEach((mu, i) => {
  if ((ONLY && !ONLY.has(mu.case)) || process.argv.includes('--cases')) return;
  if (!cases[mu.case]) { if (!batchArg) R.ok(false, 'mutant "' + mu.name + '" names no case ' + mu.case); return; }
  chosen.push(i);
});
let caught = 0;
if (batchArg) {
  for (const i of chosen) {
    if (i < bFrom || i >= bTo) continue;
    const mu = mutants[i];
    caught++;
    const p = plant(mu.edits);
    try {
      let why = null;
      /* A planted copy that cannot even load is a broken mutant, not a caught one. */
      const PM = await load(p.root);
      try { why = await cases[mu.case](PM); } catch (e) { why = 'threw ' + e.message; }
      R.ok(caughtBy(why), 'mutant "' + mu.name + '" was NOT caught by ' + mu.case + missWhy(why));
    } finally { p.done(); }
  }
} else {
  const { spawnSync } = await import('node:child_process');
  const self = new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
  for (let a = 0; a < mutants.length; a += MUTANT_BATCH) {
    const mine = chosen.filter((i) => i >= a && i < a + MUTANT_BATCH);
    if (!mine.length) continue;
    const r = spawnSync(process.execPath, [...process.execArgv, decodeURIComponent(self), '--batch', a + ':' + (a + MUTANT_BATCH), ...(ONLY ? ['--only', [...ONLY].join(',')] : [])], { stdio: 'inherit' });
    R.ok(r.status === 0, 'mutants ' + a + '..' + (a + MUTANT_BATCH - 1) + ': the batch exited ' + r.status + (r.signal ? ' (' + r.signal + ')' : ''));
    caught += mine.length;
  }
}
if (!R.fails.length) {
  if (batchArg) console.log('  batch ' + batchArg + ': ' + caught + ' mutants caught');
  else console.log('  ' + Object.keys(cases).filter((c) => !ONLY || ONLY.has(c)).length + ' cases, ' + caught + ' mutants caught');
}
R.finish();
