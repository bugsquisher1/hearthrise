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
//    12-targets 8.4 item 4; the Risk pick that replaces it is first-hour-roads' and AW-99's)
//   tutorial-second-hero   a second hero skips the knowledge cards and keeps the ones that set its own state
//   tutorial-no-wall       no Got it recorder or shell facts: never a wall; no card names an empty slot
//   tutorial-never-backward  town -> Thicket -> town -> Sewer -> town -> Cellar, reloading between:
//                          the pointer never moves back (#58, Andy 10-22)
//   coach-gear-by-level    "What next" names the next gear at the next Level, only pieces a player can get
//                          and the role wears (Tyler 2026-10-24: gear is worn by the hero's Level)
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

const V = sourceQuery(ROOT);
const SEWER = ['drain_rat', 'sump_slime', 'culvert_bat', 'cistern_spider', 'kobold_tosher', 'rat_king'];

async function load(root) {
  const M = await loadCore(root);
  const imp = (p) => import(pathToFileURL(join(root, p)).href + V);
  M.maps = await imp('src/data/world/maps/index.js');
  M.terrain = await imp('src/data/world/terrain.js');
  M.mapc = await imp('src/world/core/map-compile.js');
  M.sets = await imp('src/data/world/atlas-sets.js');
  M.classes = await imp('src/data/monster-classes.js');
  M.tut = await imp('src/data/hunt-tutorial.js');
  M.hunts = await imp('src/data/hunts.js');
  M.danger = await imp('src/data/danger.js');
  M.recruits = await imp('src/data/recruits.js');
  M.hl = await imp('src/shell/hunt-list.js');
  M.cm = await imp('src/data/condition-metrics.js');
  M.kit = await imp('src/data/start-kit.js');
  M.xp = await imp('src/core/xp.js');
  M.supplies = await imp('src/data/supplies.js');
  M.roles = await imp('src/data/hunt-roles.js');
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
  M.abilities = await imp('src/data/abilities.js');
  M.rules = await imp('src/data/rule-subjects.js');
  M.blessings = await imp('src/data/blessings.js');
  /* the ONE Blessing's price (lane/level-costs): hours of the wage at the hero's Level */
  M.wage = await imp('src/core/wage.js');
  M.sessions = await imp('src/data/hunt-sessions.js');
  M.coreModel = await imp('src/data/core-model.js');
  M.runes = await imp('src/data/runes.js');
  M.consumables = await imp('src/data/consumables.js');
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
  const read = (id) => (f.read instanceof Set ? set({ read: new Set([...f.read, id]) }) : null);
  const at = (id, pct) => (s) => (s && s.id === id ? { ...s, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: pct }] } : s);
  const save = (slots) => set({ slots, stored: slots.map((s) => (s ? { type: s.type, id: s.id, conditions: s.conditions } : null)) });
  const RATS = 'cellar_giant_rats', WOLVES = 'thicket_gray_wolves', PUPS = 'thicket_gray_whelps', BRIARS = 'thicket_briarcoats';
  const press = {
    /* TAMSIN FIRST (designer 2026-11-10): her rats taken before the first hunt, counted in it, paid on the way back with a helmet to wear */
    tamsins_rats: () => set({ tally: tallyFact([[RATS, 0]], []) }),
    rats_count: () => set({ tally: tallyFact([[RATS, 25, true]], []) }),
    tamsin_owes: () => set({ huntId: null, endReason: 'left', tally: tallyFact([], [RATS]), upgrades: ['bronze_helm'] }),
    equip_upgrades: () => set({ upgrades: [] }),
    back_down: () => set({ huntId: 'mill_cellar', endReason: null }),
    to_the_cellar: () => set({ huntId: 'mill_cellar', visited: new Set([...f.visited, 'mill_cellar']) }),
    first_kill: () => set({ levelXp: 3 }),
    first_level: () => L(2),
    plant_land: () => set({ tradeXp: { ...(f.tradeXp || {}), farming: 28 }, landPlanted: true }),
    bar_intro: () => { read('bar_intro'); L(3); },
    add_skill: () => read('add_skill'),
    why_it_waits: () => read('why_it_waits'),
    spell_runes: () => save(f.slots.map((s) => (s && s.type === 'ability' && s.usable === false
      ? { ...s, usable: true, store: (f.store.find((r) => r.partner === M.abilities.ABILITIES[s.id].rune) || {}).id } : s))),
    food_when: () => save(f.slots.map(at('cooked_shrimp', 45))),
    food_order: () => save(f.slots.map(at('salted_shrimp', 45))),
    /* the player takes the offer: the spell into the card's empty slot, its store rune on (the server: it can fire) */
    first_spell: () => {
      const c = M.tut.cardFor(M.tut.currentCard(f), f);
      const spell = /data-id="([a-z_]+)"/.exec(c.hooks.join(' '))[1], store = /data-store="([a-z_]+)"/.exec(c.hooks.join(' '))[1];
      const slots = f.slots.slice();
      slots[c.barSlot] = { type: 'ability', id: spell, store, conditions: [], enabled: true, usable: true, count: null };
      save(slots);
    },
    earn_the_thicket: () => L(5),
    leave_cellar: () => set({ huntId: null, endReason: 'left', sellable: 5 }),
    sell_loot: () => set({ sellable: 0 }),
    loot_rules: () => set({ lootRules: { rat_tail: 'sell' } }),
    cook_catch: () => set({ tradeXp: { ...(f.tradeXp || {}), cooking: 30 }, staminaMs: 8 * 3600000 }),
    styles: () => read('styles'),
    bless: () => set({ blessings: { ...f.blessings, held: f.blessings.of, prices: [] } }),
    /* the Roads (switch on): Spend as suggested spends every point left */
    talent_point: () => set({ talents: { ...f.talents, left: 0 } }),
    tamsins_task: () => set({ tally: tallyFact([[PUPS, 0]], [RATS]) }),
    into_the_thicket: () => set({ huntId: 'meadowbrook_thicket', endReason: null, visited: new Set([...f.visited, 'meadowbrook_thicket']), sellable: null }),
    help_page: () => read('help_page'),
    tamsin_pays: () => { L(9); set({ huntId: null, endReason: 'left', tally: tallyFact([], [RATS, PUPS, WOLVES, BRIARS]), sellable: 0, staminaMs: 30 * 60000 }); },   // the day's hunting is behind it: Cook your catch waits for that
    /* ...and the hero hunts on until its stamina runs out: the day-one town cards wait for that end (plan L08, retention R3) */
    save_setup: () => set({ presets: 1, endReason: 'stamina' }),
    /* Level 7 is the day-one goals' Level (lane/b-first-hour): paid at 7, the hero meets "Make your own runes" next.
       Its press: a rune of the bar's spell family made and carried. */
    own_runes: () => {
      const s = f.slots.find((x) => x && x.type === 'ability' && M.abilities.ABILITIES[x.id] && M.abilities.ABILITIES[x.id].rune);
      set({ carried: { ...f.carried, [M.abilities.ABILITIES[s.id].rune]: 45 } });
    },
    /* the Weighhouse at Level 5 (market release 1): read, its Got it */
    weighhouse: () => read('weighhouse'),
  };
  /* THE SEWER BETWEEN THE CELLAR AND THE THICKET (owner 2026-12-22): once town has no card left the hero goes below (its party's cards on the way are
     first-hour-roads'), eats there, so "Eat on time" comes (the two read-on-sight cards it meets are read), and comes home at the Thicket's floor. */
  const below = () => {
    if (f.huntId === 'millrace_sewer') { L(M.HUNTS.meadowbrook_thicket.band[0]); set({ huntId: null, endReason: 'left', supplies: [] }); return true; }
    if (f.huntId || f.charLevel < M.HUNTS.millrace_sewer.band[0] || f.visited.has('millrace_sewer')) return false;
    set({ huntId: 'millrace_sewer', endReason: null, visited: new Set([...f.visited, 'millrace_sewer']), sellable: null,
      supplies: [{ item: 'cooked_shrimp', source: 'own', count: 6 }], read: f.read instanceof Set ? new Set([...f.read, 'first_eat', 'fight_settings']) : f.read });
    return true;
  };
  for (let n = 0; n < 60; n++) {
    const c = M.tut.currentCard(f);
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
    const at = (charLevel, more) => M.tut.nextGoal({ charLevel, role: 'tank', skillLevel: charLevel, defenseXp: 90, land: { planted: 0, ready: {} }, inParty: false, gold: 0, slotCost: 50000, slotsOwned: 2, roster: roster(2), visited: new Set(), staminaMs: 28800000, refill: null, tally: { held: 1 }, home: null,
      /* the ground the Hunts window recommends (src/shell/hunt-list.js advisedHunt: the server's pay) */
      advised: charLevel < 5 ? 'mill_cellar' : 'wickstead', ...more });
    const THICKET = 'meadowbrook_thicket', WICK = 'wickstead', GLADE = 'mosslight_glade', WARRENS = 'coppercap_warrens', CUT = 'bellstone_cut';
    const walk = [
      /* Level, the facts of the stop, what the card's one line must say */
      /* one hero first (Tyler RD-Q6 a): the server's recruit press, once ready, leads the line */
      ['one hero, the recruits ready', 10, { roster: roster(1), gold: 15000, visited: new Set([THICKET]), recruits: { ready: true, count: 3, level: 10 } }, 'Open Heroes and recruit 3 heroes'],
      /* BETTER GEAR AT MOST FIVE LEVELS AHEAD (designer, 12-targets 22.9, lane/pace-20plus; QA pass 13: a Level 5 was told Mosslight Glade, 11 over
         it): the Glade (16) is named from 11, so at 10 the party for the advised ground leads and no gear line is said */
      ['two heroes, the Glade six Levels up', 10, { gold: 15000, visited: new Set([THICKET, WICK]) }, 'Find a party for Wickstead'],
      ['two heroes, the Glade unwalked', 11, { gold: 15000, visited: new Set([THICKET, WICK]) }, 'Better gear: Mosslight Glade, Level 16'],
      ['the Glade walked, 41k: the hero, never the Farmstead', 17, { gold: 41172, visited: new Set([THICKET, WICK, GLADE, WARRENS]), home: { owned: true, next: { name: 'Farmstead', gold: 2500, items: [{ id: 'normal_log', qty: 40 }] } } }, 'Next goal: a third hero slot, 50,000 gp'],
      ['the purse is there', 18, { gold: 50000, visited: new Set([THICKET, WICK, GLADE]) }, 'Buy a third hero slot for 50,000 gp'],
      /* an empty slot with the purse for the next one: the recruits, never a sale (lane/c-hollow-proofs: at 15,000 gp the purse was too short for any
         offer, so the mutant that sells a slot past an empty one escaped once its plant could load) */
      ['the purse is there, the recruits ready', 18, { gold: 50000, roster: roster(1), visited: new Set([THICKET, WICK, GLADE]), recruits: { ready: true, count: 3, level: 10 } }, 'Open Heroes and recruit 3 heroes'],
      ['the Glade walked, the Warrens fifteen Levels up: no dare', 17, { gold: 1000, slotCost: 200000, slotsOwned: 3, roster: roster(3), visited: new Set([GLADE]) }, 'Find a party for Wickstead'],
      ['the same at sixteen', 16, { gold: 1000, slotCost: 200000, slotsOwned: 3, roster: roster(3), visited: new Set([GLADE]) }, 'Find a party for Wickstead'],
      ['out of stamina, gold in hand', 20, { gold: BLOCK.price + 3000, slotCost: 200000, slotsOwned: 3, roster: roster(3), visited: new Set([GLADE, WARRENS]), staminaMs: 60000, refill: BLOCK }, TOP_UP],
      /* Bellstone Cut (24-35) opened between the Glade and the Warrens (v0.3.21): its iron is the best a 27 may walk to, so it leads the card until
         this hero has been there; the tally's stop is a hero who has */
      ['the Cut unwalked', 27, { gold: 1000, slotCost: 200000, slotsOwned: 3, roster: roster(3), visited: new Set([GLADE, WARRENS]), tally: { held: 0, paid: 0, weight: true } }, 'Better gear: Bellstone Cut, Level 24'],
      ['no task held, past the Sewer', 27, { gold: 1000, slotCost: 200000, slotsOwned: 3, roster: roster(3), visited: new Set([GLADE, WARRENS, CUT]), tally: { held: 0, paid: 0, weight: true } }, 'Take a task on Tamsin\'s Tally (Q)'],
      /* THE GLADE'S RUNG: the longest stretch with nothing new to wear ends at Level 22, on a piece made from what the Glade drops */
      ['nothing to buy: the gear', 21, { inParty: true, gold: 1000, slotCost: 200000, slotsOwned: 3, roster: roster(3), visited: new Set([GLADE, WARRENS]), land: null }, 'Next gear at Level 22: Houndskin Cloak (Mosslight Glade)'],
    ];
    for (const [what, lv, more, want] of walk) {
      const g = at(lv, more);
      if (!g || g.text !== want) return what + ' (Level ' + lv + '): the card reads ' + JSON.stringify(g && g.text) + ', wanted ' + JSON.stringify(want);
      if (!Array.isArray(g.also) || g.also.includes(g.text)) return what + ': the rest of the goals read ' + JSON.stringify(g.also);
      if (!/^goal_[a-z0-9_]+$/.test(g.id)) return what + ': the id ' + g.id + ' is not a coach key';
    }
    /* NO SALE PAST AN EMPTY SLOT, in any of the card's lines (the free hero leads, so the first line alone could not tell: lane/c-hollow-proofs) */
    const emptyFull = at(18, { gold: 50000, roster: roster(1), visited: new Set([THICKET, WICK, GLADE]) });
    if ([emptyFull.text, ...emptyFull.also].some((x) => /hero slot for/.test(x))) return 'with a slot empty and the purse full the card sells a slot: ' + JSON.stringify([emptyFull.text, ...emptyFull.also]);
    /* the walk's every stop is doable with what the stop holds: each ground it names is a real, open, row; a press it names is a real window */
    for (const hunt of [GLADE, CUT, WARRENS]) if (!M.HUNTS[hunt] || M.HUNTS[hunt].staged) return hunt + ' is named and not open';
    /* the empty land, which led the card for a hunter, waits behind every goal with a press */
    const hunter = at(17, { gold: 41172, visited: new Set([GLADE, WARRENS]) });
    if (/Plant a seed/.test(hunter.text) || !hunter.also.some((t) => /^Plant a seed on the Farm/.test(t))) return 'empty land reads ' + JSON.stringify(hunter);
    /* ready crops are named after the day's goals (12-targets 24.2, QA pass 16 B: "Harvest 5 Turnip plots" led seven mornings; a harvest is a
       press with nothing to decide, so it never stands over a goal) */
    const ripe = at(17, { gold: 41172, visited: new Set([GLADE, WARRENS]), land: { planted: 2, ready: { turnip: 2 } } });
    if (/^Harvest/.test(ripe.text) || !ripe.also.some((x) => /^Harvest 2 Turnip plots on the Farm/.test(x))) return 'ready crops read ' + JSON.stringify([ripe.text, ...ripe.also]);
    /* a party hears the step for the party, and no pitch */
    const inParty = at(12, { inParty: true, visited: new Set([THICKET]), gold: 0 });
    /* (12-targets 22.6: one name an answer. The better gear is the Glade, the list's own tag, and no ground past it is named while it is new) */
    if ([inParty.text, ...inParty.also].some((t) => /Invite|Find a party|Next ground|Next Hunting Ground/.test(t)) || ![inParty.text, ...inParty.also].includes('Better gear: Mosslight Glade, Level 16')) return 'in a party it reads ' + JSON.stringify(inParty);
    const walked = at(17, { visited: new Set([THICKET, WICK, GLADE]) });
    if (![walked.text, ...walked.also].includes('Next Hunting Ground: Bellstone Cut, Level 24+')) return 'with the Glade walked it reads ' + JSON.stringify(walked);
    /* ...and at 5 the next ground is said, never a gear ground past five Levels up (12-targets 22.9), in no line of the card */
    const five = at(5, { visited: new Set([THICKET]), advised: THICKET });
    const sixUp = at(10, { gold: 15000, visited: new Set([THICKET, WICK]) });
    if (![five.text, ...five.also].includes('Next Hunting Ground: Wickstead, Level 12+') || [five, sixUp].some((g) => [g.text, ...g.also].some((t) => /^Better gear/.test(t)))) return 'at 5 and 10 it reads ' + JSON.stringify([five, sixUp]);
    /* a hero in its first Levels, before its recruits, hears no pitch (lane/a-party-coach-card) */
    const cellar = at(3, { visited: new Set(['mill_cellar']) });
    if ([cellar.text, ...cellar.also].some((t) => /^Find a party for/.test(t))) return 'a lone Level 3 hears a party pitch: ' + JSON.stringify(cellar);
    /* a stamina quote the purse can't pay, or a hero with plenty left, says nothing */
    const tops = (more) => whatNext(at(20, { visited: new Set([GLADE, WARRENS]), refill: BLOCK, ...more })).includes('beside stamina');
    if (tops({ gold: BLOCK.price - 1, staminaMs: 60000 }) || tops({ gold: BLOCK.price + 3000, staminaMs: 1800000 })
        || tops({ gold: BLOCK.price + 3000, staminaMs: 60000, refill: { available: false, why: 'block_limit', price: null, blockMs: BLOCK.blockMs } })
        || !tops({ gold: BLOCK.price, staminaMs: 60000 })) return 'the stamina line speaks at the wrong time';
    /* the card draws one goal and keeps the rest behind More; shut until pressed */
    const { coachHtml, actCoach } = await import(pathToFileURL(join(M.root, 'src/shell/launcher-coach.js')).href + V);
    const reader = { read: () => null, record: { residue: {} }, setResidue: () => {} };
    const html = coachHtml(reader, hunter, false);
    if (!/<span class="hs-coach-text">Next goal: a third hero slot, 50,000 gp/.test(html) || !/data-hs-act="coach-more"/.test(html) || !/class="hs-coach-also" hidden/.test(html) || !html.includes('Plant a seed on the Farm')) return 'the card draws ' + html;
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
       once the works are open, the next work at the server's quote; never one the purse does not cover, never without the server's hall_works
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
    const step = 'Better gear: Mosslight Glade, Level 16';
    /* day two, 500,000 gold, no House: the House leads, over the step up */
    const day2 = at();
    if (!day2 || day2.text !== 'Buy the House (E)' || !day2.also.includes(step)) return 'day two with ' + houseGold + ' covered reads ' + JSON.stringify(all(day2));
    if (all(day2).filter((x) => /House/.test(x)).length !== 1) return 'the House is said twice: ' + JSON.stringify(all(day2));
    /* short of it: the House is not named (it is no goal yet), the step up leads */
    const short = at({ gold: houseGold - 1 });
    if (all(short).some((x) => /House/.test(x)) || short.text !== step) return 'one gold short reads ' + JSON.stringify(all(short));
    /* a deed that asks for materials is no gold goal: it keeps its old place behind the step up */
    if (at({ home: farm }).text !== step) return 'the Farmstead leads the line: ' + JSON.stringify(all(at({ home: farm })));
    /* the House hidden (the Path has not opened it), or no hall_works section: nothing leads from the hall */
    if (at({ shown: (id) => id !== 'house' }).text !== step) return 'a hidden House leads the line';
    if (at({ works: null }).text !== step) return 'with no hall_works section the hall leads the line';
    /* what is wrong now still comes first: no armor */
    if (at({ defenseXp: 0 }).text !== 'Buy gloves or a belt in the Shop to train Defense') return 'the hall goal stands over the armor line';
    /* THE WORKS, OPEN: the next work at the server's quote leads; short of it, no work line at all */
    const want = 'Build the next hall work for ' + workGold.toLocaleString('en-US') + ' gp (E)';
    const built = at({ home: farm, works: open, gold: workGold + 1000 });
    if (!built || built.text !== want) return 'the works open with ' + workGold + ' covered reads ' + JSON.stringify(all(built));
    if (all(at({ home: farm, works: open, gold: workGold - 1 })).some((x) => /hall work/.test(x))) return 'a work the purse does not cover is named';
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
    if (!card || card.text !== want) return 'from the server\'s sections What next reads ' + JSON.stringify(card && all(card));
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
          if (g.map === 'millrace_sewer' && !m.row.spawns.some(([x, y]) => x === s.x && y === s.y)) {
            return g.id + ': spawn ' + s.x + ',' + s.y + ' is missing from the map row\'s spawns';
          }
        }
      }
    }
    return null;
  },
  'formation-rows': (M) => {
    const bad = M.classes.auditRoster(M.MONSTERS);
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
  'cellar-solo-first-kill': (M) => {
    /* Tutorial step 2 on the real core: a fresh Level-1 hero (a weak swing: 60% to hit, max 2) alone in the
       cellar ground kills a rat inside two minutes and does not die. */
    const r = playSewer(M, [{ role: 'tank', maxHit: 2, acc: 600, element: '', bar: [] }], 60, 1, 'mill_cellar', 1);
    console.log('    cellar solo: pulls ' + r.pulls.map((p) => p.pocket + '@' + Math.round(p.at / 1000) + 's').join(' ') + ' | kills ' + JSON.stringify(r.kills) + ' | falls ' + r.falls);
    if (!(r.kills.rat >= 1)) return 'a fresh hero killed no rat in the cellar in two minutes';
    return r.falls ? 'a fresh hero died in the cellar' : null;
  },
  /* A CARD THAT ASKS NEVER WALLS (first-hour play 2026-10-31): a hero who only watches gets Cash in at the Thicket's floor,
     the skipped lessons come back in the Thicket (Tyler: the bar is taught during combat), and each has its Got it. A bow
     with nothing loaded says so before the wait for a first kill that would never come. */
  'first-hour-never-walls': async (M) => {
    const K = tutKit(M, null, M.kit.START_EQUIPMENT.weapon, M.kit.START_EQUIPMENT.shield);
    const floor = M.tut.HUNT_TUTORIAL.find((r) => r.id === 'earn_the_thicket').text.match(/Level (\d+)/)[1] * 1;
    const fresh = (L, more) => tutAt(M, K, L, { levelXp: M.xp.charXpForLevel(L), huntId: 'mill_cellar', visited: new Set(['mill_cellar']), ...(more || {}) });
    const id = (f) => (M.tut.currentCard(f) || {}).id;
    /* the farm card waits for town (audit 2026-11-18 A4), so a watcher's first lesson is the bar */
    if (id(fresh(floor - 1)) !== 'bar_intro') return 'a watcher under the floor is on ' + id(fresh(floor - 1));
    if (id(fresh(floor)) !== 'leave_cellar') return 'a watcher at the Sewer floor is on ' + id(fresh(floor)) + ', not Cash in';
    const sewer = fresh(floor + 1, { huntId: 'millrace_sewer', visited: new Set(['mill_cellar', 'millrace_sewer']) });
    if (id(sewer) !== 'bar_intro') return 'the lessons skipped in the Cellar did not come back in the Sewer: ' + id(sewer);
    /* ...and the farm card skipped in town comes back in town after the Sewer */
    const homeFromSewer = tutAt(M, K, floor + 1, { levelXp: M.xp.charXpForLevel(floor + 1), visited: new Set(['mill_cellar', 'millrace_sewer']), read: new Set(['styles']) });
    if (id(homeFromSewer) !== 'plant_land') return 'home from the Sewer with the land bare, the card is ' + id(homeFromSewer) + ', not Plant your land';
    /* Got it on each asking card moves on, in order, with nothing else done */
    let f = fresh(floor - 1);
    const seen = [];
    for (let n = 0; n < 12; n++) {
      const c = M.tut.currentCard(f);
      if (!c || !c.gotIt) { if (c && c.id !== 'earn_the_thicket') return 'after Got it on ' + seen.join(', ') + ' the chain stops on ' + c.id; break; }
      seen.push(c.id);
      f = { ...f, read: new Set([...f.read, c.id]) };
    }
    for (const want of ['bar_intro']) if (!seen.includes(want)) return want + ' was not on the way past: ' + seen.join(', ');
    if (seen.includes('plant_land')) return 'Plant your land came in the first hunt (it waits for town): ' + seen.join(', ');
    for (const later of ['first_spell', 'help_page']) if (seen.includes(later)) return later + ' came in the first hunt (it waits for the Sewer): ' + seen.join(', ');
    /* town: every asking card has its way past too: at the Sewer's floor down to an empty coach (the party's own cards take over), and at the
       Thicket's floor up to the Thicket's Enter */
    const thicketFloor = M.HUNTS.meadowbrook_thicket.band[0];
    let t = tutAt(M, K, floor, { levelXp: M.xp.charXpForLevel(floor), visited: new Set(['mill_cellar']), sellable: 3 });
    t = { ...t, read: new Set(seen) };
    /* each card's Got it is the shell's (launcher.js actCoach): a read for one that teaches or asks, a hide for this visit for one the server
       finishes (Sell junk since the retention dive 2026-11-20: Got it means later, not never) */
    const readsDone = (d) => d.kind === 'read' || (d.kind === 'any' && d.of.some(readsDone));
    let reachedThicket = false;
    for (let n = 0; n < 14; n++) {
      const c = M.tut.currentCard(t);
      if (!c && t.charLevel < thicketFloor) { t = { ...t, charLevel: thicketFloor, levelXp: M.xp.charXpForLevel(thicketFloor), visited: new Set([...t.visited, 'millrace_sewer']) }; continue; }
      if (!c) return 'the town chain ended with no Thicket card';
      if (c.id === 'into_the_thicket') { reachedThicket = true; break; }
      t = c.gotIt || readsDone(c.done) ? { ...t, read: new Set([...t.read, c.id]) } : { ...t, hid: new Set([...(t.hid || []), c.id]) };
    }
    if (!reachedThicket) return 'fourteen Got its in town never reached Into the Thicket: ' + (M.tut.currentCard(t) || {}).id;
    /* the food sums wait until the hero has eaten; then they ask, and Got it moves on */
    if (seen.includes('food_when')) return 'Eat on time came before the hero ate';
    /* (the Cellar's own run of lessons is read: it is over by minute 4, tests/tutorial-once.mjs TO-15, and these are heroes minutes past it) */
    const fed = (more) => fresh(floor - 1, { read: new Set(['first_eat', 'fight_settings', 'plant_land', 'bar_intro', ...M.tut.HUNT_TUTORIAL.filter((r) => r.lesson === 'cellar').map((r) => r.id)]), supplies: [{ item: 'cooked_shrimp', source: 'own', count: 6 }], ...(more || {}) });
    if (id(fed()) !== 'food_when') return 'a hero who has eaten six times is on ' + id(fed());
    /* THE FOOD LESSON WAITS FOR A HERO SPENDING FOOD (the playthrough audit 2026-11-15, F5): three meals is not six, and the audit's own hunt,
       8 meals in 2 hours of the Thicket (4 an hour, in armor on Normal), is not twelve an hour; six in ten minutes is */
    const meals = (n, ms) => fed({ supplies: [{ item: 'cooked_shrimp', source: 'own', count: n }], huntMs: ms });
    if (id(meals(3, 0)) === 'food_when') return 'Eat on time came after three meals';
    if (id(meals(8, 2 * 3600000)) === 'food_when') return 'Eat on time came at 8 meals in 2 hours (4 an hour): the audit\'s hero, who is not spending food';
    if (id(meals(6, 10 * 60000)) !== 'food_when') return 'a hero eating 6 times in 10 minutes is on ' + id(meals(6, 10 * 60000)) + ', not Eat on time';
    if (id(fed({ read: new Set(['first_eat', 'fight_settings', 'plant_land', 'bar_intro', 'food_when']) })) === 'food_when') return 'Got it does not pass Eat on time';
    /* QA pass 15: "Press slot 3" while slot 3 read Out of Cooked Shrimp: a slot the server struck is never the press */
    const struck = K.slots.map((s) => (s && s.id === 'cooked_shrimp' ? { ...s, usable: false } : s));
    if (!K.slots.some((s) => s && s.id === 'cooked_shrimp')) return 'CONTROL: the kit bar holds no Cooked Shrimp slot';
    if (id(fed({ slots: struck })) === 'food_when') return 'Eat on time asks for a press on a food slot the server struck (Out of Cooked Shrimp)';
    /* the first card on a new hero is Tamsin's rats, then the Cellar: the style waits until home from that first hunt
       (designer 2026-11-12, first-30 play: before any hunt it sent the hero into the bag, not to the Cellar) */
    if (id(tutAt(M, K, 1)) !== 'tamsins_rats') return 'a new hero starts on ' + id(tutAt(M, K, 1));
    /* short over the town (it fits 667x375 without covering the bar), the five ways inside the bag */
    const sc = M.tut.cardFor(M.tut.HUNT_TUTORIAL.find((r) => r.id === 'styles'), tutAt(M, K, 1));
    if (sc.text.split(' ').length > 10 || !sc.text.includes('Equip') || !(sc.textIn || '').includes('then Equip')) return 'the style card reads ' + JSON.stringify([sc.text, sc.textIn]);
    if (id(tutAt(M, K, 1, { read: new Set(['styles']) })) !== 'tamsins_rats') return 'after the style card comes ' + id(tutAt(M, K, 1, { read: new Set(['styles']) }));
    /* Tamsin's rats never wall the first hunt: Got it, or the Take, and the Cellar's card follows */
    if (id(tutAt(M, K, 1, { read: new Set(['styles', 'tamsins_rats']) })) !== 'to_the_cellar') return 'Got it on Tamsin\'s rats leads to ' + id(tutAt(M, K, 1, { read: new Set(['styles', 'tamsins_rats']) }));
    if (id(tutAt(M, K, 1, { read: new Set(['styles']), tally: tallyFact([['cellar_giant_rats', 0]], []) })) !== 'to_the_cellar') return 'her rats taken, the next card is not the Cellar';
    const back = tutAt(M, K, floor, { levelXp: M.xp.charXpForLevel(floor), visited: new Set(['mill_cellar']), sellable: 3, read: new Set(seen.concat('styles')), blessings: tutAt(M, K, floor).blessings });
    /* RD-Q3 a (only Bold dies; lane/first-hour-rewrite): back from the Cellar on Steady the first card is the sale, and the Blessing card waits
       for a hero who can die (Bold in its plan, or a death on record) */
    if (id(back) !== 'sell_loot') return 'back from the Cellar the first card is ' + id(back) + ', not Sell junk';
    if (id({ ...back, danger: { risk: 'bold', held: {}, playing: null } }) !== 'bless') return 'back from the Cellar on Bold the first card is ' + id({ ...back, danger: { risk: 'bold', held: {}, playing: null } }) + ', not the Blessings';
    /* the bow: the worn set says nothing is loaded (fact `ammo`); unknown says nothing */
    const B = tutKit(M, null, 'practice_bow', null);
    const bow = (more) => tutAt(M, B, 1, { ammo: null, ...(more || {}) });
    const town = bow({ visited: new Set(['mill_cellar']), read: new Set(['styles', 'tamsins_rats']) }), said = M.tut.cardFor(M.tut.currentCard(town), town);
    if (said.id !== 'load_shot' || !said.text.includes('press Bronze Arrows, then Put on the bar.') || !said.hooks.some((h) => h.includes('data-item="bronze_arrows"'))) return 'a bow with nothing loaded in town reads ' + JSON.stringify(said);
    /* and before the first kill that would never come */
    if (id(bow({ huntId: 'mill_cellar', visited: new Set(['mill_cellar']), read: new Set(['styles']) })) !== 'load_shot_hunt') return 'a bow with nothing loaded in a hunt is on ' + id(bow({ huntId: 'mill_cellar', visited: new Set(['mill_cellar']) }));
    const S = { read: new Set(['styles', 'tamsins_rats']) };
    if (id(bow({ ...S, ammo: 'bronze_arrows' })) !== 'to_the_cellar') return 'a loaded bow is on ' + id(bow({ ...S, ammo: 'bronze_arrows' }));
    if (id(bow({ ...S, ammo: undefined })) !== 'to_the_cellar') return 'a worn set the server never sent walls the coach: ' + id(bow({ ...S, ammo: undefined }));
    if (id(bow({ ...S, slots: [...B.slots, { type: 'attack_with_item', id: 'bronze_arrows', conditions: [], enabled: true, usable: true, count: 50 }] })) !== 'to_the_cellar') return 'arrows on the bar still read as nothing to shoot';
    if (id(tutAt(M, K, 1, { ...S, ammo: null })) !== 'to_the_cellar') return 'a sword with no ammo is told it has nothing to shoot';
    /* A spell costs runes: the ring walks deeper as the player goes (deepest first; launcher.js ringPlan takes the first on screen) */
    const off = fresh(floor + 1, { huntId: 'meadowbrook_thicket', visited: new Set(['mill_cellar', 'meadowbrook_thicket']), read: new Set(seen) });
    const offer = M.tut.cardFor(M.tut.currentCard(off), off);
    if (offer.id !== 'first_spell' || !/data-store/.test(offer.hooks[0]) || !/data-id/.test(offer.hooks[1]) || !/data-tab/.test(offer.hooks[2])) return 'A spell costs runes rings ' + JSON.stringify(offer.hooks);
    /* the press it names is a tab Configure action has (Spells, Food & drink, Ammo): "then Runes" named none (designer re-read 2026-11-11) */
    if (!offer.text.includes(', open Spells, ') || /open Runes/.test(offer.text)) return 'the spell offer names a tab that is not there: ' + offer.text;
    return null;
  },
  /* TAMSIN FIRST (designer 2026-11-10, the first ten minutes, played: the quit minute was 9). Her Cellar rats are taken before the first hunt, counted
     inside it, paid with a helmet the hero wears at once, and the second trip down says when the Cellar ends (its endsAtLevel, never "safe to
     close": audit 2026-11-29 R-01, the casual's night ended minutes after that close). Every card is read off the server's tally: the held
     row's own done, the day's pays. */
  'tamsin-first': async (M) => {
    const imp = (p) => import(pathToFileURL(join(M.root, p)).href + V);
    const { ringPlan } = await imp('src/shell/launcher-coach.js');
    const { tutorialFactsOf } = await imp('src/session/tutorial-sections.js');
    const { MONSTERS } = await imp('src/data/monsters.js');
    const RATS = 'cellar_giant_rats', WOLVES = 'thicket_gray_wolves';
    const rats = M.tally.tallyTask(RATS);
    /* the count the designer measured inside the first hunt (24 to 29 rats at hunt minute 5 to 6); the gold is the scale-ground rule (lane/prices-wage-hours: 350 per mille of the task's wage hours), so it is read from the data, only required to be paid */
    if (rats.count !== 9 || !(rats.gold > 0)) return 'her Cellar task asks ' + rats.count + ' rats for ' + rats.gold + ' gp, the Cellar ends at Level 5 after 18 kills, 3 in 4 of them rats, so 9 (lane/cellar-pace; tests/tally-first-task-fits.mjs)';
    /* "she pays you gold and a helmet": her Cellar pieces are a helmet in every weight, each worn at Level 1 */
    const cellar = Object.values(M.grounds.HUNT_GROUNDS).find((g) => g.hunt === rats.hunt);
    const kinds = new Set(cellar.pockets.flatMap((p) => [...(p.spawns || []), ...(p.pack || [])].map((s) => s.monster)));
    const pieces = [...kinds].flatMap((k) => (MONSTERS[k].drops || []).filter((d) => d.band === 'scarce').map((d) => M.items.ITEMS[d.id])).filter((it) => it && it.type === 'armor');
    const weights = new Set(pieces.map((it) => M.coreModel.ARMOUR_WEIGHT[it.armourClass]));
    if (pieces.length < 3 || pieces.some((it) => it.slot !== 'helmet' || (it.reqLv || 1) > 1) || !M.tally.TALLY_RULES.weights.every((w) => weights.has(w))) {
      return 'her Cellar pick is not a helmet worn at Level 1 in every weight: ' + pieces.map((it) => it.n + '/' + it.slot + '/' + it.reqLv).join(', ');
    }
    const K = tutKit(M, 'tank');
    const lessons = ['styles', 'plant_land', 'bar_intro'];
    const at = (L, more) => tutAt(M, K, L, { levelXp: L > 1 ? M.xp.charXpForLevel(L) : 0, read: new Set(lessons), ...(more || {}) });
    const said = (f) => { const c = M.tut.currentCard(f); return c ? M.tut.cardFor(c, f) : null; };
    const id = (f) => (said(f) || {}).id || null;
    const inCellar = { huntId: 'mill_cellar', visited: new Set(['mill_cellar']) };
    /* 1. before the first hunt, and only then */
    const ask = said(at(1));
    if (!ask || ask.id !== 'tamsins_rats' || !ask.text.includes(rats.label) || !ask.gotIt) return 'a new hero in town reads ' + JSON.stringify(ask && [ask.id, ask.text]);
    const way = ringPlan(ask, { open: (w) => w === 'tally', weight: false });
    if (!way[0] || !way[0].includes('[data-hs-act="take"][data-task="' + RATS + '"]')) return 'her card rings ' + JSON.stringify(way) + ', not the Take on her rats';
    if (ringPlan(ask, { open: () => false })[0] !== '.hs-launchers [data-hs-open="tally"]') return 'with her window shut the card does not ring her icon';
    if (id(at(3, { visited: new Set(['mill_cellar']) })) === 'tamsins_rats') return 'a hero who has hunted is sent back to her rats';
    /* 2. in the Cellar the count has a card, and "After the Cellar" keeps for the second trip */
    if (id(at(3, { ...inCellar, tally: tallyFact([[RATS, 4]], []) })) !== 'rats_count') return 'her count running, the Cellar reads ' + id(at(3, { ...inCellar, tally: tallyFact([[RATS, 4]], []) }));
    /* 3. the count done: ahead of every lesson, even for a hero who pressed nothing; the server's done, never this build's count */
    const owed = said(tutAt(M, K, 3, { ...inCellar, read: new Set(), tally: tallyFact([[RATS, 25, true]], []) }));
    /* (it says to stay: the Cellar ends itself a minute or two later, so nothing points at Leave hunt; Tyler 2026-12-19, one trip) */
    if (!owed || owed.id !== 'tamsin_owes' || owed.anchor !== 'world' || !/Keep hunting/.test(owed.text) || !owed.holdOpen) return 'her count done, the Cellar reads ' + JSON.stringify(owed && [owed.id, owed.anchor, owed.holdOpen]);
    const old = { held: 1, paid: 0, weight: true, paidTasks: [], tasks: { [RATS]: { kills: 40, target: 120, done: false } } };
    if (id(at(3, { ...inCellar, tally: old })) !== 'rats_count') return 'a row held at the old count of 120 with 40 kills reads ' + id(at(3, { ...inCellar, tally: old })) + ' (the card follows the server\'s done)';
    if (id(at(6, { huntId: 'meadowbrook_thicket', visited: new Set(['mill_cellar', 'meadowbrook_thicket']), tally: tallyFact([[RATS, 25, true]], []) })) === 'tamsin_owes') return 'a Level 6 hero in the Thicket is told to leave for her rats';
    /* 4. paid: the helmet first, then back down, the Cellar ringed */
    const paid = tallyFact([], [RATS]);
    if (id(at(3, { visited: new Set(['mill_cellar']), tally: paid, upgrades: ['bronze_helm'] })) !== 'equip_upgrades') return 'paid a helmet, the town card is not Wear what you found';
    const down = said(at(3, { visited: new Set(['mill_cellar']), tally: paid }));
    if (!down || down.id !== 'back_down' || !/^Open Hunts, pick the Mill Cellar and press Enter\.$/.test(down.text)) return 'paid and dressed, the town card reads ' + JSON.stringify(down && [down.id, down.text]);
    if (!ringPlan(down, { open: (w) => w === 'hunts' }).some((q) => q.includes('data-hunt="mill_cellar"'))) return 'Back down rings ' + JSON.stringify(ringPlan(down, { open: (w) => w === 'hunts' }));
    if (id(at(5, { visited: new Set(['mill_cellar']), tally: paid, sellable: 0 })) === 'back_down') return 'a Level 5 hero is sent back down';
    /* 5. the second trip: the Cellar's own end leads. A hero who never took her rats reads the first trip's words */
    const second = said(at(3, { ...inCellar, tally: paid }));
    const END = cellar.endsAtLevel;
    if (!Number.isInteger(END)) return 'CONTROL: the Cellar has no endsAtLevel to name';
    if (!second || second.id !== 'earn_the_thicket' || !second.text.startsWith('Hunt here until Level ' + END + '. Next Hunting Ground: ') || /close the game/i.test(second.text)) {
      return 'the second trip reads ' + JSON.stringify(second && [second.id, second.text]) + ', want the Cellar\'s own end at Level ' + END;
    }
    const never = said(at(3, inCellar));
    if (!never || never.id !== 'earn_the_thicket' || !never.text.startsWith('Hunt here until Level')) return 'a hero without her rats reads ' + JSON.stringify(never && [never.id, never.text]);
    /* 6. her rats are not her wolves: the Thicket's task is still asked for, and its pay still waited for */
    const townUp = { visited: new Set(['mill_cellar']), read: new Set([...lessons, 'sell_loot', 'add_skill', 'weighhouse']), blessings: { ...at(8).blessings, held: 3, prices: [] } };
    if (id(at(8, { ...townUp, tally: paid })) !== 'tamsins_task') return 'her rats paid, the wolves\' card is passed by: ' + id(at(8, { ...townUp, tally: paid }));
    /* ...at the Thicket's floor, never under it: at the Sewer's Levels neither the wolves nor their pay is spoken of (2026-12-22) */
    for (const L of [5, 7]) if (id(at(L, { ...townUp, tally: paid })) !== null) return 'a Level ' + L + ' hero in town, under the Thicket, is on ' + id(at(L, { ...townUp, tally: paid }));
    const thicket = { huntId: 'meadowbrook_thicket', visited: new Set(['mill_cellar', 'meadowbrook_thicket']), read: new Set([...lessons, 'food_when', 'food_order', 'first_spell', 'help_page', 'more_heroes', 'sell_loot']) };
    if (id(at(9, { ...thicket, tally: tallyFact([[WOLVES, 12]], [RATS]) })) !== 'tamsin_pays') return 'her rats paid, the wolves\' pay is not waited for: ' + id(at(9, { ...thicket, tally: tallyFact([[WOLVES, 12]], [RATS]) }));
    /* 7. the facts are the server's tally section: the held row's own count and done, the day's pays */
    const sect = { held: [{ place: 1, task: RATS, hunt: 'mill_cellar', monster: 'rat', kills: 25, target: 25, keep: false, done: true, done_at: '2026-11-10T10:00:00Z', wait: null }],
      recent: [{ claim: 'c1', at: '2026-11-10T09:00:00Z', task: WOLVES, gold: 480, item: 'bronze_helm', qty: 1, pick: 'piece' }], paid_today: 1, per_day: 3, held_max: 3, weight: 'heavy', order: [] };
    const env = { state: { level_xp: M.xp.charXpForLevel(3) }, level: { xp: M.xp.charXpForLevel(3), level: 3, into: 0, need: 1 }, tally: sect };
    const facts = tutorialFactsOf({ read: (k) => env[k] });
    if (JSON.stringify(facts.tally.tasks) !== JSON.stringify({ [RATS]: { kills: 25, target: 25, done: true } }) || facts.tally.paidTasks.join() !== WOLVES) return 'the tally facts read ' + JSON.stringify(facts.tally);
    return null;
  },
  /* THE COACH STAYS UP WITH CHAT OPEN (designer 2026-11-10: with Chat open the screen said nothing at minute 9). Chat is the one window that does not
     take the card's place, in town under the icon row and in a hunt under the hunt bar; any other open window still does. */
  'coach-beside-chat': async (M) => {
    const imp = (p) => import(pathToFileURL(join(M.root, p)).href + V);
    const { pointerFor, coachCovered } = await imp('src/shell/launcher-coach.js');
    const { SHELL_WINDOWS } = await imp('src/data/shell-windows.js');
    const env = { state: { level_xp: M.xp.charXpForLevel(3) }, level: { xp: M.xp.charXpForLevel(3), level: 3, into: 0, need: 1 }, hunt_settings: { preset: 1, slots: [] }, hunt: { session_id: 's1', hunt_id: 'mill_cellar', ended: false, session: {}, hero: {}, pose: { units: [] } } };
    const cs = { read: (k) => env[k], record: { residue: {} }, setResidue: () => true };
    const ctx = (open) => ({ character: cs, glyphs: {}, hud: { isShown: () => false }, wm: { openIds: () => open, rows: () => SHELL_WINDOWS.slice(), row: (w) => SHELL_WINDOWS.find((r) => r.id === w) } });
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
  'tutorial-walk-through': async (M) => {
    const bad = M.tut.validate();
    if (bad.length) return bad.join('; ');
    const steps = M.tut.HUNT_TUTORIAL;
    const fresh = M.xp.charLevelFromXp(0);
    const H = M.HUNTS;
    /* What the player holds and can reach after each CHAIN step: the walk-through, in code (a reactive card starts on
       its own fact and a party card is never on a solo hero's way: the chain is what a fresh solo hero walks). */
    const can = { hunts: new Set(Object.values(H).filter((h) => h.band[0] <= fresh).map((h) => h.id)), inHunt: null, entered: new Set(), pulled: [] };
    if (!Object.keys(M.kit.START_INVENTORY).some((id) => M.supplies.SUPPLIES[id] && M.supplies.SUPPLIES[id].kind === 'heal')) {
      return 'the start kit carries no food the hunt bag can eat';
    }
    const kit = M.kit.START_INVENTORY;
    const town = (s) => (s.when || []).some((w) => w.kind === 'in_town');
    for (const s of steps) {
      const d = s.done;
      if (s.party || s.reactive) continue;
      /* a card that waits for a ground's Level is met once the ground before it has earned it: the Sewer, which the party's own card enters */
      for (const w of s.when || []) if (w.kind === 'unlock' && !can.hunts.has(w.hunt)) {
        const via = steps.find((x) => x.party && x.done.kind === 'enter' && can.hunts.has(x.done.hunt) && H[x.done.hunt].band[1] >= H[w.hunt].band[0]);
        if (!via) return s.id + ': no open ground on the way reaches Level ' + H[w.hunt].band[0] + ', where ' + w.hunt + ' opens';
        can.hunts.add(w.hunt);
      }
      if (d.kind === 'enter') {
        if (!can.hunts.has(d.hunt)) return s.id + ': ' + d.hunt + ' is locked at this point (floor ' + H[d.hunt].band[0] + ')';
        can.inHunt = d.hunt; can.entered.add(d.hunt);
      } else if (d.kind === 'planted') {
        /* the kit's seed, a crop a Farming 1 hero may plant (hr_farm_plant has no hunt check: doable in the cellar wait) */
        const crop = M.gathering.CROPS[s.ring.crop];
        if (!crop || !(kit[crop.seed] > 0) || crop.req > 1) return s.id + ': the kit cannot plant ' + s.ring.crop;
      } else if (d.kind === 'trade_xp') {
        /* the kit holds the job's input, its job opens at trade Level 1, and the step is in town (a job does not run in a hunt; the bench cut) */
        const j = M.trades.KIT_RECIPES.find((x) => x.id === s.ring.job);
        const face = j && M.trades.jobFaces().find((x) => x.id === j.id);
        if (!j || M.trades.recipeLevel(j.kind, j.band) > 1 || !face || !face.inputs.every((i) => kit[i] > 0)) return s.id + ': the kit cannot ' + s.ring.job;
        if (!town(s)) return s.id + ': ' + d.trade + ' is asked for while a hunt may run';
      } else if (d.kind === 'tally_taken') {
        /* Tamsin takes no task while the hero hunts; hers is a solo task on a ground this chain enters next */
        const t = M.tally.tallyTask(d.task);
        if (!town(s)) return s.id + ': a task is asked for while a hunt may run (Take is off)';
        if (t.party || !steps.some((x) => !x.party && x.done.kind === 'enter' && x.done.hunt === t.hunt)) return s.id + ': ' + d.task + ' is not on the solo way';
      } else if (d.kind === 'ladder_done') {
        if (!steps.some((x) => x.done.kind === 'tally_taken') || !can.entered.has(M.tally.tallyTask(steps.find((x) => x.done.kind === 'tally_taken').done.task).hunt)) return s.id + ': paid for a task never hunted';
      } else if (d.kind === 'kills' || d.kind === 'level') {
        if (!can.inHunt) return s.id + ': needs a hunt in progress';
      } else if (d.kind === 'unlock') {
        if (!can.inHunt) return s.id + ': needs a hunt in progress to earn the level';
        if (H[d.hunt].band[0] <= fresh) return s.id + ': ' + d.hunt + ' is already open to a fresh character (the step is empty)';
        if (H[d.hunt].band[0] > H[can.inHunt].band[1]) return s.id + ': ' + can.inHunt + ' stops being worth it before ' + d.hunt + ' opens';
        can.hunts.add(d.hunt);
      } else if (d.kind === 'ended') {
        if (!can.inHunt) return s.id + ': no hunt to end';
        can.inHunt = null;
      } else if (d.kind === 'food_cond' || d.kind === 'food_order') {
        /* the condition the card moves is the registry's own row, in steps the editor takes (5%) */
        if (!M.cm.METRICS.some((m) => m.id === 'self_hp_pct')) return s.id + ': the condition the card names is not in the registry';
      } else if (d.kind === 'blessed') {
        /* free at the Level the card asks it (the Sewer's floor, under the free limit) and in town */
        if (!town(s) || !(M.blessings.BLESSING.freeUntilLevel > H.millrace_sewer.band[0])) return s.id + ': Blessings are not free in town when the card asks';
      } else if (d.kind === 'pull') {
        if (can.inHunt !== M.grounds.HUNT_GROUNDS[d.ground].hunt) return s.id + ': not hunting ' + d.ground;
        const pk = M.grounds.HUNT_GROUNDS[d.ground].pockets[d.pocket];
        if (pk && (pk.forParty || 1) > 1) return s.id + ': pocket ' + d.pocket + ' of ' + d.ground + ' is built for a party of ' + pk.forParty;
        const route = M.grounds.HUNT_GROUNDS[d.ground].route;
        const prev = can.pulled.length ? route.indexOf(can.pulled[can.pulled.length - 1]) : -1;
        if (route.indexOf(d.pocket) <= prev) return s.id + ': pocket ' + d.pocket + ' comes before one already reached';
        can.pulled.push(d.pocket);
      }
    }
    /* B5 is doable for EVERY starting weapon: each rune spell a role's default bar names has a store rune to pick. */
    for (const [role, list] of Object.entries(M.rules.ROLE_RULES)) {
      for (const sl of list) {
        const a = M.abilities.ABILITIES[sl.action.id];
        if (a && a.rune && !M.basics.BASIC_SUPPLIES.some((b) => b.partner === a.rune)) return role + ': ' + a.n + ' needs a rune the store does not sell (the rune card cannot be finished)';
      }
    }
    const cellar = M.grounds.HUNT_GROUNDS.mill_cellar;
    if (cellar.hunt !== steps.find((x) => x.done.kind === 'enter').done.hunt) return 'the first hunt is not the cellar ground';
    /* THE WHOLE CHAIN, ONE HERO (2026-10-21: the launcher showed only card 1): every card in order, from facts. */
    const T = tutKit(M, 'tank');
    const order = walkChain(M, T).map((x) => x.id);
    /* the sword's default sets hold no rune spell (playtest 2026-10-29 #9: Flame Strike sat struck from minute one); "A spell
       costs runes" offers it in the Cellar, and a hero who takes it (store rune on) meets "Make your own runes" on day one */
    /* THE WEIGHHOUSE AT LEVEL 5 (market release 1, 2026-12-20): the first return's last card */
    /* the panel's order (2026-10-31): the style before any hunt, Blessings first on the way back, the food sums once the hero has eaten.
       The panel again (2026-11-01, "about ten tips before hunt 2"): what the first two hunts need comes first; the spell offer and the
       Help page wait for the Sewer (owner 2026-12-22: it comes before the Thicket), where a hero has time to read, and Decide once for the second return */
    /* TAMSIN FIRST (designer 2026-11-10, the first ten minutes): her rats before the first hunt, her count while it runs, "Tamsin owes you" when it is
       done, the helmet worn in town, then back down, and "After the Cellar" only on that second trip */
    /* (no "Add to your bar" card since 2026-12-23: a sword and shield starts with its own recovery, Stand Fast, on the bar; tutorial-once.mjs
       TO-15 plays the card for a weapon whose recovery is not on its starting bar) */
    /* PLANT YOUR LAND IN TOWN (audit 2026-11-18 A4): home from the first hunt, before back down, never two minutes into it */
    const want = ['tamsins_rats', 'to_the_cellar', 'first_kill', 'first_level', 'bar_intro', 'rats_count', 'tamsin_owes', 'styles', 'equip_upgrades', 'plant_land', 'back_down', 'earn_the_thicket',
      'leave_cellar', 'sell_loot', 'weighhouse', /* the Sewer */ 'food_when', 'first_spell', 'help_page',
      'loot_rules', 'tamsins_task', 'into_the_thicket', 'tamsin_pays', 'cook_catch', 'save_setup', 'own_runes', null];
    if (order.join() !== want.join()) return 'a sword-and-shield hero walks ' + order.join(' > ') + ', wanted ' + want.join(' > ');
    /* NO SOLO WALL: paid, a solo hero at the Sewer's floor is done (What next), at any Level up to the Sewer's top. */
    const done = walkChain(M, T).pop().facts;
    const sewerBand = H.millrace_sewer.band[0];
    for (let L = sewerBand; L <= H.millrace_sewer.band[1]; L++) {
      const c = M.tut.currentCard({ ...done, levelXp: M.xp.charXpForLevel(L), charLevel: L });
      if (c && !c.reactive) return 'a solo Level ' + L + ' hero meets ' + c.id + ' (a wall for a solo hero)';
    }
    /* A hero in a party meets the Sewer card at its floor, never below it, and not once in the sewer. */
    const atSewer = { ...done, visited: new Set(['mill_cellar']), levelXp: M.xp.charXpForLevel(sewerBand), charLevel: sewerBand };
    if ((M.tut.currentCard({ ...atSewer, inParty: true }) || {}).id !== 'go_below') return 'a party hero at the Sewer floor does not meet go_below';
    /* under the floor, judged on the party card alone (since the Sewer opens at the Thicket's floor, lane/d-party-pace, the solo chain's "After the Cellar" asks
       the same Level first, so the whole chain can't tell the card's own floor from that one) */
    const goBelow = M.tut.HUNT_TUTORIAL.filter((r) => r.id === 'go_below');
    if ((M.tut.currentCard({ ...atSewer, charLevel: sewerBand - 1, levelXp: M.xp.charXpForLevel(sewerBand - 1), inParty: true }, goBelow) || {}).id === 'go_below') return 'a party hero under the Sewer floor meets go_below';
    if ((M.tut.currentCard({ ...atSewer, inParty: true }, goBelow) || {}).id !== 'go_below') return 'a party hero at the Sewer floor does not meet go_below on its own row';
    /* A PARTY AT THE FLOOR IS SENT BELOW BEFORE THE WOLVES (lane/d-party-pace; Tyler 2026-11-18 "Yes, open at 5"): walk the chain to its last town card before the
       Sewer, then the same hero in a party meets go_below, never "Into the Thicket"; a hero at the Thicket's floor meets the wolves. */
    const chain = walkChain(M, T);
    const before = chain.filter((x) => x.id && !x.facts.visited.has('millrace_sewer')).pop();
    if (!before || before.facts.huntId) return 'the chain has no town step before the Sewer to stand on';
    const party5 = { ...before.facts, read: new Set([...(before.facts.read || []), before.id]), inParty: true, levelXp: M.xp.charXpForLevel(sewerBand), charLevel: Math.max(before.facts.charLevel, sewerBand) };
    /* HER TASK FIRST (playtest loop 4, 2026-12-20: a four went down, met her board mid-hunt and took nothing), then the door */
    const asked = M.tut.currentCard(party5) || {}, went = M.tut.currentCard({ ...party5, read: new Set([...(party5.read || []), 'sewer_task']) }) || {};
    if (asked.id !== 'sewer_task') return 'a party at the Sewer floor, the Cellar behind it, meets ' + (asked.id || 'no card') + ', not her Sewer task';
    if (went.id !== 'go_below') return 'a party at the Sewer floor, her Sewer task seen, meets ' + (went.id || 'no card') + ', not go_below';
    const alone = M.tut.currentCard({ ...party5, inParty: false });
    if (alone) return 'a hero alone at the same point, under the Thicket, meets ' + alone.id;
    if (!chain.some((x) => x.id === 'tamsins_task' && x.facts.charLevel >= H.meadowbrook_thicket.band[0])) return 'the chain never meets Tamsin\'s wolves at the Thicket\'s floor';
    if (M.tut.currentCard({ ...atSewer, inParty: true, huntId: 'millrace_sewer' })) return 'the tutorial does not end once the party is in the sewer: ' + M.tut.currentCard({ ...atSewer, inParty: true, huntId: 'millrace_sewer' }).id;
    /* ...even when the server's record holds the Sewer alone (no best on the Thicket yet): a ground past it counts */
    if (M.tut.currentCard({ ...atSewer, inParty: true, huntId: 'millrace_sewer', visited: new Set() })) return 'in the sewer the coach sends the party back to ' + M.tut.currentCard({ ...atSewer, inParty: true, huntId: 'millrace_sewer', visited: new Set() }).id;
    /* past the Sewer's band the door below is not asked for, even of a party that never went: the Thicket is the way on */
    const pastSewer = { ...atSewer, charLevel: H.millrace_sewer.band[1] + 1, levelXp: M.xp.charXpForLevel(H.millrace_sewer.band[1] + 1), inParty: true, advised: 'meadowbrook_thicket' };
    if (['go_below', 'sewer_task'].includes((M.tut.currentCard(pastSewer) || {}).id)) return 'a party past the Sewer band is sent below: ' + M.tut.currentCard(pastSewer).id;
    if (M.tut.currentCard({ ...pastSewer, charLevel: H.wickstead.band[0] + 3, levelXp: M.xp.charXpForLevel(H.wickstead.band[0] + 3), visited: new Set(['mill_cellar', 'wickstead']) })) return 'a hero past the Thicket band is still coached';
    /* A town fact the server never sent is not a wall: no skills, no land, no tally, no rules, no Blessings, no shell facts. */
    const thicket = H.meadowbrook_thicket.band[0];
    const blind = { levelXp: M.xp.charXpForLevel(thicket), charLevel: thicket, skillLevel: thicket, skillXp: null, huntId: null, visited: new Set(['mill_cellar']), unitKinds: new Set(), landPlanted: null, tally: null, inParty: false };
    if ((M.tut.currentCard(blind) || {}).id !== 'into_the_thicket') return 'with no town sections the coach asks for ' + (M.tut.currentCard(blind) || {}).id;
    if (M.tut.currentCard({ ...blind, huntId: 'meadowbrook_thicket' })) return 'with no town sections a hero in the Thicket is asked for ' + M.tut.currentCard({ ...blind, huntId: 'meadowbrook_thicket' }).id;
    /* ...and a hero in Wickstead, the record holding it alone, is never sent back to the Thicket: a ground past it counts */
    const W12 = H.wickstead.band[0], inWick = { ...atSewer, charLevel: W12, levelXp: M.xp.charXpForLevel(W12), huntId: 'wickstead', visited: new Set() };
    if ((M.tut.currentCard(inWick) || {}).id === 'into_the_thicket' || (M.tut.currentCard({ ...inWick, huntId: null, visited: new Set(['wickstead']) }) || {}).id === 'into_the_thicket') return 'a hero of Wickstead is sent back to the Thicket';
    /* The way down exists: the cellar map has an exit into the sewer map. */
    const cm = M.maps.WORLD_MAPS.find((m) => m.id === cellar.map);
    if (!cm.exits.some((e) => e.to === 'millrace_sewer')) return 'the cellar has no way down into the sewer';
    return null;
  },
  'tutorial-bar-chain': async (M) => {
    /* TYLER 2026-10-25: the tutorial teaches the bar DURING combat. For EVERY starting weapon, on the bar the server
       shows a fresh hero (the role's defaults, then the kit's START_BAR, with the server's struck state): Your action bar,
       then Spells need runes (the struck slot, its spell, its rune family, the store's rune at the server's price), then
       Eat on time (the real waste at the real max HP, by the Configure action's own sum), then Order matters, then the
       Thicket. Each finishes on what the SERVER then says. */
    const imp = (p) => import(pathToFileURL(join(M.root, p)).href + V);
    const { wasteLine } = await imp('src/shell/action-table.js');
    const sets = { tank: ['practice_sword', 'practice_shield'], axes: ['practice_hatchets'], hammer: ['practice_club'], mage: ['practice_wand', 'practice_spellbook'],
      bow: ['practice_bow'], crossbow: ['practice_crossbow'], healer: ['practice_staff'],
      /* the player's own choice: Carried runes only, with none (no default bar is struck) */
      'axes, Rend on Carried runes only': ['practice_hatchets', null, ['rend']], 'mage, Frost Lance on Carried runes only': ['practice_wand', 'practice_spellbook', ['frost_lance']] };
    for (const [set, [weapon, shield, carriedRunes]] of Object.entries(sets)) {
      const K = tutKit(M, null, weapon, shield);
      const T = carriedRunes ? carriedOnly(K, carriedRunes) : K;
      const L3 = tutAt(M, T, 3, { huntId: 'mill_cellar', visited: new Set(['mill_cellar']), tradeXp: { farming: 28, cooking: 0 }, skillXp: { melee: 0 }, landPlanted: true, read: new Set() });
      const say = (f) => { const c = M.tut.currentCard(f); return c ? M.tut.cardFor(c, f) : null; };
      const intro = say(L3);
      if (!intro || intro.id !== 'bar_intro') return set + ': at Level 3 in the Cellar the card is ' + (intro && intro.id);
      if (intro.text !== 'Press a slot to change what it does.' || intro.barSlot !== 0) return set + ': the bar card does not ring slot 1 with its one line: ' + JSON.stringify([intro.text, intro.barSlot]);
      /* a bar with a slot waiting on a count explains it next, on that slot; any other bar passes it by. A move under its skill unlock (every area
         move at this hero's skills, Raking Shot on the bow) waits for the level, not its count (v0.2.129) */
      const waits = T.slots.findIndex((s) => s.type === 'ability' && s.usable !== false && !(M.abilities.ABILITIES[s.id] || {}).unlock && s.conditions.some((k) => ['enemies_in_aoe', 'allies_below'].includes(k.metric) && k.op === 'gte' && k.value > 1));
      const next = say({ ...L3, read: new Set(['bar_intro']) });
      if (waits >= 0 ? !next || next.id !== 'why_it_waits' || next.barSlot !== waits : !!next && next.id === 'why_it_waits') return set + ': after Your action bar the card is ' + JSON.stringify(next && { id: next.id, barSlot: next.barSlot }) + ', the waiting slot is ' + waits;
      const read = { ...L3, read: new Set(['bar_intro', 'why_it_waits']) };
      const struck = T.slots.findIndex((s) => s.type === 'ability' && s.usable === false);
      const card = say(read);
      if (struck >= 0) {
        const a = M.abilities.ABILITIES[T.slots[struck].id];
        const fam = M.items.ITEMS[a.rune].family;
        const st = T.store.find((r) => r.partner === a.rune);
        const want = 'Press slot ' + (struck + 1) + ', pick ' + M.basics.BASIC_INDEX[st.id].n + ', then Save.';
        if (!fam || !card || card.id !== 'spell_runes' || card.text !== want
          || card.barSlot !== struck || !card.hooks.some((h) => h.includes('data-store="' + st.id + '"'))) return set + ': the rune card reads ' + JSON.stringify(card && { id: card.id, text: card.text, barSlot: card.barSlot }) + ', wanted it to start "' + want + '"';
        /* a store with no rune of that family: the card cannot be finished, so it is passed by, never shown */
        const noStore = M.tut.currentCard({ ...read, store: T.store.filter((r) => r.partner !== a.rune) });
        if (!noStore || noStore.id === 'spell_runes') return set + ': with no store rune to name, the rune card is ' + (noStore ? 'still up' : 'up with no words (the coach goes blank)');
      } else if (card && card.id === 'spell_runes') return set + ': no spell is struck, yet the rune card is up';
      /* Saved with the store's rune on that slot: the server now says it can fire */
      const fixed = { ...read, slots: T.slots.map((s) => ({ ...s, usable: true })), supplies: [{ item: 'cooked_shrimp', source: 'own', count: 6 }],
        read: new Set([...(read.read || []), 'first_eat', 'fight_settings']) };
      const eat = say(fixed);
      const food = T.slots.findIndex((s) => s.type === 'consume' && s.id === 'cooked_shrimp');
      const heal = M.consumables.CONSUMABLES.cooked_shrimp.amount;
      const lost = M.tut.wasteAt(heal, 60, fixed.hpMax);
      const line = wasteLine({ kind: 'food', amount: heal }, 60, fixed.hpMax);
      if (lost > 0 ? !line.includes(lost + ' of the ' + heal + ' it heals is wasted') : line !== '') return set + ': the coach\'s waste (' + lost + ') is not Configure action\'s: "' + line + '"';
      /* where it says to stop: Configure action's 5% steps down from 60 until nothing is wasted, never under 50% */
      let stop = 60;
      while (stop - 5 >= 50 && M.tut.wasteAt(heal, stop, fixed.hpMax) > 0) stop -= 5;
      /* ONE VISIT SETS BOTH (the playthrough audit 2026-11-15, F4): the card that lowers the own food names the store food slot and the same line,
         so its advice does not make the "Own food first" card; a bar with no store food above the new line is told nothing more */
      const storeSlot = T.slots.findIndex((x) => x.type === 'consume' && x.id === 'salted_shrimp');
      const bothSlots = stop < 60 && storeSlot >= 0;
      const eatWant = bothSlots ? 'Press slot ' + (food + 1) + ' and slot ' + (storeSlot + 1) + ', and set both to ' + stop + '% HP.'
        : lost > 0 ? 'Press slot ' + (food + 1) + ' and set it to ' + stop + '% HP.' : 'Press slot ' + (food + 1) + ' and set its HP with − or +.';
      if (!eat || eat.id !== 'food_when' || eat.barSlot !== food || eat.text !== eatWant || (lost > 0 && eat.goal !== stop)) return set + ': the eat card reads ' + JSON.stringify(eat && [eat.text, eat.goal]) + ', wanted ' + JSON.stringify(eatWant);
      const noStore = say({ ...fixed, slots: fixed.slots.filter((x) => x.id !== 'salted_shrimp') });
      if (noStore && noStore.id === 'food_when' && noStore.text.includes('set both')) return set + ': with no store food on the bar the eat card still names one: ' + noStore.text;
      /* REGRESSION ("Tell your hero when" never showed, PRIORITY_BOARD 2026-10-25 #2): any Save restates the whole bar, so the
         kit's own 60% food slot comes back STORED; that is not the player choosing when to eat. */
      const kitStored = { ...fixed, stored: T.slots.map((s) => ({ type: s.type, id: s.id, conditions: s.conditions })) };
      if ((say(kitStored) || {}).id !== 'food_when') return set + ': a Save that restates the kit\'s bar (food still at 60%) finished "Eat on time": ' + (say(kitStored) || {}).id;
      /* the player sets 45%: the stored bar and the shown bar both say so */
      const at = (pct) => (s) => (s && s.id === 'cooked_shrimp' ? { ...s, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: pct }] } : s);
      const set45 = { ...fixed, slots: fixed.slots.map(at(45)), stored: kitStored.stored.map(at(45)) };
      /* the Shop's slot of that very food eats the hero's own first (1670-own-version-first.sql), so its order asks nothing; the lesson is a bar whose
         own food is another one */
      if ((say(set45) || {}).id === 'food_order') return set + ': the order card asks of Salted Shrimp, whose slot eats the Cooked Shrimp first';
      const trout = (g) => ({ ...g, slots: g.slots.map((s) => (s && s.id === 'cooked_shrimp' ? { ...s, id: 'cooked_trout' } : s)), carried: { ...(g.carried || {}), cooked_trout: 20 } });
      const order = say(trout(set45));
      const shop = T.slots.findIndex((s) => s.type === 'consume' && s.id === 'salted_shrimp');
      if (!order || order.id !== 'food_order' || order.barSlot !== shop || order.text !== 'Press slot ' + (shop + 1) + ' and lower it to 45% HP.') return set + ': the order card reads ' + JSON.stringify(order && order.text);
      const both = (s) => (s && s.id === 'salted_shrimp' ? { ...s, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 45 }] } : at(45)(s));
      const fixedOrder = { ...set45, slots: fixed.slots.map(both), stored: kitStored.stored.map(both) };
      /* a bar with no rune spell, of a style that has one, is offered it ("A spell costs runes"); Got it moves on */
      const offer = !T.slots.some((s) => s.type === 'ability' && M.abilities.ABILITIES[s.id].rune)
        && Object.values(M.abilities.ABILITIES).some((a) => a.active && a.rune && a.disciplines.includes(T.discipline));
      /* the spell offer and the Help page wait for the Thicket's time (panel 2026-11-01) */
      const inThicket = { ...fixedOrder, huntId: 'meadowbrook_thicket', visited: new Set([...fixedOrder.visited, 'meadowbrook_thicket']) };
      if (['first_spell', 'help_page'].includes((say(fixedOrder) || {}).id)) return set + ': in the first hunt the card is ' + (say(fixedOrder) || {}).id;
      if ((say(inThicket) || {}).id !== (offer ? 'first_spell' : 'help_page')) return set + ': in the Thicket, with the bar set, the card is ' + (say(inThicket) || {}).id;
      if (offer && (say({ ...inThicket, read: new Set([...inThicket.read, 'first_spell']) }) || {}).id !== 'help_page') return set + ': after Got it on the spell offer the card is ' + (say({ ...inThicket, read: new Set([...inThicket.read, 'first_spell']) }) || {}).id;
      /* the store slot moved BEFORE the own food at the same HP: the first slot whose conditions pass fires, so it eats
         first; the card asks to move it after the own slot (lowering it to the same HP would not do) */
      const swapped = fixedOrder.slots.slice();
      [swapped[food], swapped[shop]] = [swapped[shop], swapped[food]];
      const early = say(trout({ ...fixedOrder, slots: swapped }));
      if (!early || early.id !== 'food_order' || early.barSlot !== food || early.text !== 'Press slot ' + (food + 1) + ', then Later until it\'s after slot ' + (shop + 1) + '.') return set + ': a store slot ahead of the own food reads ' + JSON.stringify(early && early.text);
      /* the own food gone (struck "none left"): the store eating first is the fallback working, not a wrong order */
      if ((say(trout({ ...set45, slots: set45.slots.map((s) => (s && s.id === 'cooked_shrimp' ? { ...s, count: 0 } : s)) })) || {}).id === 'food_order') return set + ': with no own food left the order card still asks';
      /* no food slot on the bar at all (the player emptied it): no card names one (#2: "Press the Cooked Shrimp slot") */
      const bare = { ...fixed, slots: fixed.slots.map((s) => (s && s.type === 'consume' ? null : s)) };
      const b = say(bare);
      if (b && /eat|food|Cooked Shrimp/i.test(b.text) && b.id !== 'earn_the_thicket') return set + ': with no food on the bar the coach still says: ' + b.text;
    }
    /* THROUGH THE REAL ENVELOPE (src/session/tutorial-sections.js): the server's struck state, stored bar and Got it reads */
    const tsb = await imp('src/session/tutorial-sections.js');
    /* the kit's sword-and-shield hero has no struck spell: it reads the bar, then eats on time; a hatchet hero who
       put Rend on Carried runes only, with none, is the struck spell the rune card speaks of */
    const tank = tutKit(M, 'tank');
    const T = carriedOnly(tutKit(M, null, 'practice_hatchets'), ['rend']);
    const env = (stored, usable, K = T, ground = 'mill_cellar') => ({ state: { level_xp: M.xp.charXpForLevel(3) }, level: srvLevel(M, M.xp.charXpForLevel(3)), skills: { farming: { xp: 28, level: 1 } },
      hunt: { session_id: 's', hunt_id: ground, ended: false, session: {}, hero: { hp_max: 170 }, pose: { units: [] } },
      hunt_settings: { preset: 0, role: K.role, discipline: K.discipline, stance: 'balanced', store: K.storeRows,
        slots: K.slots.map((s) => ({ action: { type: s.type, id: s.id }, conditions: s.conditions, join: 'and', usable: usable || s.usable, count: s.count })), bar: stored } });
    const cardOn = (e, sh) => { const c = tsb.pointerCardOf({ read: (k) => e[k], slot: 0 }, sh); return c && c.id; };
    if (tank.slots.some((s) => s.usable === false)) return 'the kit\'s sword-and-shield bar shows a struck slot: ' + tank.slots.filter((s) => s.usable === false).map((s) => s.id).join();
    if (cardOn(env([], false, tank, 'meadowbrook_thicket'), { read: ['bar_intro'] }) !== 'first_spell') return 'through the envelope a tank in the Thicket, the bar read, sees ' + cardOn(env([], false, tank, 'meadowbrook_thicket'), { read: ['bar_intro'] });
    if (cardOn(env([], false, tank), { read: ['bar_intro'] }) === 'first_spell') return 'through the envelope a tank in the Cellar is offered a spell before the Thicket';
    if (cardOn(env([])) !== 'spell_runes') return 'through the envelope (no Got it recorder) a hatchet hero at Level 3 sees ' + cardOn(env([]));
    if (cardOn(env([]), { read: [] }) !== 'bar_intro') return 'through the envelope with a recorder the bar card is not up: ' + cardOn(env([]), { read: [] });
    if (cardOn(env([]), { read: ['bar_intro'] }) !== 'spell_runes') return 'through the envelope, read, the rune card is not up';
    const kitWire = T.slots.map((s) => ({ action: { type: s.type, id: s.id }, conditions: s.conditions, join: 'and' }));
    const fedEnv = { ...env(kitWire, true), hunt_analyzer: { hero: { supplies: { own: { cooked_shrimp: 6 } } } } };
    const fedRead = { read: ['bar_intro', 'first_eat', 'fight_settings'] };
    if (cardOn(fedEnv, fedRead) !== 'food_when') return 'through the envelope, the kit bar restated by a Save finishes "Eat on time": ' + cardOn(fedEnv, fedRead);
    return null;
  },
  'starter-bars': async (M) => {
    /* NO DEAD BUTTON (designer 2026-11-05, lane/d-caster-first-fights). A style's DEFAULT bar is what a hero sees
       until its first Save (after that the bar is the player's): the kit's sword and shield, or a weapon taken up from
       the bag in minute one. Per style: nothing is struck, ever. A weapon hero whose style has a rune spell is offered it
       ("A spell costs runes"), the hammer its Quarry Blow since the spell rule (Tyler 32-5: a rune choice from Level 1); a caster's spells are already on its bar. A player who then
       sets rune spells to Carried runes only, with none, has each explained by "Spells need runes" (that slot, its family's
       store rune at the server's price), one after another, and then the chain goes on to "Eat on time". (Before the
       card: Hunts' Before you go names each one and its fix, alpha-windows AW-27.) */
    const sets = { tank: [M.kit.START_EQUIPMENT.weapon, M.kit.START_EQUIPMENT.shield], sword: ['practice_sword'], hammer: ['practice_club'],
      axes: ['practice_hatchets'], bow: ['practice_bow'], crossbow: ['practice_crossbow'], mage: ['practice_wand', 'practice_spellbook'], healer: ['practice_staff'],
      'mage, Carried runes only': ['practice_wand', 'practice_spellbook', ['frost_lance', 'arcane_barrier']], 'healer, Carried runes only': ['practice_staff', null, ['circle_of_renewal', 'green_sickness']],
      'axes, Carried runes only': ['practice_hatchets', null, ['rend']] };
    /* (the axes carry Rend on theirs since the spell rule, lane/c-spell-rule 2026-11-21, Tyler 32-3; the bow and the crossbow carry Flame Volley on their default set since the balance audit's fix 7, lane/d-audit-fixes-sim 2026-11-19: like a
       caster's, their spell is already on the bar, so nothing is offered) */
    const want = { tank: '-/first_spell', sword: '-/first_spell', hammer: '-/first_spell', axes: '-/-', bow: '-/-', crossbow: '-/-',
      mage: '-/-', healer: '-/-', 'mage, Carried runes only': 'frost_lance+arcane_barrier/-', 'healer, Carried runes only': 'circle_of_renewal+green_sickness/-', 'axes, Carried runes only': 'rend/-' };
    const seen = [];
    for (const [set, [weapon, shield, carriedRunes]] of Object.entries(sets)) {
      const base = tutKit(M, null, weapon, shield);
      const K = carriedRunes ? carriedOnly(base, carriedRunes) : base;
      if (!carriedRunes && K.slots.some((s) => s.usable === false)) return set + ': the default bar holds a struck slot: ' + K.slots.filter((s) => s.usable === false).map((s) => s.id).join();
      const walk = walkChain(M, K);
      const ids = walk.map((s) => s.id);
      const struck = K.slots.map((s, i) => (s.type === 'ability' && s.usable === false ? i : -1)).filter((i) => i >= 0);
      const row = (struck.map((i) => K.slots[i].id).join('+') || '-') + '/' + (ids.includes('first_spell') ? 'first_spell' : '-');
      if (row !== want[set]) return set + ': struck/offer reads ' + row + ', the ruling is ' + want[set];
      /* what the offer says of the spell it names: only what is true of that spell (Rend trains Melee, a Volley's trade holds on free arrows) */
      const offered = walk.find((s) => s.id === 'first_spell');
      if (offered) {
        /* THE SPELL THIS HERO CAN CAST NOW (retention dive 2026-11-20, dead moment E): a fresh hero, alone, at skill level 1, is never
           offered a row locked behind its skill or one that casts only in a party (Frost Slam: Melee 12, party only) */
        const lone = (x) => !x.unlock && !M.abilities.partyOnly(x, K.role);
        const a = Object.values(M.abilities.ABILITIES).find((x) => x.active && x.rune && x.disciplines.includes(K.discipline) && lone(x));
        const named = M.abilities.ABILITIES[/data-id="([a-z_]+)"/.exec(offered.card.hooks.join(' '))[1]];
        if (!named || named.unlock || M.abilities.partyOnly(named, K.role)) return set + ': a lone Level 1 hero is offered ' + (named && named.n) + ', which it cannot cast (unlock ' + (named && named.unlock) + ', party ' + JSON.stringify(named && named.party) + ')';
        /* the same hero in a party with Melee 12 may be offered the party spell its weapon lists first */
        if (set === 'tank') {
          const party = { ...offered.facts, inParty: true, visited: new Set([...(offered.facts.visited || []), 'millrace_sewer']), skillXp: { ...offered.facts.skillXp, melee: M.xp.skillXpForLevel('melee', 12) } };
          const pc = M.tut.cardFor(M.tut.currentCard(party), party);
          if (!(pc && pc.id === 'first_spell' && pc.hooks.some((h) => h.includes('data-id="frost_slam"')))) return 'tank: in a party at Melee 12 the offer is ' + JSON.stringify(pc && [pc.id, pc.hooks]) + ', want Frost Slam';
        }
        const st = K.store.find((r) => r.partner === a.rune);
        const offerWant = 'Press ' + M.tut.slotWords([offered.card.barSlot]) + ', open Spells, then pick ' + a.n + ' and ' + M.basics.BASIC_INDEX[st.id].n + '.';
        if (offered.card.text !== offerWant || !offered.card.hooks.some((h) => h.includes('data-id="' + a.id + '"')) || !offered.card.hooks.some((h) => h.includes('data-store="' + st.id + '"'))) return set + ': the offer of ' + a.n + ' reads ' + JSON.stringify([offered.card.text, offered.card.hooks]) + ', wanted ' + JSON.stringify(offerWant);
      }
      if (!struck.length) { if (ids.includes('spell_runes')) return set + ': nothing is struck, yet "Spells need runes" is up'; seen.push(set + ' ' + row); continue; }
      const first = walk.find((s) => s.id === 'spell_runes');
      if (!first) return set + ': a struck slot and no "Spells need runes"';
      /* (a slot fixed here may wait on a count: Why it waits, read, is not what this loop asks of the rune card) */
      let f = { ...first.facts, read: new Set([...first.facts.read, 'why_it_waits']) };
      for (const i of struck) {
        const c = M.tut.currentCard(f), card = c && M.tut.cardFor(c, f);
        const st = K.store.find((r) => r.partner === M.abilities.ABILITIES[K.slots[i].id].rune);
        if (!card || card.id !== 'spell_runes' || card.barSlot !== i || !st || !card.hooks.some((h) => h.includes('data-store="' + st.id + '"'))
          || card.text !== 'Press slot ' + (i + 1) + ', pick ' + M.basics.BASIC_INDEX[st.id].n + ', then Save.')
          return set + ': slot ' + (i + 1) + ' (' + K.slots[i].id + ') is struck and the card is ' + JSON.stringify(card && { id: card.id, barSlot: card.barSlot, text: card.text });
        f = { ...f, slots: f.slots.map((s, k) => (k === i ? { ...s, usable: true, store: st.id } : s)) };
      }
      f = { ...f, supplies: [{ item: 'cooked_shrimp', source: 'own', count: 6 }], read: new Set([...f.read, 'first_eat', 'fight_settings']) };
      const next = M.tut.currentCard(f);
      if ((next && next.id) !== 'food_when') return set + ': with every struck slot fixed the chain goes on at ' + (next && next.id) + ', not food_when';
      seen.push(set + ' ' + row);
    }
    console.log('    starter bars (struck/offer): ' + seen.join(' | '));
    return null;
  },
  /* WHY IT WAITS (designer 2026-11-05): the words are the server's slots', on the real default bars, Got it to finish, never asked twice. */
  'why-it-waits': (M) => {
    const up = (T, more) => { const f = tutAt(M, T, 3, { huntId: 'mill_cellar', visited: new Set(['mill_cellar']), tradeXp: { farming: 28, cooking: 0 }, skillXp: { melee: 0 }, landPlanted: true, read: new Set(['bar_intro']), ...more }); return { f, c: M.tut.currentCard(f) }; };
    const mage = tutKit(M, null, 'practice_wand', 'practice_spellbook'), healer = tutKit(M, null, 'practice_staff');
    /* the bow's default set ends with Flame Volley on its own count (2+ in its area) since the balance audit's fix 7 (lane/d-audit-fixes-sim, 2026-11-19),
       so a new bow meets the card on that slot, as a caster does on its first area spell */
    const bowK = tutKit(M, null, 'practice_bow');
    const WORDS = { mage: 'Press slot 1 to change when it fires.', healer: 'Press slot 2 to change when it fires.',
      bow: 'Press slot ' + (bowK.slots.findIndex((s) => s && s.id === 'flame_volley') + 1) + ' to change when it fires.' };
    for (const [set, T] of [['mage', mage], ['healer', healer], ['bow', bowK]]) {
      const { f, c } = up(T);
      const card = c && M.tut.cardFor(c, f);
      if (!card || card.id !== 'why_it_waits' || card.text !== WORDS[set]) return set + ': the card reads ' + JSON.stringify(card && { id: card.id, text: card.text });
      if (!Number.isInteger(card.barSlot) || !T.slots[card.barSlot].conditions.some((k) => k.op === 'gte' && k.value === 2)) return set + ': the ring is on slot ' + card.barSlot;
      const read = up(T, { read: new Set(['bar_intro', 'why_it_waits']) }).c;
      if (read && read.id === 'why_it_waits') return set + ': Got it did not finish the card';
      if (walkChain(M, T).map((x) => x.id).indexOf('why_it_waits') !== walkChain(M, T).map((x) => x.id).indexOf('bar_intro') + 1) return set + ': the card does not follow Your action bar: ' + walkChain(M, T).map((x) => x.id).join(' > ');
    }
    for (const [set, T] of [['tank', tutKit(M, 'tank')], ['axes', tutKit(M, null, 'practice_hatchets')], ['hammer', tutKit(M, null, 'practice_club')]]) {
      if (walkChain(M, T).some((x) => x.id === 'why_it_waits')) return set + ': nothing on its bar waits, yet the card came';
    }
    /* AN AREA MOVE UNDER ITS UNLOCK waits for the level, not its count (v0.2.129: Raking Shot on the Ranger's default bar
       brought the count card to a new bow). At Ranged 10 it is a real count wait and the card names it. */
    const bow = tutKit(M, null, 'practice_bow');
    const at10 = up(bow, { tradeXp: { farming: 28, cooking: 0 }, skillXp: { melee: 0, ranged: M.xp.skillXpForLevel('ranged', 10) } });
    const rk = at10.c && at10.c.id === 'why_it_waits' ? M.tut.cardFor(at10.c, at10.f) : null;
    if (!rk || bow.slots[rk.barSlot].id !== 'raking_shot' || rk.text !== 'Press slot ' + (rk.barSlot + 1) + ' to change when it fires.') return 'bow at Ranged 10: the card reads ' + JSON.stringify(rk && [rk.text, rk.barSlot]);
    /* the words stay true of a bar the player changed: runes of their own, no second spell, a bigger number, a struck slot, the slot switched off */
    const say = (T, more) => { const u = up(T, more); return u.c && u.c.id === 'why_it_waits' ? M.tut.cardFor(u.c, u.f).text : null; };
    if (/from the store/.test(say(mage, { carried: { chalked_fire_rune: 30 } }))) return 'with Fire runes of its own the card says ' + say(mage, { carried: { chalked_fire_rune: 30 } });
    const lone = { ...mage, slots: mage.slots.filter((s) => s.id !== 'frost_lance') };
    if (say(lone) !== 'Press slot 1 to change when it fires.') return 'with no second spell the card says ' + say(lone);
    const three = { ...mage, slots: mage.slots.map((s) => (s.id === 'fireball' ? { ...s, conditions: [{ metric: 'enemies_in_aoe', op: 'gte', value: 3 }] } : s)) };
    if (say(three) !== 'Press slot 1 to change when it fires.') return 'at 3 the card says ' + say(three);
    if (say(carriedOnly(mage, ['fireball']))) return 'a struck slot is said to wait: ' + say(carriedOnly(mage, ['fireball']));
    const off = { ...healer, slots: healer.slots.map((s) => (s.id === 'circle_of_renewal' ? { ...s, enabled: false } : s)) };
    if (say(off)) return 'a slot switched off is said to wait: ' + say(off);
    /* a second hero is not asked */
    const vet = { roster: [{ slot: 0, level: 1, name: 'New', open: true, hunting: false }, { slot: 1, level: M.tut.KNOWN_LEVEL + 1, name: 'Old', open: false, hunting: false }], self: 0 };
    return walkChain(M, mage, vet).some((x) => x.id === 'why_it_waits') ? 'a second hero is asked Why it waits' : null;
  },
  'tutorial-town-chain': async (M) => {
    /* THE FIRST RETURN, then the Thicket: sell what only pays coin (the Shop's own Sell all loot set, from the shell), decide
       once (a loot rule), cook, styles (Got it), Blessings before the wolves (the SERVER's free limit and protection), Tamsin
       (the armor weight for the hero's role), the Thicket, paid (not while hunting another ground), keep this bar. */
    const T = tutKit(M, 'tank');
    const steps = walkChain(M, T);
    const said = (id) => (steps.find((s) => s.id === id) || {}).card;
    /* the Blessing card only where a hero can die (RD-Q3 a): never on the Steady walk, and on Bold it names the Services press */
    if (said('bless')) return 'a hero on Steady is asked to bless';
    const bold = walkChain(M, T, { danger: { risk: 'bold', held: {}, playing: null } });
    const bless = (bold.find((s) => s.id === 'bless') || {}).card;
    if (!bless || bless.text !== 'Open the Shop, go to Services and press Bless. A Blessing reduces the XP lost on death.' || bless.title !== 'Bless Before Bold') return 'the Blessing card on Bold reads ' + JSON.stringify(bless && [bless.title, bless.text]);
    const tam = said('tamsins_task');
    const wolves = M.tally.tallyTask('thicket_gray_wolves').count;   // her row's (TL-1: an evening's goal, 12-targets 17)
    if (wolves !== 18 || !tam || tam.textIn !== 'Pick heavy armor, then press Take on Gray Wolf Pups.' || tam.text !== 'Open Tamsin\'s Tally (Q) and press Take on 10 Gray Wolf Pups.') return 'Tamsin\'s card reads ' + JSON.stringify(tam && [tam.text, tam.textIn]);
    /* THE THICKET'S LADDER IN ORDER (the Pups came first, 2026-12-09): each rung paid, her card names the next one to take, and the last one paid ends it */
    {
      const P = 'thicket_gray_whelps', W = 'thicket_gray_wolves', B = 'thicket_briarcoats', R = 'cellar_giant_rats';
      const at = steps.find((s) => s.id === 'tamsin_pays').facts, row = M.tut.HUNT_TUTORIAL.find((s) => s.id === 'tamsin_pays');
      const card = (paid) => M.tut.cardFor(row, { ...at, huntId: null, tally: tallyFact([], [R, ...paid]) }).text;
      const want = [[[P], 'Take on 18 Gray Wolves.'], [[P, W], 'Take on 12 Briarcoat Wolves.']];
      for (const [paid, words] of want) {
        if (card(paid) !== 'Open Tamsin\'s Tally (Q) and press ' + words) return 'with ' + paid.join('+') + ' paid her card reads ' + JSON.stringify(card(paid));
        const up = M.tut.currentCard({ ...at, huntId: 'meadowbrook_thicket', tally: tallyFact([], [R, ...paid]) });
        if (!up || up.id !== 'tamsin_pays') return 'with ' + paid.join('+') + ' paid, her next rung is not asked (' + (up && up.id) + ')';
      }
      const done = { ...at, huntId: null, tally: tallyFact([], [R, P, W, B]) };
      if ((M.tut.currentCard(done) || {}).id === 'tamsin_pays') return 'all three Thicket tasks paid, her card is still up';
    }
    /* a card shown from the first kill until Level 2 never names the Level; words inside a window name the server's slot */
    const lv = M.tut.HUNT_TUTORIAL.find((c) => c.id === 'first_level');
    if (!lv || /\bLevel \d/.test(lv.title + ' ' + lv.text)) return 'the first-Level card (shown at Level 1) names a Level: ' + JSON.stringify(lv && lv.title);
    const cook = said('cook_catch');
    if (!cook || cook.textIn !== 'Press Jobs, then Start on Cook Shrimp.' || /\{slot:/.test(cook.text + cook.textIn)) return 'the cooking card inside its window reads ' + JSON.stringify(cook && cook.textIn);
    for (const role of ['tank', 'melee_dps', 'ranger', 'mage', 'healer']) {
      const w = M.tut.WEIGHT_FOR_ROLE[role];
      const piece = Object.entries(M.items.ITEMS).find(([, it]) => it.slot === 'helmet' && M.coreModel.ARMOUR_WEIGHT[it.armourClass] === w && it.reqLv <= 5);
      if (!piece || !M.tut.wornByRole(piece[0], role)) return 'Tamsin\'s card advises ' + w + ' for a ' + role + ', which costs its style (' + (piece && piece[0]) + ')';
    }
    const pays = said('tamsin_pays');
    if (!pays || !pays.text.includes(M.tally.tallyTask('thicket_gray_whelps').gold + ' gp from Tamsin')) return 'the paid card reads ' + JSON.stringify(pays && pays.text);
    /* hunting ANOTHER ground (the Glade), the Thicket's payment card is not the one up (#25 of the walk) */
    const held = steps.find((s) => s.id === 'tamsin_pays').facts;
    if ((M.tut.currentCard({ ...held, huntId: 'mosslight_glade' }) || {}).id === 'tamsin_pays') return 'hunting the Glade, the coach still says to hunt the Thicket';
    /* back below it (the Cellar), the card waits too: it is about the Thicket, never shown while hunting elsewhere */
    if ((M.tut.currentCard({ ...held, huntId: 'mill_cellar' }) || {}).id === 'tamsin_pays') return 'hunting the Cellar, the coach still says to hunt the Thicket';
    /* THE COUNT IS THE SERVER'S (audit 2026-11-15 F3: "Hunt the Thicket until your 200 Gray Wolves are down" beside a tally reading 200/200): her row done, the card says what is left (her gold), in the hunt and in town */
    const WOLVES = 'thicket_gray_wolves', RATS = 'cellar_giant_rats';
    const down = { ...held, tally: tallyFact([[WOLVES, 60, true, 60]], [RATS, 'thicket_gray_whelps']) };
    const wolfGold = M.tally.tallyTask(WOLVES).gold; /* the scale-ground rule sets it (lane/prices-wage-hours), never a typed figure */
    for (const [where, facts, next] of [['in the Thicket', { ...down, huntId: 'meadowbrook_thicket' }, 'Leave the hunt and collect ' + wolfGold + ' gp from Tamsin.'], ['in town', { ...down, huntId: null }, 'Open Tamsin\'s Tally (Q) and collect ' + wolfGold + ' gp.']]) {   // her icon and key (QA pass 8)
      /* in the Thicket it is the card up; in town another card may lead, so her card's words are read from its own row */
      const step = facts.huntId ? M.tut.currentCard(facts) : M.tut.HUNT_TUTORIAL.find((s) => s.id === 'tamsin_pays'), c = step && Object.assign({ id: step.id }, M.tut.cardFor(step, facts));
      if (!c || c.id !== 'tamsin_pays' || c.text !== next) return 'her wolves counted, ' + where + ' the paid card reads ' + JSON.stringify(c && { id: c.id, text: c.text });
    }
    /* an open task keeps the count it was taken at (TL-1): the card reads the server's, as the HUD does; a first take reads the row's */
    for (const n of [wolves, 200]) {
      const left = { ...held, huntId: 'meadowbrook_thicket', tally: tallyFact([[WOLVES, 12, false, n]], [RATS, 'thicket_gray_whelps']) };
      if (!new RegExp('^Kill ' + n + ' Gray Wolves, then collect ' + wolfGold + ' gp').test((M.tut.currentCard(left) && M.tut.cardFor(M.tut.currentCard(left), left).text) || '')) return 'CONTROL: with wolves left of ' + n + ' the paid card reads ' + JSON.stringify(M.tut.currentCard(left) && M.tut.cardFor(M.tut.currentCard(left), left).text);
    }
    /* Cash in tells the truth: loot is in the bag as it drops (the old card said it goes there when you leave) */
    const cash = said('leave_cellar');
    if (!cash || cash.text !== 'Press Leave Hunt to return to town. Sell loot, collect pay and gear up.') return 'the Cash in card reads ' + JSON.stringify(cash && cash.text);
    /* in a party a leaver takes the others home (Tyler 10-22; party panel 11-03: the card did not say so on a member's screen) */
    const cashRow = M.tut.HUNT_TUTORIAL.find((c) => c.id === 'leave_cellar');
    const inParty = M.tut.cardFor(cashRow, { charLevel: 5, inParty: true }), alone = M.tut.cardFor(cashRow, { charLevel: 5, inParty: false });
    if (inParty.text !== 'Tell the party in chat, then press Leave Hunt.' || /party/.test(alone.text)) return 'the Cash in card reads ' + JSON.stringify([inParty.text, alone.text]);
    /* the card stays up while the hero levels on: it names the goal reached, never a Level that goes stale */
    const later = M.tut.cardFor(cashRow, { charLevel: 6, inParty: false });
    if (/Level \d/.test(later.text)) return 'Cash in on a Level 6 hero reads ' + JSON.stringify(later.text);
    /* back in town from the Thicket with loot to sell, Sell does not come back; Decide once and Cook come now, not on the first return */
    const back = { ...steps.find((s) => s.id === 'loot_rules').facts, sellable: 6 };
    if ((M.tut.currentCard(back) || {}).id !== 'loot_rules') return 'back from the Sewer with no plan yet the coach says ' + (M.tut.currentCard(back) || {}).id;
    const said1 = M.tut.cardFor(M.tut.currentCard(back), back);
    if (!/one item/.test(said1.textIn || '') || /each item/.test(said1.text + ' ' + said1.textIn)) return 'Decide once asks for more than one plan: ' + JSON.stringify([said1.text, said1.textIn]);
    const beforeHunt2 = steps.filter((s) => !s.facts.visited.has('millrace_sewer')).map((s) => s.id);
    if (!beforeHunt2.includes('sell_loot')) return 'the first return never sells: ' + beforeHunt2.join(', ');
    for (const later of ['loot_rules', 'cook_catch', 'first_spell', 'help_page', 'no_defense']) if (beforeHunt2.includes(later)) return later + ' came before the second hunt: ' + beforeHunt2.join(', ');
    /* a hero who skipped ahead of the Thicket still meets them: they ask on being there or past it */
    if ((M.tut.currentCard({ ...back, visited: new Set(['mill_cellar', 'wickstead']) }) || {}).id !== 'loot_rules') return 'a hero past the Thicket never meets Decide once';
    return null;
  },
  'coach-and-work-truth': async (M) => {
    /* THE PLAYTHROUGH AUDIT'S LANE L1 (2026-11-29): no ring without its words, no ring on a dead control, a finished job named, no dead Buy. */
    const imp = (p) => import(pathToFileURL(join(M.root, p)).href + V);
    const { ringCoach, ringPlan } = await imp('src/shell/launcher-coach.js');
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
    /* (the card that rings Leave hunt is Cash in: the finished rat count says to stay since 2026-12-19, tests/tutorial-once.mjs TO-15) */
    if (ringCoach(ctx, card('leave_cellar'), [root(null)]) || leave.hasAttribute('data-coach-ring')) return 'R-04: Leave hunt is rung while no card says why';
    if (ringCoach(ctx, card('leave_cellar'), [root({})]) !== leave) return 'R-04: with its card on screen Leave hunt is not rung';
    const rows = SHELL_WINDOWS.filter((r) => r.launcher !== false);
    const row = (open) => renderLaunchers({ character: { read: (k) => env[k] }, glyphs: {}, hud: { isShown: () => false },
      wm: { openIds: () => open, rows: () => rows, row: (id) => rows.find((r) => r.id === id) } });
    if (!/data-coach-ring/.test(row([]))) return 'R-04: a fresh hero icon row rings nothing';
    if (/data-coach-ring/.test(row(['tally']))) return 'R-04: with a window over the coach, an icon is rung with no card';
    /* R-02: a running job finishes Cook your catch; a finished one asks for Collect and rings it; collected, the card goes */
    const T = tutKit(M, 'tank');
    const at = walkChain(M, T).find((s) => s.id === 'cook_catch');
    if (!at) return 'R-02: the walk never reaches Cook your catch';
    const up = (more) => (M.tut.currentCard({ ...at.facts, ...more }) || {}).id;
    if (up({ job: false }) !== 'cook_catch') return 'R-02: with no job the cook card is not up: ' + up({ job: false });
    /* playtest loop 7: its job keeps the party in town, so never while the day still has hunting in it */
    if (up({ job: false, staminaMs: 8 * 3600000 }) === 'cook_catch') return 'R-02: Cook your catch asks for a town job with 8h of hunting left';
    if (up({ job: { recipe: 'meal_b0', due: false } }) === 'cook_catch') return 'R-02: Cook your catch asks again over a running job';
    if (up({ job: { recipe: 'meal_b0', due: true } }) !== 'job_due') return 'R-02: a finished job names no Collect: ' + up({ job: { recipe: 'meal_b0', due: true } });
    const due = M.tut.cardFor(card('job_due'), { ...at.facts, job: { recipe: 'meal_b0', due: true } });
    if (!(ringPlan(due, { open: (id) => id === 'skills-trade' })[0] || '').includes('[data-hs-act="tjob-collect"]')) return 'R-02: the job card does not ring Collect';
    /* R-13: no ring on the worn weapon (the style card) */
    if (ringPlan(card('styles'), { open: (id) => id === 'inventory' }).some((q) => q.includes('data-slot="weapon"'))) return 'R-13: the style card rings the worn weapon';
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
  /* NEVER A CARD FOR A HIDDEN WINDOW (lane/ux-reveal + lane/ux-next-step): the Path hides windows until their row is reached
     (path-sections.js). At every card of the played chain, with the Path's reveal read off the step's own facts, the card's window is shown;
     and the cards that could beat the reveal (Bag nearly full before Level 5, the Farm and Work at Level 5) are passed by while it is hidden. */
  'cards-follow-the-path': async (M) => {
    const P = await import(pathToFileURL(join(ROOT, 'src/session/path-sections.js')).href + sourceQuery(ROOT));
    const T = tutKit(M, 'tank');
    const shownAt = (f) => {
      const events = new Set(['start']);
      if (f.visited instanceof Set && f.visited.size) events.add('first_leave');
      if (f.inParty === true || f.partied === true) events.add('party_ready');
      return (id) => P.windowShownFor(id, { level: f.charLevel || 1, events });
    };
    for (const s of walkChain(M, T)) {
      const f = { ...s.facts, shown: shownAt(s.facts) };
      const c = M.tut.currentCard(f);
      const w = c && M.tut.coachWindow(c);
      if (w && !f.shown(w)) return 'at Level ' + f.charLevel + ' the card ' + c.id + ' points at ' + w + ', which the Path still hides';
    }
    const steps = walkChain(M, T);
    const early = steps.find((s) => s.facts.charLevel >= 2 && s.facts.charLevel < 5 && !s.facts.huntId);
    if (!early) return 'the walk has no town step between Level 2 and 4';
    const full = { ...early.facts, stacks: 100, bagCap: 100, hid: new Set(M.tut.HUNT_TUTORIAL.map((r) => r.id).filter((id) => id !== 'storage')) };
    /* CONTROL: with every window shown the full bag does send this hero to Storage, so the pass below is the Path's doing */
    if ((M.tut.currentCard(full) || {}).id !== 'storage') return 'CONTROL: a full bag at Level ' + full.charLevel + ' shows ' + (M.tut.currentCard(full) || {}).id + ', not Bag nearly full';
    const hidden = M.tut.currentCard({ ...full, shown: shownAt(full) });
    if (hidden && M.tut.coachWindow(hidden) === 'storage') return 'a Level ' + full.charLevel + ' hero is sent to Storage, which the Path hides until Level 5';
    if (!(P.windowShownFor('storage', { level: 4, events: new Set(['start']) }) === false)) return 'CONTROL: the Path shows Storage at Level 4';
    return null;
  },
  'tutorial-reactive': async (M) => {
    /* THE CARDS THAT EXPLAIN WHAT JUST HAPPENED, each on its own server fact, each worded from the server's numbers. A
       reactive card placed before the chain interrupts it while its fact holds; a day-one card waits for the chain. */
    const T = tutKit(M, 'tank');
    const steps = walkChain(M, T);
    const inThicket = { ...steps.find((s) => s.id === 'tamsin_pays').facts, supplies: [] };
    const say = (f) => { const c = M.tut.currentCard(f); return c ? M.tut.cardFor(c, f) : null; };
    const R = (f, ...ids) => ({ ...f, read: new Set([...(inThicket.read || [])].filter((x) => x !== 'first_eat' && x !== 'fight_settings').concat(ids)) });
    const own = (n) => [{ item: 'cooked_shrimp', source: 'own', count: n, gold: 0 }];
    /* the food card waits for food that runs low (QA pass 14: it came at the first meal, 149 of 150 left): six meals in half an hour with four left is
       twenty minutes of food; two meals with eighteen left is not news */
    const ate = say(R({ ...inThicket, supplies: own(6), carried: { cooked_shrimp: 4 }, huntMs: 30 * 60000 }));
    if ((say(R({ ...inThicket, supplies: own(2), carried: { cooked_shrimp: 18 } })) || {}).id === 'first_eat') return 'the food card came at the second meal with 18 left';
    const food = T.slots.findIndex((s) => s.id === 'cooked_shrimp'), shop = T.slots.findIndex((s) => s.id === 'salted_shrimp');
    const ateWant = 'Make more Cooked Shrimp in town. Open Work and go to Jobs.';
    if (!ate || ate.id !== 'first_eat' || ate.text !== ateWant || ate.barSlot !== food || shop < 0) return 'the ate card reads ' + JSON.stringify(ate && ate.text) + ', wanted it to start "' + ateWant + '"';
    if ((say(R({ ...inThicket, supplies: own(2) }, 'first_eat')) || {}).id !== 'tamsin_pays') return 'read, the ate card does not give the chain back';
    const drink = T.slots.findIndex((s) => s.id === 'thin_turnip_juice');
    const drank = say(R({ ...inThicket, supplies: [{ item: 'thin_turnip_juice', source: 'store', count: 1 }] }));
    if (!drank || drank.id !== 'first_drink' || drank.text !== 'Plant turnips for juice.' || drank.barSlot !== drink) return 'the drink card reads ' + JSON.stringify(drank && drank.text);
    /* the card speaks of the drink the hero HAD (QA pass 14: the untouched bar holds its own Turnip Juice before the store's): its own juice drunk */
    const ownDrink = T.slots.findIndex((s) => s.id === 'turnip_juice');
    const brewed = say(R({ ...inThicket, supplies: [{ item: 'turnip_juice', source: 'own', count: 1, gold: 0 }] }));
    if (ownDrink < 0 || !brewed || brewed.id !== 'first_drink' || brewed.text !== 'Brew more Turnip Juice before it runs out.' || brewed.barSlot !== ownDrink) {
      return 'with its own juice drunk the drink card reads ' + JSON.stringify(brewed && brewed.text) + ' on slot ' + (brewed && brewed.barSlot) + ' (own juice on slot ' + ownDrink + ')'; }
    /* a damage hero on its own default, Offensive (a tank's own is Defensive since 1621-party-styles-role-defaults, so the lesson is a ranger's) */
    const dps = { ...inThicket, supplies: own(3), role: 'ranger', stance: 'offensive' };
    const beat = say(R(dps, 'first_eat'));
    /* the fight setting is "Fighting style", never "stance" (Steam EA fit bar B5: Risk is the other choice) */
    if (!beat || beat.id !== 'fight_settings' || beat.text !== 'Set Fighting Style to Defensive.') return 'the stance card reads ' + JSON.stringify(beat && beat.text);
    if ((say(R({ ...dps, stance: 'defensive' }, 'first_eat')) || {}).id === 'fight_settings') return 'the stance changed, yet the stance card is up';
    /* a tank already on Defensive, its own default, is never told to set Defensive (v0.3.38's defaults: it was) */
    if ((say(R({ ...inThicket, supplies: own(3), stance: 'defensive' }, 'first_eat')) || {}).id === 'fight_settings') return 'a tank already on Defensive is told to set its Fighting Style to Defensive';
    /* A BEATING IS A RATE (panel 2026-11-01: "Your hero has eaten 35 times this hunt" over a full-health hero, 8.5 h in, about 4 an hour) */
    const H = 3600000;
    if ((say(R({ ...dps, supplies: own(35), huntMs: 8.5 * H }, 'first_eat', 'food_when')) || {}).id === 'fight_settings') return '35 meals in 8.5 h read as a beating';
    if ((say(R({ ...dps, supplies: own(3), huntMs: 4 * 60000 }, 'first_eat')) || {}).id !== 'fight_settings') return '3 meals in 4 minutes are not a beating';
    /* BACK FROM AN ABSENCE, the "just now" cards stand aside for that hunt (they speak of what the player did not see) and come back on the next */
    const sid = { sessionId: 's-back' };
    const backNow = (more) => say(R({ ...inThicket, ...sid, back: 's-back', ...more }));
    if ((backNow({ supplies: own(6), carried: { cooked_shrimp: 4 }, huntMs: 30 * 60000 }) || {}).id === 'first_eat') return 'on a return "Your hero just ate" is up';
    if ((backNow({ supplies: [{ item: 'thin_turnip_juice', source: 'store', count: 1 }] }) || {}).id === 'first_drink') return 'on a return "Your hero just drank" is up';
    if ((say(R({ ...dps, ...sid, back: 's-back', supplies: own(3) }, 'first_eat')) || {}).id === 'fight_settings') return 'on a return "Taking a beating?" is up';
    if ((say(R({ ...inThicket, sessionId: 's-next', back: 's-back', supplies: own(6), carried: { cooked_shrimp: 4 }, huntMs: 30 * 60000 })) || {}).id !== 'first_eat') return 'the next hunt never says "Your hero just ate"';
    /* THE RECRUITS (Tyler RD-Q6 a, 1053-recruits.sql): one hero whose server section says the recruit press is ready */
    const one = { roster: [{ slot: 0, level: 6, name: 'Corliss', open: true, hunting: true }], slotsOwned: 4, playLimit: 4, name: 'Corliss',
      recruits: { ready: true, count: 3, level: 6 } };
    const more = say(R({ ...inThicket, ...one, huntMs: 5 * 60000 }));
    if (!more || more.id !== 'more_heroes' || more.text !== 'Open Heroes and recruit 3 heroes for the party.') return 'the recruits card reads ' + JSON.stringify(more && more.text);
    if ((say(R({ ...inThicket, ...one, recruits: { ready: false, count: 3, level: 1 } })) || {}).id === 'more_heroes') return 'the recruits card came before the press was ready';
    if ((say(R({ ...inThicket, ...one, recruits: null })) || {}).id === 'more_heroes') return 'the recruits card came with no offer from the server';
    /* a card that asks never walls (played 2026-11-01: it sat ahead of the Thicket's lessons in every hunt past 5 minutes) */
    if (!more.gotIt || (say(R({ ...inThicket, ...one, huntMs: 5 * 60000 }, 'more_heroes')) || {}).id === 'more_heroes') return 'Got it does not pass the recruits card';
    if ((say(R({ ...inThicket, ...one, roster: [...one.roster, { slot: 1, level: 6, name: 'Bree', open: false, hunting: false }], huntMs: 6e5 })) || {}).id === 'more_heroes') return 'with 2 heroes the recruits card is still up';
    /* two of the account's heroes in town and no party: hunt together, the other hero's tab */
    const town = steps.find((s) => s.id === 'save_setup').facts;
    const two = { roster: [{ slot: 0, level: 9, name: 'Corliss', open: true, hunting: false }, { slot: 2, level: 1, name: 'Bree', open: true, hunting: false }], slotsOwned: 2, playLimit: 4 };
    const pair = say(R({ ...town, ...two }));
    if (!pair || pair.id !== 'party_own' || pair.text !== 'Open Hunts, pick The Sewer and press Bring Bree.' || !pair.hooks.includes('[data-hs-win="hunts"] [data-hs-act="bring"][data-slot="2"]')) return 'the party card reads ' + JSON.stringify(pair && { text: pair.text, hooks: pair.hooks });
    /* ...and it stands inside All characters, where the recruits arrive "No party" (newcomer audit 2026-12-05, played: with that window open after the
       recruit press no card was up at all, so nothing said where a party is made); its ring stays on the strip's tab, which that window leaves in view */
    /* ...now inside Hunts, on the ground's one press (lane/ux-party-moment: one Bring all, never a right-click per hero) */
    if (M.tut.coachWindow(pair) !== 'hunts') return 'Hunt together does not show inside Hunts, where Bring all is: ' + M.tut.coachWindow(pair);
    if ((say(R({ ...town, ...two, partied: true })) || {}).id === 'party_own') return 'a hero who has hunted in a party is asked to make one';
    const up = say(R({ ...town, upgrades: ['bronze_platebody'] }));
    if (!up || up.id !== 'equip_upgrades' || up.text !== 'Open Inventory and press Equip upgrades.') return 'the upgrade card reads ' + JSON.stringify(up && up.text);
    const full = say(R({ ...town, stacks: 80, bagCap: 100, bankStacks: 0 }));
    if (!full || full.id !== 'storage' || full.text !== 'Deposit stacks in Storage.') return 'the storage card reads ' + JSON.stringify(full && full.text);
    if ((say(R({ ...town, stacks: 80, bagCap: 100, bankStacks: 1 })) || {}).id === 'storage') return 'the storage card is up with a stack stored';
    if ((say(R({ ...inThicket, staminaMs: (M.sessions.STAMINA_LOW_MIN - 1) * 60000 })) || {}).id !== 'stamina_low') return 'low stamina in a hunt shows no card';
    /* a death, through the real envelope (death_log + blessings, the death popup's own numbers) */
    const imp = (p) => import(pathToFileURL(join(M.root, p)).href + V);
    const tsb = await imp('src/session/tutorial-sections.js');
    const tiers = (held, L) => [{ tier: 1, permille: M.blessings.BLESSING.cutPm, price: M.wage.blessingPrice(L), held }];
    const deathEnv = (L, saved, held) => ({ state: { level_xp: M.xp.charXpForLevel(L) }, level: srvLevel(M, M.xp.charXpForLevel(L)), name: 'Corliss',
      hunt: { session_id: 's', hunt_id: 'mosslight_glade', ended: true, session: { end_reason: 'died' }, hero: {}, pose: { units: [] } },
      death_log: [{ id: 1, at: '2026-10-25T00:30:00Z', hunt: 'mosslight_glade', monster: 'rook_the_poacher', xp: 0, xp_lost: { level: 10 }, saved }],
      blessings: { held: [], permille: 0, free_until: M.blessings.BLESSING.freeUntilLevel, tiers: tiers(held, L) } });
    const died = (e, sh) => { const c = tsb.pointerCardOf({ read: (k) => e[k], slot: 0 }, sh); return c || {}; };
    /* a return, through the real envelope: the open hunt's session against the shell's `back` */
    const hungry = { state: { level_xp: M.xp.charXpForLevel(6) }, level: srvLevel(M, M.xp.charXpForLevel(6)), hunt: { session_id: 's-b', hunt_id: 'meadowbrook_thicket', ended: false, session: { bag: [{ item: 'cooked_shrimp', left: 4, loaded: 10 }] }, hero: {}, pose: { units: [] } },
      hunt_settings: { preset: 0, role: T.role, discipline: T.discipline, stance: T.stance || 'balanced', store: T.storeRows, slots: T.slots.map((s) => ({ action: { type: s.type, id: s.id }, conditions: s.conditions, join: 'and', usable: s.usable, count: s.count })), bar: [] },
      hunt_analyzer: { hunt_ms: 30 * 60000, hero: { supplies: { own: { cooked_shrimp: 6 } } } } };   // six meals in half an hour, four left: the food runs low
    const onEnv = (back) => (tsb.pointerCardOf({ read: (k) => hungry[k], slot: 0 }, { read: ['bar_intro', 'plant_land'], back }) || {}).id;
    if (onEnv(null) !== 'first_eat') return 'through the envelope a hero who ate sees ' + onEnv(null);
    if (onEnv('s-b') === 'first_eat') return 'through the envelope a return still says "Your hero just ate"';
    const d1 = died(deathEnv(9, { level: 190 }, false));
    if (d1.id !== 'first_death' || d1.text !== 'Open the Shop, go to Services and press Bless. A Blessing reduces the XP lost on death.') return 'the death card reads ' + JSON.stringify(d1.text);
    /* its numbers read as the death popup's do (door panel 2026-11-04: "saved 15490 more" under "kept 15,490") */
    if (died(deathEnv(9, { level: 15490 }, false)).id !== 'first_death') return 'a death with a big save is not the death card';
    const d0 = died(deathEnv(9, null, false));
    if (d0.id !== 'first_death' || d0.text !== 'Open the Shop, go to Services and press Bless. A Blessing reduces the XP lost on death.') return 'the death card with no Blessing reads ' + JSON.stringify(d0.text);
    if (died(deathEnv(9, null, true)).id === 'first_death') return 'blessed again, the death card is still up';
    /* a death its mode took nothing for (the Burning Tower spits you out: QA gate 2026-11-17, "Next: Defeated" and a Bless upsell) is no death card */
    const towerFall = deathEnv(9, null, false);
    towerFall.hunt = { ...towerFall.hunt, hunt_id: 'the_burning_tower' };
    if (died(towerFall).id === 'first_death') return 'a free Tower fall put up the death card';
    /* Level 31, past the guide: the paid Blessings card, the server's prices */
    const paid = died(deathEnv(31, null, false), { read: [] });
    const total = M.wage.blessingPrice(31);
    if (paid.id !== 'bless_paid' || paid.text !== 'Open the Shop, go to Services and press Bless. A Blessing reduces the XP lost on death.' || !(total > 0)) return 'at Level 31 the Blessing card reads ' + JSON.stringify(paid.text) + ' (' + paid.id + ')';
    /* the day-one cards wait for the chain: Level 9, a task held, in town: Tamsin's card, not the house */
    const homeNext = { owned: false, next: { name: 'House', gold: 400, items: [{ id: 'normal_log', qty: 30 }, { id: 'copper_ore', qty: 20 }] } };
    const L9 = (f) => ({ ...f, levelXp: M.xp.charXpForLevel(9), charLevel: 9 });
    if ((say(R(L9({ ...inThicket, huntId: null, home: homeNext, bag: { normal_log: 3 } }), 'loot_rules', 'cook_catch')) || {}).id !== 'tamsin_pays') return 'a day-one card jumped the chain';
    const after = L9({ ...town, presets: 1 });
    /* PLAN L08 (retention R3): the house card waits for the first stamina end, then sets the job: the material still short, as a
       counted job on its node (the Work window's row rings with that count), and the hero waits in town when it is done. */
    const early = say(R({ ...after, home: homeNext, bag: { normal_log: 3 } }));
    if (early && early.id === 'home') return 'the house card spoke before the stamina ran out: ' + JSON.stringify(early.text);
    const home = say(R({ ...after, endReason: 'stamina', home: homeNext, bag: { normal_log: 3 } }));
    if (!home || home.id !== 'home' || home.text !== 'Chop 27 Normal Logs while stamina refills.' || home.anchor !== 'crafting'
        || !home.ring || home.ring.job !== 'log_b0' || home.ring.count !== 27) return 'the house card reads ' + JSON.stringify(home && [home.text, home.anchor, home.ring]);
    const juice = say(R({ ...after, home: { owned: true, next: null }, land: { ready: { turnip: 2 } }, bag: {} }));
    if (!juice || juice.id !== 'harvest_juice' || juice.text !== 'Harvest the turnips on the Farm, then press them into juice in Work.') return 'the juice card reads ' + JSON.stringify(juice && juice.text);
    if (juice.anchor !== 'farm') return 'crops ready and the juice card points at ' + juice.anchor;
    /* Harvested: "Cook your turnips", so the ring goes to the bench's press; it stayed on the Farm, with nothing left to press there (door panel 2026-11-04) */
    const cook = say(R({ ...after, home: { owned: true, next: null }, land: { ready: {} }, bag: { turnip: 3 } }));
    if (!cook || cook.id !== 'harvest_juice' || cook.text !== 'Open Work, go to Jobs and start ' + M.trades.KIT_RECIPES.find((r) => r.id === 'drink_b0').name + '.' || cook.anchor !== 'crafting' || !cook.ring || cook.ring.job !== 'drink_b0') return 'the harvested juice card points at ' + JSON.stringify(cook && [cook.anchor, cook.ring, cook.text]);
    /* own juice in the bag: asked once a hunt has bought the store's drinks (a Mage's twenty minutes), never for a hero who
       hardly drinks (played 10-31: a sword hero drank one store juice in twelve hours and the card hid What next for days) */
    const storeJuice = (n) => [{ item: 'thin_turnip_juice', source: 'store', count: n }];
    /* the start bar drinks its own juice first (QA pass 14), and so does a slot of the Shop's version of it (1670-own-version-first.sql), so the card
       asks only of a bar that does neither: here one saved with another Shop drink */
    const twinOnly = after.slots.filter((s) => !(s && s.id === 'turnip_juice')), storeAt = twinOnly.findIndex((s) => s && s.id === 'thin_turnip_juice');
    const noOwn = twinOnly.map((s, i) => (i === storeAt ? { ...s, id: 'thin_carrot_juice' } : s));
    const slotJ = say(R({ ...after, slots: noOwn, home: { owned: true, next: null }, bag: { turnip_juice: 6 }, carried: { turnip_juice: 6 }, supplies: storeJuice(12) }));
    if (storeAt < 0 || !slotJ || slotJ.id !== 'juice_slot' || slotJ.text !== 'Put Turnip Juice in a slot before slot ' + (storeAt + 1) + '.' || slotJ.barSlot !== storeAt) return 'the juice slot card reads ' + JSON.stringify(slotJ && slotJ.text);
    const ownFirst = say(R({ ...after, home: { owned: true, next: null }, bag: { turnip_juice: 6 }, carried: { turnip_juice: 6 }, supplies: storeJuice(12) }));
    if (after.slots.findIndex((s) => s && s.id === 'turnip_juice') < 0 || (ownFirst && ownFirst.id === 'juice_slot')) return 'a bar that drinks its own juice first is asked to slot it (' + JSON.stringify(ownFirst && ownFirst.text) + ')';
    const underShop = say(R({ ...after, slots: twinOnly, home: { owned: true, next: null }, bag: { turnip_juice: 6 }, carried: { turnip_juice: 6 }, supplies: storeJuice(12) }));
    if (underShop && underShop.id === 'juice_slot') return 'a Shop drink that spends the hero\'s own juice first is asked for a slot of it (' + JSON.stringify(underShop.text) + ')';
    for (const sup of [storeJuice(1), null]) {
      const sip = say(R({ ...after, slots: noOwn, home: { owned: true, next: null }, bag: { turnip_juice: 6 }, carried: { turnip_juice: 6 }, supplies: sup }));
      if (sip && sip.id === 'juice_slot') return 'a hero who bought ' + (sup ? '1 store drink' : 'nothing (in town)') + ' is asked to slot own juice';
    }
    /* juice pressed at Work lands in Storage: asked at once (playtest loop 12) */
    const pressed = say(R({ ...after, slots: noOwn, home: { owned: true, next: null }, bag: {}, carried: {}, bank: { turnip_juice: 1460 }, supplies: storeJuice(1) }));
    if (!pressed || pressed.id !== 'juice_slot') return 'juice in Storage asks nothing: ' + JSON.stringify(pressed && pressed.id);
    /* the player put Flame Strike on the bar, store rune on (the kit's sword sets hold no rune spell: playtest 2026-10-29 #9) */
    const fs = { type: 'ability', id: 'flame_strike', store: 'plain_fire_rune', conditions: [], enabled: true, usable: true, count: null };
    const runeless0 = after.slots.filter((s) => !(s && s.type === 'ability' && M.abilities.ABILITIES[s.id] && M.abilities.ABILITIES[s.id].rune));
    const juiced = { ...after, home: { owned: true, next: null }, bag: { turnip_juice: 6 }, carried: { turnip_juice: 6 }, slots: [...runeless0, fs],
      stored: [...after.stored, { type: 'consume', id: 'turnip_juice', conditions: [] }, { type: 'ability', id: 'flame_strike', conditions: [] }] };
    if ((say(R({ ...juiced, slots: runeless0, endReason: 'stamina' })) || {}).id === 'own_runes') return 'with no rune spell on the bar the coach asks for runes';
    /* PLAN L08: the rune card, a day-one town card, waits for the stamina end too */
    if ((say(R(juiced)) || {}).id === 'own_runes') return 'the rune card spoke before the stamina ran out';
    const runes = say(R({ ...juiced, endReason: 'stamina' }));
    if (!runes || runes.id !== 'own_runes' || runes.text !== 'Open Work and start Mine Rune Essence to make runes.') return 'the rune card reads ' + JSON.stringify(runes && runes.text);
    /* (the Weighhouse card stands next at Level 5 and over: market release 1, it is not the rune card asking again) */
    const owned = say(R({ ...juiced, carried: { ...juiced.carried, chalked_fire_rune: 45 } }));
    if (owned && owned.id !== 'weighhouse') return 'with own runes the coach still asks: ' + owned.id;
    /* THE FIRST HOUR (lane/b-first-hour, designer 2026-10-28). The day-one goals open at Level 7, the Thicket's first half hour. */
    /* ...once the stamina has run out (plan L08) */
    const L7 = { ...town, presets: 1, levelXp: M.xp.charXpForLevel(7), charLevel: 7, endReason: 'stamina' };
    if ((say(R({ ...L7, home: homeNext, bag: { normal_log: 3 } })) || {}).id !== 'home') return 'at Level 7 past the chain the house card is not up: ' + (say(R({ ...L7, home: homeNext, bag: { normal_log: 3 } })) || {}).id;
    if ((say(R({ ...L7, levelXp: M.xp.charXpForLevel(6), charLevel: 6, home: homeNext, bag: { normal_log: 3 } })) || {}).id === 'home') return 'the house card came before Level 7';
    /* THE HEARTH CARD LEFT with the old Inner Flame skill (lane/cloud-retire-flame-skill, 2026-12-05): back from the Cellar with a
       stack of fuel, no card asks a hero to stand at the fire and burn it (the company flame takes Remains while heroes hunt). */
    const back = walkChain(M, T).find((s) => s.id === 'sell_loot').facts;
    if (M.tut.HUNT_TUTORIAL.some((r) => r.id === 'fuel_hearth')) return 'the Feed the Hearth card is back in the chain';
    for (const bag of [{ bones: 9, lamp_jelly: 3 }, { bones: 40 }]) {
      const c = say({ ...back, bag: { ...back.bag, ...bag }, carried: { ...back.carried, ...bag } });
      if (c && (c.id === 'fuel_hearth' || /Burn all|Feed the Hearth/.test(c.text + ' ' + (c.title || '')))) return 'back with fuel the coach asks for a burn: ' + JSON.stringify({ id: c.id, text: c.text });
    }
    /* Defense that never trains: in town after a hunt wearing nothing that counts; armor or a shield worn ends it */
    const bare = say(R({ ...town, armoured: false }));
    if (!bare || bare.id !== 'no_defense' || !bare.text.includes('Leather Gloves')) return 'unarmoured in town the card is ' + JSON.stringify(bare && { id: bare.id, text: bare.text });
    if (!M.items.ITEMS.leather_gloves || M.items.ITEMS.leather_gloves.n !== 'Leather Gloves') return 'the Defense card names Leather Gloves, which is not the item\'s name';
    if ((say(R({ ...town, armoured: true })) || {}).id === 'no_defense') return 'wearing armor, the Defense card is still up';
    /* through the real envelope: the server's worn set, read by the engine's own wearsArmour (a staff alone counts for
       nothing; the kit's Practice Shield does) */
    const worn = (equipment) => died({ state: { level_xp: M.xp.charXpForLevel(5) }, level: srvLevel(M, M.xp.charXpForLevel(5)), equipment, hunt: { session_id: 's', hunt_id: 'meadowbrook_thicket', ended: true, session: { end_reason: 'left' }, hero: {}, pose: { units: [] } } }, { read: [] }).id;
    if (worn({ weapon: 'practice_staff' }) !== 'no_defense') return 'through the envelope a staff-only hero in town sees ' + worn({ weapon: 'practice_staff' });
    if (worn({ ...M.kit.START_EQUIPMENT }) === 'no_defense') return 'through the envelope the kit\'s sword and shield hero is told Defense is not training';
    /* THE FIRST-HOUR RUNG DROPS (the bench cut, lane/bench-cut-data 2026-11-28; 09-crafting 4.13): the Graypelt Cloak is a Gray Wolf's
       Rare and Klappa's Klub a Gray Whelp's Scarce row, so no card stitches or reforges either, and the Equip upgrades card wears them */
    const cloak = M.items.ITEMS.graypelt_cloak;
    if (!cloak || !(cloak.reqLv > 1 && cloak.reqLv < 15)) return 'the first-hour rung is gone (a cloak worn between Level 2 and 14)';
    const atCloak = { ...juiced, carried: { ...juiced.carried, chalked_fire_rune: 45, wolf_pelt: 12 }, levelXp: M.xp.charXpForLevel(cloak.reqLv), charLevel: cloak.reqLv };
    const sc = say(R(atCloak));
    if (sc && (sc.id === 'stitch_cloak' || /Stitch/.test(sc.text || ''))) return 'a card still stitches the cloak: ' + JSON.stringify(sc && { id: sc.id, text: sc.text });
    const kclub = M.items.ITEMS.klappas_club;
    const atClub = { ...atCloak, carried: { ...juiced.carried, chalked_fire_rune: 45 }, levelXp: M.xp.charXpForLevel(kclub.reqLv), charLevel: kclub.reqLv, weapon: 'practice_club' };
    const kc = say(R(atClub));
    if (kc && (kc.id === 'klappas_club' || /Reforge/.test(kc.text || ''))) return 'a card still reforges the club: ' + JSON.stringify(kc && { id: kc.id, text: kc.text });
    /* What next names the rung below its Level, for every role, and never a bench (the line that said "Level 12: Grayjaw's Ruff") */
    for (const role of ['tank', 'melee_dps', 'ranger', 'mage', 'healer']) {
      const g = whatNext(M.tut.nextGoal({ charLevel: cloak.reqLv - 1, role, skillLevel: 5, defenseXp: 9, land: null, inParty: false }));
      if (!g.includes('Next gear at Level ' + cloak.reqLv + ': ' + cloak.n) || /, made (at|in) /.test(g)) return role + ': What next reads ' + JSON.stringify(g);
    }
    /* NO BENCH MAKES A WEAPON (Tyler 2026-11-18, lane/d-drop-homes): every role's next tier leads with a drop, so no What next gear line names a bench
       (a Level 12 Ranger read "Longbow, made at Crafting 15" until the recipe was cut). Each role, below tiers 2, 3 and 4. */
    const lines = (L, role) => { const g = M.tut.nextGoal({ charLevel: L, role, skillLevel: L, defenseXp: 9, land: null, inParty: false }); return [g.text, ...g.also]; };
    /* (a Level under each tier's wear: 12-targets 8.3 wears tier t from 20 x (t - 1) less 10, src/data/gear-tiers.js MATERIAL_TIERS) */
    const { MATERIAL_TIERS } = await import(pathToFileURL(join(M.root, 'src/data/gear-tiers.js')).href + V);
    for (const role of ['tank', 'melee_dps', 'ranger', 'mage', 'healer']) for (const L of [2, 3, 4].map((t) => MATERIAL_TIERS[t - 1].level - 1)) {
      const gear = lines(L, role).filter((x) => /^Next gear at Level /.test(x));
      if (!gear.length || gear.some((x) => /, made (at|in) /.test(x))) return role + ' at Level ' + L + ': What next names a bench for its next weapon: ' + JSON.stringify(gear);
    }
    /* (the "made at <bench> <Level>" gear line retired with the bench cut, 2026-11-28: no bench makes a piece, so What next never says it) */
    /* WHAT THE GOLD IS FOR (panel 2026-11-01: 22,355 gp and "no idea what I'm saving for"), at the server's price */
    const goal = (charLevel, more) => whatNext(M.tut.nextGoal({ charLevel, role: 'tank', skillLevel: charLevel, defenseXp: 9, land: null, inParty: false, ...more }));
    if (!goal(12, { gold: 16000, slotCost: 15000, slotsOwned: 2 }).includes('Buy a third hero slot for 15,000 gp')) return 'at 16,000 gp What next reads ' + goal(12, { gold: 16000, slotCost: 15000, slotsOwned: 2 });
    if (!goal(8, { gold: 8000, slotCost: 15000, slotsOwned: 2 }).includes('Next goal: a third hero slot, 15,000 gp')) return 'at 8,000 gp What next names no price: ' + goal(8, { gold: 8000, slotCost: 15000, slotsOwned: 2 });
    /* THE SHARE AT THE REAL LADDER (lane/c-slots-lower): under half the next hero the house's deed speaks, from half the hero does, and the fourth reads the same way */
    const cottage = { owned: true, next: { name: 'Cottage', gold: 8000, items: [{ id: 'normal_log', qty: 40 }] } };
    const under = goal(8, { gold: 12499, slotCost: 25000, slotsOwned: 2, home: cottage }), half = goal(8, { gold: 12500, slotCost: 25000, slotsOwned: 2, home: cottage });
    if (!under.includes('Buy the Cottage in the House') || /hero slot,/.test(under)) return 'at 12,499 gp of a 25,000 gp hero What next reads ' + under;
    if (!half.includes('Next goal: a third hero slot, 25,000 gp') || half.includes('Buy the Cottage')) return 'at 12,500 gp of a 25,000 gp hero What next reads ' + half;
    if (/hero slot,/.test(goal(20, { gold: 37499, slotCost: 75000, slotsOwned: 3 }))) return 'the fourth hero speaks under half its price';
    if (!goal(20, { gold: 37500, slotCost: 75000, slotsOwned: 3 }).includes('Next goal: a fourth hero slot, 75,000 gp')) return 'at 37,500 gp the fourth hero reads ' + goal(20, { gold: 37500, slotCost: 75000, slotsOwned: 3 });
    if (/hero slot/.test(goal(12, { gold: 16000, slotCost: null, slotsOwned: 5 }))) return 'with no slot for sale What next offers one';
    if (/hero slot,/.test(goal(5, { gold: 400, slotCost: 15000, slotsOwned: 2 }))) return 'at 400 gp the third hero is held up as a goal';
    if (!goal(20, { gold: 45000, slotCost: 40000, slotsOwned: 3 }).includes('Buy a fourth hero slot for 40,000 gp')) return 'the fourth hero reads ' + goal(20, { gold: 45000, slotCost: 40000, slotsOwned: 3 });
    /* a deed the purse covers, once no hero is for sale; its materials are said, never hidden behind a price */
    const deed = goal(30, { gold: 9000, slotCost: null, slotsOwned: 5, home: { owned: true, next: { name: 'Cottage', gold: 8000, items: [{ id: 'normal_log', qty: 40 }] } } });
    if (!deed.includes('Buy the Cottage in the House')) return 'the house line reads ' + deed;
    /* the Weighhouse by its own gate, Leaderboards from the Level the gear runs thin: one read each, the icon ringed, after the chain */
    const chainDone = walkChain(M, T).pop().facts;
    /* (the walk reads the Weighhouse card at Level 7 since it opens at 5: these ask it afresh) */
    const atL = (n, ...read) => ({ ...chainDone, levelXp: M.xp.charXpForLevel(n), charLevel: n, read: new Set([...chainDone.read].filter((x) => x !== 'weighhouse').concat(read)) });
    if ((say(atL(M.tut.WEIGHHOUSE_LEVEL - 1)) || {}).id === 'weighhouse') return 'the Weighhouse card came below its Level';
    const wh = say(atL(M.tut.WEIGHHOUSE_LEVEL));
    if (!wh || wh.id !== 'weighhouse' || !wh.gotIt || M.tut.coachIcon(wh, () => false) !== 'market') return 'at its Level the Weighhouse card reads ' + JSON.stringify(wh);
    if ((say(atL(M.tut.WEIGHHOUSE_LEVEL, 'weighhouse')) || {}).id === 'weighhouse') return 'Got it does not pass the Weighhouse card';
    /* A CRAFTER IS TOLD TOO (11-05: the card waited for Level 10 while hr_market_eligible also opens at a bench skill of 30): below the Level, the best
       bench skill at its level puts the card up; one under, or a bench the server never sent, does not. Through the envelope, the bench is the
       company's best MAKING trade (`trade_jobs.trades`, 1079's hr_market_eligible): a gathering trade at 60 opens nothing. */
    /* (judged on the Weighhouse row alone: under Level 5 the chain's own Cellar cards still lead, so the whole chain can't tell its gate) */
    const whRow = M.tut.HUNT_TUTORIAL.filter((r) => r.id === 'weighhouse');
    const bench = (lv) => (M.tut.currentCard({ ...atL(M.tut.WEIGHHOUSE_LEVEL - 1), benchLevel: lv }, whRow) || {}).id;
    if (bench(M.tut.WEIGHHOUSE_BENCH) !== 'weighhouse') return 'a bench skill at ' + M.tut.WEIGHHOUSE_BENCH + ' below Level ' + M.tut.WEIGHHOUSE_LEVEL + ' meets ' + bench(M.tut.WEIGHHOUSE_BENCH) + ', not the Weighhouse card';
    if (bench(M.tut.WEIGHHOUSE_BENCH - 1) === 'weighhouse' || bench(null) === 'weighhouse') return 'the Weighhouse card came below its bench level, or on a bench the server never sent';
    const benchOf = (trades) => tsb.tutorialFactsOf({ read: (k) => ({ state: { level_xp: M.xp.charXpForLevel(3) }, level: srvLevel(M, M.xp.charXpForLevel(3)), trade_jobs: trades ? { trades, job: null } : undefined })[k], slot: 0 }).benchLevel;
    const sk = (id, level) => ({ [id]: { xp: 1, level } });
    if (benchOf({ ...sk('smithing', 31), ...sk('cooking', 4), ...sk('mining', 60) }) !== 31 || benchOf(sk('mining', 60)) !== null || benchOf(undefined) !== null) return 'through the envelope the bench reads ' + JSON.stringify([benchOf({ ...sk('smithing', 31), ...sk('mining', 60) }), benchOf(sk('mining', 60)), benchOf(undefined)]);
    const benchGate = readFileSync(join(M.root, 'supabase/migrations/2027-03-03-market-bench-gate.sql'), 'utf8');
    if (!benchGate.includes('min_skill_level int not null default ' + M.tut.WEIGHHOUSE_BENCH)) return 'the Weighhouse card opens at a bench of ' + M.tut.WEIGHHOUSE_BENCH + ', and its migration does not';
    if ((say(atL(M.tut.ROLL_LEVEL - 1, 'weighhouse')) || {}).id === 'roll_of_honor') return 'the Leaderboards card came below its Level';
    const roll = say(atL(M.tut.ROLL_LEVEL, 'weighhouse'));
    if (!roll || roll.id !== 'roll_of_honor' || roll.title !== 'Leaderboards' || M.tut.coachIcon(roll, () => false) !== 'honor') return 'the Leaderboards card reads ' + JSON.stringify(roll);
    /* THE BURNING TOWER (QA gate 2026-11-17: only a click on the Hearth opened it): one card at its Level while the server sends the Tower's
       section, its way the Town menu's line; never with the switch off, below its Level, once read, or once the record holds a floor */
    const atTower = (n, best, ...read) => ({ ...atL(n, 'weighhouse', 'roll_of_honor', ...read), towerBest: best });
    const tc = say(atTower(M.tut.TOWER_LEVEL, 0));
    if (!tc || tc.id !== 'burning_tower' || tc.title !== 'The Burning Tower' || tc.text !== 'Open the Town menu, pick Burning Tower and press Enter.' || !tc.gotIt || M.tut.coachIcon(tc, () => false) !== 'tower')
      return 'at its Level the Tower card reads ' + JSON.stringify(tc && { id: tc.id, title: tc.title, text: tc.text });
    if ((say(atTower(M.tut.TOWER_LEVEL - 1, 0)) || {}).id === 'burning_tower') return 'the Tower card came below its Level';
    if ((say(atTower(M.tut.TOWER_LEVEL, null)) || {}).id === 'burning_tower') return 'the Tower card came with the Tower switched off';
    if ((say(atTower(M.tut.TOWER_LEVEL, 12)) || {}).id === 'burning_tower') return 'the Tower card came to a hero with a floor on its record';
    if ((say(atTower(M.tut.TOWER_LEVEL, 0, 'burning_tower')) || {}).id === 'burning_tower') return 'Got it does not pass the Tower card';
    /* through the envelope: the section's best floor while the server sends it, none without it */
    const towerSec = { hunt: 'the_burning_tower', rules: { room_size: 5, landing_every: 10, floor_limit_ms: 180000, landing_limit_ms: 600000, floor_top: 300 }, best_floor: 0, checkpoints: [0] };
    const towerOf = (sec) => tsb.tutorialFactsOf({ read: (k) => ({ state: { level_xp: M.xp.charXpForLevel(10) }, level: srvLevel(M, M.xp.charXpForLevel(10)), tower: sec })[k], slot: 0 }).towerBest;
    if (towerOf(towerSec) !== 0 || towerOf({ ...towerSec, best_floor: 23 }) !== 23 || towerOf(undefined) !== null) return 'through the envelope the Tower reads ' + JSON.stringify([towerOf(towerSec), towerOf(undefined)]);
    /* WHAT GOLD BUYS (blind panel 11-03, 15k and "nothing says what's next"): once the purse can pay for the next hero, one read naming what exists at the server's prices, ahead of the House's own card; the House opens from it */
    const DEED = { name: 'House', gold: 400, items: [{ id: 'copper_ore', qty: 20 }, { id: 'normal_log', qty: 30 }] };
    const CHEST = { name: 'Millrace Crate', gold: 1500, items: [{ id: 'normal_log', qty: 40 }] };
    const rich = (lv, gold, more, ...read) => ({ ...atL(lv, 'weighhouse', 'roll_of_honor', ...read), gold, slotCost: 15000, slotsOwned: 2, home: { owned: false, next: DEED }, chest: CHEST, ...more });
    const purse = say(rich(M.tut.ROLL_LEVEL, 15000));
    if (!purse || purse.id !== 'purse_goal' || purse.text !== 'Buy a House deed.' || !purse.gotIt || M.tut.coachWindow(purse) !== 'house') return 'with 15,000 gp the card reads ' + JSON.stringify(purse);
    /* The hero is a saving goal now (lane/c-gold-matters): the card comes at the What next line's share of its price (a half) and says what is short, never "enough". */
    if ((say(rich(M.tut.ROLL_LEVEL, 7499)) || {}).id === 'purse_goal') return 'the gold card came before the purse is a start on the next hero';
    const saving = say(rich(M.tut.ROLL_LEVEL, 7500));
    if (!saving || saving.id !== 'purse_goal' || saving.text !== 'Buy a House deed.') return 'saving for a hero the gold card reads ' + JSON.stringify(saving && saving.text);
    if ((say(rich(M.tut.ROLL_LEVEL, 15000, {}, 'purse_goal')) || {}).id === 'purse_goal') return 'Got it does not pass the gold card';
    if ((say(rich(M.tut.ROLL_LEVEL, 99999, { slotCost: null, slotsOwned: 5 })) || {}).id === 'purse_goal') return 'with no hero on offer the gold card still offers one';
    if ((say(rich(M.tut.ROLL_LEVEL, 15000, { huntId: 'mosslight_glade' })) || {}).id === 'purse_goal') return 'the gold card came up in a hunt';
    if ((say(rich(10, 15000)) || {}).id !== 'purse_goal') return 'at Level 10 with 15,000 gp the House\'s own card stands ahead of the gold card: ' + (say(rich(10, 15000)) || {}).id;
    if ((say(rich(10, 15000, {}, 'purse_goal')) || {}).id !== 'home') return 'past the gold card at Level 10 the card is ' + (say(rich(10, 15000, {}, 'purse_goal')) || {}).id;
    /* THE GOLD CARD FOR A CLUB HERO (walk-through 11-03; the bench cut, 2026-11-28: the Klub drops, so no club card stands ahead): a club hero
       at Level 5 with the next hero's price meets the gold card as a sword hero does, and a second hero skips it, a read another hero has had */
    const clubRich = { ...atClub, gold: 15000, slotCost: 15000, slotsOwned: 2, home: { owned: false, next: DEED }, chest: CHEST };
    if ((say(R(clubRich)) || {}).id !== 'purse_goal') return 'a rich club hero at Level 5 meets ' + (say(R(clubRich)) || {}).id + ', not the gold card';
    if ((say(R({ ...clubRich, weapon: 'practice_sword' })) || {}).id !== 'purse_goal') return 'a rich sword hero meets ' + (say(R({ ...clubRich, weapon: 'practice_sword' })) || {}).id;
    const vetClub = { ...clubRich, roster: [{ slot: 0, level: kclub.reqLv, name: 'New', open: true, hunting: false }, { slot: 1, level: M.tut.KNOWN_LEVEL + 1, name: 'Old', open: false, hunting: false }], self: 0 };
    if ((say(R(vetClub)) || {}).id === 'purse_goal') return 'a second hero is told what gold buys again';
    /* A CARD THAT ASKS NEVER WALLS: Hunt together (optimizer panel 11-03: "Next: Hunt together" for two days over a woodcutting alt) finishes on its Got it, and what is behind it comes */
    const walled = { ...rich(M.tut.ROLL_LEVEL, 15000), roster: [{ slot: 0, level: 16, name: 'A', open: true, hunting: false }, { slot: 1, level: 1, name: 'Bree', open: true, hunting: false }], self: 0 };
    if ((say(walled) || {}).id !== 'party_own') return 'the Hunt together setup put up ' + (say(walled) || {}).id;
    if ((say({ ...walled, read: new Set([...walled.read, 'party_own']) }) || {}).id !== 'purse_goal') return 'Got it does not pass Hunt together: ' + (say({ ...walled, read: new Set([...walled.read, 'party_own']) }) || {}).id;
    if (say({ ...atL(M.tut.ROLL_LEVEL, 'weighhouse'), huntId: 'mosslight_glade' }) && say({ ...atL(M.tut.ROLL_LEVEL, 'weighhouse'), huntId: 'mosslight_glade' }).id === 'roll_of_honor') return 'the Leaderboards card is up in a hunt';
    /* the Level hr_market_config opens at: a column default, or a top-level update of its one row, in any migration of the chain (the
       Weighhouse moved to Level 5 in market release 1: its migration sets it so) */
    const dir = join(M.root, 'supabase/migrations');
    const opens = new Set();
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.sql'))) {
      const sql = readFileSync(join(dir, f), 'utf8');
      for (const m of sql.matchAll(/min_level int not null default (\d+)|alter column min_level set default (\d+)|^update public\.hr_market_config set (?:[a-z_]+ = [a-z0-9]+, )*min_level = (\d+)/gm)) opens.add(Number(m[1] || m[2] || m[3]));
    }
    if (!opens.has(M.tut.WEIGHHOUSE_LEVEL)) return 'What next says the Weighhouse opens at Level ' + M.tut.WEIGHHOUSE_LEVEL + ', and no migration sets it (' + [...opens].join(', ') + ')';
    return null;
  },
  /* "Plant your land" asks for EACH empty plot (playtest 2026-10-29 #12: one plot finished it, a plant pays Farming XP):
     it stays up while an open plot is bare and a seed is held; a full field, no seed, or a harvest's XP finishes it. The
     facts' `empty` is the server's field: open plots (under the cap, not an extra) holding no crop. */
  'tutorial-plant-every-plot': async (M) => {
    const T = tutKit(M, 'tank');
    /* in town, home from the first hunt (the card waits for town: audit 2026-11-18 A4), the weapon card read */
    const at = (land, more) => M.tut.currentCard(tutAt(M, T, 2, { visited: new Set(['mill_cellar']), read: new Set(['styles']),
      tradeXp: { farming: 28, cooking: 0 }, skillXp: { melee: 0 }, landPlanted: true, land, ...(more || {}) }));
    const id = (land, more) => (at(land, more) || {}).id;
    if (id({ ready: {}, empty: 1 }) !== 'plant_land') return 'one plot planted, one bare, seeds held: the card is ' + id({ ready: {}, empty: 1 });
    /* PLANT YOUR LAND WAITS FOR TOWN AND SAYS WHERE (audit 2026-11-18 A4: two minutes into the first hunt it asked for a seed "in each empty
       plot" with no word on where the land is). In the Cellar it is never the card; in town it names the way, the Town menu's Farm, and rings it. */
    const cellar = (more) => M.tut.currentCard(tutAt(M, T, 2, { huntId: 'mill_cellar', visited: new Set(['mill_cellar']), land: { ready: {}, empty: 2 }, ...(more || {}) }));
    for (const read of [new Set(), new Set(['bar_intro']), new Set(['bar_intro', 'rats_count'])]) {
      if ((cellar({ read }) || {}).id === 'plant_land') return 'two minutes into the first hunt the coach asks for a seed (read: ' + [...read].join(', ') + ')';
    }
    const card = at({ ready: {}, empty: 2 }, { landPlanted: false, tradeXp: { farming: 0, cooking: 0 }, skillXp: { melee: 0 } });
    const said = card ? M.tut.cardFor(card, tutAt(M, T, 2, { visited: new Set(['mill_cellar']) })) : null;
    if (!said || said.id !== 'plant_land' || !/^Open the Town menu, select Farm \(J\) /.test(said.text)) return 'in town the farm card reads ' + JSON.stringify(said && [said.id, said.text]) + ' (it names the Town menu\'s Farm)';
    if (M.tut.coachIcon(card, () => false) !== 'farm') return 'the farm card does not ring the Farm\'s way with its window shut';
    if (id({ ready: {}, empty: 0 }) === 'plant_land') return 'every open plot planted, yet "Plant your land" is still up';
    if (id({ ready: {}, empty: 1 }, { bag: { ...M.kit.START_INVENTORY, turnip_seed: 0 } }) === 'plant_land') return 'no seed left to plant, yet "Plant your land" is still up';
    if (id({ ready: {}, empty: 2 }, { tradeXp: { farming: M.gathering.CROPS.turnip.xp, cooking: 0 }, skillXp: { melee: 0 } }) === 'plant_land') return 'a harvested field came back bare and walled the chain';
    /* the field not sent (an older server): Farming XP still finishes it, as before */
    if (id(null, { landPlanted: null }) === 'plant_land') return 'with no field section, a hero with Farming XP is asked to plant';
    const tsb = await import(pathToFileURL(join(M.root, 'src/session/tutorial-sections.js')).href + V);
    const env = { state: { level_xp: M.xp.charXpForLevel(2) }, level: srvLevel(M, M.xp.charXpForLevel(2)), inventory: { turnip_seed: 7 },
      farm_land: { cap: 2, plot_level: 1, deeds: 0, upgrade: null, plots: [{ i: 0, crop: 'turnip', ready: false, ready_in_s: 600, waterable: false, by: 0, extra: false },
        { i: 3, crop: 'turnip', ready: true, ready_in_s: 0, waterable: false, by: 1, extra: true }] } };
    const f = tsb.tutorialFactsOf({ read: (k) => env[k], slot: 0 });
    if (!f || !f.land || f.land.empty !== 1) return 'through the envelope, a cap-2 field with one plot growing (and an extra) reads empty ' + (f && f.land && f.land.empty);
    return null;
  },
  'tutorial-second-hero': (M) => {
    /* NOTHING ASKED TWICE (first principle, Tyler 2026-10-18): once another hero on the account is past Level 5, a new
       hero skips the knowledge cards and still meets the ones that set its OWN state (its runes, its food, its Blessings). */
    const T = tutKit(M, 'tank');
    const vet = { roster: [{ slot: 0, level: 1, name: 'New', open: true, hunting: false }, { slot: 1, level: M.tut.KNOWN_LEVEL + 1, name: 'Old', open: false, hunting: false }], self: 0 };
    const seen = walkChain(M, T, vet).map((x) => x.id);
    const know = M.tut.HUNT_TUTORIAL.filter((r) => r.knowledge).map((r) => r.id);
    if (seen.some((id) => know.includes(id))) return 'a second hero meets ' + seen.filter((id) => know.includes(id)).join(', ');
    for (const id of ['food_when', 'tamsins_task']) if (!seen.includes(id)) return 'a second hero never meets ' + id + ' (' + seen.join(' > ') + ')';
    /* its Blessing is its own state: a second hero on Bold is still told */
    if (!walkChain(M, T, { ...vet, danger: { risk: 'bold', held: {}, playing: null } }).some((x) => x.id === 'bless')) return 'a second hero on Bold never meets bless';
    /* its runes: a hatchet hero who put Rend on Carried runes only, with none, is struck, and a second hero is still told */
    const axes = walkChain(M, carriedOnly(tutKit(M, null, 'practice_hatchets'), ['rend']), vet).map((x) => x.id);
    if (!axes.includes('spell_runes')) return 'a second hatchet hero never meets spell_runes (' + axes.join(' > ') + ')';
    const first = walkChain(M, T, { roster: [{ slot: 0, level: 1, name: 'New', open: true, hunting: false }, { slot: 1, level: M.tut.KNOWN_LEVEL, name: 'Young', open: false, hunting: false }], self: 0 }).map((x) => x.id);
    if (!first.includes('first_kill') || !first.includes('styles')) return 'a hero whose only other hero is Level ' + M.tut.KNOWN_LEVEL + ' skips the lessons';
    /* A CELLAR HERO'S OWN STEP FIRST (played on live 10-28: Pellow, Level 2 in town, was shown "Hunt together" because
       Corliss, Level 6, stood in town): the party card waits for THIS hero to pass the Cellar stretch */
    const pair = { roster: [{ slot: 0, level: 2, name: 'Pellow', open: true, hunting: false }, { slot: 1, level: 6, name: 'Corliss', open: true, hunting: false }], self: 0, name: 'Pellow' };
    const floor = M.HUNTS.millrace_sewer.band[0];
    for (let lv = 1; lv < floor; lv++) {
      const c = M.tut.currentCard(tutAt(M, T, lv, { ...pair, visited: new Set(['mill_cellar']), levelXp: M.xp.charXpForLevel(lv) + 3 }));
      if (c && c.id === 'party_own') return 'a Level ' + lv + ' hero in the Cellar stretch is asked to Hunt together before its own steps';
    }
    return null;
  },
  /* THE REDESIGN'S FIRST HOUR, PLAYED ON THE REBUILT CHAIN (lane/first-hour-rewrite, 2026-11-23; 20-v030-the-roads.md section 3). The same club
     hero walks the chain with the Roads switch off and on (on: a Talent point at Level 2, spent, and nothing else moves), then
     the company: the recruits, every hero into one party one named invite at a time, the party's ground and Tamsin's party task; then the
     Danger scale's cards on the first party ground the scale opens on (the Risk pick, the depth, a fall back explained, a Blessing only on Bold). */
  /* TOWN WORK IN THE FIRST HOUR (lane/work-discovery, blind audit 2026-12-07: no card named Work in 85 minutes; a company's Sewer hunt runs its
     whole day, so no hero was idle to work). Twenty minutes into the Sewer: Send one to cook (ringing The rest hunt on, then Leave hunt); in
     town: Cook food first (before the town's other cards); a job running: not again, done: Job done; cooked: Back to your party while the rest hunt; the party home: Build your home, for the house. */
  'work-first-hour': async (M) => {
    const K = tutKit(M, null, 'practice_club');
    const town = walkChain(M, K).find((s) => s.id === 'tamsins_task').facts;
    const lv = 7, sewer = 'millrace_sewer';
    const roster = (hunting, where = sewer) => [0, 1, 2, 3].map((slot) => ({ slot, level: lv, name: ['Brannoc', 'Tess', 'Lark', 'Bren'][slot], open: true, hunting: slot === 0 ? false : hunting, huntId: slot === 0 || !hunting ? null : where }));
    const sewerReads = ['sewer_party', 'sewer_target', 'sewer_distance', 'sewer_bar', 'sewer_bars', 'sewer_aggro', 'sewer_analyzer', 'sewer_away', 'depth', 'fell_back', 'talent_point'];
    const base = { ...town, self: 0, name: 'Brannoc', slotsOwned: 4, playLimit: 4, recruits: null, inParty: true, partyNames: ['Brannoc', 'Tess', 'Lark', 'Bren'],
      levelXp: M.xp.charXpForLevel(lv), charLevel: lv, visited: new Set(['mill_cellar', sewer]), sellable: 0, job: false, tradeXp: {},
      read: new Set([...(town.read || []), ...sewerReads]), home: { owned: false, next: { name: 'House', gold: 400, items: [{ id: 'normal_log', qty: 30 }] } } };
    const id = (more) => (M.tut.currentCard({ ...base, ...more }) || {}).id || null;
    const hunt = (ms) => ({ huntId: sewer, huntMs: ms, roster: roster(true) });
    if (id(hunt(19 * 60000)) === 'sewer_work') return 'Send one to cook speaks before the Sewer is 20 minutes old';
    if (id(hunt(20 * 60000)) !== 'sewer_work') return 'twenty minutes into the Sewer the card is ' + id(hunt(20 * 60000)) + ', not Send one to cook';
    const sw = M.tut.cardFor(M.tut.HUNT_TUTORIAL.find((r) => r.id === 'sewer_work'), { ...base, ...hunt(20 * 60000) });
    const { ringPlan } = await import(pathToFileURL(join(M.root, 'src/shell/launcher-coach.js')).href + V);
    {
      const plan = ringPlan(sw, { open: () => false });
      if (!/rule-hunt-on/.test(plan[0] || '') || !/data-hs-act="leave"/.test(plan[1] || '')) return 'Send one to cook rings ' + JSON.stringify(plan) + ', want The rest hunt on, then Leave hunt';
    }
    const home = { huntId: null, endReason: 'left', roster: roster(true) };
    if (id(home) !== 'cook_party') return 'home from the Sewer with no job the card is ' + id(home) + ', not Cook food';
    if (id({ ...home, upgrades: [{ id: 'x' }] }) !== 'cook_party') return 'home to cook, a found upgrade comes first: ' + id({ ...home, upgrades: [{ id: 'x' }] });
    if (id({ ...home, job: { recipe: 'meal_b0', due: false } }) === 'cook_party') return 'Cook food asks again over a running job';
    if (id({ ...home, job: { recipe: 'meal_b0', due: true } }) !== 'job_due') return 'the cook\'s finished job names no Collect: ' + id({ ...home, job: { recipe: 'meal_b0', due: true } });
    const cooked = { ...home, tradeXp: { cooking: 30 } };
    if (id(cooked) !== 'back_to_party') return 'cooked, with the party hunting, the card is ' + id(cooked) + ', not Back to your party';
    /* QA blind 12-11: the party hunts Wickstead now, so no card sends the cook back down the Sewer */
    if (id({ ...cooked, roster: roster(true, 'wickstead') }) === 'back_to_party') return 'Back to your party names The Sewer while the party hunts Wickstead';
    if (id({ ...cooked, roster: roster(false) }) !== 'home') return 'cooked, with the party home, the card is ' + id({ ...cooked, roster: roster(false) }) + ', not Build your home';
    const said = M.tut.cardFor(M.tut.HUNT_TUTORIAL.find((r) => r.id === 'home'), { ...base, ...cooked, roster: roster(false) });
    if (!/to build the first house\.$/.test(said.text) || said.ring.count !== 30) return 'the first house card reads ' + JSON.stringify([said.text, said.ring]);
    if (id({ ...home, roster: roster(false) }) === 'cook_party') return 'Cook food for the party speaks with nobody hunting';
    return null;
  },
  'first-hour-roads': (M) => {
    const K = tutKit(M, null, 'practice_club');
    const id = (f) => (M.tut.currentCard(f) || {}).id || null;
    const off = walkChain(M, K).map((x) => x.id);
    const on = walkChain(M, K, { talents: { points: 1, left: 1 } });
    const onIds = on.map((x) => x.id);
    const at = onIds.indexOf('talent_point');
    /* never over the first fight (new-player test 2026-12-22): it waits for town, first thing home from the Cellar once her rats are settled */
    if (at < 0 || onIds[at - 1] !== 'tamsin_owes' || on[at].facts.huntId) return 'with the Roads on, the Talent point does not lead the way home from the Cellar: ' + onIds.join(' > ');
    if (onIds.filter((x) => x !== 'talent_point').join() !== off.join()) return 'the Roads on moves the rest of the first hour: ' + onIds.join(' > ') + ' vs ' + off.join(' > ');
    const tp = on[at].card;
    if (tp.title !== 'Talent Point' || tp.text !== 'Open Character, go to Talents and spend Talent Points.' || M.tut.coachWindow(tp) !== 'character' || M.tut.coachTab(tp) !== 'talents') return 'the Talent card reads ' + JSON.stringify(tp && [tp.title, tp.text, tp.anchor]);
    if (off.includes('talent_point')) return 'with the Roads off a Talent card comes';
    /* THE COMPANY: Level 5 in town, the recruits joined, the party made one invite at a time (played 2026-11-23: done on the first invite) */
    const floor = M.HUNTS.millrace_sewer.band[0];
    const last = on.filter((s) => s.id && !s.facts.visited.has('millrace_sewer')).pop();
    const town = { ...last.facts, read: new Set([...last.facts.read, last.id]) };
    const roster = [{ slot: 0, level: floor, name: 'Brannoc', open: true, hunting: false }, { slot: 1, level: floor, name: 'Tess', open: true, hunting: false },
      { slot: 2, level: floor, name: 'Lark', open: true, hunting: false }, { slot: 3, level: floor, name: 'Bren', open: true, hunting: false }];
    const co = (names, more) => ({ ...town, roster, self: 0, name: 'Brannoc', slotsOwned: 4, playLimit: 4, recruits: null,
      inParty: names.length >= 2, partyNames: names, levelXp: M.xp.charXpForLevel(floor), charLevel: floor, ...(more || {}) });
    const invites = [];
    for (let seated = ['Brannoc']; seated.length <= 4; ) {
      const c = M.tut.currentCard(co(seated));
      const said = c && M.tut.cardFor(c, co(seated));
      if (seated.length === 4) { if (c && c.id === 'party_own') return 'the whole company seated, Hunt together is still up'; break; }
      if (!said || said.id !== 'party_own') return 'with ' + seated.join(', ') + ' seated the card is ' + (said && said.id) + ', not Hunt together';
      /* two or more out: one Bring all (lane/ux-party-moment); one out: that hero's own Bring */
      const next = / press Bring (\w+)\.$/.exec(said.text);
      const out = ['Tess', 'Lark', 'Bren'].filter((n) => !seated.includes(n));
      if (!next || (out.length > 1 ? next[1] !== 'all' : next[1] !== out[0])) return 'Hunt together names ' + JSON.stringify(said.text) + ' with ' + seated.join(', ') + ' seated';
      invites.push(next[1]);
      seated = out.length > 1 && seated.length === 1 ? [...seated, out[0], out[1]] : [...seated, out[0]];
    }
    if (invites.join() !== 'all,Bren') return 'the invites named ' + invites.join(', ');
    /* A POINT SPENT FOR THE HERO IS NEVER HELD OVER TOWN (02-architecture 8b.1 finding 5, played: back from the Cellar with three recruits the
       only card up was "Spent as suggested"): in town Hunt together shows. ONE WORD FOR AN AUTO-SPENT POINT (designer re-read 2026-12-11: the
       Talent card and the Talent line said the same thing): the line (talent-news.js) says it, so no Talent card comes in the hunt either */
    const auto = { talents: { points: 4, left: 0, auto: true } };
    const townAuto = M.tut.currentCard(co(['Brannoc'], auto));
    if (!townAuto || townAuto.id !== 'party_own') return 'an auto-spent Talent point in town shows ' + (townAuto && townAuto.id) + ', want Hunt together';
    const huntAuto = M.tut.currentCard(co(['Brannoc'], { ...auto, huntId: 'mill_cellar', huntMs: 60000 }));
    if (huntAuto && huntAuto.id === 'talent_point') return 'in the hunt an auto-spent point still raises the Talent card beside its Talent line';
    const four = co(['Brannoc', 'Tess', 'Lark', 'Bren']);
    if (id(four) !== 'sewer_task') return 'the company of four in town meets ' + id(four) + ', not her Sewer task';
    if (id({ ...four, read: new Set([...(four.read || []), 'sewer_task']) }) !== 'go_below') return 'the company of four, her Sewer task seen, meets ' + id({ ...four, read: new Set([...(four.read || []), 'sewer_task']) }) + ', not the Sewer';
    /* ...before the weapon lesson (played 2026-12-17: "Weapon sets the style" stood first over three idle recruits); home from below it comes, and a lone hero's is as before */
    const unread = { read: new Set([...four.read].filter((x) => x !== 'styles')), weapon: M.kit.START_EQUIPMENT.weapon };
    if (id({ ...four, ...unread }) !== 'sewer_task') return 'a party never below yet is taught ' + id({ ...four, ...unread }) + ' first, not sent to her for the Sewer';
    if (id({ ...four, ...unread, visited: new Set([...four.visited, 'millrace_sewer']) }) !== 'styles') return 'home from the Sewer the weapon lesson is gone: ' + id({ ...four, ...unread, visited: new Set([...four.visited, 'millrace_sewer']) });
    if (id({ ...four, ...unread, inParty: false }) !== 'styles') return 'a lone hero home from its first hunt is on ' + id({ ...four, ...unread, inParty: false }) + ', not the weapon lesson';
    /* THE ROAD'S ORDER (owner 2026-12-22): her Rat King task is asked on the way down (sewer_task, above); home from the Sewer the wolves wait for the
       Thicket's floor, and at it the company takes them, on the ground it hunts next */
    const back = { ...four, visited: new Set([...four.visited, 'millrace_sewer']), read: new Set([...four.read, 'risk_pick', 'loot_rules', 'weighhouse']) };
    const thicketAt = M.HUNTS.meadowbrook_thicket.band[0], risen = { ...back, charLevel: thicketAt, levelXp: M.xp.charXpForLevel(thicketAt) };
    if (['tamsins_task', 'tamsin_pays', 'into_the_thicket'].includes(id(back))) return 'a company home from the Sewer at Level ' + floor + ' is sent to the Thicket: ' + id(back);
    if (id(risen) !== 'tamsins_task') return 'a company home from the Sewer at the Thicket\'s floor is on ' + id(risen) + ', not Tamsin\'s wolves';
    const tw = M.tut.cardFor(M.tut.currentCard(risen), risen);
    if (!/Gray Wolf Pups/.test(tw.text) || tw.ring.task !== 'thicket_gray_whelps') return 'its Tamsin card reads ' + JSON.stringify([tw.text, tw.textIn, tw.ring]);
    /* THE DANGER SCALE: the first party ground the scale opens on (DANGER_GROUNDS, a floor at the recruits' Level or later). Never the Cellar. */
    const ground = Object.keys(M.danger.DANGER_GROUNDS).map((g) => M.HUNTS[g]).filter((h) => h && !h.staged && h.band[0] >= M.recruits.RECRUITS.atLevel)
      .sort((a, b) => a.band[0] - b.band[0])[0];
    if (!ground) return 'no open ground is on the scale';
    const L = ground.band[0];
    /* back from the first hunt on the scale (12-targets 24.5: the card waits for the Risk to have meant something in the hunt's bar) */
    const deep = (more) => ({ ...four, levelXp: M.xp.charXpForLevel(L), charLevel: L, partied: true, read: new Set([...four.read, 'go_below', 'tamsins_task']), visited: new Set([...four.visited, ground.id, 'millrace_sewer']),
      danger: { risk: null, held: {}, playing: null }, ...(more || {}) });
    /* THE SEWER FIRST (lane/ux-next-step, 8b.1 finding 1): a four just gathered, never below yet, is sent there before the Risk and before Sell junk */
    const fresh = { ...deep(), visited: new Set([...four.visited, ground.id].filter((h) => h !== 'millrace_sewer')), sellable: 4 };
    const asksFirst = M.tut.currentCard(fresh);
    if (!asksFirst || asksFirst.id !== 'sewer_task') return 'a four just gathered in town is shown ' + (asksFirst && asksFirst.id) + ', want her Sewer task';
    const below = M.tut.currentCard({ ...fresh, read: new Set([...fresh.read, 'sewer_task']) });
    if (!below || below.id !== 'go_below') return 'a four just gathered in town is shown ' + (below && below.id) + ', want Into the sewer, together';
    const pick = M.tut.currentCard(deep());
    const ps = pick && M.tut.cardFor(pick, deep());
    if (!ps || ps.id !== 'risk_pick' || ps.text !== 'Open Hunts, pick ' + ground.name + ' and choose a Risk.' || ps.textIn !== 'On Steady, heroes cannot die. On Bold, Rares are 25% more likely and the party can go past Depth 20, but heroes can die.') return 'at Level ' + L + ' the Risk card reads ' + JSON.stringify(ps && [ps.id, ps.text, ps.textIn]);
    if (id(deep({ danger: { risk: 'steady', held: {}, playing: null } })) === 'risk_pick') return 'a Risk picked, the Risk card is still up';
    /* (lane/scale-early-grounds) the gate is a party ground ON THE SCALE at the hero's Level: read at the first Level from the recruits' on that no
       open scale ground's band holds (the Thicket's band now starts at the recruits' 5, so the Sewer's floor is no longer such a Level) */
    const covered = (x) => Object.keys(M.danger.DANGER_GROUNDS).some((g) => { const h = M.HUNTS[g]; return h && !h.staged && h.band[0] >= M.recruits.RECRUITS.atLevel && x >= h.band[0] && x <= h.band[1]; });
    const bare = Array.from({ length: 400 }, (_, i) => M.recruits.RECRUITS.atLevel + i).find((x) => !covered(x));
    if (!Number.isInteger(bare)) return 'CONTROL: every Level from the recruits\' on is on a scale ground';
    if (id(deep({ charLevel: bare, levelXp: M.xp.charXpForLevel(bare) })) === 'risk_pick') return 'the Risk card comes at Level ' + bare + ', before a party ground is on the scale (floor ' + floor + ')';
    const hunting = deep({ huntId: ground.id, read: new Set([...deep().read, 'risk_pick']), danger: { risk: 'steady', held: {}, playing: { hunt: ground.id, from: 'steady', risk: 'steady', start: 0, step: 0, cool: 0 } }, depth: { depth: 1, of: 20 } });
    const dc = M.tut.cardFor(M.tut.currentCard(hunting), hunting);
    if (!dc || dc.id !== 'depth' || dc.title !== 'Depth 1 of 20' || dc.text !== 'The party goes deeper when fights go well. Deeper monsters are tougher and give more XP and loot.') return 'on the scale the depth card reads ' + JSON.stringify(dc && [dc.id, dc.title, dc.text]);
    if (id({ ...hunting, huntId: 'mill_cellar', danger: null, depth: null }) === 'depth') return 'off the scale the depth card is up';
    const fell = { ...hunting, huntId: null, read: new Set([...hunting.read, 'depth']), falls: 1 };
    if (id(fell) !== 'fell_back') return 'a fall back in the report shows ' + id(fell) + ', not Fell back';
    if (id({ ...fell, falls: 0 }) === 'fell_back') return 'no fall back, yet the card is up';
    /* a Blessing only where a hero can die */
    /* every other card read: the Blessing card alone is judged, on the full table (a table without an Enter card has no Level cap) */
    const others = new Set(M.tut.HUNT_TUTORIAL.map((r) => r.id).filter((x) => x !== 'bless'));
    const blessFacts = (danger) => ({ ...tutAt(M, K, floor, { visited: new Set(['mill_cellar']), read: others, hid: others }), danger });
    if (id(blessFacts({ risk: 'steady', held: {}, playing: null })) === 'bless') return 'a hero on Steady is asked to bless';
    if (id(blessFacts({ risk: 'bold', held: {}, playing: null })) !== 'bless') return 'a hero on Bold is never asked to bless: ' + id(blessFacts({ risk: 'bold', held: {}, playing: null }));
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
        wm: { openIds: () => opts.open || [], rows: () => [], row: () => null } };
      const m = /data-tutorial="([a-z_]+)"/.exec(renderLaunchers(ctx));
      return m ? m[1] : null;
    };
    /* Gate v0.2.23 P1: no card over an open window (any window), none in the launcher row during a hunt. */
    if (cardOf(env(0), { open: ['inventory'] })) return 'the launcher draws the card over an open window';
    if (cardOf(env(0, 'mill_cellar'), { bar: true })) return 'the launcher draws the card in a hunt, over the hunt bar';
    const floor = M.xp.charXpForLevel(M.HUNTS.millrace_sewer.band[0]);
    const got = [cardOf(env(0)), cardOf(env(0, 'mill_cellar')), cardOf(env(floor, 'mill_cellar')), cardOf(env(M.xp.charXpForLevel(M.HUNTS.meadowbrook_thicket.band[0])))].join(',');
    /* (out of the cellar with no town section, no bar and no shell facts sent: every town card it cannot see is passed) */
    const want = 'to_the_cellar,first_kill,leave_cellar,into_the_thicket';
    if (got !== want) return 'the launcher showed ' + got + ', wanted ' + want;
    /* AFTER THE GUIDE (designer 2026-10-22: at Level 12 in the Sewer nothing said what to aim at): the pointer
       names the next ground above the hero's Level, from the data, and the weapon skill's next unlock. A hero past the
       solo chain's last ground (the Thicket's top) is past every solo card, whatever it did in town. */
    const L = M.HUNTS.meadowbrook_thicket.band[1] + 1;
    /* the player has set the bar (a conditioned slot, shown and stored), so the guide is done */
    const eat = { action: { type: 'consume', id: 'cooked_shrimp' }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 60 }], join: 'and' };
    const sewerEnv = { ...env(M.xp.charXpForLevel(L), 'millrace_sewer'), hunt_settings: { preset: 1, slots: [eat], bar: [eat], role: 'tank' },
      skills: { melee: { xp: 0, level: 11 } },
      /* what the server says each ground pays this hero (12-targets 22.5): Wickstead most */
      gold_estimate: { level: L, grounds: { millrace_sewer: { open: 0, pay: 500, xp: 1, gold: 1 }, wickstead: { open: 0, pay: 700, xp: 1, gold: 1 } } } };
    const html = renderLaunchers({ character: { read: (k) => sewerEnv[k] }, glyphs: {}, hud: { isShown: () => false },
      wm: { openIds: () => [], rows: () => [], row: () => null } });
    const goal = (/data-tutorial="([a-z0-9_]+)"/.exec(html) || [])[1] || '';
    const next = Object.values(M.HUNTS).filter((h) => h.staged !== true && Object.values(M.grounds.HUNT_GROUNDS).some((g) => g.hunt === h.id) && h.band[0] > Math.max(L, M.HUNTS.mosslight_glade.band[0]))   /* the gear's own ground is named */
      .sort((a, b) => a.band[0] - b.band[0])[0];
    if (!goal.startsWith('goal_')) return 'after the guide (Level ' + L + ', in the Sewer) the pointer shows ' + (goal || 'nothing');
    /* PAST THE THICKET, NO CHAIN CARD (lane/c-hollow-proofs 2026-11-20: in a hunt with no town section every town lesson is passed anyway, so the
       mutant that drops the solo cap escaped once its plant could load): each chain card the walk meets, asked of its own facts at Level L, is passed by */
    for (const s of walkChain(M, tutKit(M, 'tank'))) {
      const c = s.id && M.tut.HUNT_TUTORIAL.find((r) => r.id === s.id);
      if (!c || c.party || (c.reactive && !c.dayOne)) continue;
      const past = M.tut.currentCard({ ...s.facts, charLevel: L, levelXp: M.xp.charXpForLevel(L), skillLevel: L });
      if (past && past.id === c.id) return 'the chain card ' + c.id + ' is asked of a hero at Level ' + L + ', past the Thicket';
    }
    if (!next || html.includes(next.name) || !html.includes('Better gear: Mosslight Glade, Level 16')) return 'the what-next lines do not name the better gear alone: ' + html;
    /* THE PARTY PITCH, NOT A PARTY WALL (playtest 2026-10-24): a solo hero hears of the party ground its Level fits and
       how to make a party; a hero in a party does not. The ground is the one the Hunts window recommends (the server's pay). */
    const pitch = 'Find a party for Wickstead';
    if (!html.includes(pitch) || html.includes('Find a party for The Sewer')) return 'a solo Level ' + L + ' hero hears ' + JSON.stringify(pitch) + ', not the party advice\'s ground: ' + html;
    const partyEnv = { ...sewerEnv, party: { id: '0a47c0de-0000-4000-a000-00000000aa01', members: [{ seat: 0, name: 'Mira' }, { seat: 1, name: 'Tyler' }], self_seat: 0, leader_seat: 0 } };
    const withParty = renderLaunchers({ character: { read: (k) => partyEnv[k] }, glyphs: {}, hud: { isShown: () => false }, wm: { openIds: () => [], rows: () => [], row: () => null } });
    if (withParty.includes('make a second hero')) return 'a hero in a party is told to make a party: ' + withParty;
    if (!/Next at Melee \d+/.test(html)) return 'the what-next line does not name the sword hero\'s next Melee unlock: ' + html;
    /* Defense at 0 XP (no armour worn: the fresh-hero play, 117 kills) points at the Shop's gloves and belts (designer
       2026-10-22, the outfitter); once Defense has XP the line is gone. */
    const withDef = (xp) => renderLaunchers({ character: { read: (k) => ({ ...sewerEnv, skills: { ...sewerEnv.skills, defense: { xp, level: 1 } } })[k] }, glyphs: {},
      hud: { isShown: () => false }, wm: { openIds: () => [], rows: () => [], row: () => null } });
    if (!withDef(0).includes('Buy gloves or a belt in the Shop')) return 'Defense at 0 XP: the what-next line does not point at the Shop\'s armour: ' + withDef(0);
    if (withDef(40).includes('Buy gloves or a belt in the Shop')) return 'Defense training: the what-next line still asks for armour';
    /* A TRAINING SESSION RUNNING (lane/a-training-leftovers: a Melee session at the yard read "Your Defense isn't training"): the line is
       the skill the server's `training` section says is trained, and its hours to the next level; never the armour line. */
    const withTrain = (skill) => renderLaunchers({ character: { read: (k) => ({ ...sewerEnv, skills: { ...sewerEnv.skills, defense: { xp: 0, level: 1 } },
      training: { skills: ['melee', 'ranged', 'magic', 'defense'], max_hours: 12, quotes: [{ skill, level: 20, fee_h: 170, xp_h: 30000, hours_to_next: 2 }],
        run: { skill, where: 'yard', since: '2026-11-15T20:00:00.000Z', fee_h: 170, paid: 170 }, last_stop: null } })[k] }, glyphs: {},
      hud: { isShown: () => false }, wm: { openIds: () => [], rows: () => [], row: () => null } });
    for (const [skill, word] of [['melee', 'Melee'], ['defense', 'Defense']]) {
      const said = withTrain(skill);
      /* (QA pass 13, lane/qa13-ui: the server's hours are rounded up, so the line says "within", src/data/text/training.js coach_next) */
      if (!said.includes('Next: ' + word + ' 21 within 2 hours') || /Buy gloves or a belt in the Shop/.test(said)) return 'a ' + word + ' training session: the what-next line does not name the trained skill: ' + said;
    }
    /* THE LAND IS THE ACCOUNT'S (2026-12-14-shared-farm). v0.2.35 gate: Fingerguns, 0 Farming XP, was told "Nothing
       grows on your farm yet" over 5 READY turnips the other heroes planted. The line reads the server's `farm_land`
       field, never this hero's Farming XP: empty land asks for a seed (any hero), ready plots ask for the harvest
       (any hero may take it), a field that is only growing says nothing, and no field yet says nothing (fail safe). */
    const plot = (i, crop, ready) => ({ i, crop, ready, ready_in_s: ready ? 0 : 3600, waterable: false, regrows_left: null, by: 1, by_name: 'Andy', extra: false });
    const field = (plots) => ({ cap: 5, plot_level: 1, deeds: 0, upgrade: null, plots });
    const withLand = (xp, land) => {
      const e = { ...sewerEnv, skills: { ...sewerEnv.skills, farming: { xp, level: 1 } }, ...(land ? { farm_land: land } : {}) };
      return renderLaunchers({ character: { read: (k) => e[k] }, glyphs: {}, hud: { isShown: () => false }, wm: { openIds: () => [], rows: () => [], row: () => null } });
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
    renderLaunchers({ character: { read: (k) => lateEnv[k] }, glyphs: {}, hud: { isShown: () => false }, wm: { openIds: () => [], rows: () => [], row: () => null } });
    const win = fs.farmLandOf({ read: (k) => lateEnv[k] }, 5000);
    if (!win || win.seenAt !== 5000) return 'the coach stamped the Farm window\'s countdown clock (seenAt ' + (win && win.seenAt) + ', wanted 5000)';
    return null;
  },
  'coach-gear-by-level': async (M) => {
    /* Tyler 2026-10-24 ("I think all gear should just be hero level"): "What next" names the next GEAR at the next
       Level, only pieces a player can actually get (catalogue-coherence.js reachableSources: the copy audit found the
       coach naming five unreachable items) and only the ones the role wears; the skill line keeps its supplies. */
    const imp = (p) => import(pathToFileURL(join(M.root, p)).href + V);
    const { reachableSources } = await imp('src/data/catalogue-coherence.js');
    const { ITEMS } = await imp('src/data/items.js');
    const reach = reachableSources();
    const byName = new Map(Object.entries(ITEMS).map(([id, it]) => [it.n, id]));
    const goal = (charLevel, role) => whatNext(M.tut.nextGoal({ charLevel, role, skillLevel: charLevel, defenseXp: 10, land: null }));
    /* a Level under iron's wear (12-targets 8.3: worn from its item Level 20 less 10, src/data/gear-tiers.js MATERIAL_TIERS) */
    const { MATERIAL_TIERS } = await imp('src/data/gear-tiers.js');
    const IRON = MATERIAL_TIERS[1].level, under = IRON - 1;
    const tank = goal(under, 'tank');
    /* Wickstead (v0.2.63) makes the Bramble Blade reachable at iron's Level too, so it may stand between the two: the line names both */
    /* (12-targets 24.6: a line whose first piece drops on an open ground names that piece and its ground: "Iron Sword (Mosslight Glade)") */
    if (!new RegExp('Next gear at Level ' + IRON + ': Iron Sword(?: and \\d+ more| \\([A-Z][a-z]+)').test(tank)) return 'a Level-' + under + ' tank is not told the Iron Sword at Level ' + IRON + ': ' + tank;
    const mage = goal(under, 'mage');
    /* the third name moved with Wickstead (v0.2.63): its tier-2 gloves are reachable, and the Studded Vambraces carry no magic
       penalty (leather's is round(def x 0.15) = 0 at def 2), so a classless Mage may wear them; the wand and its book lead */
    if (!new RegExp('Next gear at Level ' + IRON + ': Oak Wand(?: and \\d+ more|, made at Crafting \\d+| \\([A-Z][a-z]+)').test(mage)) return 'a Level-' + under + ' Mage is not told the Oak Wand at Level ' + IRON + ': ' + mage;
    /* (the next rune tier past the Mage's Magic, read off the gates: runes.js versionLevel, the designer's ruling 29 section 7 item 10 put Scored at 8) */
    const RN = await imp('src/data/runes.js'), up = RN.RUNE_TIERS.find((t) => RN.versionLevel(t.tier) > under);
    if (!up || !new RegExp('Next at Magic ' + RN.versionLevel(up.tier) + ': ' + up.name + ' ').test(mage)) return 'the Mage\'s skill line lost its runes (supplies keep their skill): ' + mage;
    let named = 0;
    for (const role of ['tank', 'melee_dps', 'ranger', 'mage', 'healer']) {
      for (let L = 1; L <= 120; L++) {
        const g = M.tut.nextGoal({ charLevel: L, role, skillLevel: L, defenseXp: 10, land: null });
        const text = whatNext(g);
        for (const ln of g ? [g.text, ...(g.also || [])] : []) {
          const m = /^Next (?:gear at Level|at [A-Za-z]+) (\d+): (.+?)(?: and \d+ more)?(?:, made (?:in|at) [A-Za-z]+(?: \d+)?)?(?: \([^()]+\))?$/.exec(ln);
          if (!m) continue;
          const [, lineLv, name] = m;
          {
            const id = byName.get(name);
            named++;
            if (!id) return role + ' at Level ' + L + ': the coach names "' + name + '", which is no item';
            if (!reach.has(id)) return role + ' at Level ' + L + ': the coach names ' + id + ', which no player can get: ' + text;
            const it = ITEMS[id];
            if (it.slot && it.slot !== 'ammo' && !text.includes('Next gear at Level ' + it.reqLv + ':')) return id + ' (gear, Level ' + it.reqLv + ') is named outside the gear line: ' + text;
            if (it.slot && it.slot !== 'ammo' && (it.reqSkill !== 'level' || it.reqLv !== Number(lineLv) || !M.tut.wornByRole(id, role))) {
              return role + ' at Level ' + L + ': the gear line names ' + id + ' (' + it.reqSkill + ' ' + it.reqLv + ') under Level ' + lineLv + ': ' + text;
            }
          }
        }
      }
    }
    return named > 100 ? null : 'the coach named only ' + named + ' items over five roles and 120 Levels (the parse broke, not the rule)';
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
    const ctxOf = (cs) => ({ character: cs, glyphs: {}, hud: { isShown: () => false }, wm: { openIds: () => [], rows: () => [], row: () => null } });
    const draw = (cs) => renderLaunchers(ctxOf(cs));
    const press = (cs, act) => renderLaunchers.act(ctxOf(cs), { ownerDocument: null, querySelector: () => null }, act, { type: 'click' });
    const FULL = 'Open Hunts, pick the Mill Cellar and press Enter.';
    let cs = hero(env(), {});
    if (!draw(cs).includes(FULL) || !draw(cs).includes('data-hs-act="coach-min"')) return 'the coach shows no minimize control: ' + draw(cs);
    if (typeof renderLaunchers.act !== 'function') return 'the launcher row answers no coach press';
    press(cs, 'coach-min');
    const folded = (html) => html.includes('is-min') && html.includes('data-hs-act="coach-open"') && !html.includes(FULL);
    if (!folded(draw(cs))) return 'minimized, the coach still shows its text: ' + draw(cs);
    if (!folded(draw(cs))) return 'a re-render opened the folded coach';
    if (!draw(cs).includes('>Mill Cellar</button>')) return 'the folded tab does not show the title: ' + draw(cs);
    if (draw(cs).includes('hs-coach-new')) return 'a fresh fold already carries the new mark';
    /* a reload: the server's residue bag read into a fresh session (JSON, through the allowlist) */
    cs = hero(env(), JSON.parse(JSON.stringify(cs.record.residue)));
    if (!folded(draw(cs))) return 'after a reload the coach is open again: ' + draw(cs);
    /* the next card (the hero entered the Cellar): marked, still folded, its title on the tab */
    const before = draw(cs);
    cs = hero(env('mill_cellar'), cs.record.residue);
    const marked = draw(cs);
    if (!folded(marked) || !marked.includes('hs-coach-new') || !marked.includes('Automatic Combat')) return 'a new card while folded: no mark, or it opened: ' + marked;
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
    if (open.includes('is-min') || open.includes('hs-coach-new') || !open.includes('Combat is automatic, even with the game closed.')) return 'opened, the coach is not its full text: ' + open;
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
    const { pointerFor, restsNow, COACH_HUNT_OPEN_MS } = await imp('src/shell/launcher-coach.js');
    let t = 1000;
    const env = { state: { level_xp: M.xp.charXpForLevel(3) }, level: { xp: M.xp.charXpForLevel(3), level: 3, into: 0, need: 1 }, level: srvLevel(M, M.xp.charXpForLevel(3)), hunt_settings: { preset: 1, slots: [] }, hunt: { session_id: 's1', hunt_id: 'mill_cellar', ended: false, session: {}, hero: {}, pose: { units: [] } } };
    const cs = { read: (k) => env[k], record: { residue: {} }, setResidue: (k, v) => { cs.record = { residue: { ...cs.record.residue, [k]: v } }; return true; } };
    const ctx = { character: cs, glyphs: {}, now: () => t, hud: { isShown: () => false }, wm: { openIds: () => [], rows: () => [], row: () => null } };
    const key = (hunting) => (/data-coach="([a-z0-9_:]+)"/.exec(pointerFor(ctx, hunting)) || [])[1] || null;
    /* THE FIRST HOUR TALKS (coach-rest.js firstHourOf, Tyler 2026-12-18): at Level 3 in the Cellar the card is still open an hour on */
    const early = key(true);
    t += 60 * 60000;
    if (!early || key(true) !== early) return 'in the first hour the card under the hunt bar folded: ' + early + ' then ' + key(true);
    /* past it (the Thicket's floor, in the Thicket) the card stands aside as before */
    const past = M.HUNTS.meadowbrook_thicket.band[0] + 1;
    env.state = { level_xp: M.xp.charXpForLevel(past) }; env.level = srvLevel(M, M.xp.charXpForLevel(past));
    env.hunt = Object.assign({}, env.hunt, { hunt_id: 'meadowbrook_thicket' });
    const first = key(true);
    if (!first || first.includes(':')) return 'a new card in a hunt is not open: ' + first;
    t += 60 * 60000;
    if (key(true) !== first + ':min') return 'an hour on, the card under the hunt bar still reads ' + key(true);
    if (key(false) !== first) return 'the town coach folded by itself: ' + key(false);
    cs.setResidue('coach', { seen: first });
    if (key(true) !== first) return 'the player opened it and it folded again: ' + key(true);
    if (!(COACH_HUNT_OPEN_MS >= 10000)) return 'a card has too little time to be read: ' + COACH_HUNT_OPEN_MS;
    /* A title that says nothing alone keeps its words, however long the hunt (newcomer panel 2026-11-01). */
    for (const id of ['first_level', 'leave_cellar']) {
      const c = M.tut.HUNT_TUTORIAL.find((s) => s.id === id);
      /* opened, then an hour on (lane/c-hollow-proofs: asked once, any card reads open, its first look starts its clock, so the mutant that drops
         holdOpen escaped once its plant could load) */
      restsNow(ctx, c);
      t += 60 * 60000;
      if (!c.holdOpen || restsNow(ctx, c)) return 'under the hunt bar ' + id + ' folds to its bare title';
    }
    return null;
  },
  'coach-hold': async (M) => {
    /* The designer's playtest (2026-10-24): "Your hero fights alone" and "That's a level" were never on screen (the
       first kill lands 3 s after Enter, Level 2 inside 34 s). A card the SERVER finishes on its own stays up long
       enough to read; one the server passed while another was being read gets its turn, in order; a card the PLAYER
       finished (Enter) gives way at once; a reload shows the server's card at once. On the display clock (ctx.now). */
    const imp = (p) => import(pathToFileURL(join(M.root, p)).href + V);
    const { pointerFor, readMs } = await imp('src/shell/launcher-coach.js');
    const card = (id) => M.tut.HUNT_TUTORIAL.find((s) => s.id === id);
    let t = 1000;
    const env = { state: { level_xp: 0 }, level: srvLevel(M, 0), hunt_settings: { preset: 1, slots: [] } };
    const hero = () => ({ read: (k) => env[k] });
    let cs = hero();
    const shown = (c) => (/data-tutorial="([a-z0-9_]+)"/.exec(pointerFor({ character: c || cs, glyphs: {}, now: () => t,
      hud: { isShown: () => false }, wm: { openIds: () => [], rows: () => [], row: () => null } })) || [])[1] || null;
    if (shown() !== 'to_the_cellar') return 'a fresh hero is shown ' + shown();
    /* Enter: the server's first answer already holds the first kill and Level 2 (the card it says is past both) */
    env.hunt = { session_id: 's1', hunt_id: 'mill_cellar', ended: false, session: {}, hero: {}, pose: { units: [] } };
    env.state = { level_xp: M.xp.charXpForLevel(2) }; env.level = srvLevel(M, env.state.level_xp);
    const kill = readMs(card('first_kill')), level = readMs(card('first_level'));
    if (!(kill >= 4000 && level >= 4000)) return 'a card is held under 4 s (' + kill + ', ' + level + ')';
    const seen = [];
    for (const [dt, want] of [[0, 'first_kill'], [kill - 1, 'first_kill'], [1, 'first_level'], [level - 1, 'first_level'], [1, 'earn_the_thicket']]) {
      t += dt;
      seen.push(shown());
      if (seen[seen.length - 1] !== want) return 'after Enter the coach shows ' + seen.join(' > ') + ' (wanted ' + want + ' at that point)';
    }
    if (shown(hero()) !== 'earn_the_thicket') return 'a reload replays a held card';
    /* A PRESS ALWAYS ACTS (2026-11-20, the retention dive's play: Got it on a held "Fights on its own" did nothing for its reading time): Got
       it ends the hold and the next card shows at once, the one the server passed first (Level up), then the chain's. The hide is the visit's. */
    const { actCoach } = await imp('src/shell/launcher-coach.js');
    const { residueOf } = await imp('src/session/residue.js');
    const keep = { hunt: env.hunt, state: env.state, level: env.level };
    const pressing = { read: (k) => env[k], record: { data: {}, residue: residueOf({ coach: { read: [] } }) },
      setResidue(k, v) { this.record = { data: {}, residue: residueOf({ ...this.record.residue, [k]: v }) }; return true; } };
    delete env.hunt; env.state = { level_xp: 0 }; env.level = srvLevel(M, 0);
    if (shown(pressing) !== 'to_the_cellar') return 'before Enter the pressing hero is shown ' + shown(pressing);
    Object.assign(env, keep);
    const ctxOf = () => ({ character: pressing, now: () => t });
    const got = () => actCoach(ctxOf(), null, 'coach-got', { type: 'click', target: null });
    const walked = [shown(pressing)];
    for (let i = 0; i < 2; i++) { got(); walked.push(shown(pressing)); }
    if (walked.join(' > ') !== 'first_kill > first_level > earn_the_thicket') return 'Got it on held cards, at once, walks ' + walked.join(' > ') + ' (want first_kill > first_level > earn_the_thicket)';
    /* Eat on time, then the player's own Save: the card gives way at once (a long-read card is never held over it) */
    t += 600000;
    const food = (pct) => ({ action: { type: 'consume', id: 'cooked_shrimp' }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: pct }], join: 'and' });
    env.hunt_settings = { preset: 1, slots: [food(60)], bar: [] };
    env.hunt_analyzer = { hero: { supplies: { own: { cooked_shrimp: 6 } } } };
    if (shown() !== 'food_when') return 'with the kit\'s food slot on the bar the coach shows ' + shown();
    env.hunt_settings = { preset: 1, slots: [food(50)], bar: [food(50)] };
    if (shown() !== 'earn_the_thicket') return 'a saved bar is held over: ' + shown();
    /* Cash in: the player's own press, the same */
    env.state = { level_xp: M.xp.charXpForLevel(M.HUNTS.meadowbrook_thicket.band[0]) }; env.level = srvLevel(M, env.state.level_xp);
    env.hunt = Object.assign({}, env.hunt, { ended: true });
    if (shown() !== 'into_the_thicket') return 'out of the cellar the coach shows ' + shown();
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
    if (M.tut.coachWindow(card('food_when')) !== 'configure-action' || M.tut.coachWindow(card('plant_land')) !== 'farm' || M.tut.coachWindow(card('first_kill')) !== null) return 'the card-in-window map is wrong';
    const at = (open, more) => ({ open: (id) => id === open, configuring: null, weight: null, ...more });
    const first = (id, a) => ringPlan(typeof id === 'string' ? card(id) : id, a)[0] || '';
    const want = [
      ['to_the_cellar', at(null), '.hs-launchers [data-hs-open="hunts"]'],
      ['to_the_cellar', at('hunts'), '.hw-hunt-enter[data-hunt="mill_cellar"]'],
      ['into_the_thicket', at('hunts'), '.hw-hunt-enter[data-hunt="meadowbrook_thicket"]'],
      ['leave_cellar', at(null), '[data-hs-act="leave"]'],
      ['plant_land', at(null), '.hs-launchers [data-hs-open="farm"]'],
      ['plant_land', at('farm'), '[data-crop="turnip"] [data-hs-act="sow"]'],
      ['cook_catch', at(null), '.hs-launchers [data-hs-open="skills-trade"]'],
      ['cook_catch', at('skills-trade'), '.hw-work-row[data-id="meal_b0"] [data-hs-act="work-go"]'],   // ring.job, the Jobs row's id (the bench cut: the client's ringPlan reads it)
      ['tamsins_task', at(null), '.hs-launchers [data-hs-open="tally"]'],
      /* a first Take asks for the weight that suits, so it is rung; the picker only while the Take is off */
      ['tamsins_task', at('tally', { weight: false }), '[data-hs-act="take"][data-task="thicket_gray_whelps"]'],
      ['tamsins_task', at('tally', { weight: true }), '[data-hs-act="take"][data-task="thicket_gray_whelps"]'],
    ];
    for (const [id, a, sel] of want) if (!first(id, a).includes(sel)) return id + ' rings ' + JSON.stringify(first(id, a)) + ', wanted ' + sel;
    if (!ringPlan(card('tamsins_task'), at('tally', { weight: false })).some((q) => q.includes('.ht-weights'))) return 'with the Take off and no weight the picker is never rung';
    if (!ringPlan(card('to_the_cellar'), at('hunts')).some((q) => q.includes('.hw-hunt[data-hunt="mill_cellar"]'))) return 'Hunts open on a phone list: the Mill Cellar line is never ringed';
    /* first_level: the Level circle is no control (audit 2026-11-29 R-13: the ring sat on an empty XP ring) */
    for (const id of ['first_kill', 'tamsin_pays', 'first_level']) if (ringPlan(card(id), at(null)).length) return id + ' rings something, but names no control';
    /* a card on the bar's stamina rings that hook (the bar draws it: lane/b-action-bar-fix) */
    for (const [id, hook] of [['earn_the_thicket', '[data-coach-hook="stamina"]']]) if (first(id, at(null)) !== hook) return id + ' rings ' + JSON.stringify(first(id, at(null))) + ', wanted ' + hook;
    /* the bar card: the slot that holds the food, then Save once THAT slot's Configure action is open */
    const slot = (type, id, conditions) => ({ type, id, store: null, conditions: conditions || [], enabled: true, usable: true, count: null });
    const bar = { slots: [slot('ability', 'challenge'), slot('ability', 'power_strike'), slot('consume', 'cooked_shrimp', [{ metric: 'self_hp_pct', op: 'lt', value: 60 }])] };
    const barCard = M.tut.cardFor(card('food_when'), bar);
    if (first(barCard, at(null)) !== '[data-hs-widget="action-bar"] .hb-slot[data-slot="2"]') return 'the bar card rings ' + first(barCard, at(null));
    /* inside Configure action on the food slot: the HP condition's − (the card's hook) until the slot is changed, then Save */
    if (!first(barCard, at('configure-action', { configuring: 2 })).includes('[data-cond="0"] [data-x="dec"]')) return 'Configure action open on the food slot: the − is not ringed first: ' + first(barCard, at('configure-action', { configuring: 2 }));
    if (!first(barCard, at('configure-action', { configuring: 2, edited: true })).includes('[data-x="save"]')) return 'Configure action open on the food slot, changed: Save is not ringed';
    /* "set it to 50% HP": the − stays ringed until the slot reaches the card's goal, then Save (one press at
       55% must not send the player to Save) */
    const goalCard = M.tut.cardFor(card('food_when'), { ...bar, hpMax: 200 });
    if (goalCard.goal !== 50 || goalCard.text !== 'Press slot 3 and set it to 50% HP.') return 'Eat on time at 200 HP aims at ' + goalCard.goal + ': ' + goalCard.text;
    if (!first(goalCard, at('configure-action', { configuring: 2, edited: true, cond0: 55 })).includes('[data-x="dec"]')) return 'at 55% of a 50% goal the ring left the −';
    if (!first(goalCard, at('configure-action', { configuring: 2, edited: true, cond0: 50 })).includes('[data-x="save"]')) return 'at the goal 50% Save is not ringed';
    /* a card the player only reads ("Your hero just ate", ringing its slot) rings nothing inside Configure action: no Save
       for a slot nobody was asked to change (played 2026-10-25: Save was ringed over the untouched slot) */
    const ate = M.tut.cardFor(card('first_eat'), { ...bar, supplies: [{ item: 'cooked_shrimp', source: 'own', count: 1 }], carried: { cooked_shrimp: 19 } });
    if (!ate || first(ate, at(null)) !== '[data-hs-widget="action-bar"] .hb-slot[data-slot="2"]') return 'Your hero just ate rings ' + (ate && first(ate, at(null)));
    if (ringPlan(ate, at('configure-action', { configuring: 2 })).length) return 'Your hero just ate rings ' + JSON.stringify(ringPlan(ate, at('configure-action', { configuring: 2 }))) + ' inside Configure action';
    if (!first(barCard, at('configure-action', { configuring: 0 })).includes('.hb-slot[data-slot="2"]')) return 'Configure action open on another slot: the food slot lost its ring';
    if (ringPlan(M.tut.cardFor(card('food_when'), { slots: [] }), at(null)).length) return 'no food on the bar, yet a slot is ringed';
    /* the icon row: a fresh hero's Hunts icon carries the ring (once, last attribute); with Hunts open, no icon does */
    const env = { state: { level_xp: 0 }, level: srvLevel(M, 0), hunt_settings: { preset: 1, slots: [] } };
    const rows = SHELL_WINDOWS.filter((r) => r.launcher !== false);
    const row = (open) => renderLaunchers({ character: { read: (k) => env[k] }, glyphs: {}, hud: { isShown: () => false },
      wm: { openIds: () => open, rows: () => rows, row: (id) => rows.find((r) => r.id === id) } });
    const town = row([]);
    if ((town.match(/data-coach-ring/g) || []).length !== 1 || !/data-hs-open="hunts"[^>]*data-key="H" data-coach-ring="">/.test(town)) return 'a fresh hero\'s icon row rings ' + (town.match(/data-hs-open="[a-z-]+"[^>]*data-coach-ring/g) || []).join();
    if (/data-coach-ring/.test(row(['hunts']))) return 'with Hunts open an icon is still ringed';
    return null;
  },
  'tutorial-never-backward': async (M) => {
    /* #58 (Andy 10-22): the pointer followed WHERE the hero was, not where it had been: town -> Thicket
       showed the Sewer card, back in town the Thicket card again; out of the Sewer, the Thicket card again.
       One hero walked town -> Thicket -> town -> Wickstead (the ground past it) -> town -> Cellar, reloading between, through the
       real envelope readers (src/session/tutorial-sections.js pointerCardOf): the card never moves back. */
    const imp = (p) => import(pathToFileURL(join(M.root, p)).href + V);
    const { pointerCardOf } = await imp('src/session/tutorial-sections.js');
    /* the player set when the hero eats (Eat on time: an HP of their own, stored) */
    const eat = { action: { type: 'consume', id: 'cooked_shrimp' }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 50 }], join: 'and' };
    /* the server's sections: the latest hunt session (open or ended), the personal bests (finished hunts of 10+ min),
       the skills (Farming and Cooking XP: this hero planted and cooked), the shared land and Tamsin's tally */
    const land = (n) => ({ cap: 2, plot_level: 1, deeds: 0, upgrade: null, plots: Array.from({ length: n }, (_, i) => ({ i, crop: 'turnip', ready: false, ready_in_s: 600 })) });
    const tally = (held, paid) => ({ held: Array.from({ length: held }, (_, i) => ({ place: i + 1, task: 'thicket_gray_wolves', hunt: 'meadowbrook_thicket', monster: 'gray_wolf', kills: 40, target: 200 })),
      recent: Array.from({ length: paid }, () => ({ claim: 'c1', at: '2026-10-24T10:00:00Z', task: 'thicket_briarcoats', gold: 480, item: 'bronze_helm', qty: 1 })),
      paid_today: paid, per_day: 3, held_max: 3, weight: 'heavy', order: [] });
    const env = (L, hunt, ended, bests, more) => ({ state: { level_xp: M.xp.charXpForLevel(L) }, level: srvLevel(M, M.xp.charXpForLevel(L)),
      ...(hunt ? { hunt: { session_id: 's-' + hunt, hunt_id: hunt, ended, session: {}, hero: {}, pose: { units: [] } } } : {}),
      hunt_bests: { min_ms: 600000, grounds: Object.fromEntries((bests || []).map((g) => [g, { solo: { xp_h: 1, balance_h: 1 } }])) },
      hunt_settings: { preset: 1, slots: [eat], bar: [eat], role: 'tank' },
      skills: { melee: { xp: 0, level: L }, farming: { xp: 28, level: 1 }, cooking: { xp: 30, level: 1 } },
      farm_land: land(1), tally: tally(1, 0), ...(more || {}) });
    const party2 = { party: { id: '0a47c0de-0000-4000-a000-00000000aa01', members: [{ seat: 0, name: 'Mira' }, { seat: 1, name: 'Tyler' }], self_seat: 0, leader_seat: 0 } };
    /* a reload reads the same server sections into a fresh session: nothing the browser held survives it */
    const cardOf = (e) => { const s = JSON.parse(JSON.stringify(e)); const c = pointerCardOf({ read: (k) => s[k] }); return c ? c.id : null; };
    const ids = M.tut.HUNT_TUTORIAL.map((s) => s.id);
    /* a party card stands beside "What next" (a hero who makes a party after the solo chain meets it then), and so
       does a reactive card (it explains what just happened, whenever its own fact comes) */
    const side = new Set(M.tut.HUNT_TUTORIAL.filter((s) => s.party || s.reactive || s.id === 'sewer_task').map((s) => s.id));
    const rank = (id) => (id && (id.startsWith('goal') || side.has(id)) ? ids.length : ids.indexOf(id));
    const T = M.HUNTS.meadowbrook_thicket.band[0], S = M.HUNTS.millrace_sewer.band[0], W = M.HUNTS.wickstead.band[0];
    const TB = ['meadowbrook_thicket'];
    const walk = [
      ['town, the Sewer left', env(T, 'millrace_sewer', true, ['millrace_sewer']), 'into_the_thicket'],
      ['in the Thicket', env(T, 'meadowbrook_thicket', false), 'tamsin_pays'],
      ['in the Thicket, Wickstead open', env(W, 'meadowbrook_thicket', false), 'tamsin_pays'],
      ['town, out of the Thicket', env(W, 'meadowbrook_thicket', true, TB), 'tamsin_pays'],
      ['reload in town', env(W, 'meadowbrook_thicket', true, TB), 'tamsin_pays'],
      /* Andy's flow (#58): on to Wickstead with the wolves still held; out of it the card stays forward */
      ['in Wickstead, the wolves still held', env(W, 'wickstead', false, TB), 'goal'],
      ['town, out of Wickstead, the wolves still held', env(W, 'wickstead', true, TB), 'goal'],
      ['reload in town, the wolves still held', env(W, 'wickstead', true, TB), 'goal'],
      ['paid on the way back', env(W, 'meadowbrook_thicket', true, TB, { tally: tally(0, 1) }), 'goal'],
      ['in Wickstead', env(W, 'wickstead', false, TB, { tally: tally(0, 1) }), 'goal'],
      ['town, out of a short Wickstead hunt', env(W, 'wickstead', true, TB, { tally: tally(0, 1) }), 'goal'],
      ['back in the Cellar (Thicket and Wickstead bests)', env(W, 'mill_cellar', false, ['meadowbrook_thicket', 'wickstead'], { tally: tally(0, 1) }), 'goal'],
      /* a day later Tamsin's payment is out of the section and nothing is held; the harvest emptied the land */
      ['a day later, nothing held, the land harvested', env(W, 'mill_cellar', true, TB, { tally: tally(0, 0), farm_land: land(0) }), 'goal'],
      ['reload in town', env(W, 'mill_cellar', true, TB, { tally: tally(0, 0), farm_land: land(0) }), 'goal'],
      ['in a party at the Sewer floor (a friend joined)', env(S, 'mill_cellar', true, [], { tally: tally(0, 0), ...party2 }), 'sewer_task'],
      ['in the Sewer with the party', env(S, 'millrace_sewer', false, TB, { tally: tally(0, 0), ...party2 }), 'goal'],
      ['town, out of the Sewer, party kept', env(S, 'millrace_sewer', true, TB, { tally: tally(0, 0), ...party2 }), 'goal'],
    ];
    let prev = -1;
    const seen = [];
    for (const [where, e, want] of walk) {
      const id = cardOf(e);
      seen.push(where + ': ' + id);
      if (!(id || '').startsWith(want)) return 'at "' + where + '" the pointer showed ' + id + ', wanted ' + want + ' (' + seen.join(' | ') + ')';
      if (rank(id) < prev) return 'the pointer moved BACK at "' + where + '": ' + seen.join(' | ');
      prev = rank(id);
    }
    return null;
  },
  /* GOT IT NEVER HOLDS THE CHAIN (2026-11-18, lane/a-first-hours played on the local world: "Feed the Hearth" hidden with Got it held every card
     after it, the farm's included, until the hero burned fuel). The class: every card a Got it HIDES (one a server fact finishes, launcher.js
     markCoachHid; a card that teaches is read instead, first-hour-never-walls). At each step of the walked chain, hiding the card up puts up
     exactly the card the chain shows without that card (never nothing, never one further on: no card the player has not seen is passed); the
     reported case, in town at Level 3 with 12 Bones, moves from the Hearth to the farm; and the shell hands the hidden set to the chain. */
  /* ONE SCRIPT, GATED BY LEVEL (QA pass 16 B, 12-targets 24.2; shots d1-06 and d1-10): at Level 2 in the Cellar, "After the Cellar" and Tamsin's
     count hidden with Got it, the next card up said "Cash in: Leave the hunt"; back in town at Level 3 "Into the Thicket" stood beside Hunts'
     "2 Levels under". No card that sends the hero on is up under its ground's floor
     (the Sewer's for the leave, the Thicket's for the wolves), and at the floor they all are again. */
  'tutorial-one-script': async (M) => {
    const T = tutKit(M, 'tank');
    const floor = M.hunts.HUNT_INDEX.meadowbrook_thicket.band[0], first = M.hunts.HUNT_INDEX.millrace_sewer.band[0];
    const RATS = 'cellar_giant_rats';
    const ON = new Set(['leave_cellar', 'tamsins_task', 'into_the_thicket', 'tamsin_pays']);
    const id = (c) => (c ? c.id : null);
    const cellar = tutAt(M, T, first - 3, { huntId: 'mill_cellar', visited: new Set(['mill_cellar']), tally: tallyFact([[RATS, 4, false, 15]], []),
      hid: new Set(['earn_the_thicket', 'rats_count']) });
    /* every card the player could press Got it on, one after another: none of them sends the hero on */
    for (let f = cellar, i = 0; i < 30; i++) {
      const c = M.tut.currentCard(f);
      if (!c) break;
      if (ON.has(c.id)) return 'at Level ' + (first - 3) + ' in the Cellar, After the Cellar hidden, the coach is on ' + c.id;
      f = { ...f, hid: new Set([...f.hid, c.id]) };
    }
    for (const L of [first - 2, first - 1, first, floor - 1]) {
      const town = tutAt(M, T, L, { visited: new Set(['mill_cellar']), read: new Set(['styles']), tally: tallyFact([], [RATS]), hid: new Set(['earn_the_thicket']) });
      let f = town;
      for (let i = 0; i < 30; i++) {
        const c = M.tut.currentCard(f);
        if (!c) break;
        if (ON.has(c.id)) return 'in town at Level ' + L + ' (the Thicket opens at ' + floor + ') the coach is on ' + c.id;
        f = { ...f, hid: new Set([...f.hid, c.id]) };
      }
    }
    /* at the floor the way on is spoken again: walking the town's cards with Got it reaches Tamsin's wolves or the Thicket */
    let f = tutAt(M, T, floor, { visited: new Set(['mill_cellar']), read: new Set(['styles']), tally: tallyFact([], [RATS]) });
    const met = [];
    for (let i = 0; i < 30; i++) {
      const c = M.tut.currentCard(f);
      if (!c) break;
      met.push(c.id);
      f = { ...f, hid: new Set([...(f.hid || []), c.id]) };
    }
    if (!met.includes('tamsins_task') || !met.includes('into_the_thicket')) return 'at Level ' + floor + ' in town the cards walk ' + met.join(' > ') + ', want Tamsin\'s wolves and Into the Thicket';
    return null;
  },
  /* QA PASS 16 B's OTHER COACH FINDINGS (12-targets 24.2, 24.5, 24.6): the morning's What next leads with the day's goal, never the harvest;
     a four that levels together still meets "Pick a Risk" (not a knowledge card a second hero past Level 5 passes by); the gear line names a
     weapon the hero's hands wield, and where it drops. */
  'qa16-coach': async (M) => {
    const T = tutKit(M, 'tank');
    const roster = [0, 1, 2, 3].map((slot) => ({ slot, level: 8, name: 'H' + slot }));
    const home = { owned: true, next: { name: 'Farmstead', gold: 270000, items: [{ id: 'copper_ore', qty: 25 }] } };
    const morning = tutAt(M, T, 22, { visited: new Set(['mill_cellar', 'millrace_sewer', 'meadowbrook_thicket']), land: { ready: { turnip: 5 }, planted: 5 }, home, gold: 600000,
      tally: tallyFact([['sewer_rat_king', 0, false, 1]], []), inParty: true, roster, slotsOwned: 4 });
    const g = M.tut.nextGoal(morning);
    if (!g || /Harvest/.test(g.text) || !/Farmstead/.test(g.text)) return 'the morning\'s What next leads with ' + JSON.stringify(g && g.text) + ', want the Farmstead the purse covers, the harvest after it';
    if (![g.text, ...g.also].some((x) => /Harvest/.test(x))) return 'the harvest left What next: ' + JSON.stringify(g);
    /* Pick a Risk for the four, back in town from the Sewer at Level 8 with no Risk picked: every other card it meets pressed Got it */
    let f = tutAt(M, T, 8, { visited: new Set(['mill_cellar', 'millrace_sewer']), danger: { risk: null, held: {}, playing: null }, inParty: true, roster, advised: 'millrace_sewer' });
    const met = [];
    for (let i = 0; i < 40; i++) {
      const c = M.tut.currentCard(f);
      if (!c) break;
      met.push(c.id);
      f = { ...f, hid: new Set([...(f.hid || []), c.id]) };
    }
    if (!met.includes('risk_pick')) return 'a four at Level 8 home from the Sewer never meets Pick a Risk: ' + met.join(' > ');
    /* the gear line: a club hears of hammers and where they drop, never a sword */
    const club = M.tut.nextGoal(tutAt(M, T, 9, { role: 'melee_dps', weapon: 'practice_club', visited: new Set(['mill_cellar', 'millrace_sewer']) }));
    const gear = club && [club.text, ...club.also].find((x) => /^Next gear/.test(x));
    if (!gear || /Sword/.test(gear) || !/ \(.+\)$/.test(gear)) return 'a club at Level 9 reads ' + JSON.stringify(gear) + ', want a hammer and the ground that drops it';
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
    /* GOT IT MEANS LATER, NOT NEVER (retention dive 2026-11-20, R5: Got it at Level 1 hid "Cash in" and "Into the Thicket" for good): a hide
       holds for the visit it was pressed on. Pressed in hunt s1, it holds in s1; back in town from s1, or in the next hunt, the card shows again. */
    const hunt = (session, ended) => ({ session_id: session, hunt_id: 'mill_cellar', ended, session: {}, hero: {}, pose: { units: [] } });
    let res = residueOf({ coach: { read: ['bar_intro'] } });
    const hero = (h) => ({ slot: 0, read: (k) => (k === 'hunt' ? h : undefined), record: { data: {}, residue: res }, setResidue: (k, v) => { res = residueOf({ ...res, [k]: v }); return true; } });
    if (!L.markCoachHid(hero(hunt('s1', false)), { id: 'leave_cellar' })) return 'Got it on "Cash in" recorded no hide';
    const hidIn = (h) => [...(L.coachFactsOf(hero(h), null).hid || [])].join();
    if (hidIn(hunt('s1', false)) !== 'leave_cellar') return 'in the hunt Got it was pressed in, the hidden cards are ' + JSON.stringify(hidIn(hunt('s1', false)));
    if (hidIn(hunt('s1', true)) !== '') return 'back in town from that hunt "Cash in" is still hidden: ' + JSON.stringify(hidIn(hunt('s1', true)));
    if (hidIn(hunt('s2', false)) !== '') return 'in the next hunt "Cash in" is still hidden: ' + JSON.stringify(hidIn(hunt('s2', false)));
    /* SELL JUNK IS THE SERVER'S TO FINISH: a read (the old Got it) no longer finishes it, so junk on a later return is said again */
    const junk = town({ sellable: 5, bag: { ...M.kit.START_INVENTORY }, read: new Set([...town().read, 'sell_loot']) });
    const up = (fx) => { for (let i = 0; i < 40; i++) { const c = M.tut.currentCard(fx); if (!c || c.id === 'sell_loot') return id(c); fx = { ...fx, hid: new Set([...(fx.hid || []), c.id]) }; } return null; };
    if (up(junk) !== 'sell_loot') return 'with junk in the bag on a later return, Sell junk read once never comes back (the coach walks to ' + up(junk) + ')';
    return null;
  },
  'tutorial-shell-facts': async (M) => {
    /* LANE 2 (board 2026-10-25 §4): THE SHELL'S FACTS make the twelve hidden cards visible. Through the shell's own
       readers (src/shell/launcher.js coachFactsOf over a real envelope and an AccountSession's roster): each card's
       trigger shows it, its ring lands on the real control (ringPlan: the card's hooks, deepest first), and the
       server's next answer (or the Got it press, residue `coach.read`) moves the card on. */
    const imp = (p) => import(pathToFileURL(join(M.root, p)).href + V);
    const L = await imp('src/shell/launcher-coach.js');
    const { residueOf } = await imp('src/session/residue.js');
    const { AccountCoach } = await imp('src/session/account-coach.js');
    const base = JSON.parse(readFileSync(join(M.root, 'tests/fixtures/alpha-envelope.json'), 'utf8'));
    /* a CharacterSession as the shell reads it: its record (data + the allowlisted residue), setResidue, and the ACCOUNT's coach
       (src/session/account-coach.js: what has been read and taught is the account's, 1039), held here with no server */
    const hero = (env, coach, slot = 0) => {
      const cs = { slot, puts: [], read: (k) => cs.record.data[k], record: { data: env, residue: residueOf({ coach: coach || {} }) },
        setResidue(f, v) { cs.puts.push([f, v]); cs.record = { data: cs.record.data, residue: { ...cs.record.residue, ...residueOf({ [f]: v }) } }; return true; },
        accountCoach: new AccountCoach(null, { read: (coach && coach.read) || [] }) };
      return cs;
    };
    const acct = (open, rows, limit) => ({ characters: () => open, lastRoster: () => rows, statedLimit: () => limit });
    const ctxOf = (cs, account, t) => ({ character: cs, account, now: t === undefined ? undefined : () => t, wm: { openIds: () => [], isOpen: () => false } });
    const card = (cs, account) => L.heldCard(ctxOf(cs, account));
    const at = (open) => ({ open: (id) => id === open, configuring: null, weight: null });
    const KNOWN = ['bar_intro', 'first_eat', 'first_drink', 'fight_settings', 'styles', 'storage'];
    /* a Level 6 hero back from the Cellar: the fixture's loot plus a Bronze Helm and Leather Gloves it can wear (gear
       by Level), a bar with no lesson left on it (the bar cards are tutorial-bar-chain's) */
    const bag0 = { ...base.inventory, bronze_helm: 1, leather_gloves: 1 };
    for (const id of ['iron_helm', 'iron_platebody', 'steel_sword', 'bronze_sword', 'shortbow']) delete bag0[id];
    const town = (more) => Object.assign(JSON.parse(JSON.stringify(base)), {
      state: { active_kind: 'idle', active_id: null, gold: 5200, level_xp: M.xp.charXpForLevel(6) }, inventory: bag0,
      hunt: { ...base.hunt, hunt_id: 'mill_cellar', ended: true, session: { end_reason: 'left' } }, hunt_analyzer: { ...base.hunt_analyzer, ended: true },
      hunt_settings: { ...base.hunt_settings, slots: [], bar: [] },
      skills: { ...base.skills, farming: { xp: 28, level: 1, frac: 0 } } }, more || {});

    /* E1 Wear what you found: the bag holds what Equip upgrades would put on (upgrade-line.js upgradeOf), in town */
    const e1 = hero(town(), { read: KNOWN });
    const c1 = card(e1, acct([e1], [{ slot: 0, exists: true, level: 6, name: 'Tyler' }, { slot: 1, exists: false }], 4));
    if (!c1 || c1.id !== 'equip_upgrades') return 'a bag holding better gear in town shows ' + (c1 && c1.id) + ', want "Wear what you found"';
    if (L.ringPlan(c1, at(null))[0] !== '.hs-launchers [data-hs-open="inventory"]') return 'Wear what you found rings ' + L.ringPlan(c1, at(null))[0];
    if (!L.ringPlan(c1, at('inventory'))[0].includes('[data-hs-act="equip-upgrades"]')) return 'with the bag open Equip upgrades is not ringed: ' + L.ringPlan(c1, at('inventory'))[0];
    /* worn: the server's next answer holds nothing better: the card moves on, to Sell what only pays coin (the Shop's
       own Sell all loot set: bag-model.js lootSale over the server's bids) */
    const worn = { ...base.equipment, helmet: 'bronze_helm', gloves: 'leather_gloves' };
    const left = { ...bag0 }; delete left.bronze_helm; delete left.leather_gloves;
    const c2env = town({ equipment: worn, inventory: left });
    const c2 = card(hero(c2env, { read: KNOWN }), null);
    if (!c2 || c2.id !== 'sell_loot') return 'with nothing better left and loot in the bag the coach shows ' + (c2 && c2.id) + ', want "Sell what only pays coin"';
    const sellPlan = L.ringPlan(c2, at('shop'));
    if (!sellPlan[0].includes('[data-coach-hook="sell-confirm"]') || !sellPlan[1].includes('[data-hs-act="sell-loot"]') || !sellPlan[2].includes('.hw-tab[data-tab="sell"]'))
      return 'Sell what only pays coin rings, in order, ' + JSON.stringify(sellPlan) + ' (want the confirmation, Sell all loot, the Sell tab)';
    if (!(L.coachFactsOf(hero(c2env), null).sellable > 0)) return 'the shell says Sell all loot sells nothing over ' + JSON.stringify(Object.keys(left));
    /* sold: what is left is what Sell all loot keeps (bones for the Great Hearth, food that cooks): the card moves on */
    const kept = {}; for (const id of ['bones', 'cooked_trout', 'cooked_shrimp', 'goldenroot_tea', 'normal_log', 'copper_ore', 'chalked_fire_rune', 'bronze_arrows']) if (left[id]) kept[id] = left[id];
    const c3 = card(hero(town({ equipment: worn, inventory: kept }), { read: KNOWN }), null);
    if (!c3 || c3.id === 'sell_loot' || c3.id === 'equip_upgrades') return 'after the sale the coach still shows ' + (c3 && c3.id);
    if (L.coachFactsOf(hero(town({ inventory: kept })), null).sellable !== 0) return 'Sell all loot would still sell from ' + JSON.stringify(Object.keys(kept));
    /* without the Shop's prices the shell cannot say: unknown, never a wall */
    if (L.coachFactsOf(hero(town({ shop: undefined })), null).sellable !== null) return 'with no shop section the shell still claims a sellable count';

    /* GOT IT: a card that only teaches offers Got it where the press can be recorded; the press adds its id to the ACCOUNT's
       reads (account-coach.js; a fold writes only the hero's display residue); without a recorder there is no button and the card is passed by */
    const sc = M.tut.HUNT_TUTORIAL.find((r) => r.id === 'styles');
    const g = hero(town({ equipment: { ...worn, weapon: M.kit.START_EQUIPMENT.weapon }, inventory: kept, bag_rules: { ...base.bag_rules, loot: { rat_tail: 'sell' } },
      skills: { ...base.skills, farming: { xp: 28, level: 1, frac: 0 }, cooking: { xp: 30, level: 1, frac: 0 } } }), { read: KNOWN.filter((x) => x !== 'styles') });
    if (!L.coachHtml(g, M.tut.cardFor(sc, {})).includes('data-hs-act="coach-got"')) return 'Every weapon is a style has no Got it';
    const noRec = { slot: 0, read: g.read, record: g.record, setResidue: g.setResidue };
    if (L.coachHtml(noRec, M.tut.cardFor(sc, {})).includes('coach-got')) return 'Got it is offered where the press cannot be recorded';
    const gotCtx = { character: g, account: null, wm: { openIds: () => [], isOpen: () => false } };
    const atStyles = L.heldCard(gotCtx);
    if (!atStyles || atStyles.id !== 'styles') return 'after cooking, in town, the coach shows ' + (atStyles && atStyles.id) + ', want "Every weapon is a style"';
    /* the summary's Next is a step, never a tip's title (first-30 play 2026-11-12: "Next: Every weapon is a style") */
    if (L.heldStep(gotCtx) !== null) return 'the summary Next names the tip ' + JSON.stringify(L.heldStep(gotCtx).title);
    /* the bag's icon while it is shut; inside it nothing (audit 2026-11-29 R-13: the worn weapon's slot was rung, a press there changes nothing) */
    if (L.ringPlan(atStyles, at(null))[0] !== '.hs-launchers [data-hs-open="inventory"]' || L.ringPlan(atStyles, at('inventory')).length) return 'the styles card rings ' + JSON.stringify(L.ringPlan(atStyles, at('inventory')));
    /* a press on a box still showing another card finishes nothing: the card it would finish was never read (a skipped step, QA 2026-11-04) */
    L.actCoach(gotCtx, null, 'coach-got', { type: 'click', target: { closest: () => ({ getAttribute: () => 'plant_land' }) } });
    if (g.accountCoach.read.has('styles') || g.puts.some(([f]) => f === 'coach')) return 'a Got it drawn on another card finished the held one: ' + JSON.stringify(g.puts);
    L.actCoach(gotCtx, null, 'coach-got', { type: 'click', target: { closest: () => ({ getAttribute: () => 'styles' }) } });
    if (!g.accountCoach.read.has('styles')) return 'Got it read ' + JSON.stringify([...g.accountCoach.read]) + ', want the account\'s reads to hold styles';
    if ((L.heldCard(gotCtx) || {}).id === 'styles') return 'after Got it the styles card is still up';
    const fold = hero(town(), { read: ['bar_intro', 'styles'] });
    const fc = { character: fold, account: null, wm: { openIds: () => [], isOpen: () => false } };
    if (L.heldCard(fc)) {
      L.actCoach(fc, { ownerDocument: null, contains: () => false }, 'coach-min', { type: 'click' });
      const p = fold.puts.find(([f]) => f === 'coach');
      if (!p || p[1].min !== true || 'read' in p[1] || !fold.accountCoach.read.has('styles')) return 'folding the coach wrote ' + JSON.stringify(p) + ' (a fold is the hero\'s, the reads the account\'s)';
    }
    if ('read' in residueOf({ coach: { read: ['c0'], min: true } }).coach) return 'the hero\'s residue still carries the coach\'s reads';

    /* READ ON SIGHT: "Your hero just ate" is marked read once its open box has been on screen its reading time; a Got it
       card never is; off screen the clock starts again */
    const eat = M.tut.HUNT_TUTORIAL.find((r) => r.id === 'first_eat');
    const fs = M.tut.HUNT_TUTORIAL.find((r) => r.id === 'fight_settings');
    const s = hero(town(), { read: [] });
    const ms = L.readMs(eat);
    if (L.noteCoachSight(ctxOf(s, null, 0), eat, true) || L.noteCoachSight(ctxOf(s, null, ms - 1), eat, true)) return 'a read-on-sight card was marked before its reading time';
    if (!L.noteCoachSight(ctxOf(s, null, ms + 1), eat, true) || !L.coachReadOf(s).has('first_eat')) return 'a read-on-sight card on screen its reading time was not marked read';
    const s2 = hero(town(), { read: [] });
    L.noteCoachSight(ctxOf(s2, null, 0), eat, true); L.noteCoachSight(ctxOf(s2, null, 10), eat, false);
    if (L.noteCoachSight(ctxOf(s2, null, ms + 1), eat, true)) return 'a card off screen kept its reading clock';
    L.noteCoachSight(ctxOf(s2, null, 0), fs, true);
    if (L.noteCoachSight(ctxOf(s2, null, 60000), fs, true)) return 'a Got it card was marked read on sight';

    /* FOLDED NEVER STICKS (Tyler 2026-10-28, "Your hero just drank" sat folded forever): a folded read-on-sight card is
       on screen as its tab and is read there; a card a read finishes has a way out that records the read: folded, its
       close; open, Got it and the cross (play-through 2026-12-22: the switch off keeps the cross; ?ui=iron hides it by its sheet, iron.css); a card the server
       finishes has no close (its done is the server's) */
    const drink = M.tut.HUNT_TUTORIAL.find((r) => r.id === 'first_drink');
    const sf = hero(town(), { read: [], min: true, seen: 'first_drink' });
    const tab = L.coachHtml(sf, drink);
    if (!/is-min/.test(tab)) return 'the folded fixture did not draw a tab: ' + tab;
    const dom = { querySelector: (sel) => (sel.includes(':not(.is-min)') && /is-min/.test(tab)) || !sel.includes('[data-tutorial="first_drink"]') ? null : {} };
    if (!L.coachOnScreen([dom], drink)) return 'a folded read-on-sight card is not counted as on screen (it never finishes)';
    L.noteCoachSight(ctxOf(sf, null, 0), drink, L.coachOnScreen([dom], drink));
    if (!L.noteCoachSight(ctxOf(sf, null, L.readMs(drink) + 1), drink, L.coachOnScreen([dom], drink))) return 'a folded read-on-sight card was not read on its tab';
    for (const [c, open] of [[drink, false], [drink, true], [fs, false], [fs, true]]) {
      const x = hero(town(), open ? { read: [] } : { read: [], min: true, seen: c.id });
      const h = L.coachHtml(x, c);
      if (!h.includes('data-hs-act="coach-close"') || (open && !h.includes('data-hs-act="coach-got"')))
        return (open ? 'open ' + c.id + ' has no Got it, or no close' : 'folded ' + c.id + ' has no close');
    }
    /* the OPEN card keeps its cross with the switch off (play-through 2026-12-22: iron's one-close rule had dropped it from the markup; iron.css hides it) */
    const openCard = L.coachHtml(hero(town(), { read: [] }), fs);
    if (/is-min/.test(openCard) || !/has-close/.test(openCard) || !openCard.includes('data-hs-act="coach-close"')) return 'the open ' + fs.id + ' card has no cross: ' + openCard.slice(0, 200);
    /* the close press on the card the coach holds records its read; folded stays folded */
    const fx = { character: hero(g.record.data, { read: KNOWN.filter((x) => x !== 'styles'), min: true }), account: null, wm: { openIds: () => [], isOpen: () => false } };
    const held = L.heldCard(fx);
    if (!held || !L.coachHtml(fx.character, held).includes('coach-close')) return 'the held first card (' + (held && held.id) + ') has no close';
    L.actCoach(fx, null, 'coach-close', { type: 'click' });
    if (!L.coachReadOf(fx.character).has(held.id)) return 'close on folded ' + held.id + ' did not record its read';
    const srv = M.tut.HUNT_TUTORIAL.find((r) => r.done && r.done.kind !== 'read' && r.done.kind !== 'any');
    if (L.coachHtml(hero(town(), { read: [] }), srv).includes('coach-close')) return srv.id + ' (finished by the server) offers a close';

    /* D4 THE RECRUITS (Tyler RD-Q6 a, 1053-recruits.sql): one hero in the Thicket whose server section says the recruit press is ready:
       All characters, then its one press, ringed; a press not ready yet, or no section, is no card; a second hero finishes it */
    const thicket = (sessionMs, ready) => Object.assign(JSON.parse(JSON.stringify(base)), {
      state: { active_kind: 'combat', active_id: 'meadowbrook_thicket', gold: 5200, level_xp: M.xp.charXpForLevel(6) },
      hunt: { ...base.hunt, hunt_id: 'meadowbrook_thicket', ended: false },
      hunt_analyzer: { ...base.hunt_analyzer, hunt_ms: sessionMs, hero: { ...base.hunt_analyzer.hero, supplies: [] } },
      hunt_settings: { ...base.hunt_settings, slots: [], bar: [] }, equipment: worn, inventory: kept, skills: { ...base.skills, farming: { xp: 28, level: 1, frac: 0 } },
      recruits: ready === undefined ? null : { ready, at: 5, level: 6, first: 0, slots: [1, 2, 3], sets: ['tank', 'healer', 'ranger'] } });
    const solo = hero(thicket(6 * 60000, true), { read: KNOWN });
    const rows1 = [{ slot: 0, exists: true, level: 6, name: 'Tyler' }, { slot: 1, exists: false }];
    /* the shell's facts count the slots the roster owns, not the heroes in them (the What next line's empty-slot rule reads it) */
    const owned = L.coachFactsOf(solo, acct([solo], rows1, 4));
    if (!owned || owned.slotsOwned !== 2 || !Array.isArray(owned.roster) || owned.roster.length !== 1) return 'the shell\'s facts read ' + JSON.stringify(owned && { slotsOwned: owned.slotsOwned, roster: owned.roster });
    const d4 = card(solo, acct([solo], rows1, 4));
    if (!d4 || d4.id !== 'more_heroes' || d4.text !== 'Open Heroes and recruit 3 heroes for the party.')
      return 'one hero in the Thicket with the recruit press ready, the coach shows ' + JSON.stringify(d4 && [d4.id, d4.text]);
    const d4ring = L.ringPlan(d4, at(null));
    /* the press in All characters, then the strip's All characters (a phone's strip calls it Heroes, UI-10) */
    if (JSON.stringify(d4ring) !== JSON.stringify(['[data-hs-act="recruit-go"]', '.char-tool.is-all'])) return 'the recruits card rings ' + JSON.stringify(d4ring);
    if ((card(hero(thicket(6 * 60000, false), { read: KNOWN }), acct([solo], rows1, 4)) || {}).id === 'more_heroes') return 'the recruits card came before the press was ready';
    if ((card(hero(thicket(6 * 60000), { read: KNOWN }), acct([solo], rows1, 4)) || {}).id === 'more_heroes') return 'the recruits card came with no offer from the server';
    const rows2 = [{ slot: 0, exists: true, level: 6, name: 'Tyler' }, { slot: 1, exists: true, level: 6, name: 'Wren' }];
    if ((card(solo, acct([solo], rows2, 4)) || {}).id === 'more_heroes') return 'a second hero on the roster did not finish the recruits card';

    /* D5 HUNT TOGETHER: two of the account's heroes playing, both in town, no party: the other hero's tab is ringed */
    const a0 = hero(town({ equipment: worn, inventory: kept }), { read: [...KNOWN, 'loot_rules'] });
    const a1 = hero(town({ equipment: worn, inventory: kept, name: 'Wren' }), {}, 1);
    const d5 = card(a0, acct([a0, a1], rows2, 4));
    if (!d5 || d5.id !== 'party_own' || !d5.text.includes('Bring Wren')) return 'two heroes in town show ' + JSON.stringify(d5 && [d5.id, d5.text]) + ', want "Hunt together" naming Wren';
    /* the Hunts icon while it is shut; open, the ground page's Bring, then the ground's line (lane/ux-party-moment) */
    if (L.ringPlan(d5, at(null))[0] !== '.hs-launchers [data-hs-open="hunts"]') return 'Hunt together rings ' + L.ringPlan(d5, at(null))[0];
    const d5open = L.ringPlan(d5, at('hunts'));
    if (d5open[0] !== '[data-hs-win="hunts"] [data-hs-act="bring-all"]' || d5open[1] !== '[data-hs-win="hunts"] [data-hs-act="bring"][data-slot="1"]'
      || d5open[2] !== '[data-hs-win="hunts"] .hw-hunt[data-hunt="millrace_sewer"]') return 'with Hunts open Hunt together rings ' + JSON.stringify(d5open);
    /* ...and the other hero OUT HUNTING is named too (QA pass 16 B: the recruits gathered and left the first hero, out hunting, alone): it
       joins at the next Start (1051's planned seat); once its plan joins this hero (the `company` section's joins), the card is done */
    const a1h = hero(Object.assign(thicket(60000), { name: 'Wren' }), {}, 1);
    const d5h = card(a0, acct([a0, a1h], rows2, 4));
    if (!d5h || d5h.id !== 'party_own' || !d5h.text.includes('Bring Wren')) return 'with the other hero out hunting Hunt together reads ' + JSON.stringify(d5h && [d5h.id, d5h.text]) + ', want it naming Wren';
    const a1p = hero(Object.assign(thicket(60000), { name: 'Wren', company: { wear_upgrades: true, if_one_falls: 'all_home', joins: { slot: 0, name: 'Tyler' }, heroes: 2 } }), {}, 1);
    if ((card(a0, acct([a0, a1p], rows2, 4)) || {}).id === 'party_own') return 'Hunt together is up for a hero already planned into this one\'s party';

    /* THE SERVICES TAB (Tyler 2026-10-25): a Blessing card rings the Shop's icon, then its Services tab, then the next Bless */
    const bl = M.tut.cardFor(M.tut.HUNT_TUTORIAL.find((r) => r.id === 'bless'), { blessings: { held: 0, of: 3, freeUntil: 30, best: 750, prices: [0, 0, 0] } });
    if (L.ringPlan(bl, at(null))[0] !== '.hs-launchers [data-hs-open="shop"]') return 'the Blessing card rings ' + L.ringPlan(bl, at(null))[0] + ', want the Shop icon';
    const inShop = L.ringPlan(bl, at('shop'));
    if (!inShop[0].includes('[data-hs-act="bless"]:not([disabled])') || !inShop[1].includes('.hw-tab[data-tab="services"]')) return 'in the Shop the Blessing card rings ' + JSON.stringify(inShop);
    if (M.tut.coachWindow(bl) !== 'shop' || M.tut.coachTab(bl) !== 'services') return 'the Blessing card does not point into the Shop\'s Services tab';
    if (/open Services/.test(bl.text)) return 'the Blessing card still says "open Services": ' + bl.text;
    return null;
  },
};

const mutants = [
  /* IDLE GOLD NAMES THE HALL (newcomer audit v0.3.10) */
  { name: 'What next never names the hall\'s gold goal early', case: 'what-next-hall-gold',
    edits: [['src/data/hunt-tutorial.js', '  if (hall) { lines.push(hall.text); ids.push(...hall.ids); }\n', '']] },
  { name: 'What next names a hall work the purse does not cover', case: 'what-next-hall-gold',
    edits: [['src/data/hunt-tutorial.js', 'Number.isSafeInteger(w.next.price) && purse >= w.next.price ?', 'Number.isSafeInteger(w.next.price) ?']] },
  { name: 'the coach never reads the server\'s hall_works section', case: 'what-next-hall-gold',
    edits: [['src/session/tutorial-sections.js', ', shown: f.shown, works: hallWorksOf(cs) });', ', shown: f.shown });']] },
  { name: 'a deed that asks materials is a gold goal', case: 'what-next-hall-gold',
    edits: [['src/data/hunt-tutorial.js', 'Array.isArray(deed.items) && !deed.items.length ? deedLine(f, null)', 'Array.isArray(deed.items) ? deedLine(f, null)']] },
  /* NEVER A CARD FOR A HIDDEN WINDOW (lane/ux-reveal + lane/ux-next-step) */
  { name: 'a card points at a window the Path still hides', case: 'cards-follow-the-path',
    edits: [['src/data/hunt-tutorial.js', '    if (!windowShown(facts, coachWindow(r))) continue;', '']] },
  /* THE PARTY POINTER WHERE THE RECRUITS ARRIVE (newcomer audit 2026-12-05) */
  { name: 'Hunt together points at a hero tab again, not at Bring all in Hunts', case: 'tutorial-reactive',
    edits: [['src/data/hunt-tutorial.js', "    'hunt_picker', { kind: 'any', asks: true, of: [READ, { kind: 'party_gathered' }", "    'strip', { kind: 'any', asks: true, of: [READ, { kind: 'party_gathered' }"]] },
  /* THE SPELL OFFER IS ONE THE HERO CAN CAST NOW (retention dive 2026-11-20, dead moment E) */
  { name: 'Try a rune spell offers a spell under its unlock or party only', case: 'starter-bars',
    edits: [['src/data/hunt-tutorial.js', 'x.disciplines.includes(f.discipline) && castsNow(x)) : null;', 'x.disciplines.includes(f.discipline)) : null;']] },
  /* GOT IT MEANS LATER, NOT NEVER (retention dive 2026-11-20, R5) */
  /* ONE SCRIPT, GATED BY LEVEL (QA pass 16 B, 12-targets 24.2) */
  { name: 'Cash in speaks under the Thicket\'s floor (QA pass 16 d1-06)', case: 'tutorial-one-script',
    edits: [['src/data/hunt-tutorial.js', "{ holdOpen: true, when: [FIRST_OPEN] }", '{ holdOpen: true }']] },
  { name: 'Into the Thicket speaks at Level 3 (QA pass 16 d1-10)', case: 'tutorial-one-script',
    edits: [['src/data/hunt-tutorial.js', "{ inWindow: 'Press Enter on ' + HUNT_INDEX[THICKET].name + '.', when: [THICKET_OPEN, { kind: 'not_climbing' }] }", "{ inWindow: 'Press Enter on ' + HUNT_INDEX[THICKET].name + '.' }"]] },
  { name: 'the harvest leads What next again (QA pass 16: seven mornings of turnips)', case: 'qa16-coach',
    edits: [['src/data/hunt-tutorial.js', '  const deed = deedLine(facts, offer);\n', "  if (land && land.ready && readyWords(land.ready).words.length) lines.push(t('coach.goal_harvest', { crops: listed(readyWords(land.ready).words) }));\n  const deed = deedLine(facts, offer);\n"]] },
  { name: 'Pick a Risk is a knowledge card a four passes by', case: 'qa16-coach',
    edits: [['src/data/hunt-tutorial.js', "'hunt_picker', orGotIt({ kind: 'risk_set' }), { reactive: true, gotIt: true,", "'hunt_picker', orGotIt({ kind: 'risk_set' }), { reactive: true, knowledge: true, gotIt: true,"]] },
  { name: 'the gear line tells a club of a sword', case: 'qa16-coach',
    edits: [['src/data/hunt-tutorial.js', "return !it || it.slot !== 'weapon' || !w || !w.weaponType || it.weaponType === w.weaponType;", 'return true;']] },
  { name: 'a card hidden with Got it stays hidden on every later visit', case: 'tutorial-got-it-moves-on',
    edits: [['src/shell/launcher-coach.js', 'Array.isArray(r.hid) && r.hidIn === visitOf(cs) ? r.hid : []', 'Array.isArray(r.hid) ? r.hid : []']] },
  { name: 'Sell junk read once never comes back', case: 'tutorial-got-it-moves-on',
    edits: [['src/data/hunt-tutorial.js', "'shop', { kind: 'any', of: [{ kind: 'loot_sold' },", "'shop', { kind: 'any', of: [READ, { kind: 'loot_sold' },"]] },
  /* GOT IT NEVER HOLDS THE CHAIN (2026-11-18) */
  { name: 'a card hidden with Got it holds every card after it again', case: 'tutorial-got-it-moves-on',
    edits: [['src/data/hunt-tutorial.js', '    if (facts.hid instanceof Set && facts.hid.has(r.id)) continue;\n', '']] },
  { name: 'the shell hands the chain no hidden cards', case: 'tutorial-got-it-moves-on',
    edits: [['src/shell/launcher-coach.js', '    hid: coachHidOf(cs),\n', '    hid: null,\n']] },
  { name: 'the coach\'s facts drop the hidden cards', case: 'tutorial-got-it-moves-on',
    edits: [['src/session/tutorial-sections.js', "    hid: hid ? new Set(Array.from(hid).filter((id) => typeof id === 'string' && ID.test(id))) : null,\n", '    hid: null,\n']] },
  { name: 'a hidden card passes by the cards after it too', case: 'tutorial-got-it-moves-on',
    edits: [['src/data/hunt-tutorial.js', '    if (facts.hid instanceof Set && facts.hid.has(r.id)) continue;\n', '    if (facts.hid instanceof Set && facts.hid.size && rows.indexOf(r) >= Math.min(...[...facts.hid].map((h) => rows.findIndex((x) => x.id === h)).filter((i) => i >= 0))) continue;\n']] },
  { name: 'an open task\'s card reads the board\'s count, not the count it was taken at (TL-1)', case: 'tutorial-town-chain',
    edits: [['src/data/hunt-tutorial.js', 'f?.tally?.tasks?.[r.id]?.target || r.count', 'r.count']] },
  { name: 'her wolves are 200 again (a day of them for a lone hero, 12-targets 17)', case: 'tutorial-town-chain',
    edits: [['src/data/tally-tasks.js', "label: 'Gray Wolves', count: 18,", "label: 'Gray Wolves', count: 200,"]] },
  { name: 'her Cellar task is 120 rats again (27 minutes of a ground the game sends a hero out of at 16)', case: 'tamsin-first',
    edits: [['src/data/tally-tasks.js', "label: 'Giant Rats', count: 9,", "label: 'Giant Rats', count: 120,"]] },
  { name: 'the weapon lesson stands over a party never below yet', case: 'first-hour-roads',
    edits: [['src/data/hunt-tutorial.js', ", { kind: 'below_met', hunt: SEWER }] }),", '] }),']] },
  { name: 'her rats are asked of a hero who has already hunted', case: 'tamsin-first',
    edits: [['src/data/hunt-tutorial.js', "when: [IN_TOWN, { kind: 'unhunted' }], ring: { task: RATS.id }", 'when: [IN_TOWN], ring: { task: RATS.id }']] },
  { name: 'the count done says nothing (Tamsin owes you never shows)', case: 'tamsin-first',
    edits: [['src/data/hunt-tutorial.js', '(ts) => !!ts[p.task] && ts[p.task].done === true),', '() => false),']] },
  { name: 'After the Cellar is back on the first trip, over her running count', case: 'tamsin-first',
    edits: [['src/data/hunt-tutorial.js', '(ts) => !ts[p.task] || ts[p.task].done === true),', '() => true),']] },
  { name: 'Tamsin owes you follows this build\'s count, not the server\'s done', case: 'tamsin-first',
    edits: [['src/data/hunt-tutorial.js', '(ts) => !ts[p.task] || ts[p.task].done === true),', '(ts) => !ts[p.task] || ts[p.task].kills >= RATS.count),']] },
  { name: 'Tamsin owes you chases a hero past the Cellar', case: 'tamsin-first',
    edits: [['src/data/hunt-tutorial.js', "when: [HUNTING, UNDER_FIRST, { kind: 'tally_counted', task: RATS.id }]", "when: [HUNTING, { kind: 'tally_counted', task: RATS.id }]"]] },
  { name: 'Back down rings the Thicket', case: 'tamsin-first',
    edits: [['src/data/hunt-tutorial.js', "'hunt_picker', { kind: 'in_hunt', hunt: CELLAR },", "'hunt_picker', { kind: 'in_hunt', hunt: THICKET },"]] },
  { name: 'Back down sends a Level 5 hero to the Cellar', case: 'tamsin-first',
    edits: [['src/data/hunt-tutorial.js', "when: [IN_TOWN, UNDER_FIRST, { kind: 'tally_paid_for', task: RATS.id },", "when: [IN_TOWN, { kind: 'tally_paid_for', task: RATS.id },"]] },
  { name: 'the second trip reads the first trip\'s words (not the Cellar\'s end)', case: 'tamsin-first',
    edits: [['src/data/hunt-tutorial.js', 'FACTS.tally_paid_for({ task: RATS.id }, f) === true ? ENDS : BROOK', 'BROOK']] },
  { name: 'the second trip names a Level the Cellar does not end at', case: 'tamsin-first',
    edits: [['src/data/hunt-tutorial.js', "t('coach.keep_hunting', { end: CELLAR_END, next: HUNT_INDEX[FIRST].name })", "t('coach.keep_hunting', { end: CELLAR_END + 1, next: HUNT_INDEX[FIRST].name })"]] },
  { name: 'the second trip says the night away is safe again', case: 'tamsin-first',
    edits: [['src/data/text/coach.js', "keep_hunting: 'Hunt here until Level {end}.", "keep_hunting: 'Safe to close the game. Hunt here until Level {end}."]] },
  { name: 'her rats count as her wolves (the Thicket\'s task is never asked for)', case: 'tamsin-first',
    edits: [['src/data/hunt-tutorial.js', 'mine.some((id) => taskFloor(id) >= taskFloor(p.task))', 'mine.length > 0']] },
  { name: 'a paid Thicket rung ends the ladder before the next one is asked', case: 'tutorial-town-chain',
    edits: [['src/data/hunt-tutorial.js', 'if (THICKET_LADDER.some((r) => tl.tasks[r.id] || tl.paidTasks.includes(r.id))) return false;', 'if (THICKET_LADDER.some((r) => tl.tasks[r.id])) return false; if (tl.paidTasks.length) return true;']] },
  { name: 'the coach never sees a held task\'s done', case: 'tamsin-first',
    edits: [['src/session/tutorial-sections.js', '{ kills: h.kills, target: h.target, done: h.done }', '{ kills: h.kills, target: h.target, done: false }']] },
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
    edits: [['src/data/hunt-tutorial.js', "  if (land && land.ready && windowShown(facts, 'farm')) {", '  if (false) {']] },
  { name: 'the coach stamps the Farm window\'s countdown clock', case: 'tutorial-launcher-card',
    edits: [['src/session/farm-sections.js', '  return parse(read(cs, \'farm_land\'));\n', '  return farmLandOf(cs, 0);\n']] },
  { name: 'nothing to aim at after the guide (no what-next line)', case: 'tutorial-launcher-card',
    edits: [['src/session/tutorial-sections.js', '  if (card) return cardFor(card, f);\n', '  return card && cardFor(card, f);\n']] },
  { name: 'the launcher shows only the first card', case: 'tutorial-launcher-card',
    edits: [['src/shell/launcher-coach.js', 'card = pointerCardOf(cs, sh), gone =',
      "card = pointerCardOf(cs, sh) && { id: 'to_the_cellar', title: 'a', text: 'b' }, gone ="]] },
  { name: 'the pointer is drawn over an open window', case: 'tutorial-launcher-card',
    edits: [['src/shell/launcher-coach.js', 'coachCovered(ctx.wm)', 'ctx.wm.row(ctx.wm.openIds()[0] || "") && ctx.wm.row(ctx.wm.openIds()[0]).modal']] },
  { name: 'the launcher keeps the pointer in a hunt (over Leave hunt)', case: 'tutorial-launcher-card',
    edits: [['src/shell/launcher.js', "(ctx.hud && ctx.hud.isShown('hunt-topbar') ? '' : pointerFor(ctx))", 'pointerFor(ctx)']] },
  /* QA gate 2026-11-17: a free Tower fall raised "Defeated" and a Bless upsell; the Tower had no tip */
  { name: 'a saved bar naming Turnip Juice counts as juice made (the harvest card never comes)', case: 'tutorial-reactive',
    edits: [['src/data/hunt-tutorial.js', "(used(f, 'drink', 'own') || []).some((r) => r.item === 'turnip_juice')),", "(Array.isArray(f.stored) && f.stored.some((s) => !!s && s.id === 'turnip_juice'))),"]] },
  { name: 'the juice slot card asks of a bar that drinks its own juice first', case: 'tutorial-reactive',
    edits: [['src/data/hunt-tutorial.js', ' ? true : own >= 0 && (st < 0 || own < st);', ' ? true : false;']] },
  { name: 'the order card asks over a Shop food that eats the hero\'s own version first', case: 'tutorial-bar-chain',
    edits: [['src/data/hunt-tutorial.js', ' || ownVersionOf(S.id) === O.id) continue;', ') continue;']] },
  { name: 'the juice slot card asks over a Shop drink that spends the own juice first', case: 'tutorial-reactive',
    edits: [['src/data/hunt-tutorial.js', '    return st >= 0 && ownVersionOf(f.slots[st].id) === p.item && ', '    return false && ']] },
  { name: 'the drink card names the bar\'s first drink, not the one it had', case: 'tutorial-reactive',
    edits: [['src/data/hunt-tutorial.js', '    let i = had ? slotOf(f, (s) => mana(s) && s.id === had) : -1;', '    let i = -1;']] },
  { name: 'a free-death mode raises the death card', case: 'tutorial-reactive',
    edits: [['src/data/hunt-tutorial.js', "f.endReason === 'died' && f.freeDeath !== true,", "f.endReason === 'died',"]] },
  { name: 'the Tower card never comes', case: 'tutorial-reactive',
    edits: [['src/data/hunt-tutorial.js', "  tower_open: (p, f) => f.towerBest !== null && f.towerBest !== undefined,", '  tower_open: () => false,']] },
  /* both gates off (lane/c-hollow-proofs 2026-11-20): tower_climbed reads an unknown best floor as unknown and holds the card on its own, so
     tower_open alone was an equivalent mutant, "caught" only by a plant missing src/hunt-view */
  { name: 'the Tower card comes with the switch off', case: 'tutorial-reactive',
    edits: [['src/data/hunt-tutorial.js', "  tower_open: (p, f) => f.towerBest !== null && f.towerBest !== undefined,", '  tower_open: () => true,'],
      ['src/data/hunt-tutorial.js', '  tower_climbed: (p, f) => known(f.towerBest, (b) => b > 0),', '  tower_climbed: (p, f) => (f.towerBest || 0) > 0,']] },
  { name: 'the gold card never comes', case: 'tutorial-reactive',
    edits: [['src/data/hunt-tutorial.js', "Number.isSafeInteger(f.slotCost) && f.slotCost > 0 && f.gold >= f.slotCost * SAVING_FROM : null),", "false : null),"]] },
  { name: 'Hunt together walls the coach again', case: 'tutorial-reactive',
    edits: [['src/data/hunt-tutorial.js', "'hunt_picker', { kind: 'any', asks: true, of: [READ, { kind: 'party_gathered' }, { kind: 'party_hunted' }] }, { reactive: true, gotIt: true, when:", "'hunt_picker', { kind: 'any', of: [{ kind: 'party_gathered' }, { kind: 'party_hunted' }] }, { reactive: true, when:"]] },
  /* THE WHOLE COMPANY, NOT ONE INVITE (lane/first-hour-rewrite, played 2026-11-23: done on the first invite, two recruits stood in town) */
  { name: 'Hunt together is done on the first invite', case: 'first-hour-roads',
    edits: [['src/data/hunt-tutorial.js', "party_gathered: (p, f) => known(outsideParty(f), (o) => o.length === 0 && f.inParty === true),", "party_gathered: (p, f) => f.inParty === true,"]] },
  { name: 'the Talent card stands over the first fight', case: 'first-hour-roads',
    edits: [['src/data/hunt-tutorial.js', "{ kind: 'talents_left' }, { kind: 'not_in', hunt: CELLAR }],", "{ kind: 'talents_left' }],"]] },
  { name: 'the Talent card opens the Character window on its sheet, not its Talents tab', case: 'first-hour-roads',
    edits: [['src/data/hunt-tutorial.js', "then its two ways', 'character', true, 'talents'),", "then its two ways', 'character', true),"]] },
  { name: 'a hero on Steady is asked to bless (only Bold dies)', case: 'first-hour-roads',
    edits: [['src/data/hunt-tutorial.js', "    : !!f.death || (!!f.danger && (f.danger.risk === 'bold' ||", "    : true || (!!f.danger && (f.danger.risk === 'bold' ||"]] },
  { name: 'a company home from the Sewer is sent to the wolves under the Thicket', case: 'first-hour-roads',
    edits: [['src/data/hunt-tutorial.js', "when: [IN_TOWN, THICKET_OPEN], ring: { task: WOLVES.id }", "when: [IN_TOWN], ring: { task: WOLVES.id }"]] },
  { name: 'a hero in town under the Thicket is told to kill wolves (2026-12-22)', case: 'tamsin-first',
    edits: [['src/data/hunt-tutorial.js', "{ when: [THICKET_OPEN, { kind: 'not_elsewhere', hunt: WOLVES.hunt }] }", "{ when: [{ kind: 'not_elsewhere', hunt: WOLVES.hunt }] }"]] },
  { name: 'the depth card does not say the depth', case: 'first-hour-roads',
    edits: [['src/data/hunt-tutorial.js', "return d ? { title: t('coach.depth_title', { depth: d.depth, of: d.of || DEPTHS }), text: t('coach.depth') } : null;", "return d ? { text: t('coach.depth') } : null;"]] },
  { name: 'the Risk card stays up once a Risk is picked', case: 'first-hour-roads',
    edits: [['src/data/hunt-tutorial.js', 'risk_set: (p, f) => known(f.danger, (d) => !!d.risk),', 'risk_set: (p, f) => known(f.danger, (d) => false),']] },
  { name: 'Cash in says nothing of the party on a member\'s screen', case: 'tutorial-town-chain',
    edits: [['src/data/hunt-tutorial.js', "  leave_cellar: (f) => ({ text: f.inParty === true ?", "  leave_cellar: (f) => ({ text: f.inParty === 'never' ?"]] },
  { name: 'the coach names gear no player can get (the copy audit\'s five)', case: 'coach-gear-by-level',
    edits: [['src/data/skill-unlocks.js', "|| it.reqSkill === LEVEL_REQ) && reach.has(id)) add(", '|| it.reqSkill === LEVEL_REQ)) add(']] },
  { name: 'the coach names gear the role does not wear (plate for a Mage)', case: 'coach-gear-by-level',
    edits: [['src/data/hunt-tutorial.js', 'role ? (id) => wornByRole(id, role) : null', 'null']] },
  { name: 'weapons stay on their style skill (the Iron Sword never reaches the Level line)', case: 'coach-gear-by-level',
    edits: [['src/data/gear-tiers.js', "whatever the style (LEVEL_REQ, Tyler 2026-10-24). */\n        reqSkill: LEVEL_REQ,", "whatever the style (LEVEL_REQ, Tyler 2026-10-24). */\n        reqSkill: 'melee',"]] },
  { name: 'the coach fold is not kept (off the residue allowlist: open again after a reload)', case: 'coach-folds',
    edits: [['src/session/residue.js', '  coach: sanitizeCoach,', '']] },
  { name: 'a new card never marks the folded coach', case: 'coach-folds',
    edits: [['src/shell/launcher-coach.js', 'fresh: min && !!card && r.seen !== card.id', 'fresh: false']] },
  { name: 'the hunt bar redraws the coach on a new card only (a fold in a hunt does nothing)', case: 'coach-folds',
    edits: [['src/shell/launcher-coach.js', '/data-coach="([a-z0-9_:]+)"/', '/data-tutorial="([a-z0-9_]+)"/'],
      ['src/shell/launcher-coach.js', "have.getAttribute('data-coach') !== key", "have.getAttribute('data-tutorial') !== key"],
      ['src/shell/launcher-coach.js', "have.getAttribute('data-coach') === key", "have.getAttribute('data-tutorial') === key"]] },
  { name: 'Cash in folds to its bare title in a hunt', case: 'coach-rests-in-a-hunt',
    edits: [['src/shell/coach-rest.js', '  if (card.holdOpen) return false;\n', '']] },
  { name: 'the coach never rests in a hunt', case: 'coach-rests-in-a-hunt',
    edits: [['src/shell/launcher-coach.js', "return card ? coachHtml(cs, card, false, !!hunting && restsNow(ctx, card), keylessOn(ctx)) : '';", "return card ? coachHtml(cs, card) : '';"]] },
  { name: 'the first hunt\'s lessons wall Cash in again', case: 'first-hour-never-walls',
    edits: [['src/data/hunt-tutorial.js', "lesson_time: (p, f) => f.charLevel < HUNT_INDEX[p.hunt].band[0] || reached(f, p.hunt),", 'lesson_time: () => true,']] },
  { name: 'a bow with nothing loaded says nothing', case: 'first-hour-never-walls',
    edits: [['src/data/hunt-tutorial.js', "no_shot: (p, f) => (f.ammo === undefined || !Array.isArray(f.slots) || !f.carried ? null : !canShoot(f)),", 'no_shot: () => false,']] },
  { name: 'the coach rings the Runes tab for ever', case: 'first-hour-never-walls',
    edits: [['src/data/hunt-tutorial.js', "hooks: ['[data-hs-win=\"configure-action\"] [data-store=\"{store}\"]', '[data-hs-win=\"configure-action\"] [data-x=\"pick\"][data-id=\"{spell}\"]',\n        '[data-hs-win=\"configure-action\"] [data-x=\"tab\"][data-tab=\"spells\"]'] }),", "hooks: ['[data-hs-win=\"configure-action\"] [data-x=\"tab\"][data-tab=\"spells\"]', '[data-hs-win=\"configure-action\"] [data-x=\"pick\"][data-id=\"{spell}\"]',\n        '[data-hs-win=\"configure-action\"] [data-store=\"{store}\"]'] }),"]] },
  { name: 'the card never advances past the first unmet step', case: 'tutorial-walk-through',
    edits: [['src/data/hunt-tutorial.js', '    if (judge(r.done, facts, { openedIn, id: r.id }) !== false) continue;\n', '']] },
  { name: 'the first kill does not finish its card', case: 'tutorial-walk-through',
    edits: [['src/data/hunt-tutorial.js', '  kills: (p, f) => f.levelXp > 0,', '  kills: () => false,']] },
  { name: 'a sewer spawn moved into the wall', case: 'sewer-on-the-map',
    edits: [['src/data/hunt-grounds.js', "['drain_rat', 7, 4], ['drain_rat', 8, 3]", "['drain_rat', 7, 1], ['drain_rat', 8, 3]"]] },
  { name: 'a sewer monster with no walk art', case: 'formation-rows',
    edits: [['src/data/monster-art.js', "kobold_tosher: 'kobold', ", "kobold_tosher: 'kobold_unported', "]] },
  { name: 'the Rat King loses his boss flag', case: 'formation-rows',
    edits: [['src/data/monsters.js', "family: 'Vermin', formation: true, boss: true,", "family: 'Vermin', formation: true,"]] },
  { name: 'the cellar pocket holds a monster a fresh hero cannot kill', case: 'cellar-solo-first-kill',
    edits: [['src/data/hunt-grounds.js', "pocket([15, 5, 21, 10], ['rat', 18, 7], ['rat', 19, 6]),", "pocket([15, 5, 21, 10], ['rat_king', 18, 7]),"]] },
  { name: 'the King\'s hall is kept for a party again', case: 'one-king',
    edits: [['src/data/hunt-grounds.js', "      pocket([51, 17, 57, 29], ['rat_king', 55, 23], ['drain_rat', 54, 21], ['drain_rat', 54, 25]),", "      { ...pocket([51, 17, 57, 29], ['rat_king', 55, 23], ['drain_rat', 54, 21], ['drain_rat', 54, 25]), forParty: 2 },"],
      ['src/data/hunt-grounds.js', "    if (p && p.forParty !== undefined) bad('pocket ' + i + ' forParty is retired: one kind of hunt (Tyler 2026-12-12)');", '']] },
  /* THE FIRST HOUR (lane/b-first-hour, 2026-10-28) */
  /* THE PANEL, ROUND 2 (2026-11-01): the coach's load before hunt 2, a return's stale cards, What next's goals */
  { name: 'Decide once is back before the second hunt', case: 'tutorial-town-chain',
    edits: [['src/data/hunt-tutorial.js', "{ knowledge: true, gotIt: true, when: [IN_TOWN, FIRST_BEHIND], inWindow:", "{ knowledge: true, gotIt: true, when: [IN_TOWN], inWindow:"]] },
  /* TOWN WORK IN THE FIRST HOUR (lane/work-discovery) */
  { name: 'Send one to cook never speaks', case: 'work-first-hour',
    edits: [['src/data/hunt-tutorial.js', 'paced: true, when: SEWER_AT(1200),', 'paced: true, when: SEWER_AT(1200 * 600),']] },
  { name: 'Cook food for the party speaks with nobody hunting', case: 'work-first-hour',
    edits: [['src/data/hunt-tutorial.js', "      { kind: 'own_hero_hunting' }], ring: { job: 'meal_b0' },", "      ], ring: { job: 'meal_b0' },"]] },
  { name: 'Back to your party speaks with no party hunting', case: 'work-first-hour',
    edits: [['src/data/hunt-tutorial.js', "{ kind: 'in_party' }, { kind: 'own_hero_hunting', hunt: SEWER },", "{ kind: 'in_party' },"]] },
  { name: 'Back to your party names The Sewer wherever the party hunts', case: 'work-first-hour',
    edits: [['src/data/hunt-tutorial.js', "{ kind: 'own_hero_hunting', hunt: SEWER },", "{ kind: 'own_hero_hunting' },"]] },
  { name: 'Cook your catch asks with hours of hunting left', case: 'coach-and-work-truth',
    edits: [['src/data/hunt-tutorial.js', "FIRST_BEHIND, { kind: 'stamina_low' }], ring: { job: 'meal_b0' },", "FIRST_BEHIND], ring: { job: 'meal_b0' },"]] },
  { name: 'Cook your catch is back before the second hunt', case: 'tutorial-town-chain',
    edits: [['src/data/hunt-tutorial.js', "{ gotIt: true, when: [IN_TOWN, FIRST_BEHIND, { kind: 'stamina_low' }], ring: { job: 'meal_b0' },", "{ gotIt: true, when: [IN_TOWN], ring: { job: 'meal_b0' },"]] },
  { name: 'Decide once asks for every stack again', case: 'tutorial-town-chain',
    edits: [['src/data/hunt-tutorial.js', "inWindow: 'Open the Hunt Loot tab and set one item to Sell.'", "inWindow: 'Open the Hunt Loot tab and set each item to Sell.'"]] },
  { name: 'Eat on time lowers the own food and leaves the store food eating first', case: 'tutorial-bar-chain',
    edits: [['src/data/hunt-tutorial.js', "    if (j >= 0) return { text: t('coach.food_when_both',", "    if (false) return { text: t('coach.food_when_both',"]] },
  { name: 'Eat on time is back after three meals', case: 'first-hour-never-walls',
    edits: [['src/data/hunt-tutorial.js', 'const FOOD_LESSON_EATS = 6;', 'const FOOD_LESSON_EATS = 3;']] },
  { name: 'Eat on time asks for a press on an empty food slot (QA pass 15)', case: 'first-hour-never-walls',
    edits: [['src/data/hunt-tutorial.js', ' && hpBelow(s) !== null && s.usable !== false);', ' && hpBelow(s) !== null);']] },
  { name: 'Eat on time reads a count again, not a rate (8 meals in 2h)', case: 'first-hour-never-walls',
    edits: [['src/data/hunt-tutorial.js', 'const FOOD_LESSON_PER_HOUR = 12;', 'const FOOD_LESSON_PER_HOUR = 0;']] },
  { name: 'a beating is a count again, not a rate (35 meals in 8.5 h)', case: 'tutorial-reactive',
    edits: [['src/data/hunt-tutorial.js', 'sum(r) >= p.n && sum(r) * 3600000 >= p.perHour * (f.huntMs || 0)', 'sum(r) >= p.n']] },
  { name: 'the "just now" cards speak over a return', case: 'tutorial-reactive',
    edits: [['src/data/hunt-tutorial.js', "fresh_hunt: (p, f) => !f.back || f.back !== f.sessionId,", "fresh_hunt: () => true,"]] },
  { name: 'the envelope never says which hunt the player came back to', case: 'tutorial-reactive',
    edits: [['src/session/tutorial-sections.js', "huntId: open ? open.huntId : null, sessionId: open ? open.sessionId : null,", "huntId: open ? open.huntId : null,"]] },
  { name: 'What next forgets the third hero', case: 'tutorial-reactive',
    edits: [['src/data/hunt-tutorial.js', 'if (offer && offer.purse >= offer.slot) {', 'if (false) {']] },
  { name: 'What next is a paragraph again (panel 2026-11-03)', case: 'what-next-one-goal',
    edits: [['src/data/hunt-tutorial.js', "text: lines[0], also: lines.slice(1) }", "text: lines.join(' '), also: [] }"]] },
  { name: 'the deed speaks over the hero the purse is saving for (played 11-04)', case: 'what-next-one-goal',
    edits: [['src/data/hunt-tutorial.js', "if (purse === null || (offer && purse >= offer.slot * SAVING_FROM)) return null;", "if (purse === null) return null;"]] },
  { name: 'the better gear names a ground already hunted', case: 'what-next-one-goal',
    edits: [['src/data/hunt-tutorial.js', 'const better = step && !visited(step.hunt);', 'const better = !!step;']] },
  { name: 'an empty slot is sold another slot', case: 'what-next-one-goal',
    edits: [['src/data/hunt-tutorial.js', 'return purse !== null && slot && nth && !emptySlot(f) ? { purse, slot, nth } : null;', 'return purse !== null && slot && nth ? { purse, slot, nth } : null;']] },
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
  { name: 'What next offers a slot the server is not selling', case: 'tutorial-reactive',
    edits: [['src/data/hunt-tutorial.js', "const slot = Number.isSafeInteger(f.slotCost) && f.slotCost > 0 ? f.slotCost : null;", "const slot = 15000;"]] },
  { name: 'More than one hero walls a hero who wants one', case: 'tutorial-reactive',
    edits: [['src/data/hunt-tutorial.js', "'characters', orGotIt({ kind: 'heroes', atLeast: 2 }),", "'characters', { kind: 'heroes', atLeast: 2 },"]] },
  { name: 'the Leaderboards card is gone', case: 'tutorial-reactive',
    edits: [['src/data/hunt-tutorial.js', "'honor', READ, { reactive: true, knowledge: true, gotIt: true, when: [IN_TOWN, { kind: 'level_at', at: ROLL_LEVEL, below: WANT_BELOW }] }", "'honor', READ, { reactive: true, knowledge: true, gotIt: true, when: [IN_TOWN, { kind: 'level_at', at: 9999 }] }"]] },
  { name: 'the Weighhouse line names a Level its gate does not', case: 'tutorial-reactive',
    edits: [['src/data/hunt-tutorial.js', 'export const WEIGHHOUSE_LEVEL = 5;', 'export const WEIGHHOUSE_LEVEL = 12;']] },
  { name: 'a crafter at bench 30 is never told the Weighhouse is open (11-05)', case: 'tutorial-reactive',
    edits: [['src/data/hunt-tutorial.js', ' || (Number.isInteger(f.benchLevel) && f.benchLevel >= WEIGHHOUSE_BENCH)', '']] },
  { name: 'a gathering skill opens the Weighhouse card', case: 'tutorial-reactive',
    edits: [['src/session/tutorial-sections.js', "Object.hasOwn(TRADES, id) && TRADES[id].stage === 'make'", 'Object.hasOwn(TRADES, id)']] },
  { name: 'the own-juice card asks a hero who hardly drinks (core-loop 10-31)', case: 'tutorial-reactive',
    edits: [['src/data/hunt-tutorial.js', "{ kind: 'bought_drinks', n: JUICE_BOUGHT }] }] }),", "{ kind: 'carries', item: 'turnip_juice' }] }] }),"]] },
  /* ("What next hides a made piece's bench level" and "a weapon recipe back on the bench" retired with the bench cut, 2026-11-28: no bench
     row is left to plant, and the gear line has no "made in" words to hide. The three Hearth card mutants, its fuel count, its ringed
     stack and its Inner Flame end, retired with the card and the skill, lane/cloud-retire-flame-skill 2026-12-05) */
  { name: 'the day-one goals wait for Level 8 again (about two hours in)', case: 'tutorial-reactive',
    edits: [['src/data/hunt-tutorial.js', 'const DAY_ONE_LEVEL = 7;', 'const DAY_ONE_LEVEL = 8;']] },
  { name: 'the Defense card never sees a hero with nothing worn that counts', case: 'tutorial-reactive',
    edits: [['src/data/hunt-tutorial.js', 'unarmoured: (p, f) => known(f.armoured, (a) => a === false),', 'unarmoured: (p, f) => known(f.armoured, (a) => a === null),']] },
  { name: 'the envelope says every hero wears armor (the worn set unread)', case: 'tutorial-reactive',
    edits: [['src/session/tutorial-sections.js', 'armoured: eq ? wearsArmour(eq, ITEMS) : undefined,', 'armoured: eq ? true : undefined,']] },
  { name: 'the ring stays on the bench when the words have moved to the bag', case: 'tutorial-reactive',
    edits: [['src/data/hunt-tutorial.js', "...(said.anchor ? { anchor: said.anchor } : {}), ", '']] },
  { name: 'the tutorial sends a fresh character to the sewer first', case: 'tutorial-walk-through',
    edits: [['src/data/hunt-tutorial.js', "'hunt_picker', { kind: 'enter', hunt: CELLAR },", "'hunt_picker', { kind: 'enter', hunt: 'millrace_sewer' },"]] },
  { name: 'the party-only Rat King card is back in the solo chain', case: 'tutorial-walk-through',
    edits: [['src/data/hunt-tutorial.js', "'hunt_picker', { kind: 'enter', hunt: 'millrace_sewer' }, { party: true, when: [IN_TOWN], inWindow: t('coach.go_below_in') }),",
      "'hunt_picker', { kind: 'enter', hunt: 'millrace_sewer' }, { party: true }),\n  step('the_king', 'The Rat King', 'The last room is his.', 'world', { kind: 'pull', ground: 'millrace_sewer', pocket: 5 }),"]] },
  { name: 'a hero in the sewer is sent back to the Thicket card (enter judged on the current hunt only)', case: 'tutorial-walk-through',
    edits: [['src/data/hunt-tutorial.js', ' || past(h, hunt)', '']] },
  { name: 'out of a hunt, the pointer forgets it was there (#58: the Thicket card came back)', case: 'tutorial-never-backward',
    /* where the server has seen this hero hunt is hunt-sections.js groundsSeenOf since the Chronicle reads it too */
    edits: [['src/session/hunt-sections.js', '  if (h && h.huntId) seen.add(h.huntId);\n', '']] },
  { name: 'back in the Cellar after the Thicket, the "Cash in" card returns (#58)', case: 'tutorial-never-backward',
    edits: [['src/data/hunt-tutorial.js', ' || (!!c.openedIn && reached(f, c.openedIn, true))', '']] },
  { name: 'out of the Sewer with the wolves held, the Thicket card returns (#58, Andy)', case: 'tutorial-never-backward',
    edits: [['src/data/hunt-tutorial.js', "{ kind: 'any', of: [{ kind: 'ladder_done' }, { kind: 'been', hunt: WOLVES.hunt, past: true }] }", "{ kind: 'ladder_done' }"]] },
  { name: 'the pointer ignores the personal-best grounds (#58)', case: 'tutorial-never-backward',
    edits: [['src/session/hunt-sections.js', 'new Set(Object.keys((huntBestsOf(cs) || {}).grounds || {}))', 'new Set()']] },
  { name: 'the Thicket\'s cards open with the Sewer, three Levels early', case: 'tutorial-walk-through',
    edits: [['src/data/hunt-tutorial.js', "{ kind: 'unlock', hunt: THICKET }", "{ kind: 'unlock', hunt: 'millrace_sewer' }"]] },
  { name: 'the sewer opens to a fresh character', case: 'tutorial-walk-through',
    edits: [['src/data/hunts.js', 'band: [5, 9],', 'band: [1, 9],']] },
  { name: 'the party card walls a solo hero again', case: 'tutorial-walk-through',
    edits: [['src/data/hunt-tutorial.js', "if (!(f.inParty === true && f.charLevel >= HUNT_INDEX[r.done.hunt].band[0]) || (typeof f.advised === 'string' && aheadOf(f.advised, r.done.hunt))) return false;", 'if (!true) return false;']] },
  /* lane/d-party-pace (Tyler 2026-11-18 "Yes, open at 5"): a party at 5 is sent below before the wolves, never through the Thicket first */
  { name: 'the party card waits for the Thicket again: a fresh four at 5 is sent to the wolves', case: 'tutorial-walk-through',
    edits: [['src/data/hunt-tutorial.js', "'hunt_picker', { kind: 'enter', hunt: 'millrace_sewer' }, { party: true, when: [IN_TOWN], inWindow: t('coach.go_below_in') }),", "'hunt_picker', { kind: 'enter', hunt: 'millrace_sewer' }, { party: true, when: [{ kind: 'been', hunt: THICKET }] }),"]] },
  { name: 'the party card meets a party below the Sewer floor', case: 'tutorial-walk-through',
    edits: [['src/data/hunt-tutorial.js', "if (!(f.inParty === true && f.charLevel >= HUNT_INDEX[r.done.hunt].band[0]) || (typeof f.advised === 'string' && aheadOf(f.advised, r.done.hunt))) return false;", "if (!(f.inParty === true) || (typeof f.advised === 'string' && aheadOf(f.advised, r.done.hunt))) return false;"]] },
  { name: 'cooking is not asked for (the town half is untaught)', case: 'tutorial-walk-through',
    edits: [['src/data/hunt-tutorial.js', '  trade_xp: (p, f) => known(tradeXpIn(f, p.trade), (xp) => xp > 0),', '  trade_xp: () => true,']] },
  { name: 'a town section the server never sent walls the coach', case: 'tutorial-walk-through',
    edits: [['src/data/hunt-tutorial.js', '    if (!tl) return true;\n    if (!tl.tasks || !tl.paidTasks) return tl.paid', '    if (!tl) return false;\n    if (!tl.tasks || !tl.paidTasks) return tl.paid']] },
  { name: 'a harvest brings "Plant your land" back (the land alone judges it)', case: 'tutorial-plant-every-plot',
    edits: [['src/data/hunt-tutorial.js', "    return (xp === null && f.landPlanted == null) || xp > 0 || f.landPlanted === true;", '    return (xp === null && f.landPlanted == null) || f.landPlanted === true;']] },
  { name: 'one plant finishes "Plant your land" again (any Farming XP)', case: 'tutorial-plant-every-plot',
    edits: [['src/data/hunt-tutorial.js', "      return f.land.empty === 0 || (xp !== null && xp >= crop.xp) ||", "      return f.land.empty === 0 || (xp !== null && xp > 0) ||"]] },
  { name: 'a harvested field walls the chain (no sticky XP)', case: 'tutorial-plant-every-plot',
    edits: [['src/data/hunt-tutorial.js', "      return f.land.empty === 0 || (xp !== null && xp >= crop.xp) ||", "      return f.land.empty === 0 ||"]] },
  { name: 'the facts count an extra plot as open land', case: 'tutorial-plant-every-plot',
    edits: [['src/session/tutorial-sections.js', ".filter((p) => !p.extra && p.i < field.cap).length", ".length"]] },
  { name: 'Tamsin\'s card comes back the day after she paid', case: 'tutorial-never-backward',
    edits: [['src/data/hunt-tutorial.js', ' || (tl.weight === true && reached(f, tallyTask(p.task).hunt))', '']] },
  { name: 'a party never meets the Sewer card', case: 'tutorial-never-backward',
    edits: [['src/session/tutorial-sections.js', 'inParty: !!party && party.seats.length >= 2,', 'inParty: false,']] },
  { name: 'the town lessons are asked of a hero past the Thicket', case: 'tutorial-launcher-card',
    edits: [['src/data/hunt-tutorial.js', '    if (past && (!r.reactive || r.dayOne)) continue;\n', '']] },
  { name: 'a solo hero hears no way to make a party', case: 'tutorial-launcher-card',
    edits: [['src/data/hunt-tutorial.js', "  const solo = facts.inParty !== true;\n", '  const solo = false;\n']] },
  { name: 'a card the server finishes is replaced before it can be read', case: 'coach-hold',
    edits: [['src/shell/launcher-coach.js', '  if (auto(had.card) && !gone(had.card) && now - had.since < readMs(had.card)) return spent(had.card);\n', '']] },
  { name: 'Got it on a held card keeps the card the chain is on quiet (12-targets 24.7)', case: 'coach-hold',
    edits: [['src/shell/launcher-coach.js', '    if (!firstHourOf(cs) && (!live || live.id === card.id)) markCoachQuiet(cs, ctx.account);', '    markCoachQuiet(cs, ctx.account);']] },
  { name: 'Got it on a held card does nothing for its reading time', case: 'coach-hold',
    edits: [['src/shell/launcher-coach.js', '  if (auto(had.card) && !gone(had.card) && now - had.since < readMs(had.card)) return spent(had.card);\n', '  if (auto(had.card) && now - had.since < readMs(had.card)) return spent(had.card);\n']] },
  { name: 'a card the server passed while another was read is never shown', case: 'coach-hold',
    edits: [['src/shell/launcher-coach.js', 'const passed = had.card.lesson ? null : HUNT_TUTORIAL.slice(from + 1, to).find((r) => auto(r) && !gone(r));', 'const passed = null;']] },
  { name: 'a card the player finished is held over (Save looks ignored)', case: 'coach-hold',
    edits: [['src/shell/launcher-coach.js', 'const auto = (r) => !!r && !!r.done && AUTO_KINDS.includes(r.done.kind);', 'const auto = (r) => !!r;']] },
  { name: 'no ring on the icon a card starts at', case: 'coach-ring',
    edits: [['src/data/hunt-tutorial.js', 'return a && a.icon && !open(a.window) ? a.window : null;', 'return null;']] },
  { name: 'the bar ring stays on the slot while its Configure action is open', case: 'coach-ring',
    edits: [['src/shell/launcher-coach.js', "if (!(open('configure-action') && at.configuring === card.barSlot)) return", 'if (true) return']] },
  { name: 'the icon row draws no ring of its own (a repaint drops it)', case: 'coach-ring',
    edits: [['src/shell/launcher.js', "data-key=\"' + esc(key) + '\"' + (ringed ? ' data-coach-ring=\"\"' : '')", "data-key=\"' + esc(key) + '\"'"]] },
  /* lane/b-tutorial-cards (the 2026-10-25 curriculum) */
  { name: 'REGRESSION "Tell your hero when" never showed: any stored food slot with a condition finishes the food lesson (a Save restates the kit\'s 60%)', case: 'tutorial-bar-chain',
    edits: [['src/data/hunt-tutorial.js', ' && hpBelow(s) !== null && hpBelow(s) !== START_FOOD_PCT) : null),', ' && hpBelow(s) !== null) : null),']] },
  { name: 'Why it waits passes every bar by (a caster loses the lesson)', case: 'why-it-waits',
    edits: [['src/data/hunt-tutorial.js', "  slot_waits: (p, f) => (Array.isArray(f.slots) ? waitingSlot(f) >= 0 : null),", "  slot_waits: () => false,"]] },
  { name: 'Why it waits comes up on a bar where nothing waits', case: 'why-it-waits',
    edits: [['src/data/hunt-tutorial.js', "  slot_waits: (p, f) => (Array.isArray(f.slots) ? waitingSlot(f) >= 0 : null),", "  slot_waits: () => true,"],
      ['src/data/hunt-tutorial.js', "    const i = waitingSlot(f);\n    return i < 0 ? null", "    const i = Math.max(waitingSlot(f), 0);\n    return i < 0 ? null"]] },
  { name: 'Why it waits tells a new Ranger its locked Raking Shot waits for a count (v0.2.129)', case: 'why-it-waits',
    edits: [['src/data/hunt-tutorial.js', ' && !underUnlock(f, ABILITIES[s.id])', '']] },
  { name: 'Why it waits never names an unlocked area move', case: 'why-it-waits',
    edits: [['src/data/hunt-tutorial.js', "const underUnlock = (f, row) => !!row.unlock && ", "const underUnlock = (f, row) => true || "]] },
  { name: 'Why it waits names a struck slot as waiting', case: 'why-it-waits',
    edits: [['src/data/hunt-tutorial.js', "f.slots.findIndex((s) => on(s) && s.type === 'ability' && s.usable !== false && !!ABILITIES[s.id]\n", "f.slots.findIndex((s) => on(s) && s.type === 'ability' && !!ABILITIES[s.id]\n"]] },
  { name: 'Why it waits rings slot 1 whatever waits', case: 'why-it-waits',
    edits: [['src/data/hunt-tutorial.js', "t('coach.why_waits', { slot: spot(f, i) }), barSlot: i }", "t('coach.why_waits', { slot: spot(f, i) }), barSlot: 0 }"]] },
  { name: 'Why it waits names the slot after the one that waits', case: 'why-it-waits',
    edits: [['src/data/hunt-tutorial.js', "t('coach.why_waits', { slot: spot(f, i) })", "t('coach.why_waits', { slot: spot(f, i + 1) })"]] },
  { name: 'Why it waits is asked of a second hero', case: 'why-it-waits',
    edits: [['src/data/hunt-tutorial.js', "'action_bar', READ, { knowledge: true, gotIt: true, when: [LESSON, { kind: 'slot_waits' }, { kind: 'untaught', card: 'cellar_end' }] }),", "'action_bar', READ, { gotIt: true, when: [LESSON, { kind: 'slot_waits' }, { kind: 'untaught', card: 'cellar_end' }] }),"]] },
  { name: 'the offer names the hero\'s own rune, not the store\'s', case: 'starter-bars',
    edits: [['src/data/hunt-tutorial.js', "spell: a.n, rune: name(st.id) })", "spell: a.n, rune: name(a.rune) })"]] },
  { name: 'the offer names a tab Configure action does not have', case: 'starter-bars',
    edits: [['src/data/hunt-tutorial.js', "f.grouped.tab() : BAR_TEXT.tab_spells, spell: a.n", "f.grouped.tab() : 'Runes', spell: a.n"]] },
  { name: 'a default bar shows a struck slot again (the Mage\'s Frost Lance names no store rune)', case: 'starter-bars',
    edits: [['src/data/rule-subjects.js', "const storeOf = (id) => { const r = ABILITIES[id]; const b = r && r.rune ?", "const storeOf = (id) => { const r = ABILITIES[id]; const b = r && r.rune && id !== 'frost_lance' ?"]] },
  { name: 'the rune card ignores the server\'s struck state (names a spell the store already feeds)', case: 'tutorial-bar-chain',
    edits: [['src/data/hunt-tutorial.js', "s.type === 'ability' && s.usable === false && !!ABILITIES[s.id]", "s.type === 'ability' && !!ABILITIES[s.id]"]] },
  { name: 'STARTER BARS: the sword-and-shield hero is never offered a rune spell (no rune lesson in its first hour)', case: 'starter-bars',
    edits: [['src/data/hunt-tutorial.js', "    if (!a || !st || !name(st.id) || !fam || free < 0 || !Number.isInteger(st.price)) return null;", '    return null;']] },
  { name: 'STARTER BARS: "Spells need runes" explains only the first struck slot (the Mage\'s second stays dead)', case: 'starter-bars',
    edits: [['src/data/hunt-tutorial.js', "  rune_ready: (p, f) => (Array.isArray(f.slots) ? struckSpell(f) < 0 : null),", "  rune_ready: (p, f) => (Array.isArray(f.slots) ? f.slots.some((s) => s && s.usable === true && s.store) || struckSpell(f) < 0 : null),"]] },
  { name: 'the order card never sees a store slot that eats at a higher HP', case: 'tutorial-bar-chain',
    edits: [['src/data/hunt-tutorial.js', 'if (hpBelow(S) > hpBelow(O) || (s < o && hpBelow(S) >= hpBelow(O))) return', 'if (s < o && hpBelow(S) >= hpBelow(O)) return']] },
  { name: 'the order card asks while the own food is gone (the fallback working)', case: 'tutorial-bar-chain',
    edits: [['src/data/hunt-tutorial.js', "hpBelow(O) === null || O.count === 0) continue;", 'hpBelow(O) === null) continue;']] },
  { name: 'the coach\'s waste is not Configure action\'s sum', case: 'tutorial-bar-chain',
    edits: [['src/data/hunt-tutorial.js', 'export const wasteAt = (amount, pct, max) => amount - Math.round((max * (100 - pct)) / 100);', 'export const wasteAt = (amount, pct, max) => amount - Math.round((max * pct) / 100);']] },
  { name: 'the eat card sends a low hero under the designer\'s 50% to waste nothing', case: 'tutorial-bar-chain',
    edits: [['src/data/hunt-tutorial.js', 'const PCT_STEP = 5, EAT_FLOOR_PCT = 50;', 'const PCT_STEP = 5, EAT_FLOOR_PCT = 0;']] },
  { name: 'every slot the coach names is "slot 1"', case: 'tutorial-bar-chain',
    edits: [['src/data/hunt-tutorial.js', '  const n = ix.map((i) => i + 1);', '  const n = ix.map(() => 1);']] },
  { name: 'a card that cannot be stated truly is shown anyway', case: 'tutorial-bar-chain',
    edits: [['src/data/hunt-tutorial.js', '    if (stated(r, facts)) return r;\n', '    return r;\n']] },
  { name: 'the envelope reader drops the server\'s struck state', case: 'tutorial-bar-chain',
    edits: [['src/session/tutorial-sections.js', '  enabled: s.enabled !== false, usable: s.usable !== false,', '  enabled: s.enabled !== false, usable: true,']] },
  { name: 'the shell\'s Got it reads never reach the coach', case: 'tutorial-bar-chain',
    edits: [['src/session/tutorial-sections.js', "    read: read ? new Set(Array.from(read).filter((id) => typeof id === 'string' && ID.test(id))) : null,", '    read: null,']] },
  { name: 'the bar card rings no slot', case: 'coach-ring',
    edits: [['src/data/hunt-tutorial.js', 'const barSlot = Number.isInteger(said.barSlot) ? said.barSlot : item && at(item) >= 0 ? at(item) : null;', 'const barSlot = null;']] },
  { name: 'a read card shows with no Got it recorder (a wall until lane 2): an unrecorded read is "not read"', case: 'tutorial-no-wall',
    edits: [['src/data/hunt-tutorial.js', '  read: (p, f, c) => (f.read instanceof Set ? f.read.has(c.id) : null),', '  read: (p, f, c) => (f.read instanceof Set ? f.read.has(c.id) : false),']] },
  { name: 'a "Got it, or X" card walls the coach until X (an unknown read reads as false in any)', case: 'tutorial-no-wall',
    edits: [['src/data/hunt-tutorial.js', "    return said.includes(null) ? null : false;", '    return false;']] },
  { name: 'the knowledge cards are asked of a second hero', case: 'tutorial-second-hero',
    edits: [['src/data/hunt-tutorial.js', '  if (r.knowledge && secondHero(f)) return false;\n', '']] },
  { name: 'a reactive card is capped by the guide\'s Level (no paid-Blessing card at Level 31)', case: 'tutorial-reactive',
    edits: [['src/data/hunt-tutorial.js', '    if (past && (!r.reactive || r.dayOne)) continue;', '    if (past) continue;']] },
  /* RETIRED (lane/c-hollow-proofs 2026-11-20): "the death card reads no Blessing from the death log" (tutorial-sections.js `saved: null`)
     was "caught" only by a plant missing src/hunt-view. Loaded, no rule can catch it: the death card is a label since the 11-14 ruling
     ("Shop → Services → Bless"), and no card reads `death.saved` any more (hunt-tutorial.js: `died` and `below_free` only). An equivalent
     mutant on a field with no reader; the field itself is DISCOVERIES 2026-11-20 #4. */
  { name: 'the food card never sees the analyzer', case: 'tutorial-reactive',
    edits: [['src/data/hunt-tutorial.js', "  food_low: (p, f) => (!f.carried ? null : known(used(f, 'food', 'own'),", "  food_low: (p, f) => (!f.carried ? null : known(null,"]] },
  { name: 'the food card comes at the first meals (QA pass 14)', case: 'tutorial-reactive',
    edits: [['src/data/hunt-tutorial.js', "{ kind: 'food_low', min: FOOD_LOW_MIN, n: FOOD_LESSON_EATS }", "{ kind: 'eaten_at_least', n: 1 }"]] },
  /* PLAN L08 (retention R3): the day-one town cards wait for the stamina end, and the house card sets the job's count */
  { name: 'the house card speaks before the stamina runs out', case: 'tutorial-reactive',
    edits: [['src/data/hunt-tutorial.js', "{ kind: 'level_at', at: DAY_ONE_LEVEL }, { kind: 'any', of: [{ kind: 'stamina_ended' }, { kind: 'party_cooked' }] }, { kind: 'home_unowned' }", "{ kind: 'level_at', at: DAY_ONE_LEVEL }, { kind: 'home_unowned' }"]] },
  { name: 'the house card sends the hero gathering with no count', case: 'tutorial-reactive',
    edits: [['src/data/hunt-tutorial.js', 'ring: { job: job.id, count: n } };', 'ring: { job: job.id } };']] },
  { name: 'a day-one card jumps the chain (placed before it)', case: 'tutorial-reactive',
    edits: [['src/data/hunt-tutorial.js', "  /* ── F. Day one: each waits for the chain, then starts on its own fact ── */\n", ''],
      ['src/data/hunt-tutorial.js', "  /* ── B. The first hunt, the bar while it fights ────────────────────── */\n",
        "  step('home', 'First House', 'x', 'house', { kind: 'home_owned' }, { reactive: true, dayOne: true, when: [IN_TOWN, { kind: 'level_at', at: DAY_ONE_LEVEL }, { kind: 'home_unowned' }] }),\n"],
      ['src/data/hunt-tutorial.js', "  step('home', 'First House',\n    'Gather logs and ore for the first house.',\n    'house', { kind: 'home_owned' }, { reactive: true, dayOne: true, when: [IN_TOWN, { kind: 'level_at', at: DAY_ONE_LEVEL }, { kind: 'any', of: [{ kind: 'stamina_ended' }, { kind: 'party_cooked' }] }, { kind: 'home_unowned' }] }),\n", '']] },
  { name: 'Tamsin\'s payment card shows while the hero hunts another ground', case: 'tutorial-town-chain',
    edits: [['src/data/hunt-tutorial.js', "{ when: [THICKET_OPEN, { kind: 'not_elsewhere', hunt: WOLVES.hunt }] }),", "{ when: [THICKET_OPEN] }),"]] },
  { name: 'the first-return cards come back after the Thicket', case: 'tutorial-town-chain',
    edits: [['src/data/hunt-tutorial.js', "'shop', { kind: 'any', of: [{ kind: 'loot_sold' }, FIRST_BEHIND] },", "'shop', { kind: 'loot_sold' },"]] },
  { name: 'the shown first-minute cards come after the reactive ones (the shell would replay them)', case: 'tutorial-walk-through',
    edits: [['src/data/hunt-tutorial.js', "export const AUTO_KINDS = Object.freeze(['kills', 'level', 'pull']);", "export const AUTO_KINDS = Object.freeze(['kills', 'level', 'pull', 'unlock']);"]] },
  /* lane 2: the shell's facts, Got it, read on sight, the hooks' order */
  { name: 'the shell passes the coach no facts (the twelve cards stay hidden)', case: 'tutorial-shell-facts',
    edits: [['src/shell/launcher-coach.js', 'card = pointerCardOf(cs, sh), gone =', 'card = pointerCardOf(cs, undefined), gone =']] },
  { name: 'the coach counts the bag, not what Sell all loot sells', case: 'tutorial-shell-facts',
    edits: [['src/shell/launcher-coach.js', 'lootSale(bag, rulesOf(cs), shop, upgradeNeeds(homeOf(cs), chestsOf(cs))).lines.length', 'bag.length']] },
  { name: 'Got it records nothing', case: 'tutorial-shell-facts',
    edits: [['src/shell/launcher-coach.js', "  return !!c && !!card && c.mark('read', [card.id]);", '  return false;']] },
  { name: 'the hero\'s residue keeps the coach\'s reads again', case: 'tutorial-shell-facts',
    edits: [['src/session/residue.js', "  if (typeof v.seen === 'string' && /^[a-z0-9_]{1,256}$/.test(v.seen)) out.seen = v.seen;\n", "  if (typeof v.seen === 'string' && /^[a-z0-9_]{1,256}$/.test(v.seen)) out.seen = v.seen;\n  if (Array.isArray(v.read)) out.read = v.read;\n"]] },
  { name: 'a folded read-on-sight card is never on screen (it sits there forever, v0.2.63)', case: 'tutorial-shell-facts',
    edits: [['src/shell/launcher-coach.js', `'.hs-pointer[data-tutorial="' + card.id + '"]'`, `'.hs-pointer[data-tutorial="' + card.id + '"]:not(.is-min)'`]] },
  { name: 'a Got it card is marked read on sight', case: 'tutorial-shell-facts',
    edits: [['src/shell/launcher-coach.js', 'const readOnSight = (card) => readable(card) && !card.gotIt;', 'const readOnSight = (card) => readable(card);']] },
  { name: 'a read-on-sight card is marked at once', case: 'tutorial-shell-facts',
    edits: [['src/shell/launcher-coach.js', '  if (now - s.since < readMs(card)) return false;\n', '']] },
  { name: 'the slots owned are the heroes, not the slots', case: 'tutorial-shell-facts',
    edits: [['src/shell/launcher-coach.js', 'slotsOwned: rows && !rows.some((r) => r.unknown) ? rows.length : null,', 'slotsOwned: rows ? rows.filter((r) => r.exists).length : null,']] },
  /* QA pass 16 B: a hero planned into the party (its company section's joins) is asked for again */
  { name: 'a hero planned into the party is still outside it', case: 'tutorial-shell-facts',
    edits: [['src/shell/launcher-coach.js', 'joins: ((companyPlanOf(c) || {}).joins || {}).slot ?? null, withFriend', 'joins: null, withFriend']] },
  { name: 'a hero out hunting is never asked into the party', case: 'tutorial-shell-facts',
    edits: [['src/data/hunt-tutorial.js', "h.open === true && typeof h.hunting === 'boolean' && ", 'h.open === true && h.hunting === false && ']] },
  { name: 'one press of − sends the player to Save before the card\'s goal HP', case: 'coach-ring',
    edits: [['src/shell/launcher-coach.js', 'if (at.edited && !(Number.isFinite(card.goal) && Number.isFinite(at.cond0) && at.cond0 > card.goal)) return [save];', 'if (at.edited) return [save];']] },
  { name: 'the hooks ring in the order written (the tab over its own control)', case: 'tutorial-shell-facts',
    edits: [['src/shell/launcher-coach.js', 'default: return (card.hooks || []).slice().reverse();', 'default: return (card.hooks || []).slice();']] },
  { name: 'the Blessing cards still point at the old Services window', case: 'tutorial-shell-facts',
    edits: [['src/data/hunt-tutorial.js', "'shop', true, 'services'),", "'services', true),"]] },
  /* iron play-test P2-7: an open card's one way out is Got it; the cross is the folded tab's alone */
  { name: 'an open card loses the cross beside Got it', case: 'tutorial-shell-facts',
    edits: [['src/shell/launcher-coach.js', `esc(t('coach.minimize')) + '"></button>' + close + '<b>'`, `esc(t('coach.minimize')) + '"></button><b>'`]] },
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
