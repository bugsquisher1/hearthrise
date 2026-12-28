// tests/hunt-core/conditions.mjs — THE CONDITIONAL ACTION ENGINE (src/core/hunt/conditions.js; Tyler
// 2026-10-18) with the party scale, the solo Healer floor and monster density it ships with. Run by run-all.mjs.
//
//   registry          every METRICS row has one evaluator and every evaluator a row; the registry validates
//   validation        the slot / bar / stop-rule refusals the server mirrors (unknown metric, op, value, subject, action, sizes)
//   footprint         odd squares centre on the aim; an even square reaches south-east (4x4 = aim -1 .. +2)
//   enemies-in-aoe    the metric is the REAL footprint of the slot's own action over every reachable aim
//   priority-fallback slot order is priority, the next passing slot is the fallback; the cast names its rule
//   join              and / or
//   ally-subject      a heal slot on "the tank below 80%" heals the tank, never the lower mage; 85% = no heal
//   consume-slot      an explicit eat slot replaces the eat-at default; a kind slot falls back when its item is gone
//   saved-bar-untouched a bar whose moves are all another weapon's keeps its empty slot: the role's moves stand only on an empty ability lane
//   attack-item       an area shot hits its whole footprint for ONE unit; an empty stack falls back to the next slot
//   metrics-misc      target_is_boss, item_qty, effect_missing
//   stop-rule         a stop rule ends the hunt `rule` only after holding forMs; a break resets the hold
//   density           the pick is clamped to the ground for the party size; density 2 doubles the pack, deterministically
//   density-pull      the pick is the pull size: a Thicket settle at 7 spawns 7 a pack solo; in a party the LEADER's pick
//                     is the pull (Tyler 10-20: "a party leader that chooses the hunt settings"): a leader at 7 beside a
//                     member at 0 / 3 spawns 7, in either seat order; the member's pick never counts
//   density-laps      Andy 10-20 ("second lap on 8x and there's only 2 mobs"): a duo, its leader at 8 and the member
//                     never picked, runs 3+ laps of the Thicket on the real settle; EVERY spawn, the first packs and
//                     every respawn, is a pack of 8, never the room as built (a ring of 8 that walls its leader off: pull-cycle.mjs full-box-pull)
//   one-pack          a pack spawns at its row's HP for every party size (Tyler 2026-11-08), whole-kill: it pays its row's whole kill, every-route: a lone hero walks the King's hall
//   party-acceptance  a 4-party (Knight, Ranger, Druid, Sorcerer) on one instance: the Ranger switches 5x5 / 3x3 by
//                     enemies_in_aoe and falls back when the 5x5 runs out, one unit a shot; the Druid heals only the
//                     Knight and only under 80%; the Sorcerer casts at density 3+; cut into windows (the client closed,
//                     the away path) the instance is byte-identical; kills and loot are tallied once
//   solo-healer       a FRESH solo Healer (start kit, Apprentice Staff) on the REAL settle clears mill_cellar with no fall, then the Thicket's
//                     first pocket at Level 5 (its first real ground, Tyler 10-21) and the Sewer's at its floor (a party's first ground)
//   starter-bar-fires       every worn set of the kit, on the real settle: no dead default slot, the first pull fires, a lone monster fires, every slot earns its place
//   starter-bars-both-paths a new caster's bar, watched and with the browser closed: the same result
//   alone-rule-both-paths   the alone rule (Undertow cut into Pestilence's aloneHitPm, 23-spell-audit section 4): a lone Healer and a tank
//                           with a Healer cast Pestilence watched and closed alike, nobody casts Undertow, and alone its hits land harder
//   alone-rule-fires        QA pass 18 P2-8: a lone Healer on the default bar keeps casting Pestilence past the top of the fight
//                           (its 40% mana reserve), watched and closed alike
//   counter-default   every weapon key and role: an unedited bar holds its weapon's one Counter (owner 2026-12-23)
//   area-moves-default every weapon key and role: an unedited bar holds its discipline's area moves (playtest v0.2.127)
//   default-rune-spells the bow's unedited set ends Raking Shot, Flame Volley on the Plain Fire Rune (the balance audit's fix 7); no tank or
//                     sword-alone way casts a rune spell by default (Tyler 2026-11-19)
//   sql-rows          the migration's catalogue rows equal the registry, the action ids and ROLE_RULES
//
//   node tests/hunt-core/conditions.mjs            cases + mutants
//   node tests/hunt-core/conditions.mjs --print    print the migration's generated blocks
import { readFileSync, mkdtempSync, cpSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { loadCore, makeReport, ROOT, hero, mon, world, instOf, subStep, T0, judgeMutants, inMutantBatch } from './fixtures/h1.js';
import { supplySession } from './fixtures/h4.js';
import { loadPlay } from './fixtures/play-ground.mjs';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';
import { caughtBy, missWhy } from '../_mutant-verdict.mjs';
import { newestOwned } from '../../tools/lib/generated-target.mjs';
import { casesDone } from '../_mutant-batch.mjs';

const V = sourceQuery(ROOT);
const MIGRATION = 'supabase/migrations/2026-10-25-action-conditions.sql';
/* The starter bar moved forward (Tyler 2026-10-21: a slot names ONE item; a new hero's bar). */
const STORE_MIGRATION = 'supabase/migrations/2026-11-07-store-by-slot.sql';
/* The limits (+ max_ignored), the action ids (no rune and no whetstone is an attack item) and the role rule sets (their triggers
   written as real conditions) moved forward: lane b-spell-core, Tyler 2026-10-23. */
const SLOT_MIGRATION = 'supabase/migrations/2027-01-13-slot-truth.sql';
/* The action ids moved forward again (lane/bench-cut-server, HANDOFFS 2026-11-28 kit-bands-6-9 item 7): tools/gen-hunt-sessions.mjs
   renders them into its staged catalogue, so a new drink or arrow is a data row; the block read is the generator's newest file. */
const ACTION_IDS_MIGRATION = () => newestOwned(ROOT, 'gen-hunt-sessions.mjs').file;
/* The metrics (Pestilence's mark, the heal aimed at yourself; 2027-01-13-spell-content.sql, lane b-spell-content, Tyler
   2026-10-23), then the area spells' five conditions and Chill (2027-04-15-area-conditions.sql, lane/b-area-engine, Tyler 2026-11-08),
   then the Roads' four bar tests (lane/bar-metrics, 2026-11-22), then wave 3's "my target is winding up" and its moves (lane/moves-wave-3,
   2026-11-23), then Undertow cut from the last moves (lane/undertow-road, 2026-12-05), then each weapon's own moves among them (1933, 2026-12-23), then
   the late abilities (2624, the same day), then the attacks with a Counter: the last full replace of the rows. */
const METRICS_MIGRATION = 'supabase/migrations/3501-free-ultimates-conditions.sql';
/* The settings view's starter bar at the chain's end: restated by lane/c-rune-ladder (2027-03-08-rune-ladder-slots.sql), its literal spliced to
   drink the account's own Turnip Juice before the store's (1125-drink-own-first.sql, QA pass 14, lane/qa14-server), then the view restated whole
   by 1180-starter-bar-usable.sql (lane/release-batch-1206, past 1179's splice), then the bar moved whole into the one rule the view and the
   preset read both call, hr_hunt_place_bar (1181-prep-bar-one-rule.sql, lane/prep-bar-tally), and that rule
   restated to read an old move as the worn weapon's own (1933, 2026-12-23): the file's LAST ⟦starter-bar⟧ block is the one that lands. */
const VIEW_MIGRATION = 'supabase/migrations/1933-weapon-abilities-bar.sql';
/* The role rule sets once more (every default rune spell names its store rune, Flame Volley and Rend off the default bars: lane/c-caster-starter-bars, designer 2026-11-05),
   and again (Undertow on the Healer's set: lane/b-one-difficulty, Tyler 2026-11-09), (the area moves, 2027-04-18), and Flame Volley back on the bow's set
   (the balance audit's fix 7, lane/d-audit-fixes-sim 2026-11-19), and the spell rule's melee set (Cleave merged into Sweeping Blow, Rend the axes'
   strike: lane/c-spell-rule 2026-11-21), and the tank's Challenge on "my HP is at least 60%" (lane/moves-pass-1, 23-spell-audit section 3), and Undertow off the Healer's set (cut, lane/undertow-road 2026-12-05),
   and the Healer's Pestilence on a 40% mana gate (the alone rule fires, lane/talents-ux 2026-12-05, QA pass 18 P2-8), and the Mage's two
   70% mana gates out (the decision audit, 2026-12-22), and each weapon type's own moves (2026-12-23). */
const BAR_MIGRATION = 'supabase/migrations/2860-axes-starting-bar.sql';   // Gash on the axes' (2026-12-25)
const TANK_BAR_MIGRATION = 'supabase/migrations/3082-tank-starting-bar.sql';   // the tank's own rows, over them (Shield Throw, 2026-12-25)
const RUNE_BAR_MIGRATION = 'supabase/migrations/3432-rune-moves-bar.sql';   // Full Circle's and Impale's rows on the Shop's Rupture Rune, over the axes' file (2026-12-27)

async function load(root) {
  const M = await loadCore(root);
  const imp = (p) => import(pathToFileURL(join(root, p)).href + V);
  const raw = (p) => import(pathToFileURL(join(root, p)).href);
  M.cond = await imp('src/core/hunt/conditions.js');
  M.CM = { ...await imp('src/data/condition-metrics.js'), ...await imp('src/data/checks/condition-metrics.js') };
  M.roles = { ...await imp('src/data/hunt-roles.js'), ...await imp('src/data/checks/hunt-roles.js') };
  M.AD = { ...await imp('src/data/abilities.js'), ...await imp('src/data/checks/abilities.js') };
  M.CD = { ...await imp('src/data/consumables.js'), ...await imp('src/data/checks/consumables.js') };
  M.SUP = await imp('src/data/supplies.js');
  M.kit = await imp('src/data/start-kit.js');
  M.acc = await raw('supabase/functions/hr-accrue/accrual.js');
  M.hg = await raw('src/core/hunt-ground.js');
  M.heroSetup = (await raw('src/core/hunt-spawn.js')).heroSetup;
  /* The WEAPON_ROLES key an item plays (a magic weapon by its discipline), as the settle reads it (hunt-settle.js). */
  M.roleWeaponOf = (await raw('src/data/hunt-roles.js')).roleWeaponOf;
  M.drops = await imp('src/core/drops.js');
  M.XP = await imp('src/core/xp.js');
  M.hf = await imp('src/core/hearthfind.js');
  M.basics = await imp('src/data/supply-basics.js');
  M.play = await loadPlay(root);
  return M;
}

/* ── FIXTURES ─────────────────────────────────────────────────────────── */

/* A slot; `rid` stamps its stable rule id the way the server does on save (absent = the engine's content hash). */
const slot = (type, id, conditions, join, rid) => Object.assign(rid ? { id: rid } : {}, { action: { type, id }, conditions: conditions || [], join: join || 'and' });
const c = (metric, op, value, subject) => Object.assign({ metric, op, value }, subject ? { subject } : {});
const ab = (id, conds, join, rid) => slot('ability', id, conds, join, rid);
/* A bar as the engine runs it (heroSlots of the module under test: the lanes' defaults included). */
let CUR = null;
const rows = (list) => CUR.cond.heroSlots(list, null);

/* An open 24 x 12 room walled round; seats on the west, one big pocket in the east. */
function openGrid(M) {
  const W = 24; const H = 12;
  const open = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1;
  return M.grid.makeGrid(W, H, open, (x, y) => !open(x, y));
}
function openGround(spawns, o) {
  return Object.assign({ id: 'ae_room', hunt: 'mill_cellar', map: 'ae_room', start: [[2, 5], [2, 6], [3, 5], [3, 6]],
    pockets: [{ room: [8, 1, 22, 10], spawns }], route: [0], respawnMs: 3000, pullDist: 1.5, groupFit: 'both', densityMax: [12, 12, 12, 12] }, o || {});
}
/* A 3 x 3 block of `monster` round (16, 5), plus a straggler at (20, 9). */
const BLOCK = (monster) => [[15, 4], [16, 4], [17, 4], [15, 5], [16, 5], [17, 5], [15, 6], [16, 6], [17, 6], [20, 9]]
  .map(([x, y]) => ({ monster, x, y }));

/* One engine-level hero row (abilities / consumables / damage read it). */
const heroRow = (M, o) => Object.assign({ hs: supplySession(M, o && o.session), actionSet: 'hunt', range: 1 }, o || {});
/* A healer's or a mage's own Water and Earth runes: Greater Mend, Circle of Renewal and Arcane Barrier are rune spells
   (Tyler 2026-10-23, the approved spell map), so a fixture that heals or shields carries them. */
const HEAL_RUNES = Object.freeze({ chalked_water_rune: { loaded: 50 }, chalked_earth_rune: { loaded: 50 } });

/* ── THE SPAN MEMBER: a hero of `role` with its own slots, bag and snapshot (the one span reads it) ── */
/* FIXTURE vitals per role (fixture data, not game data: a role sets no vitals, src/core/vitals.js does).
   HP on the core model's scale (monster blows and food x12, CORE_NUMBERS Q3); mana as the old fixture had it. */
const FIX = Object.freeze({ tank: [2400, 60], melee_dps: [2400, 60], ranger: [1800, 100], mage: [1440, 320], healer: [1620, 300] });
function member(M, key, role, o) {
  const x = o || {};
  const R = M.roles.HUNT_ROLES[role];
  const hs = M.AR.newHuntSession({ id: 'ae-' + key, instanceId: 'ae', huntFromMs: T0, nextSwingAtMs: T0,
    bag: x.bag || {}, onEmpty: 'switch', supplySource: 'mine', purse: 0,
    staminaMs: 8 * 3600000, staminaMaxMs: 8 * 3600000 });
  const hp = x.hp ?? FIX[role][0];
  const state = { skills: {}, levelXp: 0, playerHp: hp, playerMaxHp: hp, playerMaxMana: FIX[role][1], regenPm: 1000, stats: {}, gold: 0 };
  const kills = []; const loot = [];
  return {
    key, seat: x.seat || 0, unitId: null, hs, state, family: 'hammer', armoured: false, shield: false,
    bonus: () => 0, weakness: () => ({ dropMult: 1 }),
    snapshot: () => ({ acc: x.acc ?? 900, maxHit: x.maxHit ?? 6, def: x.def ?? 4 }),
    fx: { addXp() {}, addLevelXp() {}, addItem(id, n) { loot.push([id, n]); }, onLoot() {}, onDrop() {}, updateDaily() {},
      updateQuest(t) { if (t === 'kill') kills.push(1); } },
    _loot: loot,
    hero: { role, element: '', settings: null, slots: rows(x.slots || []), stopRules: M.cond.heroStopRules(x.stopRules || []),
      density: x.density ?? 0, actionSet: 'hunt', range: R.range, ammo: x.ammo || null },
  };
}

/* The 4-party: Knight (tank), Ranger (5x5 and 3x3 arrows), Druid (heals the Knight under 80%), Sorcerer (AoE at 3+). */
const HAVOC = 'steel_arrows'; const BURST = 'iron_arrows';
function party(M, o) {
  const x = o || {};
  return [
    /* 1200 HP (was 1920, lane/b-ground-formula-fix): on the formula's Drain Rats (atk 5 -> 4) the 1920 knight's lowest was 81.1%
       at a 2 s boundary, so the druid's under-80% rule never fired (main: 79.1%, 13 heals). 900-1300 HP: 6-11 heals, no death. */
    member(M, 'a-knight', 'tank', { seat: 0, hp: 1200, def: 2, maxHit: 5 }),
    member(M, 'b-ranger', 'ranger', { seat: 1, ammo: 'bronze_arrows', maxHit: 4,
      bag: { bronze_arrows: { loaded: 50 }, [HAVOC]: { loaded: x.havoc ?? 6 }, [BURST]: { loaded: 500 }, ...(x.rangerBag || {}) },
      slots: [slot('attack_with_item', HAVOC, [c('enemies_in_aoe', 'gte', 4)], 'and', 'havoc'), slot('attack_with_item', BURST, [c('enemies_in_aoe', 'gte', 2)], 'and', 'burst'), ...(x.rangerAbilities || [])] }),
    member(M, 'c-druid', 'healer', { seat: 2, maxHit: 2, bag: { chalked_water_rune: { loaded: 500 } }, slots: [ab('greater_mend', [c('ally_hp_pct', 'lt', 80, 'tank')])], stopRules: x.druidStop }),
    member(M, 'd-sorc', 'mage', { seat: 3, maxHit: 2, bag: { chalked_fire_rune: { loaded: 300 } }, slots: [ab('fireball', [c('enemies_in_aoe', 'gte', 3)])] }),
  ];
}
/* The injected item catalogue: the 5x5 and 3x3 arrows are fixture rows over real ammo (designer data, not a ruling), and any Ranged may loose them: this case is the footprint's, not the skill's. */
const itemsWith = (M) => Object.assign({}, M.ITEMS, { [HAVOC]: Object.assign({}, M.ITEMS[HAVOC], { area: 5, reqLv: 1 }), [BURST]: Object.assign({}, M.ITEMS[BURST], { area: 3, reqLv: 1 }) });

function runParty(M, cuts, o) {
  const members = party(M, o);
  const ground = openGround(BLOCK('drain_rat'));
  const ctx = { tickMs: 2000, seed: (d, i) => M.rng.hashSeed('ae', d, i), monsters: M.MONSTERS, items: itemsWith(M), ground, grid: openGrid(M) };
  const span = (o && o.spanMs) || 120000;
  const edges = [T0, ...cuts.map((k) => T0 + k), T0 + span];
  let w = null; let next = T0; const events = []; const ended = [];
  for (let i = 1; i < edges.length; i++) {
    w = w ? M.worldstate.decode(JSON.parse(JSON.stringify(M.worldstate.encode(w)))) : null;
    const r = M.cs.simulateHuntInstance({ world: w, nextSwingAtMs: next, members }, Object.assign({}, ctx, { toMs: edges[i] }));
    w = r.world; next = r.nextSwingAtMs; events.push(...r.events);
    for (const m of members) ended.push(...r.members[m.key].huntEvents.filter((e) => e.type === 'ended'));
  }
  const unit = (key) => members.find((m) => m.key === key).unitId;
  return { members, events, w, ended, unit, key: JSON.stringify({ w: M.worldstate.encode(w), events, t: members.map((m) => [m.hs.tally, m.hs.bag, m._loot]) }) };
}

/* A FRESH CHARACTER on the REAL settle (accrueHunt) at a real ground: the start kit's skills and food, a staff. */
function freshHealer(M, huntId, minutes, seed, options, element, level) {
  return freshParty(M, huntId, minutes, seed, [options], element, level);
}
/* The same fresh start-kit Healer, one per entry of `optionsList` (each its own stored options, as
   hr_hunt_member_read hands the settle player_action_sets.options), on ONE instance through the real settle. `level`: its Level, start kit and skills as they are (default 1). */
function freshParty(M, huntId, minutes, seed, optionsList, element, level) {
  const { ground, grid } = M.hg.huntGroundOf(huntId);
  const from = T0; const to = from + minutes * 60000;
  const food = Object.keys(M.kit.START_INVENTORY).find((id) => M.SUP.SUPPLIES[id] && M.SUP.SUPPLIES[id].kind === 'heal');
  const members = optionsList.map((options, i) => {
    /* `lead` marks the party leader, as hunt-settle.js reads hr_hunt_instance_read `leads` */
    const hero = M.heroSetup({ weaponType: M.roleWeaponOf(M.ITEMS.apprentice_staff), options: Object.assign({ role: 'healer' }, options || {}), bar: [], partyRoles: [],
      lead: !!(options && options.lead) });
    return { key: 'h' + (i || ''), user: 'u', slot: i, seat: i, unitId: null, sessionId: 's' + i, version: 1, huntId,
      huntSession: { id: 's' + i, instanceId: 'i', huntFromMs: from, nextSwingAtMs: from, swingIndex: 0, onEmpty: 'switch', supplySource: 'mine', goldFloor: 0, cover: {},
        /* the store, as hr_hunt_member_read hands the settle: its default bar's runes are bought here (a Healer with no store could not cast a heal, and this case passed anyway) */
        basics: Object.fromEntries(M.basics.BASIC_SUPPLIES.map((b) => [b.id, { kind: b.kind, price: b.price, heals: b.heals || 0, mana: b.mana || 0, partner: b.partner }])),
        bag: { [food]: { loaded: M.kit.START_INVENTORY[food] } },
        staminaMs: 8 * 3600000, staminaMaxMs: 8 * 3600000 },
      skills: Object.assign({}, M.kit.START_SKILL_XP), levelXp: level ? M.XP.charXpForLevel(level) : 0, hp: M.kit.START_CURRENCY.hp, gold: M.kit.START_CURRENCY.gold,
      equipment: { weapon: 'apprentice_staff' }, inventory: {}, hero: Object.assign({}, hero, { element: element || '' }) };
  });
  const secret = String(BigInt.asIntN(64, BigInt(seed) * 2654435761n + 1n));
  const out = M.acc.accrueHunt({ instance: { id: '00000000-0000-4000-8000-0000000000ae', nextSwingAtMs: from, world: null },
    window: { fromMs: from, toMs: to }, secret, ground, grid, items: M.ITEMS, monsters: M.MONSTERS, members });
  return out;
}

/* ── A NEW HERO OF EVERY STYLE, AS THE KIT MAKES IT ──────────────────────── */
/* Every worn set a new hero can stand in (start-kit.js STARTER_SETS: each weapon with the off-hand beside it), and the sword alone,
   the shield taken off; a shooter's ammo loaded, as Equip loads it. A new row is covered by being a row. */
function starterWorn(M) {
  const sets = [];
  for (const ids of Object.values(M.kit.STARTER_SETS)) {
    const off = ids.find((id) => M.ITEMS[id].slot === 'shield');
    for (const weapon of ids.filter((id) => M.ITEMS[id].slot === 'weapon')) sets.push(Object.assign({ weapon }, off ? { shield: off } : {}));
  }
  sets.push({ weapon: M.kit.START_EQUIPMENT.weapon });
  return sets.map((worn) => {
    const ammo = Object.keys(M.kit.START_INVENTORY).find((id) => M.roles.shootsItem(M.roles.roleForWeapon(M.roles.wornRoleKey(worn, M.ITEMS), null), M.ITEMS[id], M.roles.shotArmOf(M.ITEMS[worn.weapon])));
    return Object.assign(worn, ammo ? { ammo } : {});
  });
}
/* The hunt's bag as Enter packs it (hunt-list.js packFor): every hunt supply in the kit. */
const kitBag = (M) => Object.fromEntries(Object.entries(M.kit.START_INVENTORY).filter(([id]) => M.SUP.SUPPLIES[id]).map(([id, n]) => [id, { loaded: n }]));
/* Why a default slot may never cast alone at the Thicket's floor. Add an ability here only with its reason. */
const WAITS_FOR_OTHERS = Object.freeze({ challenge: 'nothing leaves a lone tank', circle_of_renewal: 'it needs two hurt heroes, and this hero is alone',
  reap: 'every monster at the Thicket runs up to the hero, so none stands off to be pulled (starter-bar-fires proves it at the Sewer, among archers)' });
/* Skill-unlock moves RULED OFF every default bar, each with its ruling. The new-spell prompt offers them at their unlock (src/shell/spell-news.js).
   Add an ability here only with its ruling: area-moves-default holds every other such move ON its default bar, and every one listed here OFF. */
const OFF_THE_DEFAULT_BAR = Object.freeze({
  frost_slam: 'Tyler 2026-11-19: "Do not add rune spells or XP to the tank\'s default bar" (the tank rune spells, party only)',
  shelter: 'Tyler 2026-11-19: "Do not add rune spells or XP to the tank\'s default bar" (the tank rune spells, party only)',
});
/* A new hero on the real settle: an empty stored bar, the kit's bag. Each cast of its own ability, by the first pull's clock. */
function newHeroCasts(M, worn, huntId, L, ground, spanMs, secret) {
  const setup = M.heroSetup({ weaponType: M.roles.wornRoleKey(worn, M.ITEMS), options: {}, bar: [], partyRoles: [] });
  const out = { first: null, casts: {}, role: setup.role };
  M.play.run(huntId, L, [setup.role], { spanMs, windowMs: 10000, secret, ground, equipment: () => Object.assign({}, worn), bag: () => kitBag(M), bar: () => [],
    start: () => (L === 1 ? { levelXp: 0, skills: {} } : {}),
    onWindow: (w) => { for (const e of w.events || []) {
      if (e.type === 'pull' && out.pullAt === undefined) out.pullAt = e.atMs;
      if (e.type === 'cast' && !M.AD.ABILITIES[e.ability].universal) {
        out.casts[e.ability] = (out.casts[e.ability] || 0) + 1;
        if (out.first === null) out.first = e;
      }
    } } });
  return out;
}

/* ── THE MIGRATION'S GENERATED BLOCKS (pinned equal to the data) ─────────── */
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const arr = (a) => (a && a.length ? 'array[' + a.map(q).join(', ') + ']::text[]' : "'{}'::text[]");
export function metricRowsSql(M) {
  return M.CM.METRICS.map((m) => '  (' + [q(m.id), q(m.value), arr(m.ops), m.range ? m.range[0] : 'null', m.range ? m.range[1] : 'null',
    arr(m.subject ? Object.keys(m.subject) : []), m.slotOnly ? 'true' : 'false', arr(M.CM.VALUE_IDS[m.value] || [])].join(', ') + ')').join(',\n');
}
export function actionIdRowsSql(M) {
  const ids = [];
  for (const k of Object.keys(M.CM.ATTACK_KINDS)) ids.push(['attack_with_item', k]);
  /* ONE item a slot (Tyler 2026-10-21): every crafted food and drink AND every store food and drink; no kinds. */
  for (const r of Object.values(M.CD.CONSUMABLES)) ids.push(['consume', r.id]);
  /* an attack item is an ammo some weapon can shoot: no rune (runes fuel spells only, Tyler 2026-10-23), no whetstone (Andy a41) */
  for (const s of Object.values(M.SUP.SUPPLIES)) if (M.conditions.attackItem(s.id)) ids.push(['attack_with_item', s.id]);
  return ids.sort((a, b) => (a[0] + ':' + a[1] < b[0] + ':' + b[1] ? -1 : 1)).map(([t, i]) => '  (' + q(t) + ', ' + q(i) + ')').join(',\n');
}
export function roleRuleRowsSql(M) {
  const out = [];
  for (const role of Object.keys(M.RS.ROLE_RULES).sort()) {
    M.RS.ROLE_RULES[role].forEach((s, i) => out.push('  (' + q(role) + ', ' + i + ', ' + q(JSON.stringify(s)) + '::jsonb)'));
  }
  return out.join(',\n');
}
export function limitRowsSql(M) {
  return [['max_conditions', M.CM.MAX_CONDITIONS], ['max_stop_rules', M.CM.MAX_STOP_RULES],
    ['stop_hold_max_ms', M.CM.STOP_HOLD_MS.max], ['stop_hold_step_ms', M.CM.STOP_HOLD_MS.step],
    ['max_ignored', M.CM.MAX_IGNORED]].map(([k, v]) => '  (' + q(k) + ', ' + v + ')').join(',\n');
}
const insertRows = (src, table) => {
  const head = 'insert into public.' + table + ' (type, id) values\n';
  const a = src.indexOf(head);
  return a < 0 ? null : src.slice(a + head.length, src.indexOf(';\n', a + head.length));
};
const between = (src, tag) => {
  const a = src.indexOf('-- ⟦' + tag + '⟧\n'); const b = src.indexOf('-- ⟦/' + tag + '⟧');
  return a < 0 || b < 0 ? null : src.slice(a + tag.length + 6, b).replace(/\n$/, '');
};

/* ── THE CASES ────────────────────────────────────────────────────────── */

const cases = {
  registry: (M) => {
    const bad = M.CM.validate();
    if (bad.length) return bad.join('; ');
    /* every test the picker can offer has its name there (action-iron/when.js `configure.test_<id>`), the ones behind a switch too */
    const names = readFileSync(join(M.root, 'src/data/text/configure.js'), 'utf8'), unnamed = M.CM.METRICS.filter((m) => !names.includes('\n  test_' + m.id + ': ')).map((m) => m.id);
    if (unnamed.length) return 'tests with no name in the picker: ' + unnamed;
    /* one that only picks the aim says so, and one that holds a slot back never does: a name is what the rule does (owner 2026-12-25) */
    const misnamed = M.CM.METRICS.filter((m) => names.includes('\n  test_' + m.id + ": 'Prioritize ") !== (m.aims === true)).map((m) => m.id);
    if (misnamed.length) return 'tests whose name says a wait for an aim, or an aim for a wait: ' + misnamed;
    const g = M.cond.evaluatorGaps();
    return g.missing.length || g.extra.length ? 'metric rows with no evaluator ' + g.missing + ' / evaluators with no row ' + g.extra : null;
  },
  validation: (M) => {
    const P = M.cond.slotProblem;
    const want = [
      [ab('power_strike', [c('self_hp_pct', 'lt', 50)]), null],
      ['power_strike', null], [null, null],
      [ab('power_strike', [c('nope', 'lt', 50)]), 'bad_metric'],
      [ab('power_strike', [c('self_hp_pct', 'has_effect', 50)]), 'bad_op'],
      [ab('power_strike', [c('self_hp_pct', 'lt', 101)]), 'bad_value'],
      [ab('power_strike', [c('self_hp_pct', 'lt', 50.5)]), 'bad_value'],
      [ab('power_strike', [c('ally_hp_pct', 'lt', 50, 'boss')]), 'bad_subject'],
      [ab('power_strike', [c('self_hp_pct', 'lt', 50, 'tank')]), 'bad_subject'],
      [ab('power_strike', [c('target_is_boss', 'eq', 1)]), 'bad_value'],
      [ab('power_strike', [c('effect_missing', 'lacks_effect', 'glow')]), 'bad_value'],
      [ab('power_strike', [c('self_hp_pct', 'lt', 1), c('self_hp_pct', 'lt', 2), c('self_hp_pct', 'lt', 3)]), null],
      [ab('power_strike', [c('self_hp_pct', 'lt', 1), c('self_hp_pct', 'lt', 2), c('self_hp_pct', 'lt', 3), c('self_hp_pct', 'lt', 4)]), 'too_many_conditions'],
      /* A slot's conditions all must match (Tyler 10-19): a slot never joins 'or'. */
      [ab('power_strike', [c('self_hp_pct', 'lt', 50), c('self_mana_pct', 'lt', 50)], 'or'), 'bad_join'],
      [ab('power_strike', [], 'xor'), 'bad_join'],
      [ab('no_such'), 'bad_action'], [slot('consume', 'iron_arrows'), 'bad_action'], [slot('attack_with_item', 'cooked_shrimp'), 'bad_action'],
      /* ONE item a slot (Tyler 2026-10-21): a crafted food or a store food; the retired "Any food" is refused in words. */
      [slot('consume', 'cooked_shrimp'), null], [slot('consume', 'salted_shrimp'), null], [slot('consume', 'food'), 'choose_item'], [slot('consume', 'drink'), 'choose_item'],
      [slot('attack_with_item', 'iron_arrows', [c('enemies_in_aoe', 'gte', 3)]), null],
      [Object.assign(ab('power_strike'), { when: 1 }), 'bad_slot'],
      /* Runes fuel spells only (Tyler 2026-10-23): no attack slot names one. */
      [slot('attack_with_item', 'chalked_fire_rune'), 'bad_action'],
      /* A whetstone sharpens a Melee weapon worn in the ammo slot and is no one's shot (Andy a41: a bow loosed 1,012 Copper
         Whetstones from an attack slot): no attack slot names one (attackItem, the server's hr_hunt_action_ids). */
      [slot('attack_with_item', 'coarse_whetstone'), 'bad_action'], [slot('attack_with_item', 'steel_whetstone'), 'bad_action'],
      [slot('attack_with_item', 'iron_bolts'), null],
      /* ON / OFF and the IGNORED MONSTERS (Tyler 2026-10-19; the server's hr_hunt_slot_check, the same refusals). */
      [Object.assign(ab('power_strike'), { enabled: false }), null], [Object.assign(ab('power_strike'), { enabled: 'no' }), 'bad_enabled'],
      [Object.assign(ab('fireball'), { ignore: ['rat', 'slime'] }), null],
      [Object.assign(ab('fireball'), { ignore: ['no_such_monster'] }), 'bad_ignore'], [Object.assign(ab('fireball'), { ignore: ['rat', 'rat'] }), 'bad_ignore'],
      [Object.assign(ab('fireball'), { ignore: 'rat' }), 'bad_ignore'],
      [Object.assign(ab('fireball'), { ignore: Object.keys(M.MONSTERS).slice(0, M.CM.MAX_IGNORED + 1) }), 'too_many_ignored'],
    ];
    for (const [s, err] of want) {
      const p = P(s);
      if ((p && p.error) !== (err || undefined) && !(err === null && p === null)) return JSON.stringify(s) + ' answered ' + JSON.stringify(p) + ', not ' + err;
    }
    if ((M.cond.barProblem(Array(21).fill(null), 20) || {}).error !== 'too_many_slots') return 'a 21-slot bar was taken';
    if ((M.cond.barProblem([null, ab('nope')], 20) || {}).slot !== 1) return 'a bar refusal does not name its slot';
    const S = M.cond.stopRulesProblem;
    if (S([{ conditions: [c('self_mana_pct', 'lt', 20)], forMs: 30000 }]) !== null) return 'a valid stop rule was refused';
    if (S([{ conditions: [c('self_mana_pct', 'lt', 20), c('self_hp_pct', 'lt', 20)], join: 'or' }]) !== null) return 'a stop rule joined any was refused';
    if ((S([{ conditions: [c('enemies_in_aoe', 'gte', 2)] }]) || {}).error !== 'bad_metric') return 'a stop rule took a slot-only metric';
    if ((S([{ conditions: [c('item_qty', 'lt', 5, 'item')] }]) || {}).error !== 'bad_subject') return 'a stop rule took the slot item';
    if ((S([{ conditions: [c('self_mana_pct', 'lt', 20)], forMs: 150 }]) || {}).error !== 'bad_hold') return 'a hold off the sub-step grid was taken';
    if ((S([{ conditions: [] }]) || {}).error !== 'bad_stop_rule') return 'an empty stop rule was taken';
    return (S([1, 2, 3, 4].map(() => ({ conditions: [c('self_hp_pct', 'lt', 5)] }))) || {}).error === 'too_many_stop_rules' ? null : 'four stop rules were taken';
  },
  footprint: (M) => {
    const got = [1, 2, 3, 4, 5].map((n) => M.cond.footprint(n).join('..')).join(' ');
    if (got !== '0..0 0..1 -1..1 -1..2 -2..2') return 'footprints ' + got;
    const aim = { x: 10, y: 10 };
    return M.cond.inFootprint(aim, 4, { x: 12, y: 12 }) && !M.cond.inFootprint(aim, 4, { x: 8, y: 10 }) ? null : 'the 4x4 is not aligned south-east of its aim';
  },
  'enemies-in-aoe': (M) => {
    /* Five rats in a plus, the hero (a ranger, range 7) west of them: a 3x3 on the centre covers 5, the arm-ends cover 2. */
    const h = hero(M, 1, 11, 3, { role: 'ranger' });
    const ms = [[15, 3], [14, 3], [16, 3], [15, 2], [15, 4]].map(([x, y], i) => mon(M, 10 + i, 0, x, y, { target: 1 }));
    const inst = instOf(M, world(M, [h, ...ms]));
    const row = heroRow(M, { range: 7 });
    inst.heroes = { 1: row };
    const count = (n) => M.cond.bestAim(inst, h, 7, n).count;
    if (count(3) !== 5 || count(1) !== 1) return 'best aim counts ' + count(3) + ' (3x3) / ' + count(1) + ' (1x1), want 5 / 1';
    const t = (size, v) => M.cond.testSlot(inst, h, Object.assign(row, { items: Object.assign({}, M.ITEMS, { iron_arrows: { ...M.ITEMS.iron_arrows, area: size } }) }),
      slot('attack_with_item', 'iron_arrows', [c('enemies_in_aoe', 'gte', v)])).pass;
    if (!t(3, 5) || t(3, 6)) return 'enemies_in_aoe did not read the slot item\'s footprint';
    /* a shape that is neither one tile nor 3x3: five rats two tiles apart, all under a 5x5 on the middle one and never two under a 3x3 */
    const wide = instOf(M, world(M, [h, ...[[15, 3], [13, 3], [17, 3], [15, 1], [15, 5]].map(([x, y], i) => mon(M, 10 + i, 0, x, y, { target: 1 }))]));
    wide.grid = openGrid(M); wide.heroes = { 1: row };
    const under = (size) => [1, 2, 3, 4, 5].filter((v) => M.cond.testSlot(wide, h, Object.assign(row, { items: { ...M.ITEMS, iron_arrows: { ...M.ITEMS.iron_arrows, area: size } } }), slot('attack_with_item', 'iron_arrows', [c('enemies_in_aoe', 'gte', v)])).pass).length;
    if (under(5) !== 5 || under(3) !== 1) return 'five rats two tiles apart read ' + under(5) + ' under a 5x5 and ' + under(3) + ' under a 3x3, want 5 and 1';
    /* TURNING CUT (Cleave merged into it, Tyler 2026-11-21, 32-2) reads its ring round the hero (abilities.js: every monster beside, up to
       maxHits 8), not a footprint of 1. */
    const cleaveCount = (spots, ignore) => {
      const hm = hero(M, 1, 6, 6, { role: 'melee_dps' });
      const around = spots.map(([x, y], i) => mon(M, 10 + i, 0, x, y, { target: 1 }));
      const ci = instOf(M, world(M, [hm, ...around]));
      const cr = heroRow(M, { range: 1 });
      ci.heroes = { 1: cr };
      const n = (v) => M.cond.testSlot(ci, hm, cr, Object.assign(ab('turning_cut', [c('enemies_in_aoe', 'gte', v)]), ignore ? { ignore } : {})).pass;
      return [1, 2, 3, 4, 5].filter(n).length;
    };
    const four = [[7, 6], [5, 6], [6, 5], [6, 7]];
    if (cleaveCount(four) !== 4) return 'a Sweeping Blow beside four reads ' + cleaveCount(four) + ', want all four';
    if (cleaveCount([[7, 6]]) !== 1) return 'a Sweeping Blow beside one reads ' + cleaveCount([[7, 6]]);
    if (cleaveCount([[7, 6], [6, 5]]) !== 2) return 'a Sweeping Blow beside two reads ' + cleaveCount([[7, 6], [6, 5]]);
    if (cleaveCount([[7, 6], [9, 9]]) !== 1) return 'a Sweeping Blow counted a monster out of its ring';
    if (cleaveCount([[7, 6]], ['rat']) !== 0) return 'a Sweeping Blow with nothing it may swing at read a crowd';
    /* An aim out of sight does not count: wall the plus off. */
    return null;
  },
  /* TARGETS IN RANGE AND TARGETS HIT (owner 2026-12-25, Unwrite at "Targets in Range, At Least 3" read Never Used: "it's just saying in range"):
     one counts what the slot could be aimed at, the other what one cast would hit, and a saved count of hits on what hits one reads as the first. */
  'targets-in-range': (M) => {
    const h = hero(M, 1, 6, 5, { role: 'mage', weaponType: 'magic' }), mate = hero(M, 2, 6, 6, { role: 'mage', weaponType: 'neutral' });
    /* three in a grimoire's range and apart, one of them a Slime (half from ember), and one out of range */
    const ms = [[9, 3], [9, 5], [9, 8]].map(([x, y], i) => mon(M, 10 + i, 0, x, y, { target: 1, kind: i ? 'rat' : 'slime' })).concat(mon(M, 13, 0, 21, 5, { target: 1, kind: 'rat' }));
    const inst = instOf(M, world(M, [h, mate, ...ms])), row = heroRow(M, { range: 6, slots: rows([ab('unwrite')]) });
    inst.grid = openGrid(M);
    inst.heroes = { 1: row, 2: heroRow(M, { range: 6, slots: rows([ab('ink_lash')]) }) };
    const most = (id, metric, x) => { let n = 0; while (M.cond.testSlot(inst, h, row, Object.assign(ab(id, [c(metric, 'gte', n + 1)]), x || {})).pass) n++; return n; };
    if (most('unwrite', 'enemies_in_range') !== 3) return 'Unwrite with three in range reads ' + most('unwrite', 'enemies_in_range');
    if (most('unwrite', 'enemies_in_aoe') !== 3) return 'a saved count on Unwrite does not read as the ones in range: ' + most('unwrite', 'enemies_in_aoe');
    if (most('fireball', 'enemies_in_aoe') !== 1 || most('fireball', 'enemies_in_range') !== 3) return 'Fireball at three apart would hit ' + most('fireball', 'enemies_in_aoe') + ' with ' + most('fireball', 'enemies_in_range') + ' in range, want 1 and 3';
    if (most('unwrite', 'enemies_in_range', { ignore: ['rat'] }) !== 1) return 'an ignored monster counts as a target in range';
    /* an ability's own reach, not the weapon's: Long Cut's three tiles on a scythe that swings at one */
    const swing = { ...row, range: 1 }, cut = (n) => M.cond.testSlot(inst, h, swing, ab('long_cut', [c('enemies_in_range', 'gte', n)])).pass;
    if (!cut(1) || cut(2) || M.cond.testSlot(inst, h, swing, ab('ink_lash', [c('enemies_in_range', 'gte', 1)])).pass) return 'a long arm does not count what it reaches';
    if (M.cond.areaTopOf(ab('unwrite'), null) !== 1 || M.cond.areaTopOf(ab('turn_the_page'), null) !== 25) return 'Turn the Page reads as hitting one';
    /* both of them cast by the fight: at least 3 in range is a rule Unwrite keeps */
    const cast = (n) => { inst.heroes[1] = { ...row, slots: rows([ab('unwrite', [c('enemies_in_range', 'gte', n)])]) }; h.mana = h.maxMana = 100; h.cds = {}; const sc = subStep(0); sc.rng = M.rng.createRng(7); M.abilities.castAbilities(inst, sc); return sc.events.some((e) => e.type === 'cast' && e.ability === 'unwrite'); };
    if (cast(4) || !cast(3)) return 'Unwrite at 3 in range is not cast, or at 4 it is';
    /* TARGET RESISTS PARTY: a Slime halves ember, which only the other hero's Fireball strikes with; never while its resistances are gone */
    for (const m of ms) m.statuses = [];
    h.target = 10; inst.heroes[1] = row;
    const resists = () => M.cond.testSlot(inst, h, row, ab('unwrite', [c('target_resists_party', 'eq', true)])).pass;
    h.weaponType = 'neutral';
    if (resists()) return 'a Slime resists a party with nothing it resists';
    inst.heroes[2] = heroRow(M, { range: 6, slots: rows([ab('fireball')]) });
    if (!resists()) return 'a Slime does not resist a party whose Fireball it halves';
    ms[0].statuses = [{ s: 'unwritten', left: 5000, ms: 8000, src: 1, tier: 1 }];
    if (resists()) return 'a target whose resistances are gone still resists';
    /* THIS ATTACK: the weapon type counts, as it does in the damage: magic at a monster that resists magic, whatever the spell's element */
    const stone = Object.keys(M.MONSTERS).find((k) => (M.MONSTERS[k].weaponResist || []).includes('magic'));
    ms[0].statuses = []; ms[0].kind = stone; h.weaponType = 'magic';
    const vs = (id, metric) => M.cond.testSlot(inst, h, row, ab(id, [c(metric, 'eq', true)])).pass;
    if (!vs('ink_lash', 'target_resists') || vs('ink_lash', 'target_weak')) return 'Ink Lash at ' + stone + ', which resists magic, does not read as resisted';
    return vs('blood_ledger', 'target_resists') ? 'an ability that strikes nothing reads as resisted' : null;
  },
  /* A FULL BAR COSTS WHAT A SHORT ONE DOES: 20 slots, each asking three times what the party strikes with, read the party's bars once, not once a
     question; and a bar of shots with nothing to shoot works out its ammo once a walk, not once a shot. Counted, never timed. */
  'a-full-bar-reads-the-party-once': (M) => {
    const h = hero(M, 1, 12, 3, { role: 'mage', target: 10 }), mate = hero(M, 2, 13, 3, { role: 'mage' }), slime = mon(M, 10, 0, 13, 4, { kind: 'slime', target: 1 });
    const inst = instOf(M, world(M, [h, mate, slime])), ask = c('target_resists_party', 'eq', true);
    let reads = 0;
    const counted = (list) => rows(list).map((r) => Object.defineProperty({ rule: r.rule, at: r.at }, 'slot', { enumerable: true, get: () => { reads++; return r.slot; } }));
    const full = Array.from({ length: 20 }, () => ab('unwrite', [ask, ask, ask])), row = heroRow(M, { range: 6, slots: rows(full) });
    h.weaponType = mate.weaponType = 'neutral';
    inst.heroes = { 1: row, 2: heroRow(M, { range: 6, slots: counted(full) }) };
    if (row.slots.length !== 21) return 'the full bar was not taken as saved';
    const walk = () => { reads = 0; for (const r of row.slots) M.cond.testSlot(inst, h, row, r.slot, 1000); return reads; };
    walk();
    const again = walk();
    if (again) return 'a walk of 20 slots read a party mate\'s bar ' + again + ' times after the first';
    const dry = (n) => {
      const u = hero(M, 1, 12, 3, { role: 'ranger', target: 10 }), foe = mon(M, 10, 0, 14, 3, { target: 1 }), x = instOf(M, world(M, [u, foe], { phase: 'fight' }));
      let asked = 0;
      const shots = Array.from({ length: n }, () => ab('precision_shot')), hr = heroRow(M, { range: 6, ammo: null, slots: rows(shots).map((r) => (r.rule === 'd_attack'
        ? { rule: r.rule, slot: Object.defineProperty({ action: r.slot.action, join: 'and' }, 'conditions', { get: () => { asked++; return []; } }) } : r)) });
      x.grid = openGrid(M); x.heroes = { 1: hr }; u.mana = u.maxMana = 500;
      M.abilities.firstUsable(x, u, { atMs: T0, emit() {} });
      return asked;
    };
    const one = dry(1), many = dry(20);
    if (!one) return 'the shot never looked for its ammo: the case tests nothing';
    return many !== one ? '20 shots with no ammo read the ammo slots ' + many + ' times, one shot ' + one : null;
  },
  /* ENEMY ATTACKING (owner 2026-12-25: "if enemy is attacking x character"): who the enemy is after, in the ability's reach; the attack goes to that enemy */
  'whom-an-enemy-is-after': (M) => {
    const h = hero(M, 1, 12, 3, { role: 'melee_dps', target: 10 }), tank = hero(M, 2, 13, 3, { role: 'tank' }), healer = hero(M, 3, 8, 3, { role: 'healer' });
    const near = mon(M, 10, 0, 13, 4, { target: 2 }), on = mon(M, 11, 0, 9, 3, { target: 3 });
    const inst = instOf(M, world(M, [h, tank, healer, near, on])), row = heroRow(M, { range: 1 });
    inst.grid = openGrid(M); inst.heroes = { 1: row };
    const is = (who, id = 'far_hook', u = h) => M.cond.testSlot(inst, u, row, ab(id, [c('enemy_attacking', 'eq', true, who)])).pass;
    if (!is('ranged') || !is('healer') || !is()) return 'an enemy after the Healer does not read as one after a ranged hero';
    if (is('self') || is('mage') || is('melee_dps')) return 'it reads as after a hero it is not after';
    if (is('ranged', 'power_strike')) return 'a blow that reaches one tile answers for an enemy three away';
    if (!is('ranged', 'iron_wall')) return 'an ability that strikes nothing asks for its reach';
    on.target = 1; if (!is('self') || is('melee_dps')) return 'an enemy after the hero itself does not read as so';
    on.target = 2; if (is('ranged')) return 'an enemy after the tank reads as after a ranged hero';
    /* an off-tank holds what it pinned; a Stalker that broke off the tank's Challenge is after the Healer with that hold still running */
    const off = hero(M, 4, 8, 4, { role: 'skirmisher' }); inst.world.units.push(off);
    on.target = 4; if (!is('ranged')) return 'an enemy loose on the off-tank does not read';
    on.holdMs = 4000; if (is('ranged')) return 'what the off-tank holds reads as loose';
    on.target = 3; if (!is('ranged')) return 'one that broke off a hold does not read';
    /* the cast goes to it, not to the one the hero fights */
    const cx = { inst, u: h, h: row, slot: ab('far_hook'), aim: null, ally: null };
    M.cond.holds(cx, c('enemy_attacking', 'eq', true, 'ranged'));
    return cx.foe === on ? null : 'the attack is not aimed at the enemy after the Healer';
  },
  'priority-fallback': (M) => {
    const run = (hp) => {
      const h = hero(M, 1, 12, 3, { role: 'tank', hp, maxHp: 100, mana: 100, maxMana: 100 });
      const inst = instOf(M, world(M, [h, mon(M, 10, 0, 13, 3, { target: 1, hp: 500, maxHp: 500 })]));
      inst.heroes = { 1: heroRow(M, { slots: rows([ab('power_strike', [c('self_hp_pct', 'lt', 50)], 'and', 'ps'), ab('turning_cut', [], 'and', 'cl')]) }) };
      const sc = subStep(0); sc.rng = M.rng.createRng(7);
      M.abilities.castAbilities(inst, sc);
      return sc.events.filter((e) => e.type === 'cast').map((e) => e.ability + '#' + e.rule + ':' + e.pass).join();
    };
    const a = run(40); const b = run(90);
    return a === 'power_strike#ps:1' && b === 'turning_cut#cl:0' ? null : 'at 40% fired ' + a + ', at 90% fired ' + b;
  },
  join: (M) => {
    const h = hero(M, 1, 12, 3, { hp: 40, maxHp: 100, mana: 90, maxMana: 100 });
    const inst = instOf(M, world(M, [h]));
    const r = heroRow(M);
    const s = (j) => M.cond.testSlot(inst, h, r, ab('power_strike', [c('self_hp_pct', 'lt', 50), c('self_mana_pct', 'lt', 50)], j));
    const a = s('and'); const o = s('or');
    return !a.pass && o.pass && a.mask === 1 && o.mask === 1 ? null : 'and ' + JSON.stringify([a.pass, a.mask]) + ' or ' + JSON.stringify([o.pass, o.mask]);
  },
  'ally-subject': (M) => {
    const run = (tankHp) => {
      const d = hero(M, 1, 6, 3, { role: 'healer', hp: 100, maxHp: 100, mana: 300, maxMana: 300 });
      const k = hero(M, 2, 8, 3, { role: 'tank', hp: tankHp, maxHp: 100 });
      const m = hero(M, 3, 7, 4, { role: 'mage', hp: 10, maxHp: 100 });
      const inst = instOf(M, world(M, [d, k, m, mon(M, 10, 0, 9, 3, { target: 2, hp: 500, maxHp: 500 })]));
      inst.heroes = { 1: heroRow(M, { range: 7, slots: rows([ab('greater_mend', [c('ally_hp_pct', 'lt', 80, 'tank')])]), session: { bag: { ...HEAL_RUNES } } }) };
      const sc = subStep(0); sc.rng = M.rng.createRng(3);
      M.abilities.castAbilities(inst, sc);
      return sc.events.filter((e) => e.type === 'heal').map((e) => e.t).join();
    };
    const a = run(75); const b = run(85);
    return a === '2' && b === '' ? null : 'tank at 75%: healed ' + (a || 'nobody') + '; tank at 85%: healed ' + (b || 'nobody');
  },
  /* RESTORATION'S FRIEND SHIELD AND THE HEAL AIMED AT YOURSELF (roadmap p22, p23): Protective Ward shields the wounded
     ally its conditions name (an Earth rune spell, version I's 30 at level 1) and never over a shield still standing; a
     Greater Mend aimed at YOURSELF heals the healer at 60% though the tank is lower, and waits while the healer is
     at 80%. */
  'friend-shield-and-yourself': (M) => {
    const run = (slots, hps, tankShield) => {
      const d = hero(M, 1, 6, 3, { role: 'healer', hp: hps[0], maxHp: 100, mana: 300, maxMana: 300 });
      const k = hero(M, 2, 8, 3, { role: 'tank', hp: hps[1], maxHp: 100, shield: tankShield || 0, shieldBy: tankShield ? 1 : null });
      const inst = instOf(M, world(M, [d, k, mon(M, 10, 0, 9, 3, { target: 2, hp: 500, maxHp: 500 })]));
      inst.heroes = { 1: heroRow(M, { range: 7, slots: rows(slots), session: { bag: { ...HEAL_RUNES } } }) };
      const sc = subStep(0); sc.rng = M.rng.createRng(3);
      M.abilities.castAbilities(inst, sc);
      return { k, ev: sc.events };
    };
    const ward = ab('protective_ward', [c('ally_hp_pct', 'lt', 90, 'lowest')]);
    const a = run([ward], [100, 60]);
    const sh = a.ev.find((e) => e.type === 'shield');
    if (!sh || sh.u !== 1 || sh.t !== 2 || a.k.shield !== sh.amount || sh.amount !== M.AD.ABILITIES.protective_ward.base) return 'Protective Ward did not shield the wounded tank: ' + JSON.stringify(sh);
    if (run([ward], [100, 60], 12).ev.some((e) => e.type === 'cast')) return 'Protective Ward recast over a standing shield';
    const self = ab('greater_mend', [c('ally_hp_pct', 'lt', 70, 'self')]);
    const heal = run([self], [60, 30]).ev.find((e) => e.type === 'heal');
    if (!heal || heal.t !== 1) return 'a Greater Mend aimed at yourself healed ' + (heal ? 'unit ' + heal.t : 'nobody') + ' (want the healer, 1)';
    return run([self], [80, 30]).ev.some((e) => e.type === 'heal') ? 'a Greater Mend aimed at yourself healed while the healer stood at 80%' : null;
  },
  'consume-slot': (M) => {
    const run = (hp, slots, bag) => {
      const h = hero(M, 1, 12, 3, { hp, maxHp: 100, mana: 100, maxMana: 100 });
      const inst = instOf(M, world(M, [h]));
      inst.heroes = { 1: heroRow(M, { slots: rows(slots), session: { bag } }) };
      const sc = subStep(0);
      M.consumables.consume(inst, sc);
      return sc.events.filter((e) => e.type === 'eat').map((e) => e.item + '#' + e.rule).join();
    };
    const bag = { cooked_shrimp: { loaded: 3 }, cooked_trout: { loaded: 0 } };
    /* NO HIDDEN EAT-AT (Tyler 2026-10-23, c21/c24): a food slot with no conditions eats whenever it is ready, so at 85%;
       at full HP it has nothing to restore and is not ready. A slot's own condition is the only threshold. */
    if (run(85, [slot('consume', 'cooked_shrimp', [], 'and', 'sh')], bag) !== 'cooked_shrimp#sh') return 'a food slot with no conditions did not eat at 85% (a hidden eat-at stands behind it)';
    if (run(100, [slot('consume', 'cooked_shrimp', [], 'and', 'sh')], bag) !== '') return 'a food slot ate at full HP';
    if (run(85, [slot('consume', 'cooked_shrimp', [c('self_hp_pct', 'lt', 50)], 'and', 'f50')], bag) !== '') return 'an eat slot at 50% ate at 85%';
    if (run(85, [slot('consume', 'cooked_shrimp', [c('self_hp_pct', 'lt', 90)], 'and', 'f90')], bag) !== 'cooked_shrimp#f90') return 'an eat slot at 90% did not eat at 85%';
    /* An empty item falls back to the next slot. */
    const fb = run(40, [slot('consume', 'cooked_trout', [], 'and', 'tr'), slot('consume', 'cooked_shrimp', [], 'and', 'sh')], bag);
    return fb === 'cooked_shrimp#sh' ? null : 'an empty trout slot fell back to ' + (fb || 'nothing');
  },
  /* NO HIDDEN DEFAULT ON AN ABILITY EITHER (c21): an Arcane Barrier slot with no conditions fires at 95% HP (the old hidden
     trigger held it to under 85%); the Mage's ROLE rule set carries that trigger as a REAL condition on its slot, so the
     default bar behaves as before and the screen shows why. A new slot starts with it written on it. */
  'no-hidden-defaults': (M) => {
    const cast = (bar) => {
      const h = hero(M, 1, 12, 3, { role: 'mage', hp: 95, maxHp: 100, mana: 300, maxMana: 300 });
      const inst = instOf(M, world(M, [h, mon(M, 10, 0, 16, 3, { target: 1, hp: 500, maxHp: 500 })]));
      inst.heroes = { 1: heroRow(M, { range: 7, slots: bar, session: { bag: { ...HEAL_RUNES } } }) };
      const sc = subStep(0); sc.rng = M.rng.createRng(3);
      M.abilities.castAbilities(inst, sc);
      return sc.events.filter((e) => e.type === 'cast').map((e) => e.ability).join();
    };
    if (cast(rows([ab('arcane_barrier')])) !== 'arcane_barrier') return 'an Arcane Barrier slot with no conditions held back at 95% HP (a hidden trigger)';
    const role = M.cond.heroSlots([], 'mage').find((r) => r.slot.action.id === 'arcane_barrier');
    if (!role || JSON.stringify(role.slot.conditions) !== JSON.stringify([c('self_hp_pct', 'lt', M.AD.ABILITIES.arcane_barrier.whenBelowPct)])) return 'the Mage\'s default Arcane Barrier does not carry its trigger: ' + JSON.stringify(role && role.slot);
    if (cast(M.cond.heroSlots([], 'mage').filter((r) => r.slot.action.id === 'arcane_barrier')) !== '') return 'the default Arcane Barrier fired at 95% HP';
    const start = M.cond.suggestedConditions({ type: 'ability', id: 'greater_mend' });
    return JSON.stringify(start) === JSON.stringify([c('ally_hp_pct', 'lt', M.AD.ABILITIES.greater_mend.whenBelowPct, 'lowest')]) ? null : 'a new Greater Mend slot starts with ' + JSON.stringify(start);
  },
  /* A SAVED BAR IS NEVER TOUCHED (Tyler, live 2026-12-06: a sword's last own move changed in Configure action came back in the next empty
     slot, read as a spell added; 1179-saved-bar-untouched.sql is the view's half). The role's moves stand on a bar never saved, and only there. */
  'saved-bar-untouched': (M) => {
    const sword = (id) => M.AD.moveOf('sword', id);
    const ids = (list) => M.cond.heroSlots(list, 'melee_dps', sword).map((r) => r.slot.action.id);
    if (ids([]).filter((id) => M.AD.ABILITIES[id]).join() !== 'lunge,cross_cut,parry') return 'a bar never saved lost the role\'s moves: ' + ids([]).join();
    /* a slot saved with Mend, which no weapon holds now: each weapon type's own recovery, a Staff's Purifying Spring (safety read 25); a Wand has none
       and keeps the slot, crossed out with its reason (bar.gone_ability) */
    const mend = M.AD.DISCIPLINE_IDS.filter((d) => M.AD.moveOf(d, 'mend') === null), staff = M.cond.heroSlots([ab('mend')], 'healer', (id) => M.AD.moveOf('restoration', id));
    if (mend.join() !== 'destruction' || staff[0].slot.action.id !== 'clear_spring') return 'a saved Mend slot plays nothing on ' + mend.join() + ', and a Staff\'s reads ' + staff[0].slot.action.id;
    /* a Staff's saved Clear Spring carries the runes it spends; every other weapon plays its own recovery there, with none of them */
    const spring = { id: 'rstaff', action: { type: 'ability', id: 'clear_spring', own: ['chalked_water_rune'], onEmpty: 'store', store: 'plain_water_rune' }, conditions: [], join: 'and' };
    if (M.cond.slotProblem(M.cond.normalizeSlot(spring))) return 'CONTROL: the Staff\'s own Clear Spring slot is refused';
    for (const d of M.AD.DISCIPLINE_IDS.filter((x) => M.AD.moveOf(x, 'mend'))) {
      const row = M.cond.heroSlots([ab('fireball'), spring], 'tank', (id) => M.AD.moveOf(d, id)).find((r) => r.rule === 'rstaff');
      if (!row || row.slot.action.id !== M.AD.moveOf(d, 'mend')) return 'a Staff\'s saved Clear Spring plays ' + (row ? row.slot.action.id : 'nothing') + ' on ' + d;
      if (M.cond.slotProblem(row.slot)) return 'a Staff\'s saved Clear Spring reads as a refused slot on ' + d;
    }
    /* a count the weapon's own smaller area can hardly meet is read as its suggested one (the review 2026-12-24: a bow's Raking Shot at 3, on a crossbow);
       one it can meet stands, and so does a count saved on the move itself */
    const at = (d, id, op, n) => { const s = M.cond.heroSlots([ab(id, [c('enemies_in_aoe', op, n)])], 'ranger', (x) => M.AD.moveOf(d, x))[0].slot; return s.action.id + ' ' + s.conditions[0].op + s.conditions[0].value; };
    const counts = [['crossbow', 'raking_shot', 'gte', 3], ['sword', 'turning_cut', 'gte', 6], ['dual_axe', 'turning_cut', 'gte', 5], ['crossbow', 'raking_shot', 'lt', 3], ['crossbow', 'skewer', 'gte', 3], ['ranged', 'raking_shot', 'gte', 3]].map((x) => at(...x)).join();
    if (counts !== 'skewer gte2,cross_cut gte2,harrow gte5,skewer lt3,skewer gte3,raking_shot gte3') return 'a saved monster count on another weapon\'s own move reads ' + counts;
    const saved = [ab('fireball'), null, { action: { type: 'consume', id: 'salted_shrimp' }, conditions: [], join: 'and' }];
    const got = ids(saved);
    return got.some((id) => M.AD.ABILITIES[id])
      ? 'a saved bar with no move of its weapon got the role\'s moves back in its empty slot: ' + got.join() : null;
  },
  /* ON / OFF AND IGNORED MONSTERS (Tyler 2026-10-19 Configure action; c23): a slot switched Off never fires (and still holds
     its lane: no role default stands in); a slot never fires while its hero fights a monster it ignores, never takes one as
     a single target, and an area slot never aims at one. */
  'slot-switch-and-ignore': (M) => {
    const fight = (bar, mons, target) => {
      const h = hero(M, 1, 12, 3, { role: 'tank', hp: 100, maxHp: 100, mana: 300, maxMana: 300, target });
      const inst = instOf(M, world(M, [h, ...mons.map(([id, x, y, kind]) => mon(M, id, 0, x, y, { target: 1, kind, hp: 5000, maxHp: 5000 }))]));
      inst.heroes = { 1: heroRow(M, { range: 1, slots: M.cond.heroSlots(bar, 'tank') }) };
      const sc = subStep(0); sc.rng = M.rng.createRng(9);
      M.abilities.castAbilities(inst, sc);
      return sc.events.filter((e) => e.type === 'cast').map((e) => e.ability + '@' + e.t).join();
    };
    const off = Object.assign(ab('power_strike'), { enabled: false });
    if (fight([off, ab('turning_cut')], [[10, 13, 3, 'rat']], 10) !== 'turning_cut@10') return 'an Off Power Strike above Sweeping Blow: ' + fight([off, ab('turning_cut')], [[10, 13, 3, 'rat']], 10);
    if (fight([off], [[10, 13, 3, 'rat']], 10) !== '') return 'a bar whose only ability is Off cast ' + fight([off], [[10, 13, 3, 'rat']], 10) + ' (a role default stood in)';
    const ign = Object.assign(ab('power_strike'), { ignore: ['rat'] });
    if (fight([ign, ab('turning_cut')], [[10, 13, 3, 'rat']], 10) !== 'turning_cut@10') return 'Power Strike ignoring rats fired at a rat: ' + fight([ign, ab('turning_cut')], [[10, 13, 3, 'rat']], 10);
    if (fight([ign, ab('turning_cut')], [[10, 13, 3, 'slime']], 10) !== 'power_strike@10') return 'Power Strike ignoring rats did not fire at a slime';
    /* while its hero fights a rat, Power Strike ignoring rats waits even with a slime beside it (it fires at the
       slime once the slime is the hero's target) */
    const pair = [[10, 13, 3, 'rat'], [11, 13, 4, 'slime']];
    if (fight([ign], pair, 10) !== '') return 'Power Strike ignoring rats fired while its hero fought a rat: ' + fight([ign], pair, 10);
    if (fight([ign], pair, 11) !== 'power_strike@11') return 'CONTROL: Power Strike ignoring rats did not fire at the slime it fights: ' + fight([ign], pair, 11);
    /* AN IGNORE LIST BINDS ONLY A SLOT THAT AIMS AT MONSTERS (Coordinator 2026-10-23): a hero hit by an ignored
       monster still eats, drinks and heals. A food slot and a Greater Mend slot each ignoring rats fire while their
       hero fights a rat exactly as while it fights a slime. */
    const eat = (kind) => {
      const h = hero(M, 1, 12, 3, { hp: 40, maxHp: 100, mana: 100, maxMana: 100, target: 10 });
      const inst = instOf(M, world(M, [h, mon(M, 10, 0, 13, 3, { target: 1, kind, hp: 500, maxHp: 500 })]));
      inst.heroes = { 1: heroRow(M, { slots: rows([Object.assign(slot('consume', 'cooked_shrimp', [c('self_hp_pct', 'lt', 50)], 'and', 'sh'), { ignore: ['rat'] })]),
        session: { bag: { cooked_shrimp: { loaded: 3 } } } }) };
      const sc = subStep(0);
      M.consumables.consume(inst, sc);
      return sc.events.filter((e) => e.type === 'eat').length;
    };
    if (eat('rat') !== 1 || eat('slime') !== 1) return 'a food slot ignoring rats ate ' + eat('rat') + ' fighting a rat and ' + eat('slime') + ' fighting a slime (want 1 and 1)';
    const mend = (kind) => {
      const h = hero(M, 1, 12, 3, { role: 'healer', hp: 40, maxHp: 100, mana: 300, maxMana: 300, target: 10 });
      const inst = instOf(M, world(M, [h, mon(M, 10, 0, 13, 3, { target: 1, kind, hp: 500, maxHp: 500 })]));
      inst.heroes = { 1: heroRow(M, { range: 7, slots: M.cond.heroSlots([Object.assign(ab('greater_mend', [c('ally_hp_pct', 'lt', 70, 'lowest')]), { ignore: ['rat'] })], 'healer'), session: { bag: { ...HEAL_RUNES } } }) };
      const sc = subStep(0); sc.rng = M.rng.createRng(9);
      M.abilities.castAbilities(inst, sc);
      return sc.events.filter((e) => e.type === 'cast' && e.ability === 'greater_mend').length;
    };
    if (mend('rat') !== 1 || mend('slime') !== 1) return 'a Greater Mend slot ignoring rats cast ' + mend('rat') + ' fighting a rat and ' + mend('slime') + ' fighting a slime (want 1 and 1)';
    /* the hero's own target (a slime) is out of reach and a rat stands next to it: the rat is no target for this slot */
    if (fight([ign], [[10, 13, 3, 'rat'], [11, 16, 3, 'slime']], 11) !== '') return 'Power Strike ignoring rats took the rat beside it: ' + fight([ign], [[10, 13, 3, 'rat'], [11, 16, 3, 'slime']], 11);
    /* an area slot ignoring rats aims at the lone slime, never the pack of rats */
    const fb = Object.assign(ab('fireball', [c('enemies_in_aoe', 'gte', 1)]), { ignore: ['rat'] });
    const aimed = (bar) => {
      const h = hero(M, 1, 9, 3, { role: 'mage', hp: 100, maxHp: 100, mana: 300, maxMana: 300, target: 13 });
      const inst = instOf(M, world(M, [h, ...[[10, 15, 2, 'rat'], [11, 15, 3, 'rat'], [12, 15, 4, 'rat'], [13, 14, 6, 'slime']].map(([id, x, y, kind]) => mon(M, id, 0, x, y, { target: 1, kind, hp: 5000, maxHp: 5000 }))]));
      inst.heroes = { 1: heroRow(M, { range: 7, slots: M.cond.heroSlots(bar, 'mage'), session: { bag: { chalked_fire_rune: { loaded: 5 } } } }) };
      const sc = subStep(0); sc.rng = M.rng.createRng(9);
      M.abilities.castAbilities(inst, sc);
      return sc.events.filter((e) => e.type === 'cast').map((e) => e.ability + '@' + e.t).join();
    };
    if (aimed([ab('fireball', [c('enemies_in_aoe', 'gte', 1)])]) !== 'fireball@11') return 'CONTROL: Fireball with nothing ignored did not aim at the rats\' centre: ' + aimed([ab('fireball', [c('enemies_in_aoe', 'gte', 1)])]);
    return aimed([fb]) === 'fireball@13' ? null : 'a Fireball ignoring rats aimed ' + aimed([fb]);
  },
  'attack-item': (M) => {
    const r = runShots(M, { burst: 4 });
    if (r.shots.filter((s) => s.item === 'iron_arrows').length !== 4) return 'the 3x3 slot shot ' + JSON.stringify(r.shots);
    if (r.left !== 0) return 'the 3x3 stack has ' + r.left + ' left after 4 shots of 4';
    if (!r.shots.some((s) => s.hits > 1)) return 'no area shot hit more than one monster';
    if (r.dmgPerShot.some((n, i) => n !== r.shots[i].hits)) return 'a shot did not roll once per monster in its footprint: ' + JSON.stringify(r.dmgPerShot);
    const after = r.shots.slice(4);
    return after.length && after.every((s) => s.item === 'bronze_arrows' && s.rule === 'bz') ? null
      : 'once the 3x3 stack was empty the next slot did not take over: ' + JSON.stringify(after.slice(0, 3));
  },
  /* The death explanation's input: a rule whose conditions held but that could not fire says why, ONCE. */
  'rule-wait': (M) => {
    const h = hero(M, 1, 12, 3, { role: 'tank', hp: 30, maxHp: 100, mana: 0, maxMana: 100 });
    const inst = instOf(M, world(M, [h, mon(M, 10, 0, 13, 3, { target: 1, hp: 500, maxHp: 500 })]));
    inst.heroes = { 1: heroRow(M, { slots: rows([ab('power_strike', [c('self_hp_pct', 'lt', 50)], 'and', 'ps')]) }) };
    const sc = subStep(0); sc.rng = M.rng.createRng(2);
    for (let i = 0; i < 30; i++) { sc.atMs = i * 100; M.abilities.castAbilities(inst, sc); }
    const waits = sc.events.filter((e) => e.type === 'rule_wait');
    if (waits.length !== 1 || waits[0].rule !== 'ps' || waits[0].rule_label !== 'power_strike' || waits[0].why !== 'mana' || waits[0].u !== 1) return 'waits ' + JSON.stringify(waits);
    h.mana = 100; sc.atMs = 3000; M.abilities.castAbilities(inst, sc);
    if (!sc.events.some((e) => e.type === 'cast' && e.rule === 'ps') || h.ruleWait !== null) return 'the rule fired but its wait was not cleared: ' + JSON.stringify(h.ruleWait);
    for (let i = 0; i < 30; i++) { sc.atMs = 3100 + i * 100; M.abilities.castAbilities(inst, sc); }
    const cd = sc.events.filter((e) => e.type === 'rule_wait').slice(1);
    return cd.length === 1 && cd[0].why === 'cooldown' ? null : 'after the cast the waits were ' + JSON.stringify(cd);
  },
  /* A PASSED-OVER RULE SAYS WHY (QA pass 6: "Flame Volley never used (condition never met)" when its store runes sat under the gold reserve):
     Flame Strike on the store's rune behind Power Strike, 100,000 gp to keep over a purse of 20,000. Below Power Strike it waits behind the lane's
     reported wait (Power Strike's cooldown); above it, it is passed over each time Power Strike fires. Either way it says gold_short ONCE as
     `rule_passed` (a cut never repeats it: it is kept on the unit) and never casts; below, the lane's rule_wait is still Power Strike's alone
     (the death explanation's input, its top waiter). CONTROL: with nothing to keep it casts. */
  'rule-passed': (M) => {
    const fs = { id: 'fs', action: { type: 'ability', id: 'flame_strike', store: 'plain_fire_rune' }, conditions: [], join: 'and' };
    const run = (order, goldFloor) => {
      const h = hero(M, 1, 12, 3, { role: 'tank', hp: 100, maxHp: 100, mana: 1000, maxMana: 1000 });
      const inst = instOf(M, world(M, [h, mon(M, 10, 0, 13, 3, { target: 1, hp: 50000, maxHp: 50000 })]));
      const ps = ab('power_strike', [], 'and', 'ps');
      inst.heroes = { 1: heroRow(M, { slots: rows(order === 'below' ? [ps, fs] : [fs, ps]), session: { runes: true, purse: 20000, goldFloor } }) };
      const sc = subStep(0); sc.rng = M.rng.createRng(5);
      for (let i = 0; i < 300; i++) { sc.atMs = i * 100; M.abilities.castAbilities(inst, sc); }
      const ev = (type) => sc.events.filter((e) => e.type === type);
      return { casts: ev('cast').map((e) => e.ability), passed: ev('rule_passed').map((e) => e.rule + ':' + e.why), waits: ev('rule_wait').map((e) => e.rule), held: h.ruleWait };
    };
    for (const order of ['below', 'above']) {
      const open = run(order, 0);
      if (!open.casts.includes('flame_strike') || !open.casts.includes('power_strike')) return 'CONTROL (' + order + '): with nothing to keep the bar cast ' + JSON.stringify(open.casts);
      const kept = run(order, 100000);
      if (kept.casts.includes('flame_strike') || !kept.casts.includes('power_strike')) return order + ': under the reserve the bar cast ' + JSON.stringify(kept.casts);
      if (JSON.stringify(kept.passed.filter((p) => p.startsWith('fs:'))) !== '["fs:gold_short"]') return order + ': Flame Strike under the reserve reported ' + JSON.stringify(kept.passed) + ' (want fs:gold_short once)';
      /* (below, Power Strike is the lane's top waiter whenever Flame Strike is tested; above, Flame Strike is, and rule_wait names it then) */
      if (order === 'below' && kept.waits.some((r) => r !== 'ps')) return order + ': the lane\'s rule_wait named another rule than its top waiter: ' + JSON.stringify(kept.waits);
      if (!kept.held || kept.held['#fs'] !== 'fs:gold_short') return order + ': the passed reason is not kept on the unit (a cut would repeat it): ' + JSON.stringify(kept.held);
    }
    return null;
  },
  /* STABLE RULE IDS: a reorder keeps every rule's id; an edit changes only the edited slot's; a repeat is unique. */
  'stable-ids': (M) => {
    const A = ab('power_strike', [c('self_hp_pct', 'lt', 50)]); const B = ab('turning_cut'); const C2 = slot('consume', 'cooked_shrimp', [c('self_hp_pct', 'lt', 40)]);
    const ids = (list) => Object.fromEntries(M.cond.heroSlots(list, null).filter((r) => !r.rule.startsWith('d_')).map((r) => [r.slot.action.id + JSON.stringify(r.slot.conditions), r.rule]));
    const one = ids([A, B, C2]); const re = ids([C2, null, B, A]);
    if (JSON.stringify(Object.entries(one).sort()) !== JSON.stringify(Object.entries(re).sort())) return 'a reorder changed ids: ' + JSON.stringify([one, re]);
    const A2 = ab('power_strike', [c('self_hp_pct', 'lt', 60)]);
    const ed = ids([A2, B, C2]);
    const same = Object.keys(ed).filter((k) => one[k] === ed[k]);
    if (same.length !== 2 || Object.values(ed).includes(one[Object.keys(one)[0]])) return 'an edit to one slot moved other ids: ' + JSON.stringify([one, ed]);
    const dup = M.cond.heroSlots([B, B], null).filter((r) => r.slot.action.id === 'turning_cut').map((r) => r.rule);
    if (dup.length !== 2 || dup[0] === dup[1]) return 'two identical slots share an id: ' + dup;
    /* A stamped id wins over the hash, so the server's id is what the engine reports. */
    return M.cond.heroSlots([ab('turning_cut', [], 'and', 'srv1')], null)[0].rule === 'srv1' ? null : 'the stored id was not kept';
  },
  /* THE BAR / STOP RULES CHANGE MID-HUNT: state keyed by id survives a move, an id that is gone is dropped. */
  'rekey': (M) => {
    const h = hero(M, 1, 12, 3, { mana: 10, maxMana: 100 });
    const inst = instOf(M, world(M, [h]));
    const keep = { id: 'keep', conditions: [c('self_mana_pct', 'lt', 20)], forMs: 60000 };
    const gone = { id: 'gone', conditions: [c('self_mana_pct', 'lt', 30)], forMs: 60000 };
    const r = heroRow(M, { slots: rows([ab('turning_cut', [], 'and', 'w1'), ab('power_strike', [], 'and', 'w2')]), stopRules: M.cond.heroStopRules([keep, gone]) });
    inst.heroes = { 1: r };
    h.ruleWait = { ability: 'w1:mana', consume: 'zz:busy' };
    const sc = subStep(0);
    for (let i = 0; i < 5; i++) { sc.atMs = i * 100; M.cond.checkStopRules(inst, sc); }
    if (!h.ruleHold || h.ruleHold.keep !== 500 || h.ruleHold.gone !== 500) return 'holds before the edit ' + JSON.stringify(h.ruleHold);
    if (!h.ruleWait || h.ruleWait.ability !== 'w1:mana' || h.ruleWait.consume) return 'a wait on a rule that is not on the bar survived: ' + JSON.stringify(h.ruleWait);
    /* The player reorders the stop rules, drops one, and moves w1 to the end of the bar. */
    r.stopRules = M.cond.heroStopRules([keep]);
    r.slots = rows([ab('power_strike', [], 'and', 'w2'), ab('turning_cut', [], 'and', 'w1')]);
    sc.atMs = 500; M.cond.checkStopRules(inst, sc);
    if (!h.ruleHold || h.ruleHold.keep !== 600 || 'gone' in h.ruleHold) return 'after the edit holds are ' + JSON.stringify(h.ruleHold);
    if (!h.ruleWait || h.ruleWait.ability !== 'w1:mana') return 'the moved rule lost its wait: ' + JSON.stringify(h.ruleWait);
    r.slots = rows([ab('power_strike', [], 'and', 'w2')]);
    sc.atMs = 600; M.cond.checkStopRules(inst, sc);
    return h.ruleWait === null ? null : 'a wait on a removed rule survived: ' + JSON.stringify(h.ruleWait);
  },
  /* THE BAR'S ROWS ARE READ ONCE (lane/engine-cold-cost): kept by the bar itself, so a new bar, and a bar grown in place, is read again. */
  'lane-rows': (M) => {
    const bar = rows([ab('turning_cut', [], 'and', 'w1'), ab('power_strike', [], 'and', 'w2')]);
    const h = { slots: bar };
    const ids = (lane) => M.cond.slotsFor(h, lane).map((r) => r.rule).join();
    if (ids('ability') !== 'w1,w2' || ids('consume') !== '') return 'the bar reads ' + ids('ability') + ' / ' + ids('consume');
    if (M.cond.slotsFor(h, 'ability') !== M.cond.slotsFor(h, 'ability')) return 'one bar is read twice';
    h.slots = rows([ab('power_strike', [], 'and', 'w2')]);
    if (ids('ability') !== 'w2') return 'a new bar answers the old rows: ' + ids('ability');
    h.slots.push(bar[0]);
    return ids('ability') === 'w2,w1' ? null : 'a bar grown in place answers the old rows: ' + ids('ability');
  },
  /* ONE PACK FOR EVERY GROUP (Tyler 2026-11-08: "the difficulty should be unchanged"): a monster spawns at its row's HP for 1, 2, 3 or 4
     heroes and pays its row's whole kill: XP, every drop chance (a sure one too) and the Hearthfind, untouched. */
  'whole-kill': (M) => {
    const row = M.MONSTERS.drain_rat;
    for (const n of [1, 2, 3, 4]) {
      const w = M.spawn.newHuntWorld(openGround([{ monster: 'drain_rat', x: 16, y: 5 }]), openGrid(M),
        Array.from({ length: n }, () => ({ role: 'tank', maxHp: 100, acc: 900, maxHit: 5, def: 1 })));
      const m = w.units.find((u) => u.side === 'mon');
      if (m.maxHp !== row.hp || 'yieldPm' in m) return n + ' heroes: the monster spawned at ' + m.maxHp + ' HP (the row ' + row.hp + ')' + ('yieldPm' in m ? ' carrying a yield share' : '');
    }
    const ch = M.drops.effectiveDropChance({ ch: 0.2 }); const sure = M.drops.effectiveDropChance({ ch: 1 });
    if (Math.abs(ch - 0.2) > 1e-9 || sure !== 1) return 'drop chances read ' + ch + ' / ' + sure + ', the rows say 0.2 / 1';
    const src = readFileSync(join(M.root, 'src/core/hunt-rewards.js'), 'utf8');
    if (/rng\.chance\(y\)|yieldMult/.test(src)) return 'a kill\'s drops or Hearthfind still read a yield share';
    /* the paid kill, alone: its share before bonuses is the row's whole XP */
    const h = hero(M, 1, 12, 3, { role: 'tank' }); const r = mon(M, 10, 0, 13, 3, { kind: 'drain_rat', hp: 1, maxHp: row.hp });
    const inst = instOf(M, world(M, [h, r])); const sc = subStep(0);
    M.damage.landHit(inst, sc, h, r, 50, null, null);
    const raw = sc.events.filter((e) => e.type === 'xp').reduce((a, e) => a + e.raw, 0);
    return raw === row.xp ? null : 'a lone hero\'s kill paid a share of ' + raw + ' XP, the row says ' + row.xp;
  },
  /* EVERY HERO WALKS EVERY POCKET (Tyler 2026-11-08): a lone hero's route is the ground's, the Rat King's hall included (a warning, never a gate). */
  'every-route': (M) => {
    const sewer = M.grounds.HUNT_GROUNDS.millrace_sewer;
    const king = sewer.pockets.findIndex((p) => p.spawns.some((x) => x.monster === 'rat_king'));
    if (king < 0 || !sewer.route.includes(king)) return 'the King\'s hall is not on the Sewer\'s route';
    /* A lone hero that cannot fall walks the real sewer until its route loops twice: it pulls the King's hall. */
    const { ground, grid } = M.hg.huntGroundOf('millrace_sewer');
    const w = M.spawn.newHuntWorld(ground, grid, [{ role: 'tank', maxHp: 1e7, hp: 1e7, acc: 1000, maxHit: 400, def: 50 }]);
    const pulls = [];
    for (let i = 0; i < 1500 && w.runs < 2; i++) {
      const r = M.worldstep.stepSwing(w, { ground, grid, heroes: {}, swingMs: 2000, atMs: T0 + i * 2000, rng: M.rng.createRng(M.rng.hashSeed('route', i)) });
      for (const e of r.events) if (e.type === 'pull') pulls.push(e.pocket);
    }
    return w.runs >= 2 && pulls.includes(king) ? null : 'a lone hunt pulled ' + pulls.join(',') + ' (runs ' + w.runs + '), never the King\'s hall ' + king;
  },
  'metrics-misc': (M) => {
    const h = hero(M, 1, 12, 3, { target: 10 });
    const boss = mon(M, 10, 0, 13, 3, { kind: 'rat_king', target: 1, statuses: [{ s: 'bleed', src: 1, left: 1000, next: 1000, scale: 1000 }] });
    const inst = instOf(M, world(M, [h, boss]));
    const r = heroRow(M, { session: { bag: { cooked_shrimp: { loaded: 7 }, iron_arrows: { loaded: 3 } } }, ammo: 'iron_arrows' });
    const holds = (cond, s) => M.cond.holds({ inst, u: h, h: r, slot: s || ab('power_strike') }, cond);
    const bad = [
      [c('target_is_boss', 'eq', true), true], [c('target_is_boss', 'eq', false), false],
      [c('item_qty', 'eq', 7, 'food'), true], [c('item_qty', 'eq', 3, 'ammo'), true],
      [c('effect_missing', 'has_effect', 'bleed', 'target'), true], [c('effect_missing', 'lacks_effect', 'bleed', 'self'), true],
      [c('effect_missing', 'lacks_effect', 'bleed', 'ally'), true],
    ].filter(([cond, want]) => holds(cond) !== want);
    if (holds(c('item_qty', 'eq', 7, 'item'), slot('consume', 'cooked_shrimp')) !== true) bad.push(['the slot item of a food slot']);
    /* a store food's slot spends the hero's own version of it first, so that is its stock (the owner, 2026-12-23) */
    if (holds(c('item_qty', 'eq', 7, 'item'), slot('consume', 'salted_shrimp')) !== true) bad.push(['the own version of a store food slot']);
    return bad.length ? 'wrong: ' + JSON.stringify(bad) : null;
  },
  /* WAVE 3'S TEST (lane/moves-wave-3, 23-spell-audit.md section 7): my own target is winding up, a spell or a heavy blow (its persisted
     `cast` with time left), the moment Stagger and Parry answer. Another monster's wind-up, a landed one, or no target reads false. */
  'winding-up-metric': (M) => {
    const h = hero(M, 1, 12, 3, { target: 10 });
    const windup = (left) => ({ s: 'heavy_blow', ms: 1600, left, kind: 'cone', x: 13, y: 3, dx: -1, dy: 0, r: 0, len: 2 });
    const rat = mon(M, 10, 0, 13, 3, { target: 1, cast: windup(800) });
    const other = mon(M, 11, 0, 13, 4, { target: 1, cast: null });
    const inst = instOf(M, world(M, [h, rat, other]));
    const holds = (cond) => M.cond.holds({ inst, u: h, h: null, slot: ab('stagger'), atMs: 1000 }, cond);
    if (!holds(c('target_winding_up', 'eq', true)) || holds(c('target_winding_up', 'eq', false))) return 'my target winding up read as not';
    rat.cast = windup(0);
    if (holds(c('target_winding_up', 'eq', true))) return 'a wind-up with no time left read as winding up';
    rat.cast = null; other.cast = windup(800);
    if (holds(c('target_winding_up', 'eq', true))) return 'another monster\'s wind-up read as my target\'s';
    h.target = 11;
    if (!holds(c('target_winding_up', 'eq', true))) return 'the other monster, now my target, did not read as winding up';
    h.target = null;
    return holds(c('target_winding_up', 'eq', true)) ? 'no target read as winding up' : null;
  },
  /* THE ROADS' FOUR BAR TESTS (lane/bar-metrics, 18-roads-review §3 item 4): my target's health, a running Hunter's Mark, the stacks
     of a stacking status on it, and my last move on the slot's own lane (any lane for a supply slot or a stop rule). */
  'roads-metrics': (M) => {
    const h = hero(M, 1, 12, 3, { target: 10 });
    const rat = mon(M, 10, 0, 13, 3, { hp: 25, maxHp: 100, target: 1, markPm: 200, markUntil: 5000,
      statuses: [0, 1, 2].map(() => ({ s: 'bleed', src: 1, left: 3000, next: 1000, scale: 1000 })) });
    const inst = instOf(M, world(M, [h, rat]));
    const holds = (cond, o) => M.cond.holds(Object.assign({ inst, u: h, h: null, slot: ab('power_strike'), atMs: 4000 }, o || {}), cond);
    const bad = [
      [c('target_hp_pct', 'lt', 30), true], [c('target_hp_pct', 'lt', 25), false], [c('target_hp_pct', 'lte', 25), true],
      [c('target_marked', 'eq', true), true], [c('target_marked', 'eq', false), false],
      [c('target_stacks', 'gte', 3, 'bleed'), true], [c('target_stacks', 'gte', 4, 'bleed'), false], [c('target_stacks', 'eq', 3), true],
      [c('last_move', 'ne', 'rend'), true], [c('last_move', 'eq', 'rend'), false],
    ].filter(([cond, want]) => holds(cond) !== want);
    if (bad.length) return 'wrong: ' + JSON.stringify(bad);
    /* a Mark is read against the sub-step's instant, as damage.js reads it: run out at 5000, and no instant reads no Mark */
    if (holds(c('target_marked', 'eq', true), { atMs: 5000 }) || holds(c('target_marked', 'eq', true), { atMs: undefined })) return 'a run-out Mark, or one read with no instant, still holds';
    /* no target: nobody (a percent and a Mark fail), no stacks */
    h.target = null;
    if (holds(c('target_hp_pct', 'lt', 101)) || holds(c('target_marked', 'eq', false)) === false || !holds(c('target_stacks', 'eq', 0, 'bleed'))) return 'no target read as a target';
    h.target = 10;
    /* THE LAST MOVE by lane: an offense slot reads the last offense cast (a Mark between two strikes breaks no rotation), a supply slot
       and a stop rule the last cast of any lane */
    h.lastMove = { offense: 'stagger', support: 'hunters_mark', any: 'hunters_mark' };
    if (!holds(c('last_move', 'eq', 'stagger'))) return 'an offense slot did not read the last offense move';
    if (!holds(c('last_move', 'eq', 'hunters_mark'), { slot: slot('consume', 'cooked_shrimp') })) return 'a supply slot did not read the last move of any lane';
    /* the engine writes it: a fired cast is the last move on its lane and on any lane */
    const sc = Object.assign(subStep(7000), { rng: M.rng.createRng(M.rng.hashSeed('roads', 1)) });
    const r = heroRow(M, {});
    inst.heroes = { 1: r };
    h.mana = 100;
    M.abilities.fire(inst, h, { row: M.AD.ABILITIES.power_strike, target: rat, lines: [] }, sc);
    if (JSON.stringify(h.lastMove) !== JSON.stringify({ offense: 'power_strike', support: 'hunters_mark', any: 'power_strike' })) return 'a cast wrote ' + JSON.stringify(h.lastMove);
    /* the bar check: the four as written, and the bounds */
    const p = (cond) => M.cond.slotProblem(ab('power_strike', [cond]));
    const ok = [c('target_hp_pct', 'lt', 30), c('target_marked', 'eq', true), c('target_stacks', 'gte', 3, 'bleed'), c('last_move', 'eq', 'rend')].map(p).filter(Boolean);
    if (ok.length) return 'the bar refused a Roads test: ' + JSON.stringify(ok);
    const refused = [[c('last_move', 'eq', 'meteor'), 'bad_value'], [c('last_move', 'gt', 'rend'), 'bad_op'], [c('target_stacks', 'gte', 6, 'bleed'), 'bad_value'],
      [c('target_stacks', 'gte', 1, 'chill'), 'bad_subject'], [c('target_marked', 'eq', 1), 'bad_value']]
      .filter(([cond, why]) => (p(cond) || {}).error !== why);
    if (refused.length) return 'the bar took a bad Roads test: ' + JSON.stringify(refused.map(([cond]) => [cond, p(cond)]));
    return M.cond.stopRulesProblem([{ conditions: [c('target_hp_pct', 'lt', 10), c('last_move', 'eq', 'mend')], join: 'or', forMs: 0 }]) ? 'a stop rule refused target health or the last move' : null;
  },
  /* A ROTATION THE BAR COULD NOT MAKE (18-roads-review-design 4.4, "Needs rotation"): the Ranger's two strikes, each only when it was not
     the last, alternate; a Mark rides the support lane between them. One run whole and one cut into windows every 2 s are identical,
     so the last move and the Mark survive a settle cut (a viewed hunt and a closed one are the one hunt). */
  'roads-rotation-span': (M) => {
    const o = { spanMs: 60000, rangerBag: { chalked_fire_rune: { loaded: 50 } },
      rangerAbilities: [ab('hunters_mark'), ab('precision_shot', [c('last_move', 'ne', 'precision_shot')]), ab('flame_volley', [c('last_move', 'ne', 'flame_volley')])] };
    const whole = runParty(M, [], o);
    const cut = runParty(M, [2000, 4000, 6000, 10000, 14000, 20000, 30000, 44000], o);
    const ranger = whole.unit('b-ranger');
    const strikes = whole.events.filter((e) => e.type === 'cast' && e.u === ranger && (e.ability === 'precision_shot' || e.ability === 'flame_volley')).map((e) => e.ability);
    const marks = whole.events.filter((e) => e.type === 'cast' && e.u === ranger && e.ability === 'hunters_mark').length;
    if (strikes.filter((a) => a === 'precision_shot').length < 2 || strikes.filter((a) => a === 'flame_volley').length < 2 || !marks) return 'too few casts to judge: ' + strikes.join() + ' marks ' + marks;
    if (strikes.some((a, i) => i && a === strikes[i - 1])) return 'the strikes did not alternate: ' + strikes.join();
    return whole.key === cut.key ? null : 'a settle cut changed the rotation';
  },
  /* THE AREA SPELLS' CONDITIONS (Tyler 2026-11-08; the board's "2026-11-08 Area spells" §2b test cases). */
  'area-spell-metrics': (M) => {
    const a = hero(M, 1, 12, 3, { hp: 100, maxHp: 200, target: 10 }), b = hero(M, 2, 12, 5, { hp: 300, maxHp: 400, target: 11 });
    const wolf = mon(M, 10, 0, 13, 3, { kind: 'small_wolf', target: 1 }), slime = mon(M, 11, 0, 13, 5, { kind: 'slime', target: 2 });
    const w = world(M, [a, b, wolf, slime]);
    w.phase = 'fight';
    const inst = instOf(M, w);
    const holds = (u, cond, s) => M.cond.holds({ inst, u, h: null, slot: s || ab('power_strike') }, cond);
    /* the party's HP, pooled: 400 of 600, 67% */
    if (!holds(a, c('party_hp_pct', 'lt', 70)) || holds(a, c('party_hp_pct', 'lt', 60))) return 'the party\'s 400 / 600 HP is not 67%';
    /* in a fight: the fight phase with a monster on the party; walking between pockets, or nobody engaged, it is not */
    if (!holds(a, c('in_fight', 'eq', true))) return 'a pull with monsters on the party is not a fight';
    w.phase = 'travel';
    if (holds(a, c('in_fight', 'eq', true)) || !holds(a, c('in_fight', 'eq', false))) return 'walking between pockets reads as a fight';
    w.phase = 'fight'; wolf.target = null; slime.target = null;
    if (holds(a, c('in_fight', 'eq', true))) return 'a fight phase with nobody engaged reads as a fight';
    wolf.target = 1; slime.target = 2;
    /* a ring on hero A's tile (a live cast, marks.js): A's own count 1, B's 0, anyone 1; 0 the sub-step after it lands */
    wolf.cast = { s: 'x', ms: 1600, left: 800, kind: 'ring', x: 13, y: 3, dx: 0, dy: 0, r: 1, len: 0 };
    const cast = (u, subject) => [0, 1, 2].find((n) => holds(u, c('enemy_casting', 'eq', n, subject)));
    if (cast(a, 'self') !== 1 || cast(b, 'self') !== 0 || cast(b, 'any') !== 1) return 'casting at me / anyone reads ' + [cast(a, 'self'), cast(b, 'self'), cast(b, 'any')];
    wolf.cast = { s: 'x', ms: 1600, left: 800, kind: 'group', x: 13, y: 3, dx: 0, dy: 0, r: 0, len: 0 };
    if (cast(b, 'self') !== 1) return 'a group strike is not casting at every hero';
    wolf.cast = null;
    if (cast(a, 'self') !== 0 || cast(a, 'any') !== 0) return 'a landed cast still counts';
    wolf.cast = { s: 'x', ms: 1600, left: 800, kind: 'ring', x: 13, y: 3, dx: 0, dy: 0, r: 1, len: 0 }; wolf.alive = false;
    if (cast(a, 'self') !== 0) return 'a fallen caster still casts';
    wolf.alive = true; wolf.cast = null;
    /* the slot's element against its aim (else my target): Fireball (ember) at a Wolf Cub (weak to ember) and a Slime (half
       from ember); Precision Shot has no element: neither */
    const fb = ab('fireball'), ps = ab('precision_shot');
    if (!holds(a, c('target_weak', 'eq', true), fb) || holds(a, c('target_resists', 'eq', true), fb)) return 'Fireball at a Wolf Cub is not weak-to';
    if (!holds(b, c('target_resists', 'eq', true), fb) || holds(b, c('target_weak', 'eq', true), fb)) return 'Fireball at a Slime is not resisted';
    if (holds(a, c('target_weak', 'eq', true), ps) || holds(b, c('target_resists', 'eq', true), ps) || !holds(b, c('target_resists', 'eq', false), ps)) return 'a slot with no element read as weak or resisted';
    /* an aim an earlier condition found outranks the hero's own target */
    const cx = { inst, u: a, h: null, slot: fb, aim: slime, ally: null };
    if (!M.cond.holds(cx, c('target_resists', 'eq', true))) return 'the slot\'s aim was not judged before the hero\'s target';
    /* a monster that takes ember in full (a Giant Rat) is neither weak to Fireball nor resists it */
    const rat = mon(M, 12, 0, 20, 9, { kind: 'rat' });
    const ratCx = (m) => M.cond.holds({ inst, u: a, h: null, slot: fb, aim: rat, ally: null }, c(m, 'eq', true));
    if (ratCx('target_weak') || ratCx('target_resists')) return 'a neutral element read as weak or resisted';
    /* a stop rule may read the party, the fight and a cast, never a slot-only element test */
    if (M.cond.stopRulesProblem([{ conditions: [c('party_hp_pct', 'lt', 50), c('enemy_casting', 'gte', 1, 'any'), c('in_fight', 'eq', true)], join: 'and', forMs: 0 }])) return 'a stop rule refused the party, the fight or a cast';
    return M.cond.stopRulesProblem([{ conditions: [c('target_weak', 'eq', true)], join: 'and', forMs: 0 }]) ? null : 'a stop rule took a slot-only element test';
  },
  /* A LINE through its best aim and a RING round the hero (abilities.js areaSpec, conditions.js shapedAim): the count enemies_in_aoe
     reads and the aim a cast takes. Synthetic rows: the designer's rows land in lane 2. */
  'line-and-ring-aims': (M) => {
    const h = hero(M, 1, 9, 5, { role: 'ranger', target: 14 });
    /* three rats in a row east of the hero, one off the line, one ignored on it */
    const ms = [[10, 5], [11, 5], [12, 5], [11, 7], [13, 5]].map(([x, y], i) => mon(M, 10 + i, 0, x, y, { target: 1, kind: i === 4 ? 'slime' : 'rat' }));
    const inst = instOf(M, world(M, [h, ...ms]), openGround([]));
    inst.grid = openGrid(M);
    const line = { target: 'line', len: 4 }, ring = { target: 'ring', maxHits: 2 };
    const l = M.cond.shapedAim(inst, h, 7, line, null);
    if (!l || l.count !== 4 || l.aim.id !== 14) return 'a 4-long line counts ' + (l && l.count) + ' at ' + (l && l.aim.id) + ', want 4 at the hero\'s own target';
    const ign = M.cond.shapedAim(inst, h, 7, line, { ignore: ['slime'], action: { type: 'ability', id: 'x' } });
    if (!ign || ign.aim.id === 14 || ign.count !== 4) return 'an ignored monster was the aim or left the count: ' + JSON.stringify(ign && { id: ign.aim.id, n: ign.count });
    const short = M.cond.shapedAim(inst, h, 7, { target: 'line', len: 1 }, null);
    if (!short || short.count !== 1 || short.aim.id !== 10) return 'a 1-long line reaches past its first tile: ' + JSON.stringify(short && { id: short.aim.id, n: short.count });
    /* the ring beside the hero: rats at (10, 5) only; capped by maxHits when more stand there */
    const r1 = M.cond.shapedAim(inst, h, 1, ring, null);
    if (!r1 || r1.count !== 1 || r1.aim.id !== 10) return 'the ring beside the hero counts ' + (r1 && r1.count);
    ms[3].x = 10; ms[3].y = 4; ms[1].x = 10; ms[1].y = 6;
    const r3 = M.cond.shapedAim(inst, h, 1, ring, null);
    return r3 && r3.count === 2 ? null : 'a ring of maxHits 2 counts ' + (r3 && r3.count) + ' of three beside';
  },
  'stop-rule': (M) => {
    const h = hero(M, 1, 12, 3, { mana: 10, maxMana: 100 });
    const inst = instOf(M, world(M, [h]));
    const r = heroRow(M, { stopRules: M.cond.heroStopRules([{ id: 'low_mana', conditions: [c('self_mana_pct', 'lt', 20)], join: 'and', forMs: 1000 }]) });
    inst.heroes = { 1: r };
    const sc = subStep(0);
    for (let i = 0; i < 5; i++) { sc.atMs = i * 100; M.cond.checkStopRules(inst, sc); }
    h.mana = 50; sc.atMs = 500; M.cond.checkStopRules(inst, sc);
    if (h.ruleHold !== null || typeof r.hs.ruleStop === 'string') return 'a break did not reset the hold: ' + JSON.stringify(h.ruleHold);
    h.mana = 10;
    for (let i = 0; i < 9; i++) { sc.atMs = 600 + i * 100; M.cond.checkStopRules(inst, sc); }
    if (typeof r.hs.ruleStop === 'string') return 'the rule fired after 900 ms of a 1000 ms hold';
    sc.atMs = 1500; M.cond.checkStopRules(inst, sc);
    if (r.hs.ruleStop !== 'low_mana' || !sc.events.some((e) => e.type === 'rule_stop' && e.rule === 'low_mana')) return 'the rule did not fire at 1000 ms held';
    return M.AR.endReasonAt(r.hs, 2000) === 'rule' ? null : 'the end order does not end a met stop rule: ' + M.AR.endReasonAt(r.hs, 2000);
  },
  /* The Druid's stop rule (always true, held 5 s) ends ITS hunt `rule`, the others hunt on; cut into windows
     every 2 s (shorter than the hold) the instance is identical, so the hold survives a settle cut. */
  'stop-rule-span': (M) => {
    const o = { spanMs: 20000, druidStop: [{ conditions: [c('self_mana_pct', 'lt', 101)], join: 'and', forMs: 5000 }] };
    const whole = runParty(M, [], o);
    const cut = runParty(M, [2000, 4000, 6000, 8000, 10000, 12000], o);
    const e = whole.ended.find((x) => x.reason === 'rule');
    if (!e || whole.ended.length !== 1) return 'the druid did not end alone on its rule: ' + JSON.stringify(whole.ended);
    if (!whole.members.find((m) => m.key === 'c-druid').hs.endedReason) return 'the druid\'s session is not ended';
    return whole.key === cut.key ? null : 'a settle cut changed when the stop rule fired: ' + JSON.stringify(cut.ended);
  },
  density: (M) => {
    const g = M.grounds.HUNT_GROUNDS.millrace_sewer;
    const got = [M.grounds.densityFor(g, 1, 16), M.grounds.densityFor(g, 3, 16), M.grounds.densityFor(g, 4, 9), M.grounds.densityFor(g, 1, 0)].join();
    if (got !== '8,10,9,0') return 'densityFor answered ' + got + ' (want an over-max pick clamped to 8 solo, 10 for three; a pick under the max kept; none = as built)';
    for (const row of Object.values(M.grounds.HUNT_GROUNDS)) {
      if (!row.densityMax || row.densityMax.some((v) => v < M.grounds.DENSITY_FULL_BOX)) return row.id + ' allows less than a full box: ' + row.densityMax;
    }
    const pack = (d) => {
      const w = M.spawn.newHuntWorld(openGround(BLOCK('rat').slice(0, 4)), openGrid(M), [{ role: 'tank', maxHp: 100, acc: 900, maxHit: 5, def: 1, density: d }]);
      return w.units.filter((u) => u.side === 'mon').map((u) => u.x + ',' + u.y).join(' ');
    };
    const one = pack(0).split(' ').length; const two = pack(8).split(' ').length;
    if (one !== 4 || two !== 8) return 'density 0 / 8 spawned ' + one + ' / ' + two + ' monsters, want 4 (as built) / 8';
    return pack(8) === pack(8) ? null : 'a density-8 pack is not placed deterministically';
  },
  /* Tyler 2026-10-18: a FULL BOX. At density 8 the pack fills all eight tiles round a tank that holds still. */
  'full-box': (M) => {
    const ground = openGround([{ monster: 'drain_rat', x: 18, y: 5 }], { start: [[14, 5]] });
    const grid = openGrid(M);
    const w = M.spawn.newHuntWorld(ground, grid, [{ role: 'tank', maxHp: 1000000, hp: 1000000, acc: 0, maxHit: 1, def: 0, density: 8,
      settings: { chase: false, dist: 1 } }]);
    const mons = w.units.filter((u) => u.side === 'mon');
    if (mons.length !== 8) return 'density 8 spawned ' + mons.length;
    /* Already pulled: the pack is on the tank, which holds (chase off, distance 1). */
    const tank = w.units.find((u) => u.side === 'hero');
    w.phase = 'fight'; w.packs[0].aggro = true; w.packs[0].holder = tank.id;
    for (const m of mons) { m.hp = m.maxHp = 1000000; m.target = tank.id; }
    for (let s = 0; s < 20; s++) M.worldstep.stepSwing(w, { ground, grid, heroes: {}, swingMs: 2000, atMs: T0 + s * 2000, rng: M.rng.createRng(M.rng.hashSeed('box', s)) });
    const k = w.units.find((u) => u.side === 'hero');
    if (k.x !== 14 || k.y !== 5) return 'the tank moved to ' + k.x + ',' + k.y;
    const around = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      around.push(w.units.some((u) => u.side === 'mon' && u.alive && u.x === k.x + dx && u.y === k.y + dy) ? 1 : 0);
    }
    const n = around.reduce((a, b) => a + b, 0);
    return n === 8 && w.units.filter((u) => u.side === 'mon' && u.alive).every((m) => m.target === k.id) ? null
      : 'after 40 s only ' + n + ' of the 8 tiles round the tank hold a monster (' + around.join('') + ')';
  },
  /* ONE PACK FOR EVERY GROUP: the same HP for 1, 2 and 4 heroes, and no ground row carries the old party scale. */
  'one-pack': (M) => {
    const hp = (n) => {
      const w = M.spawn.newHuntWorld(openGround([{ monster: 'drain_rat', x: 16, y: 5 }]), openGrid(M),
        Array.from({ length: n }, () => ({ role: 'tank', maxHp: 100, acc: 900, maxHit: 5, def: 1 })));
      return w.units.find((u) => u.side === 'mon').maxHp;
    };
    const got = [1, 2, 4].map(hp).join();
    if (got !== [1, 2, 4].map(() => M.MONSTERS.drain_rat.hp).join()) return 'packs spawned at ' + got + ' HP for 1, 2 and 4 heroes, the row says ' + M.MONSTERS.drain_rat.hp;
    const scaled = Object.values(M.grounds.HUNT_GROUNDS).filter((g) => 'partyScale' in g).map((g) => g.id);
    return scaled.length ? 'grounds still carry a party scale: ' + scaled.join(', ') : null;
  },
  'party-acceptance': (M) => {
    const whole = runParty(M, []);
    const cut = runParty(M, [10000, 26000, 50000, 90000]);
    if (whole.key !== cut.key) return 'the instance cut into windows (the away path) differs from one span';
    const ev = whole.events;
    const ranger = whole.unit('b-ranger'); const druid = whole.unit('c-druid'); const knight = whole.unit('a-knight'); const sorc = whole.unit('d-sorc');
    const shots = ev.filter((e) => e.type === 'shot' && e.u === ranger);
    const havoc = shots.filter((e) => e.item === HAVOC); const burst = shots.filter((e) => e.item === BURST);
    const rm = whole.members.find((m) => m.key === 'b-ranger');
    if (havoc.length !== 6 || rm.hs.bag[HAVOC].left !== 0) return 'the 5x5 slot shot ' + havoc.length + ' of 6, ' + rm.hs.bag[HAVOC].left + ' left';
    if (!burst.length || 500 - rm.hs.bag[BURST].left !== burst.length) return 'the 3x3 slot shot ' + burst.length + ' and spent ' + (500 - rm.hs.bag[BURST].left);
    /* Each shot's footprint IS the metric it was chosen on: a 5x5 at 4+, a 3x3 at 2+. */
    if (havoc.some((e) => e.hits < 4) || burst.some((e) => e.hits < 2)) return 'a shot fired under its threshold: ' + JSON.stringify(shots.filter((e) => e.hits < (e.item === HAVOC ? 4 : 2)).slice(0, 2));
    if (!havoc.some((e) => e.hits >= 4) || havoc.some((e) => e.rule !== 'havoc')) return 'the 5x5 shots did not hit 4+ under rule havoc: ' + JSON.stringify(havoc.slice(0, 2));
    const lastHavoc = havoc[havoc.length - 1].atMs;
    if (!burst.some((e) => e.atMs > lastHavoc && e.rule === 'burst')) return 'the 3x3 slot never took over after the 5x5 ran out';
    const heals = ev.filter((e) => e.type === 'heal' && e.u === druid);
    if (!heals.length || heals.some((e) => e.t !== knight)) return 'the druid healed ' + JSON.stringify(heals.map((e) => e.t)) + ' (the knight is ' + knight + ')';
    const casts = ev.filter((e) => e.type === 'cast' && e.u === sorc && e.ability === 'fireball');
    if (!casts.length) return 'the sorcerer never cast fireball';
    for (const k of casts) {
      const hits = ev.filter((e) => e.type === 'dmg' && e.u === sorc && e.atMs === k.atMs && e.ability === 'fireball').length;
      if (hits < 3) return 'a fireball at density ' + hits + ' (the rule says 3+)';
    }
    /* XP and loot settled ONCE: every monster kill is one tally kill and one bestiary count, never twice. */
    const monKills = ev.filter((e) => e.type === 'kill' && whole.w.units.every((u) => u.id !== e.t || u.side === 'mon')).length;
    const tallied = whole.members.reduce((a, m) => a + m.hs.tally.kills, 0);
    return monKills > 0 && tallied === monKills * whole.members.length ? null
      : 'kills: ' + monKills + ' monster kill events, tallies sum ' + tallied + ' over ' + whole.members.length + ' members';
  },
  /* Both with today's neutral staff blow and with the Healer's POISON (the sim's element): every cellar and first-sewer
     monster takes half of it (vermin, Tyler 2026-11-06: no immunities, so no solo Healer floor either). */
  'solo-healer': (M) => {
    for (const [seed, el] of [[1, ''], [2, ''], [1, 'poison'], [2, 'poison']]) {
      const tag = 'seed ' + seed + (el ? ' (' + el + ')' : '');
      const cellar = freshHealer(M, 'mill_cellar', 10, seed, null, el);
      const ce = cellar.events;
      const spawned = M.grounds.HUNT_GROUNDS.mill_cellar.pockets.reduce((a, p) => a + p.spawns.length, 0);
      if (ce.some((e) => e.type === 'wipe') || ce.some((e) => e.type === 'death')) return tag + ': a fresh solo healer died in the cellar';
      if (!ce.some((e) => e.type === 'pull' && e.pocket === 1) || ce.filter((e) => e.type === 'kill').length < spawned) return tag + ': the cellar was not cleared';
      /* The Thicket is a fresh solo hero's first real ground (Tyler 10-21); the Sewer is a party's: each is held at its own floor. */
      for (const [huntId, level] of [['meadowbrook_thicket', 5], ['millrace_sewer', 8]]) {
        const next = freshHealer(M, huntId, 10, seed, null, el, level);
        const second = next.events.filter((e) => e.type === 'pull').find((e) => e.pocket !== 0);
        if (!second) return tag + ': ' + huntId + '\'s first pocket was never cleared in 10 minutes at Level ' + level;
        const fell = next.events.find((e) => e.type === 'wipe' && e.atMs < second.atMs);
        if (fell) return tag + ': the healer fell in ' + huntId + '\'s first pocket at ' + (fell.atMs - T0) + ' ms';
      }
    }
    return null;
  },
  /* The SETTLE clamps an over-max pick (the stored 4) to the ground's solo max (the sewer's 2): its first pocket spawns twice. */
  /* Tyler P1: the Healer's default rule set (an empty bar) heals first and attacks only when nobody needs healing and it holds the mana (rule-subjects.js SICKNESS_WHEN). */
  'healer-default-rules': (M) => {
    const setup = M.heroSetup({ weaponType: M.roleWeaponOf(M.ITEMS.apprentice_staff), options: { role: 'healer' }, bar: [], partyRoles: [] });
    const run = (allyHp, mana) => {
      const d = hero(M, 1, 6, 3, { role: 'healer', hp: 135, maxHp: 135, mana: mana ?? 300, maxMana: 300 });
      const k = hero(M, 2, 8, 3, { role: 'tank', hp: allyHp, maxHp: 100 });
      const ms = [[9, 3], [10, 3]].map(([x, y], i) => mon(M, 10 + i, 0, x, y, { target: 2, hp: 500, maxHp: 500 }));
      const inst = instOf(M, world(M, [d, k, ...ms]));
      inst.heroes = { 1: heroRow(M, { range: 7, slots: setup.slots, session: { runes: true, bag: { chalked_poison_rune: { loaded: 5 }, ...HEAL_RUNES } } }) };
      const sc = subStep(0); sc.rng = M.rng.createRng(5);
      M.abilities.castAbilities(inst, sc);
      return sc.events.filter((e) => e.type === 'cast').map((e) => e.ability).join();
    };
    /* the reserve (rule-subjects.js SICKNESS_WHEN, 40% since lane/talents-ux): a third of its mana is kept for Greater Mend */
    const safe = run(95); const hurt = run(60); const spent = run(95, 100);
    if (spent) return 'with the tank at 95% and a third of its mana the healer cast ' + spent + ': the mana goes to Greater Mend first';
    return safe === 'green_sickness' && hurt === 'greater_mend' ? null : 'with the tank at 95% the healer cast ' + (safe || 'nothing') + '; at 60% ' + (hurt || 'nothing');
  },
  /* NO DEFAULT BAR HOLDS A SPELL IT CAN'T CAST, AND EVERY STYLE'S FIRST FIGHTS FIRE (designer 2026-11-05, lane/a-silent-triggers: a new
     Mage cast nothing for five minutes on a lone monster, and a new Healer's defaults sat struck from minute one). The kit carries no rune
     (Tyler 2026-10-23), so a caster's spells name their store runes and a weapon hero's rune spell is the player's choice ("A spell costs runes").
     Over every worn set of the kit, on the real settle:
     1. no dead slot: every default rune spell names a store row whose partner is its rune;
     2. the first pull fires: a cast of the style's own ability within 5 s of the first pull, the Cellar as built;
     3. a lone monster fires: the same within 30 s, on a Cellar copy with one monster a pocket;
     4. every slot earns its place: in 30 minutes at the Thicket's floor each default ability slot casts, but for WAITS_FOR_OTHERS. */
  /* THE DEFAULT RUNE SPELLS BY WAY (the balance audit's fix 7, lane/d-audit-fixes-sim 2026-11-19). Every recorded Ranger casts Flame Volley and no
     default bar did; measured (rule-subjects.js, above ROLE_RULES) a plain lone bow at Level 1-31 earns +11.6% Level XP with it and nets 5.3% more gold,
     so it stands last on the bow's set, on its family's Plain store rune. No tank or sword-alone way gets one (Tyler 2026-11-19: the sword and shield
     levels slow alone on purpose; a tank spell holds, it never speeds a lone tank up). */
  'default-rune-spells': (M) => {
    const set = (role) => M.RS.ROLE_RULES[role];
    /* (the crossbow's own rows follow the bow's on the Ranger's list; each weapon keeps its own, conditions.js placeBar) */
    const tail = set('ranger').filter((s) => M.AD.ABILITIES[s.action.id].disciplines.includes('ranged')).slice(-2).map((s) => s.action.id).join(', ');
    if (tail !== 'raking_shot, flame_volley') return 'the bow\'s default set ends ' + tail + ', not Raking Shot, Flame Volley';
    const v = set('ranger').find((s) => s.action.id === 'flame_volley');
    const rune = M.AD.ABILITIES.flame_volley.rune;
    if (!M.basics.BASIC_SUPPLIES.some((b) => b.id === v.action.store && b.partner === rune && b.price === 1)) return 'the bow\'s Flame Volley names ' + v.action.store + ', not its family\'s 1 g Plain store rune';
    /* no tank or sword-alone way gets a rune spell by default (Tyler 2026-11-19), nor the hammer (its Quarry Blow is the player's pick, as the
       sword's Flame Strike); the axes' Rend is on the melee set since the spell rule (Tyler 2026-11-21, 32-3: it is their one strike at one
       target once Power Strike and Cleave are gone), on its family's 1 g Plain rune, and only the axes hold it */
    for (const role of ['tank', 'melee_dps']) {
      const spells = set(role).filter((s) => M.AD.ABILITIES[s.action.id] && M.AD.ABILITIES[s.action.id].rune
        && M.AD.ABILITIES[s.action.id].disciplines.some((d) => ['shield', 'sword', 'club'].includes(d))).map((s) => s.action.id);
      if (spells.length) return 'the ' + role + ' default set casts a rune spell (' + spells.join(', ') + ') for a tank, a sword alone or a hammer: none gets one by default (Tyler 2026-11-19)';
    }
    const rend = set('melee_dps').find((s) => s.action.id === 'rend'), rr = M.AD.ABILITIES.rend;
    if (!rend || JSON.stringify(rr.disciplines) !== '["dual_axe"]' || !M.basics.BASIC_SUPPLIES.some((b) => b.id === rend.action.store && b.partner === rr.rune && b.price === 1)) return 'the axes\' Rend is not on the melee set on its 1 g Plain rune: ' + JSON.stringify(rend);
    return null;
  },
  /* THE AREA MOVES ON AN UNEDITED BAR (playtest v0.2.127 P1: a Level 14 sword, a Level 24 mage and a Level 36 party saw none).
     Every weapon key and role: a hero whose stored bar is empty holds every skill-unlock move of its discipline, but for the moves ruled
     off every default bar (OFF_THE_DEFAULT_BAR, the tank rune spells), which none holds, and the later half of a pair (abilities.js `pair`), which
     only the player puts on. */
  'area-moves-default': (M) => {
    const gated = Object.values(M.AD.ABILITIES).filter((r) => r.active && r.unlock && !r.universal);
    if (gated.length < 4) return 'CONTROL: ' + gated.length + ' unlock-gated moves, want the four area moves';
    const stale = Object.keys(OFF_THE_DEFAULT_BAR).filter((id) => !gated.some((r) => r.id === id));
    if (stale.length) return 'OFF_THE_DEFAULT_BAR names ' + stale.join(', ') + ', no skill-unlock move';
    for (const [k, rk] of Object.entries(M.roles.ROLE_KEYS)) for (const role of rk.roles) {
      const setup = M.heroSetup({ weaponType: k, options: { role }, bar: [], partyRoles: [] });
      const held = new Set(setup.slots.filter((r) => r.slot.action.type === 'ability').map((r) => r.slot.action.id));
      const miss = gated.filter((r) => r.disciplines.includes(rk.discipline) && !held.has(r.id) && !OFF_THE_DEFAULT_BAR[r.id] && !r.pair).map((r) => r.id);
      if (miss.length) return k + ' as ' + role + ': its default bar lacks ' + miss.join(', ');
      const late = [...held].filter((id) => M.AD.ABILITIES[id].pair);
      if (late.length) return k + ' as ' + role + ': its default bar chooses the later half of a pair for the player: ' + late.join(', ');
      const ruledOff = [...held].filter((id) => OFF_THE_DEFAULT_BAR[id]);
      if (ruledOff.length) return k + ' as ' + role + ': its default bar holds ' + ruledOff.join(', ') + ' (' + OFF_THE_DEFAULT_BAR[ruledOff[0]] + ')';
    }
    return null;
  },
  /* A boss's one answer is on the bar of a player who never opened it: each weapon type has one Counter (abilities.js `counter`), on its default set. A wand's is
     its other element (the boss lane's rule), so its bar holds a move of each. */
  'counter-default': (M) => {
    const rows = Object.values(M.AD.ABILITIES).filter((r) => r.active);
    for (const [k, rk] of Object.entries(M.roles.ROLE_KEYS)) for (const role of rk.roles) {
      const own = rows.filter((r) => r.disciplines.includes(rk.discipline));
      const held = M.heroSetup({ weaponType: k, options: { role }, bar: [], partyRoles: [] }).slots.filter((r) => r.slot.action.type === 'ability').map((r) => r.slot.action.id);
      if (rk.discipline === 'destruction') {
        const els = new Set(held.map((id) => M.AD.ABILITIES[id].element).filter(Boolean));
        if (!els.has('ember') || !els.has('frost')) return k + ': its default bar holds one element only: ' + [...els].join(', ');
        continue;
      }
      const c = own.filter((r) => r.counter);
      if (c.length !== 1) return k + ': ' + c.length + ' Counters, want one';
      if (!held.includes(c[0].id)) return k + ' as ' + role + ': its default bar lacks its Counter, ' + c[0].id;
    }
    return null;
  },
  'starter-bar-fires': (M) => {
    if (Object.keys(M.kit.START_INVENTORY).some((id) => /_rune$/.test(id))) return 'the start kit carries a rune: re-judge this case';
    const cellar = M.grounds.HUNT_GROUNDS.mill_cellar;
    const lone = Object.assign({}, cellar, { pockets: cellar.pockets.map((p) => Object.assign({}, p, { spawns: p.spawns.slice(0, 1) })) });
    if (!lone.pockets.every((p) => p.spawns.length === 1)) return 'CONTROL: a pocket of the lone-monster Cellar holds no monster';
    const floor = M.HUNTS.meadowbrook_thicket.band[0];
    const SECRET = '-4611686018427387904';
    for (const worn of starterWorn(M)) {
      const name = worn.weapon + (worn.shield ? '+' + worn.shield : '');
      const setup = M.heroSetup({ weaponType: M.roles.wornRoleKey(worn, M.ITEMS), options: {}, bar: [], partyRoles: [] });
      const abilities = setup.slots.filter((r) => r.slot.action.type === 'ability').map((r) => r.slot.action);
      const dead = abilities.filter((a) => { const rune = M.AD.ABILITIES[a.id].rune; return rune && !M.basics.BASIC_SUPPLIES.some((b) => b.id === a.store && b.partner === rune); });
      if (dead.length) return name + ': the starter bar holds ' + dead.map((a) => a.id).join(', ') + ' with no store rune of its family (a rune spell that cannot fire)';
      const within = (ground, ms, tag) => {
        const r = newHeroCasts(M, worn, 'mill_cellar', 1, ground, ms + 60000, SECRET);
        if (r.pullAt === undefined) return name + ': no pull on ' + tag;
        return r.first && r.first.atMs - r.pullAt <= ms ? null : name + ': on ' + tag + ' its first cast of its own ' + (r.first ? 'came ' + (r.first.atMs - r.pullAt) + ' ms' : 'never came in ' + ms + ' ms') + ' after the first pull, want ' + ms + ' ms at most';
      };
      const fires = within(cellar, 5000, 'the Cellar as built') || within(lone, 30000, 'a lone monster');
      if (fires) return fires;
      const earned = newHeroCasts(M, worn, 'meadowbrook_thicket', floor, null, 30 * 60000, SECRET);
      /* a move behind a skill unlock (abilities.js `unlock`, the area moves) waits for that level, which a new hero lacks: area-moves-default proves them */
      const idle = abilities.filter((a) => !earned.casts[a.id] && !WAITS_FOR_OTHERS[a.id] && !M.AD.ABILITIES[a.id].unlock).map((a) => a.id);
      if (idle.length) return name + ': in 30 minutes at the Thicket\'s floor ' + idle.join(', ') + ' never cast (' + JSON.stringify(earned.casts) + ')';
    }
    /* REAP WHERE ARCHERS STAND OFF: a new scythe hero's untouched bar in a party of four at the Sewer */
    let pulls = 0;
    const four = ['tank', 'melee_dps', 'healer', 'mage'], scythe = starterWorn(M).find((w) => w.weapon === 'practice_scythe');
    if (!scythe) return 'CONTROL: no starter set holds the practice scythe';
    M.play.run('millrace_sewer', 14, four, { spanMs: 10 * 60000, windowMs: 60000, secret: '42', bar: () => [], onWindow: (w) => { for (const e of w.events || []) if (e.type === 'cast' && e.ability === 'reap') pulls++; },
      equipment: (role, i, L) => (role === 'melee_dps' ? Object.assign({}, scythe) : M.play.kitFor(L, role)) });
    return pulls > 0 ? null : 'practice_scythe: in 10 minutes among the Sewer\'s archers, in a party of four, reap never cast';
  },
  /* BOTH PATHS (CLAUDE.md §4): a new caster's bar, watched (the 10 s settle the open client asks for) and with the browser closed (the world tick's long window):
     one settle, one result: the same casts at the same moments, the same store bill, gold, XP and bag. A guard on the rows, so a bar that buys has its proof.
     The bow's and the crossbow's too, since their default set casts Flame Volley on a store rune (the balance audit's fix 7, 2026-11-19). */
  'starter-bars-both-paths': (M) => {
    const roleOf = (worn) => M.heroSetup({ weaponType: M.roles.wornRoleKey(worn, M.ITEMS), options: {}, bar: [], partyRoles: [] }).role;
    const casters = starterWorn(M).filter((w) => ['mage', 'healer', 'ranger'].includes(roleOf(w)));
    if (casters.filter((w) => roleOf(w) === 'ranger').length < 2 || casters.length < 4) return 'CONTROL: ' + casters.length + ' sets in the kit buy runes by default, want the two casters and the two Rangers';
    for (const worn of casters) {
      const play = (windowMs) => {
        const casts = [];
        const r = M.play.run('mill_cellar', 1, [roleOf(worn)], { spanMs: 10 * 60000, windowMs, secret: '42', equipment: () => Object.assign({}, worn), bag: () => kitBag(M), bar: () => [],
          start: () => ({ levelXp: 0, skills: {} }), onWindow: (w) => { for (const e of w.events || []) if (e.type === 'cast') casts.push([e.atMs, e.ability, e.gold || 0]); } });
        return { casts, sum: JSON.stringify([r.totals.buys, r.totals.coin, r.totals.levelXp, r.totals.xp, r.totals.kills, r.totals.falls, r.items, r.members]) };
      };
      const watched = play(10000), closed = play(600000);
      if (watched.casts.length < 3 || !watched.casts.some((c) => M.AD.ABILITIES[c[1]].rune)) return worn.weapon + ': CONTROL: ' + watched.casts.length + ' casts in 10 minutes';
      if (JSON.stringify(watched.casts) !== JSON.stringify(closed.casts)) return worn.weapon + ': the casts differ with the browser closed (' + watched.casts.length + ' watched, ' + closed.casts.length + ' closed)';
      if (watched.sum !== closed.sum) return worn.weapon + ': watched ' + watched.sum.slice(0, 200) + ' but closed ' + closed.sum.slice(0, 200);
    }
    return null;
  },
  /* THE ALONE RULE ON BOTH PATHS (23-spell-audit.md section 4: Undertow, cast only alone, cut into Pestilence's aloneHitPm; CLAUDE.md §4):
     the Healer's default bar at the Thicket's floor, watched (10 s settles) and with the browser closed (10 min windows). A lone Healer and a
     tank with a Healer each cast Pestilence on both paths, the same casts and the same hunt; no hero casts Undertow; and the lone Healer's
     Pestilence hits land harder than the Healer's beside a living tank (the rule read at each cast, by the settle that runs both paths). */
  'alone-rule-both-paths': (M) => {
    const L = M.HUNTS.meadowbrook_thicket.band[0];
    const play = (roles, windowMs) => {
      const casts = [], hits = [];
      const r = M.play.run('meadowbrook_thicket', L, roles, { spanMs: 10 * 60000, windowMs, secret: '42', bar: () => [],
        onWindow: (w) => { for (const e of w.events || []) { if (e.type === 'cast') casts.push([e.atMs, e.u, e.ability]); if (e.type === 'dmg' && e.ability === 'green_sickness') hits.push(e.amount); } } });
      /* each hero's store bill as sorted pairs: the tally names a hero when it first buys, and a short window can see the Healer buy before the tank where a
         long one settles the tank first (the members enter in seat order since lane/d-audit-fixes-sim; the bills themselves are the same) */
      const bills = Object.entries(r.totals.buys).map(([k, b]) => [k, Object.entries(b).sort()]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
      return { casts, n: casts.filter((c) => c[2] === 'green_sickness').length, cut: casts.filter((c) => c[2] === 'undertow').length, falls: r.totals.falls,
        perHit: hits.length ? hits.reduce((a, b) => a + b, 0) / hits.length : 0,
        sum: JSON.stringify([bills, r.totals.coin, r.totals.levelXp, r.totals.xp, r.totals.kills, r.totals.falls, Object.entries(r.items).sort()]) };
      /* (a party's loot tallies its windows in another key order: the bag compared as sorted pairs) */
    };
    const seen = {};
    for (const roles of [['healer'], ['tank', 'healer']]) {
      const tag = roles.join(' + ');
      const watched = play(roles, 10000), closed = play(roles, 600000);
      if (watched.falls || closed.falls) return 'CONTROL: ' + tag + ' fell (' + watched.falls + ' watched, ' + closed.falls + ' closed), so a hero was alone for a while';
      if (JSON.stringify(watched.casts) !== JSON.stringify(closed.casts)) return tag + ': the casts differ with the browser closed (' + watched.casts.length + ' watched, ' + closed.casts.length + ' closed)';
      if (watched.sum !== closed.sum) return tag + ': watched ' + watched.sum.slice(0, 160) + ' but closed ' + closed.sum.slice(0, 160);
      if (!(watched.n > 0)) return 'CONTROL: ' + tag + ': the Healer never cast Pestilence in 10 minutes';
      if (watched.cut || closed.cut) return tag + ': Undertow, cut, was cast ' + (watched.cut + closed.cut) + ' times';
      seen[roles.length] = watched.perHit;
    }
    /* the same Healer and ground: its hits alone at least half again its hits beside a living tank (the rule doubles them, before armor) */
    return seen[1] >= 1.5 * seen[2] ? null : 'a lone Healer\'s Pestilence lands ' + seen[1].toFixed(2) + ' a hit, beside a tank ' + seen[2].toFixed(2) + ': the alone rule is not read';
  },
  /* THE ALONE RULE FIRES ON THE BAR A HERO IS GIVEN (QA pass 18 P2-8: a Level 15 Healer alone at Wickstead for 2 h, "Pestilence used once ·
     0% of own damage"; its default slot waited for 78% mana, which Greater Mend never leaves a Healer that heals itself). A lone Healer on the
     default bar, Steady from the floor, 30 minutes past the top of the fight: Pestilence keeps firing (the 40% reserve, rule-subjects.js
     SICKNESS_WHEN; at 78 it cast 1 to 3 times), Greater Mend keeps healing, and the hunt with the browser closed casts exactly what the watched
     one does. */
  'alone-rule-fires': (M) => {
    const play = (windowMs) => {
      const casts = [];
      const r = M.play.run('wickstead', 15, ['healer'], { spanMs: 30 * 60000, windowMs, secret: '-4611686018427387904', options: () => ({ risk: 'steady', danger: 0 }),
        onWindow: (w) => { for (const e of w.events || []) if (e.type === 'cast') casts.push([e.atMs, e.u, e.ability]); } });
      return { casts, n: (id) => casts.filter((c) => c[2] === id && c[0] - casts[0][0] >= 5 * 60000).length, falls: r.totals.falls };
    };
    const watched = play(10000), closed = play(600000);
    if (!watched.casts.length) return 'CONTROL: the lone Healer cast nothing in 30 minutes';
    if (JSON.stringify(watched.casts) !== JSON.stringify(closed.casts)) return 'the casts differ with the browser closed (' + watched.casts.length + ' watched, ' + closed.casts.length + ' closed)';
    if (!(watched.n('greater_mend') >= 30)) return 'CONTROL: Greater Mend cast ' + watched.n('greater_mend') + ' times past the first 5 minutes, so the Healer was never hurt';
    /* about 270 an hour at the 40 gate (6 seeds x 2 h); the old 78 gate cast it 1.5 an hour here */
    return watched.n('green_sickness') >= 25 ? null : 'a lone Healer cast Pestilence ' + watched.n('green_sickness') + ' times in the 25 minutes past the top of the fight: the alone rule never lands';
  },
  'density-settle': (M) => {
    const out = freshHealer(M, 'millrace_sewer', 1, 1, { density: 16 });
    const w = M.worldstate.decode(JSON.parse(out.world));
    const max = M.grounds.HUNT_GROUNDS.millrace_sewer.densityMax[0];
    const born = M.grounds.HUNT_GROUNDS.millrace_sewer.pockets.map((_, p) => w.units.filter((u) => u.side === 'mon' && u.pocket === p).length);
    if (w.density !== max) return 'the settle ran density ' + w.density + ' for a stored 16 on a solo sewer hunt (max ' + max + ')';
    return born.every((n) => n <= max) && born[1] === max ? null : 'packs spawned ' + born + ', want at most ' + max + ' and a full pocket 1';
  },
  /* Tyler 2026-10-20 (Meadowbrook, "7 each", "only like 2 mobs per pull"): his pick of 7 sat beside a
     partner character who never touched the step (no stored density = 0, as built), and the party's
     smallest pick made every pull the room's 2-3. The pick is the PULL SIZE: a settle at 7 on the
     Thicket spawns 7 a pack. Then (Tyler 2026-10-20): "There should be a party leader that chooses the
     hunt settings": in a party the LEADER's pick is the pull; a member's (unset, 0 or 3) never counts. */
  'density-pull': (M) => {
    const g = M.grounds.HUNT_GROUNDS.meadowbrook_thicket;
    const packs = (opts) => {
      const w = M.worldstate.decode(JSON.parse(freshParty(M, 'meadowbrook_thicket', 0.25, 3, opts).world));
      return { d: w.density, born: g.pockets.map((_, p) => w.units.filter((u) => u.side === 'mon' && u.pocket === p).length) };
    };
    /* the packs the window never reached stand at their spawn size (the first pocket may be mid-fight) */
    const at = (r, n) => r.d === n && r.born.every((k) => k <= n) && r.born.filter((k) => k === n).length >= g.pockets.length - 1;
    const solo = packs([{ density: 7 }]);
    if (!at(solo, 7)) return 'a solo settle at density 7 on the Thicket ran ' + solo.d + ' with packs of ' + solo.born;
    /* Tyler's seat order: the member who never picked is member 0, the one that opens the world */
    const unset = packs([{}, { density: 7, lead: true }]);
    if (!at(unset, 7)) return 'a leader at 7 beside a member who never picked ran ' + unset.d + ' with packs of ' + unset.born + ' (want 7 a pack)';
    const zero = packs([{ density: 7, lead: true }, { density: 0 }]);
    if (!at(zero, 7)) return 'a leader at 7 beside a member at As built ran ' + zero.d + ' with packs of ' + zero.born;
    const three = packs([{ density: 3 }, { density: 7, lead: true }]);
    if (!at(three, 7)) return 'a leader at 7 beside a member at 3 ran ' + three.d + ' with packs of ' + three.born + ' (the leader chooses, Tyler 10-20)';
    const member = packs([{ density: 7 }, { density: 3, lead: true }]);
    if (!at(member, 3)) return 'a leader at 3 beside a member at 7 ran ' + member.d + ' with packs of ' + member.born + ' (a member\'s pick never counts)';
    /* a leader with no pick: the room as built, as for a hero alone (Tyler 2026-11-11); the member's 7 still has no say */
    const built = packs([{ density: 7 }, { lead: true }]);
    return built.d === 0 ? null : 'a leader with no pick beside a member at 7 ran density ' + built.d + ', want the room as built (0)';
  },
  /* ONE PACK ON NORMAL FOR EVERY GROUP (Tyler 2026-11-11, "No, if they want bigger pulls they need to up the difficulty"; it retires the designer's
     2026-11-01 partyPull): with no pick every group, one hero or four, on every ground, meets the room as built; a pick (a harder tier's pull) is
     clamped to the ground's max for its size; a row that carries a party pull is refused; and the settle opens a party with no pick as built. */
  'party-pull': (M) => {
    const G = M.grounds;
    for (const [id, g] of Object.entries(G.HUNT_GROUNDS)) {
      const got = [1, 2, 3, 4].map((n) => G.densityFor(g, n, 0));
      if (got.some((d) => d !== 0)) return id + ' with no pick reads ' + got + ', want the room as built (0) for every group';
      for (const n of [1, 2, 3, 4]) if (G.densityFor(g, n, 7) !== Math.min(7, g.densityMax ? g.densityMax[n - 1] : 7)) return id + ': a pick of 7 for ' + n + ' reads ' + G.densityFor(g, n, 7);
    }
    const low = { densityMax: [8, 8, 8, 8] };
    if (G.densityFor(low, 2, 12) !== 8) return 'a pick over the ground\'s max reads ' + G.densityFor(low, 2, 12) + ', the clamp is 8';
    if (G.validateGround(Object.assign({}, G.HUNT_GROUNDS.wickstead, { partyPull: [0, 3, 3, 4] })).every((x) => !/partyPull/.test(x))) return 'a ground carrying a party pull passed validation';
    /* The settle opens at it: a Thicket four with no pick stands as built, as a lone hero does. */
    const opened = (n) => M.worldstate.decode(JSON.parse(freshParty(M, 'meadowbrook_thicket', 0.25, 3, Array.from({ length: n }, (_, i) => (i ? {} : { lead: true }))).world)).density;
    if (opened(4) !== 0) return 'a Thicket four with no pick settled at density ' + opened(4) + ', want the room as built';
    return opened(1) === 0 ? null : 'a lone hero on the Thicket settled at density ' + opened(1) + ', its pull never moves';
  },
  'density-laps': (M) => {
    const { ground, grid } = M.hg.huntGroundOf('meadowbrook_thicket');
    const from = T0; const to = from + 30 * 60000;
    const L = 40;
    /* Two strong heroes: seat 0 the LEADER at 8, seat 1 never touched the step (no stored density). */
    const members = [['tank', 'bronze_sword', 'sword', { density: 8 }, true], ['melee_dps', 'stone_maul', 'hammer', {}, false]].map(([role, weapon, wt, options, lead], i) => ({
      key: 'l' + i, user: 'u' + i, slot: 0, seat: i, unitId: null, sessionId: 's' + i, version: 1, huntId: 'meadowbrook_thicket',
      huntSession: { id: 's' + i, instanceId: 'i', huntFromMs: from, nextSwingAtMs: from, swingIndex: 0, onEmpty: 'switch', bag: {},
        staminaMs: 8 * 3600000, staminaMaxMs: 8 * 3600000 },
      skills: { melee: M.XP.skillXpForLevel('melee', L), defense: M.XP.skillXpForLevel('defense', L), ranged: 0, magic: 0, inner_flame: 0 },
      levelXp: M.XP.charXpForLevel(L), hp: 1e6, gold: 0, equipment: { weapon }, inventory: {},
      hero: M.heroSetup({ weaponType: wt, options: Object.assign({ role }, options), bar: [], partyRoles: ['tank', 'melee_dps'], lead }) }));
    const out = M.acc.accrueHunt({ instance: { id: '00000000-0000-4000-8000-0000000000af', nextSwingAtMs: from, world: null },
      window: { fromMs: from, toMs: to }, secret: '77', ground, grid, items: M.ITEMS, monsters: M.MONSTERS, members });
    /* no world back = every hero's hunt ended inside the window (accrue-hunt.js): said as this rule's line, never a decode throw (lane/c-hollow-proofs) */
    if (!out.world) return 'the duo\'s hunt ended inside 30 min, no lap run (accrued ' + out.accrued + (out.reason ? ', ' + out.reason : '') + ')';
    const w = M.worldstate.decode(JSON.parse(out.world));
    if (w.runs < 3) return 'the duo ran ' + w.runs + ' lap(s) in 30 min, the test needs 3';
    const respawns = out.events.filter((e) => e.type === 'respawn');
    if (respawns.length < 2 * ground.pockets.length) return 'only ' + respawns.length + ' respawns in 3 laps';
    /* The units the first world opened with (the leader and its first packs) and the heroes are not respawns. */
    const opened = M.spawn.newHuntWorld(ground, grid, [{ role: 'tank', maxHp: 200, acc: 1000, maxHit: 12, def: 0 }], { density: 8 });
    const heroIds = new Set(w.units.filter((u) => u.side === 'hero').map((u) => u.id));
    /* every respawn instant: the monsters first placed at it (a respawn places each by the track) number 8 per pocket */
    const first = new Map();
    for (const s of out.track) if (!first.has(s.u) && s.u >= opened.nextId && !heroIds.has(s.u)) first.set(s.u, s.atMs);
    const at = new Map();
    for (const e of respawns) at.set(e.atMs, (at.get(e.atMs) || 0) + 1);
    for (const [ms, pockets] of at) {
      const born = [...first.values()].filter((x) => x === ms).length;
      if (born !== 8 * pockets) return 'lap respawn at +' + (ms - from) + ' ms brought ' + born + ' monster(s) for ' + pockets + ' pocket(s), want 8 each (the leader\'s 8)';
    }
    return w.density === 8 ? null : 'the world ran density ' + w.density + ', want the leader\'s 8';
  },
  'sql-rows': (M) => {
    let sql;
    try { sql = readFileSync(join(M.root, MIGRATION), 'utf8'); } catch { return MIGRATION + ' is missing'; }
    let truth;
    try { truth = readFileSync(join(M.root, SLOT_MIGRATION), 'utf8'); } catch { return SLOT_MIGRATION + ' is missing'; }
    let store;
    try { store = readFileSync(join(M.root, STORE_MIGRATION), 'utf8'); } catch { return STORE_MIGRATION + ' is missing'; }
    let area;
    try { area = readFileSync(join(M.root, METRICS_MIGRATION), 'utf8'); } catch { return METRICS_MIGRATION + ' is missing'; }
    let roles;
    try { roles = readFileSync(join(M.root, VIEW_MIGRATION), 'utf8'); } catch { return VIEW_MIGRATION + ' is missing'; }
    let bars;
    try { bars = readFileSync(join(M.root, BAR_MIGRATION), 'utf8'); } catch { return BAR_MIGRATION + ' is missing'; }
    let tank;
    try { tank = readFileSync(join(M.root, TANK_BAR_MIGRATION), 'utf8'); } catch { return TANK_BAR_MIGRATION + ' is missing'; }
    let runeRows;
    try { runeRows = between(readFileSync(join(M.root, RUNE_BAR_MIGRATION), 'utf8'), 'rune-moves').split(/,?\n/).filter(Boolean); } catch { return RUNE_BAR_MIGRATION + ' is missing'; }
    /* (the tank's rows are the last of the block: roles in order of their name) */
    const others = between(bars, 'role-rules').split('\n').filter((l) => !l.startsWith("  ('tank',")).map((l) => { const w = runeRows.find((x) => ['"d_full_circle"', '"d_impale"'].some((id) => x.includes(id) && l.includes(id))); return w ? w + (l.endsWith(',') ? ',' : '') : l; }).join('\n');
    bars = '-- ⟦role-rules⟧\n' + others + (others.endsWith(',') ? '\n' : ',\n') + between(tank, 'tank-rules') + '\n-- ⟦/role-rules⟧';
    let acts;
    try { acts = readFileSync(join(M.root, 'supabase/migrations', ACTION_IDS_MIGRATION()), 'utf8'); } catch { return 'the hunt-sessions catalogue is missing'; }
    const from = { limits: truth, 'action-ids': acts, 'role-rules': bars, metrics: area };
    for (const [tag, want] of [['metrics', metricRowsSql(M)], ['action-ids', actionIdRowsSql(M)], ['role-rules', roleRuleRowsSql(M)], ['limits', limitRowsSql(M)]]) {
      /* the action ids are the generator's plain insert (a ground pack's ship reads its rows, so no marker sits between them) */
      const got = tag === 'action-ids' ? insertRows(acts, 'hr_hunt_action_ids') : between(from[tag] || sql, tag);
      if (got !== want) return 'the migration\'s ' + tag + ' block is stale (node tests/hunt-core/conditions.mjs --print)';
    }
    /* THE COUNTS a swapped move reads (slotAs): the server's sizes are the engine's, one for every area move that took over from another
       (never one that `spreads`: no saved move is ever played as Turn the Page) */
    let fit; try { fit = readFileSync(join(M.root, 'supabase/migrations/2000-bar-counts-fit.sql'), 'utf8') + readFileSync(join(M.root, 'supabase/migrations/2635-late-area-counts.sql'), 'utf8') + readFileSync(join(M.root, METRICS_MIGRATION), 'utf8').replace(/\$o\$.*?\$o\$/gs, ''); } catch { return '2000-bar-counts-fit.sql, 2635-late-area-counts.sql or 3501-free-ultimates-conditions.sql is missing'; }
    const tops = Object.fromEntries(Object.values(M.AD.ABILITIES).map((a) => [a.id, M.cond.areaTopOf({ action: { type: 'ability', id: a.id } }, null)]).filter(([id, n]) => n > 1 && !M.AD.ABILITIES[id].spreads).sort(([a], [b]) => (a < b ? -1 : 1)));
    /* the last whole list written is the one that runs, and what a later file adds behind it (|| '{ ... }') */
    const lists = [...fit.matchAll(/(\|\| )?'(\{"[a-z_]+": \d[^']*)'::jsonb/g)], whole = lists.findLastIndex((m) => !m[1]);
    const all = Object.assign({}, ...lists.slice(whole).map((m) => JSON.parse(m[2]))), sizes = JSON.stringify(Object.fromEntries(Object.entries(all).sort(([a], [b]) => (a < b ? -1 : 1))));
    /* (a 2 and a 3 are one size here: at either, 2 or more stands and 3 or more reads as 2. Impale went from two to three on 2026-12-27) */
    const two = (t) => t.replace(/:3\b/g, ':2');
    if (two(sizes) !== two(JSON.stringify(tops)) || !fit.includes("to_jsonb(" + M.AD.ABILITY_RULES.areaMin + ")")) return 'the server\'s area sizes are not the engine\'s: ' + sizes + ' against ' + JSON.stringify(tops);
    /* THE STARTER BAR the server places for a new hero is the start kit's (src/data/start-kit.js START_BAR). */
    /* the chain end's bar rule (1181-prep-bar-one-rule.sql hr_hunt_place_bar, read by the view and the preset read; one ⟦starter-bar⟧ block) */
    const sb = [...roles.matchAll(/-- ⟦starter-bar⟧\n\s*v_def := v_def \|\| '([^\n]*)'::jsonb;\n\s*-- ⟦\/starter-bar⟧/g)].pop();
    let bar = null;
    try { bar = sb ? JSON.parse(sb[1].replace(/''/g, "'")) : null; } catch { bar = null; }
    if (JSON.stringify(bar) !== JSON.stringify(M.kit.START_BAR)) return 'the server\'s starter bar is not the start kit\'s: ' + (sb ? sb[1].slice(0, 120) : 'no ⟦starter-bar⟧ block');
    return null;
  },
};

/* Five rats in a column the ranger shoots into, with a 4-unit 3x3 stack then the free loaded arrows (rule 1). */
function runShots(M, o) {
  const h = hero(M, 1, 9, 3, { role: 'ranger', acc: 1000, maxHit: 3, mana: 0, maxMana: 0 });
  const ms = [[15, 2], [15, 3], [15, 4], [16, 3], [14, 3]].map(([x, y], i) => mon(M, 10 + i, 0, x, y, { target: 1, hp: 9000, maxHp: 9000 }));
  const w = world(M, [h, ...ms]);
  w.phase = 'fight';
  const inst = instOf(M, w);
  /* no worn ammo: the bar's Bronze slot is the next row once the 3x3 stack is empty (a worn ammo is the backup behind
     both: conditions.js attackOrder) */
  inst.heroes = { 1: heroRow(M, { range: 7, ammo: null,
    items: Object.assign({}, M.ITEMS, { iron_arrows: { ...M.ITEMS.iron_arrows, area: 3 } }),
    session: { bag: { iron_arrows: { loaded: o.burst }, bronze_arrows: { loaded: 50 } } },
    slots: rows([slot('attack_with_item', 'iron_arrows', [c('enemies_in_aoe', 'gte', 2)], 'and', 'b3'), slot('attack_with_item', 'bronze_arrows', [], 'and', 'bz')]) }) };
  const sc = subStep(0); sc.rng = M.rng.createRng(11);
  h.target = 11;
  for (let i = 0; i < 160; i++) { sc.atMs = i * 100; M.damage.resolveAttacks(inst, sc); }
  const shots = sc.events.filter((e) => e.type === 'shot');
  const dmgPerShot = shots.map((s) => sc.events.filter((e) => (e.type === 'dmg' || e.type === 'miss') && e.u === 1 && e.atMs === s.atMs).length);
  return { shots, dmgPerShot, left: inst.heroes[1].hs.bag.iron_arrows.left };
}

/* A plant: a default row that names no store rune, whatever storeOf would say (a weapon hero's rune spell put back as it stood). */
const NO_STORE_ROW = ['src/data/rule-subjects.js', "export const ROLE_RULES = Object.freeze({", "const NO_STORE = (id) => Object.freeze({ id: 'd_' + id, action: Object.freeze({ type: 'ability', id }), conditions: Object.freeze([]), join: 'and' });\nexport const ROLE_RULES = Object.freeze({"];
const mutants = [
  /* lane/c-brook-bear (Tyler 2026-11-11): the party pull is retired; each mutant brings a piece of it back */
  { name: 'a party with no pick draws a bigger pull again', case: 'party-pull', edits: [['src/data/hunt-grounds.js', 'const p = Number.isInteger(pick) && pick > 0 ? pick : 0;', 'const p = Number.isInteger(pick) && pick > 0 ? pick : (n > 1 ? 4 : 0);']] },
  { name: 'a pick ignores the ground\'s clamp', case: 'party-pull', edits: [['src/data/hunt-grounds.js', 'return Math.max(0, Math.min(max, p, DENSITY_PICK.max));\n}\n\n/** THE PULL\'S PICK', 'return Math.max(0, Math.min(p, DENSITY_PICK.max));\n}\n\n/** THE PULL\'S PICK']] },
  { name: 'a ground carrying a party pull passes validation', case: 'party-pull', edits: [['src/data/checks/hunt-grounds.js', 'if (row.partyPull !== undefined) bad(', 'if (false) bad(']] },
  { name: '[in range] an aim is named as a wait again', case: 'registry', edits: [['src/data/text/configure.js', "test_enemy_hiding: 'Prioritize Hiding Enemies'", "test_enemy_hiding: 'Enemy Is Hiding'"]] },
  { name: 'a test the picker cannot name', case: 'registry', edits: [['src/data/text/configure.js', '  test_enemy_hiding: ', '  test_enemy_hidden: ']] },
  { name: 'a metric row with no evaluator', case: 'registry', edits: [['src/core/hunt/conditions.js', '  target_is_boss: (cx) => {', '  target_is_boss_x: (cx) => {']] },
  /* (Tyler 2026-11-08, "at or above 2 what?": a count reads its noun after the number, the picker and the summary alike) */
  { name: 'a count with no noun passes the registry', case: 'registry', edits: [['src/data/condition-metrics.js', "say: 'it would hit', unit: noun('monster', 'monsters'), value: 'count',", "say: 'it would hit', value: 'count',"]] },
  { name: 'a comparison with no words for a count passes the registry', case: 'registry', edits: [['src/data/condition-metrics.js', "  gte: Object.freeze({ pct: 'is at least', count: 'at least' }),", "  gte: Object.freeze({ pct: 'is at least' }),"]] },
  { name: 'an unknown metric is accepted', case: 'validation', edits: [['src/core/hunt/conditions.js', "  if (!m || (stop && m.slotOnly)) return 'bad_metric';", "  if (stop && m && m.slotOnly) return 'bad_metric';\n  if (!m) return null;"]] },
  { name: 'a value out of range is accepted', case: 'validation', edits: [['src/core/hunt/conditions.js', ' || c.value < m.range[0] || c.value > m.range[1]) return', ') return']] },
  { name: 'a slot may join or', case: 'validation', edits: [['src/core/hunt/conditions.js', "(!JOINS.includes(join) || (!stop && join !== 'and'))", '!JOINS.includes(join)']] },
  { name: 'four conditions are accepted', case: 'validation', edits: [['src/core/hunt/conditions.js', '  if (list.length > MAX_CONDITIONS) return', '  if (list.length > MAX_CONDITIONS + 1) return']] },
  { name: 'the even footprint is centred north-west', case: 'footprint', edits: [['src/core/hunt/shapes.js', ' : -(size / 2 - 1);', ' : -(size / 2);']] },
  /* the area spells' conditions (lane/b-area-engine) */
  { name: "[area-engine] the party's HP is my own", case: 'area-spell-metrics', edits: [['src/core/hunt/conditions.js', '  party_hp_pct: (cx) => { const hs = alliesOf(cx.inst, cx.u); return share(', '  party_hp_pct: (cx) => { const hs = [cx.u]; return share(']] },
  { name: '[area-engine] the fight is on whatever the phase', case: 'area-spell-metrics', edits: [['src/core/hunt/conditions.js', "  in_fight: (cx) => cx.inst.world.phase === 'fight' && engagedFoes(cx.inst, cx.u).length > 0,", '  in_fight: (cx) => engagedFoes(cx.inst, cx.u).length > 0,']] },
  { name: '[area-engine] the fight is on with nobody engaged', case: 'area-spell-metrics', edits: [['src/core/hunt/conditions.js', "  in_fight: (cx) => cx.inst.world.phase === 'fight' && engagedFoes(cx.inst, cx.u).length > 0,", "  in_fight: (cx) => cx.inst.world.phase === 'fight',"]] },
  { name: '[area-engine] casting at anyone reads only me', case: 'area-spell-metrics', edits: [['src/core/hunt/conditions.js', "castsCovering(cx.inst, c.subject === 'any' ? alliesOf(cx.inst, cx.u) : [cx.u])", 'castsCovering(cx.inst, [cx.u])']] },
  { name: '[area-engine] a neutral element reads as weak', case: 'area-spell-metrics', edits: [['src/core/hunt/conditions.js', '  target_weak: (cx) => { const pm = attackVs(cx); return pm !== null && pm > 1000; },', '  target_weak: (cx) => { const pm = attackVs(cx); return pm !== null && pm >= 1000; },']] },
  { name: '[area-engine] the element test ignores the slot\'s aim', case: 'area-spell-metrics', edits: [['src/core/hunt/conditions.js', '  const t = cx.aim && cx.aim.alive ? cx.aim : Number.isInteger(cx.u.target)', '  const t = Number.isInteger(cx.u.target)']] },
  { name: '[area-engine] a line aims past its own reach', case: 'line-and-ring-aims', edits: [['src/core/hunt/conditions.js', '    if (!covers(s, c.x, c.y)) continue;\n', '']] },
  { name: '[area-engine] a ring past its maxHits', case: 'line-and-ring-aims', edits: [['src/core/hunt/conditions.js', 'count: Math.min(hits, Number.isInteger(row.maxHits) ? row.maxHits : hits) }', 'count: hits }']] },  { name: 'enemies_in_aoe counts the 1x1 always', case: 'enemies-in-aoe', edits: [['src/core/hunt/conditions.js', '    const b = bestAim(cx.inst, cx.u, cx.h && cx.h.range, footprintOf(cx.slot, cx.h), cx.slot);', '    const b = bestAim(cx.inst, cx.u, cx.h && cx.h.range, 3, cx.slot);']] },
  { name: '[in range] a saved count on what hits one reads one again (Never Used)', case: 'targets-in-range', edits: [['src/core/hunt/conditions.js', '    if (areaTopOf(cx.slot, cx.h) === 1) return inRangeOf(cx);\n', '']] },
  { name: '[in range] the weapon\'s range stands for a long arm\'s', case: 'targets-in-range', edits: [['src/core/hunt/conditions.js', 'range = (row && row.reach) || (cx.h && cx.h.range), aims', 'range = cx.h && cx.h.range, aims']] },
  { name: '[in range] Turn the Page hits one', case: 'targets-in-range', edits: [['src/core/hunt/conditions.js', '  if (own && own.spreads) return (2 * own.spreads + 1) ** 2;\n', '']] },
  { name: '[full bar] a mate\'s bar is read again at every question', case: 'a-full-bar-reads-the-party-once', edits: [['src/core/hunt/conditions.js', '  if (!els) STRUCK.set(rows, (els =', '  STRUCK.set(rows, (els =']] },
  { name: '[full bar] every shot works its ammo out again', case: 'a-full-bar-reads-the-party-once', edits: [['src/core/hunt/abilities.js', '(id === undefined ? (id = castShotOf(inst, hero, h, atMs)) : id)', 'castShotOf(inst, hero, h, atMs)']] },
  { name: '[resists] a bare target still resists', case: 'targets-in-range', edits: [['src/core/hunt/conditions.js', '!MONSTERS[t.kind] || isBare(t)) return false;', '!MONSTERS[t.kind]) return false;']] },
  { name: '[resists] only the hero\'s own attacks are asked', case: 'targets-in-range', edits: [['src/core/hunt/conditions.js', '  return alliesOf(cx.inst, cx.u).some((a) => {', '  return [cx.u].some((a) => {']] },
  { name: '[resists] the weapon type is left out', case: 'targets-in-range', edits: [['src/core/hunt/conditions.js', 'answerPm(t, el, cx.u.weaponType) : null', 'answerPm(t, el, null) : null']] },
  { name: 'slots fire in reverse order', case: 'priority-fallback', edits: [['src/core/hunt/conditions.js', '  for (const row of rows) {\n    const t = testSlot', '  for (const row of rows.slice().reverse()) {\n    const t = testSlot']] },
  { name: 'or is read as and', case: 'join', edits: [['src/core/hunt/conditions.js', "(slot.join === 'or' ? mask !== 0 : mask === all)", '(mask === all)']] },
  { name: 'the ally subject is ignored (lowest is healed)', case: 'ally-subject', edits: [['src/core/hunt/abilities.js', '      if (cx && cx.ally) return ok(cx.ally) ? cx.ally : null;\n', '']] },
  { name: 'a slot with no conditions takes a hidden default again (c21)', case: 'consume-slot', edits: [['src/core/hunt/conditions.js', '  const conds = slot.conditions;', '  const conds = slot.conditions.length ? slot.conditions : suggestedConditions(slot.action);']] },
  { name: 'a slot with no conditions takes a hidden default again (c21), an ability', case: 'no-hidden-defaults', edits: [['src/core/hunt/conditions.js', '  const conds = slot.conditions;', '  const conds = slot.conditions.length ? slot.conditions : suggestedConditions(slot.action);']] },
  { name: 'a food with nothing to restore is eaten anyway', case: 'consume-slot', edits: [['src/core/hunt/consumables.js', "  if (int(u[stat]) >= int(u[MAX_OF[stat]])) return null;\n", '']] },
  { name: 'a slot switched Off still fires', case: 'slot-switch-and-ignore', edits: [['src/core/hunt/conditions.js', '  list.forEach((s, at) => { if (keep(s) && s.enabled !== false && !second(s)) out.push({ rule: s.id, slot: buys(s) ? { ...s, buys: true } : s, at }); });', '  list.forEach((s, at) => { if (keep(s)) out.push({ rule: s.id, slot: s, at }); });']] },
  { name: 'a slot fires while its hero fights an ignored monster', case: 'slot-switch-and-ignore', edits: [['src/core/hunt/conditions.js', '    if (ignores(slot, t)) return { pass: false, mask: 0, cx };\n', '']] },
  { name: 'an ignore list holds back a food or a heal slot (S1a)', case: 'slot-switch-and-ignore', edits: [['src/core/hunt/conditions.js', ' && Number.isInteger(u.target) && aimsAtMonsters(slot)) {', ' && Number.isInteger(u.target)) {']] },
  { name: '[spell-content] Protective Ward recasts over a standing shield', case: 'friend-shield-and-yourself',
    edits: [['src/core/hunt/abilities.js', " && pct(a) < 100 && (heals(row) || !castShield(a))\n", ' && pct(a) < 100\n']] },
  { name: '[spell-content] Protective Ward shields nothing', case: 'friend-shield-and-yourself',
    edits: [['src/core/hunt/abilities.js', '      shell(t);\n', '']] },
  { name: '[spell-content] a heal aimed at yourself finds nobody', case: 'friend-shield-and-yourself',
    edits: [['src/core/hunt/conditions.js', "  if (subject === 'self') return cx.u.alive ? cx.u : null;\n", '']] },
  { name: 'an ignore list holds back a food slot', case: 'slot-switch-and-ignore', edits: [['src/core/hunt/conditions.js', "  if (a.type === 'attack_with_item') return true;\n", "  if (a.type === 'attack_with_item' || a.type === 'consume') return true;\n"]] },
  { name: 'an ignore list holds back an ally heal', case: 'slot-switch-and-ignore', edits: [['src/core/hunt/conditions.js', "const MONSTER_TARGETS = Object.freeze(['taunt', 'mark', 'enemy', 'area', 'line', 'ring']);", "const MONSTER_TARGETS = Object.freeze(['taunt', 'mark', 'enemy', 'area', 'line', 'ring', 'ally']);"]] },
  { name: 'an area slot aims at an ignored monster', case: 'slot-switch-and-ignore', edits: [['src/core/hunt/conditions.js', '    if (!reaches(inst, hero, range, c) || ignores(slot, c)) continue;\n    let count = 0;\n    for (const m of mons) {', '    if (!reaches(inst, hero, range, c)) continue;\n    let count = 0;\n    for (const m of mons) {']] },
  { name: 'an ignored monster may be a single-target ability\'s target', case: 'slot-switch-and-ignore', edits: [['src/core/hunt/abilities.js', '  const near = mons.filter((m) => inReach(inst, hero, h.range, m) && !ignores(cx && cx.slot, m)).sort(byPreference(hero));', '  const near = mons.filter((m) => inReach(inst, hero, h.range, m)).sort(byPreference(hero));']] },
  { name: 'an unknown monster may be ignored', case: 'validation', edits: [['src/core/hunt/conditions.js', "  if (!s.ignore.every((id) => typeof id === 'string' && Object.prototype.hasOwnProperty.call(MONSTERS, id)) || new Set(s.ignore).size !== s.ignore.length) return { error: 'bad_ignore' };\n", '']] },
  { name: 'a whetstone attack slot is accepted (Andy a41)', case: 'validation',
    edits: [['src/core/hunt/conditions.js', 'SHOOTERS.some((r) => shootsItem(r, ITEMS[id]))', "!!ITEMS[id] && ITEMS[id].reqSkill !== 'magic'"]] },
  { name: 'a slot may ignore without bound', case: 'validation', edits: [['src/core/hunt/conditions.js', "  if (s.ignore.length > MAX_IGNORED) return { error: 'too_many_ignored' };\n", '']] },
  { name: 'an area shot spends one unit per monster hit', case: 'attack-item', edits: [['src/core/hunt/damage.js', '    for (const m of hits) if (m.alive && landsOn(blow(inst, sc, u, h, m, shot.pick.price, sharePm))) { landed = true; if (line)', '    for (const m of hits) { if (m !== aim && shot.pick.ammo) payBasic(inst, u, { ammo: shot.pick.ammo }, sc); if (m.alive && landsOn(blow(inst, sc, u, h, m, shot.pick.price, sharePm))) landed = true; if (line && m.alive)']] },
  { name: 'an empty attack stack does not fall back', case: 'attack-item', edits: [['src/core/hunt/damage.js', "    if (!l.id || l.why) return { why: shotWait(l) };\n    const size", '    if (!l.id) return { id, size: 1, aim: cx.aim || u };\n    const size']] },
  { name: 'a store food slot counts the store item, which no hero carries', case: 'metrics-misc', edits: [['src/core/hunt/conditions.js', 'return leftOf(hs, cx.slot.buys ? a.id : ownVersionOf(a.id));', 'return leftOf(hs, a.id);']] },
  { name: 'target_is_boss reads the wrong flag', case: 'metrics-misc', edits: [['src/core/hunt/conditions.js', 'MONSTERS[t.kind].boss === true', 'MONSTERS[t.kind].formation === false']] },
  { name: 'the id is the slot position', case: 'stable-ids', edits: [['src/core/hunt/conditions.js', '  list.forEach((s, at) => { if (keep(s) && s.enabled !== false && !second(s)) out.push({ rule: s.id, slot: buys(s) ? { ...s, buys: true } : s, at }); });', '  list.forEach((s, at) => { if (keep(s) && s.enabled !== false) out.push({ rule: \'p\' + at, slot: s, at }); });']] },
  { name: 'the all-kept shortcut keeps a wait whose rule left the bar (lane/r-engine-profile part 2)', case: 'rekey',
    edits: [['src/core/hunt/conditions.js', '    if (!waits.length || !waits.every(([, key]) => kept(key))) {', '    if (!waits.length) {']] },
  { name: 'a wait read against one bar stands on the next', case: 'rekey', edits: [['src/core/hunt/conditions.js', 'KEPT.get(u.ruleWait) === h.slots', 'KEPT.has(u.ruleWait)']] },
  { name: 'a bar grown in place keeps its old rows', case: 'lane-rows', edits: [['src/core/hunt/conditions.js', '!by || by.n !== h.slots.length', '!by']] },
  { name: 'a bar edit keeps a dropped rule\'s state', case: 'rekey', edits: [['src/core/hunt/conditions.js', '    for (const [id, ms] of Object.entries(u.ruleHold)) if (ids.has(id)) hold[id] = int(ms);', '    for (const [id, ms] of Object.entries(u.ruleHold)) hold[id] = int(ms);']] },
  /* ONE PACK FOR EVERY GROUP (Tyler 2026-11-08): the old party scale, the yield share and the party-only hall, each planted back */
  { name: 'a lone hero\'s kill pays 55% of its row\'s XP', case: 'whole-kill', edits: [['src/core/hunt/damage.js', 'xp: Math.round(atTier(row, inst.tier).xp) }', "xp: Math.round(atTier(row, inst.tier).xp * (inst.world.units.filter((x) => x.side === 'hero').length === 1 ? 0.55 : 1)) }"]] },
  { name: 'a sure drop thinned by a yield share', case: 'whole-kill', edits: [['src/core/drops.js', '  if (row.ch >= 1) return Math.min(1, row.ch);', '  if (row.ch >= 1) return Math.min(1, row.ch * 0.55);']] },
  { name: 'a lone hero skips the King\'s hall', case: 'every-route', edits: [['src/core/hunt/pull-cycle.js', 'const routeOf = (inst) => inst.ground.route;', "const routeOf = (inst) => (inst.world.units.filter((u) => u.side === 'hero').length > 1 ? inst.ground.route : inst.ground.route.filter((i) => !inst.ground.pockets[i].spawns.some((x) => x.monster === 'rat_king')));"]] },
  { name: 'a wait is reported every sub-step', case: 'rule-wait', edits: [['src/core/hunt/conditions.js', '  if (cur[lane] === key) return;\n', '']] },
  /* QA pass 6: a passed-over rule's reason */
  { name: 'a rule waiting behind the lane\'s reported wait never says why', case: 'rule-passed', edits: [['src/core/hunt/conditions.js', '  if (passed) for (const p of passed) notePassed(u, p, sc);\n', '']] },
  { name: 'a rule passed over for a slot that fired never says why', case: 'rule-passed', edits: [['src/core/hunt/conditions.js', 'if (wait && sc && lane) { notePassed(u, wait, sc); if (passed)', 'if (wait && sc && lane) { if (passed)']] },
  { name: 'a passed reason is reported every sub-step', case: 'rule-passed', edits: [['src/core/hunt/conditions.js', '  if (cur[slot] === key) return;\n', '']] },
  { name: 'a stop rule ignores its hold', case: 'stop-rule', edits: [['src/core/hunt/conditions.js', '      if (t.pass && hold[r.id] >= int(r.forMs)) {', '      if (t.pass) {']] },
  { name: 'the span never ends a met stop rule', case: 'stop-rule-span', edits: [['src/core/action-rules.js', " || typeof hs.ruleStop === 'string' ||", ' ||'], ['src/core/action-rules.js', "  rule: (hs) => typeof hs.ruleStop === 'string' && hs.ruleStop.length > 0,", '  rule: () => false,']] },
  { name: 'the density pick is not clamped', case: 'density', edits: [['src/data/hunt-grounds.js', '  return Math.max(0, Math.min(max, p, DENSITY_PICK.max));', '  return Math.max(0, Math.min(p, DENSITY_PICK.max));']] },
  { name: 'density does not reach the pack', case: 'density', edits: [['src/core/hunt/pull-cycle.js', 'pullRows(inst.ground, p, w.density)', 'pullRows(inst.ground, p, 0)']] },
  { name: 'a lone hero\'s pack spawns at 55% HP', case: 'one-pack', edits: [['src/core/hunt/pull-cycle.js', '  const hp = Math.max(1, atTier(row, inst.tier).hp || 1);', "  const hp = Math.max(1, Math.floor((atTier(row, inst.tier).hp || 1) * (inst.world.units.filter((x) => x.side === 'hero').length === 1 ? 0.55 : 1)));"]] },
  { name: 'the druid heals whoever is lowest', case: 'ally-subject', edits: [['src/core/hunt/conditions.js', '  if (subject && subject !== \'lowest\') return all.find((a) => a.role === subject) || null;\n', '']] },
  { name: 'an attack slot ignores its conditions', case: 'party-acceptance', edits: [['src/core/hunt/damage.js', '  const got = shotPasses(inst, u, h, rows, (slot, cx) => {', '  const got = shotPasses(inst, u, h, rows.map((r) => ({ rule: r.rule, slot: Object.assign({}, r.slot, { conditions: [] }) })), (slot, cx) => {']] },
  { name: 'the stop-rule hold is not persisted (a cut resets it)', case: 'stop-rule-span', edits: [['src/core/hunt/conditions.js', "  unit: Object.freeze([['ruleHold', 'json'], ['ruleWait', 'json']]),", "  unit: Object.freeze([['ruleWait', 'json']]),"]] },
  { name: '[alone rule] the settle never reads it (a lone Healer\'s Pestilence lands single)', case: 'alone-rule-both-paths',
    edits: [['src/core/hunt/abilities.js', '  if (Number.isInteger(row.aloneHitPm)) v.alonePm = alonePmOf(row, aloneIn(inst.world, u));\n', '']] },
  { name: '[alone rule] Undertow back on the Healer\'s set', case: 'alone-rule-both-paths',
    edits: [['src/data/rule-subjects.js', ", slot('green_sickness', SICKNESS_WHEN), slot('spring_tide'), ", ", slot('green_sickness', SICKNESS_WHEN), slot('undertow'), slot('spring_tide'), "],
      ['src/data/abilities.js', "  /* THE FIST LINE'S TWO STRIKES", "  ab({ id: 'undertow', n: 'Undertow', disciplines: ['restoration'], lane: 'offense', cdMs: 20000, mana: 15, rune: 'chalked_water_rune',\n    target: 'enemy', hitPm: 890, base: [8, 13], magicXpMult: 1600, versions: [15, 18, 22, 26, 31] }),\n  /* THE FIST LINE'S TWO STRIKES"]] },
  { name: 'the healer\'s default rule set has no attack-when-safe rule', case: 'healer-default-rules',
    edits: [['src/data/rule-subjects.js', ", slot('green_sickness', SICKNESS_WHEN), slot('spring_tide'), ", ", slot('spring_tide'), "]] },
  { name: 'the healer\'s attack spends the mana a heal needs', case: 'healer-default-rules',
    edits: [['src/data/rule-subjects.js', "subject: 'lowest' }, { metric: 'self_mana_pct', op: 'gte', value: 40 }]);", "subject: 'lowest' }]);"]] },
  /* QA pass 18 P2-8: the old 78% gate, which a Healer healing itself never reached */
  { name: '[alone rule] the Healer\'s default Pestilence waits on 78% mana again (a lone Healer never casts it)', case: 'alone-rule-fires',
    edits: [['src/data/rule-subjects.js', "subject: 'lowest' }, { metric: 'self_mana_pct', op: 'gte', value: 40 }]);", "subject: 'lowest' }, { metric: 'self_mana_pct', op: 'gte', value: 78 }]);"]] },
  { name: 'a saved bar whose moves are all another weapon\'s gets the role\'s moves back in its empty slot (live 2026-12-06)', case: 'saved-bar-untouched',
    edits: [['src/core/hunt/conditions.js', 'list.some((s) => s && !slotProblem(s) && LANE_OF', 'list.some((s) => keep(s) && LANE_OF']] },
  { name: 'a Staff\'s saved Clear Spring keeps its runes on a weapon whose recovery spends none, and plays nothing there', case: 'saved-bar-untouched',
    edits: [['src/core/hunt/conditions.js', 'action: actionAs(s.action, to)', 'action: Object.assign({}, s.action, { id: to })']] },
  { name: 'a crossbow\'s Skewer keeps the bow\'s 3 monsters', case: 'saved-bar-untouched', edits: [['src/core/hunt/conditions.js', "c.op === 'gte' && c.value >= top ?", "c.op === 'gte' && c.value > top ?"]] },
  { name: 'a count the axes\' own ring can meet is lowered too', case: 'saved-bar-untouched', edits: [['src/core/hunt/conditions.js', "c.op === 'gte' && c.value >= top ?", "c.op === 'gte' ?"]] },
  { name: 'the server\'s bar reads the ram\'s count by another size', case: 'sql-rows', edits: [['supabase/migrations/3501-free-ultimates-conditions.sql', '"battering_ram": 8', '"battering_ram": 5']] },
  { name: 'a Staff\'s saved Mend slot plays nothing', case: 'saved-bar-untouched',
    edits: [['src/data/abilities.js', "counter: true, takes: 'mend', disciplines: ['restoration']", "counter: true, disciplines: ['restoration']"]] },
  { name: 'the tank\'s default set holds Flame Strike again, with no store rune (struck from minute one)', case: 'starter-bar-fires',
    edits: [['src/data/rule-subjects.js', "  tank: Object.freeze([slot('challenge'), slot('shield_throw'), slot('power_strike'), slot('stand_fast')]),", "  tank: Object.freeze([slot('challenge'), NO_STORE('flame_strike'), slot('power_strike')]),"], NO_STORE_ROW] },
  { name: 'a sword alone casts Kindled Edge by default, with no store rune (struck from minute one)', case: 'starter-bar-fires',
    edits: [['src/data/rule-subjects.js', "  melee_dps: Object.freeze([slot('lunge'),", "  melee_dps: Object.freeze([NO_STORE('kindled_edge'), slot('lunge'),"], NO_STORE_ROW] },
  /* Rend stands on the axes' default set since the spell rule (lane/c-spell-rule 2026-11-21: the axes lost Power Strike and Cleave, Tyler 32-2 and 32-3) */
  { name: 'Rend on the axes\' default set names no store rune', case: 'starter-bar-fires',
    edits: [['src/data/rule-subjects.js', "slot('harrow'), slot('rend'), ", "slot('harrow'), NO_STORE('rend'), "], NO_STORE_ROW] },
  /* Flame Volley stands on the bow's default set since the balance audit's fix 7 (lane/d-audit-fixes-sim, 2026-11-19): its store rune is what lets it fire */
  { name: 'Flame Volley on the Ranger\'s default set names no store rune', case: 'starter-bar-fires',
    edits: [['src/data/rule-subjects.js', "slot('raking_shot', RAKING_WHEN), slot('flame_volley'),\n", "slot('raking_shot', RAKING_WHEN), NO_STORE('flame_volley'),\n"], NO_STORE_ROW] },
  { name: 'a cooldown is lost at a window cut (watched and closed part ways)', case: 'starter-bars-both-paths',
    edits: [['src/core/hunt/abilities.js', "['lanes', 'json'], ['cds', 'json'],", "['lanes', 'json'],"]] },
  { name: 'Frost Lance names no store rune (the Mage\'s slot 2 struck again)', case: 'starter-bar-fires',
    edits: [['src/data/rule-subjects.js', "const storeOf = (id) => { const r = ABILITIES[id]; const b = r && r.rune ?", "const storeOf = (id) => { const r = ABILITIES[id]; const b = r && r.rune && id !== 'frost_lance' ?"]] },
  { name: 'Pestilence names no store rune (the Healer\'s slot 3 struck again)', case: 'starter-bar-fires',
    edits: [['src/data/rule-subjects.js', "const storeOf = (id) => { const r = ABILITIES[id]; const b = r && r.rune ?", "const storeOf = (id) => { const r = ABILITIES[id]; const b = r && r.rune && id !== 'green_sickness' ?"]] },
  { name: 'a default slot names another family\'s store rune', case: 'starter-bar-fires',
    edits: [['src/data/rule-subjects.js', "? BASIC_SUPPLIES.find((x) => x.partner === r.rune) : null; return b ? b.id : null; };", "? BASIC_SUPPLIES.find((x) => x.partner === r.rune) : null; return b ? 'plain_fire_rune' : null; };"]] },
  { name: 'Frost Lance waits for two monsters (a new Mage fires nothing on a lone one)', case: 'starter-bar-fires',
    edits: [['src/data/rule-subjects.js', "slot('frost_lance')", "slot('frost_lance', [{ metric: 'enemies_in_aoe', op: 'gte', value: 2 }])"]] },
  { name: 'Pestilence waits for two monsters (a new Healer fires nothing on a lone one)', case: 'starter-bar-fires',
    edits: [['src/data/rule-subjects.js', "slot('green_sickness', SICKNESS_WHEN)", "slot('green_sickness', [{ metric: 'enemies_in_aoe', op: 'gte', value: 2 }])"]] },
  /* (re-aimed, lane/d-harder-monsters 2026-11-19: with monsters a tenth harder a lone Healer at the Thicket's floor dips under 70% inside the half
     hour, so a wait at 70 casts a few times and the slot reads earned; the same slip at 50 never casts there) */
  { name: 'Pestilence waits for someone hurt (the old Healer: nothing until it hurts)', case: 'starter-bar-fires',
    edits: [['src/data/rule-subjects.js', "slot('green_sickness', SICKNESS_WHEN)", "slot('green_sickness', [{ metric: 'ally_hp_pct', op: 'lt', value: 50, subject: 'lowest' }])"]] },
  { name: 'Arcane Barrier can never fire (HP under 0%)', case: 'starter-bar-fires',
    edits: [['src/data/rule-subjects.js', "slot('arcane_barrier')", "slot('arcane_barrier', [{ metric: 'self_hp_pct', op: 'lt', value: 0 }])"]] },
  { name: 'a new style holds a slot that waits for nobody and never fires', case: 'starter-bar-fires',
    edits: [['src/data/rule-subjects.js', "  tank: Object.freeze([slot('challenge'), slot('shield_throw'), slot('power_strike'), slot('stand_fast')]),", "  tank: Object.freeze([slot('challenge'), slot('power_strike', [{ metric: 'target_is_boss', op: 'eq', value: true }])]),"]] },
  { name: 'monsters do not fill the diagonal tiles of the box', case: 'full-box', edits: [['src/core/hunt/roles.js', '  if (dx && dy && (!walkable(inst.grid, tx + dx, ty) || !walkable(inst.grid, tx, ty + dy))) return false;', '  if (dx && dy) return false;']] },
  { name: 'the smallest pick sets the pull (the rule before Tyler 10-20)', case: 'density-pull',
    edits: [['src/data/hunt-grounds.js', "  const lead = list.find((h) => h.lead === true)\n    || list", "  const lead = list.filter((h) => h.density > 0).sort((a, b) => a.density - b.density)[0]\n    || list"]] },
  { name: 'the lowest seat chooses, not the leader', case: 'density-pull', edits: [['src/data/hunt-grounds.js', "  const lead = list.find((h) => h.lead === true)\n    || list", "  const lead = list"]] },
  { name: 'the settle never hands the member its leader flag', case: 'density-pull', edits: [['src/core/member.js', ' density: h.density || 0, lead: h.lead === true,', ' density: h.density || 0,']] },
  { name: 'the first packs spawn at the opening hero\'s pick alone', case: 'density-pull', edits: [['src/core/combat-sim.js', '{ density: densityFor(ctx.ground, standing.length, pickOf(standing)), tier, monsters: monsOf(!!plan), ...(tw', '{ tier, monsters: monsOf(!!plan), ...(tw']] },
  { name: 'respawns read every member\'s pick, smallest first (Andy 10-20, v0.2.20)', case: 'density-laps',
    edits: [['src/core/combat-sim.js', '        pickOf(members.filter((m) => !m.left && m.unitId !== null)));', '        Math.min(...members.filter((m) => !m.left && m.unitId !== null).map((m) => m.hero.density)));']] },
  /* (a full box that walls the leader off is pull-cycle.mjs full-box-pull's, which plants the same line: the Thicket's packs rest about their rooms now and leave its pull tile open) */
  { name: 'the settle never clamps the stored pick', case: 'density-settle', edits: [['src/core/combat-sim.js', '      world.density = densityFor(ctx.ground,', '      world.density = Math.max(...members.map((m) => m.hero.density), 1) || densityFor(ctx.ground,']] },
  /* the P1 as it shipped: a first room that shrugs off her poison whole (the immunity Tyler removed 2026-11-06); packs are the row's own since 2026-11-08 */
  /* (As it shipped the Healer's bar had no strike with no element: Undertow, which stood beside it from 2026-11-09, is cut, so the bar is that again.) */
  { name: 'the solo healer fights behind a poison wall (the P1 as it shipped)', case: 'solo-healer',
    edits: [['src/core/elements.js', '  if (!monster || !isElement(element)) return 1000;', "  if (element === 'poison' && monster && monster.elements && monster.elements.poison === 50) return 0;\n  if (!monster || !isElement(element)) return 1000;"],
      ['src/core/hunt/damage.js', '  const el = elementOn(target, element);\n', '  const el = elementOn(target, element);\n  if (el === 0) return { dmg: 0, absorbed: 0, killed: false };\n']] },
  { name: '[tank runes] Frost Slam on the tank\'s default bar (Tyler 2026-11-19: not on it)', case: 'area-moves-default',
    edits: [['src/data/rule-subjects.js', "  tank: Object.freeze([slot('challenge'), slot('shield_throw'), slot('power_strike'), slot('stand_fast')]),", "  tank: Object.freeze([slot('challenge'), slot('frost_slam'), slot('power_strike')]),"]] },
  { name: 'the Healer\'s Counter falls off its default bar', case: 'counter-default', edits: [['src/data/rule-subjects.js', "slot('spring_tide'), slot('clear_spring')]),", "slot('spring_tide')]),"]] },
  { name: 'a weapon type with two Counters', case: 'counter-default', edits: [['src/data/abilities.js', "ab({ id: 'harrow', n: 'Harrow', type: 'area',", "ab({ id: 'harrow', n: 'Harrow', type: 'area', counter: true,"]] },
  { name: 'the area moves fall off the default bars (the v0.2.127 P1)', case: 'area-moves-default',
    edits: [['src/data/rule-subjects.js', ", slot('raking_shot', RAKING_WHEN), slot('flame_volley'),\n", ", slot('flame_volley'),\n"]] },
  { name: 'Flame Volley falls off the bow\'s default set again', case: 'default-rune-spells',
    edits: [['src/data/rule-subjects.js', "slot('raking_shot', RAKING_WHEN), slot('flame_volley'),\n", "slot('raking_shot', RAKING_WHEN),\n"]] },
  { name: 'the tank\'s default set casts Flame Strike (a rune spell to speed a lone tank, ruled out 2026-11-19)', case: 'default-rune-spells',
    edits: [['src/data/rule-subjects.js', "  tank: Object.freeze([slot('challenge'), slot('shield_throw'), slot('power_strike'), slot('stand_fast')]),", "  tank: Object.freeze([slot('challenge'), slot('flame_strike'), slot('power_strike')]),"]] },
  { name: 'a Mark is read with no clock (a run-out Mark still holds)', case: 'roads-metrics', edits: [['src/core/hunt/conditions.js', 'int(t.markPm) > 0 && int(t.markUntil) > cx.atMs', 'int(t.markPm) > 0']] },
  { name: 'the last move is read off any lane for every slot', case: 'roads-metrics', edits: [['src/core/hunt/conditions.js', "cx.u.lastMove[row ? row.lane : 'any']", "cx.u.lastMove.any"]] },
  /* lane/moves-wave-3: my target's wind-up */
  { name: 'a landed wind-up still reads as winding up', case: 'winding-up-metric', edits: [['src/core/hunt/conditions.js', 'return !!t && isObj(t.cast) && int(t.cast.left) > 0; },', 'return !!t && isObj(t.cast); },']] },
  { name: 'any monster\'s wind-up reads as my target\'s', case: 'winding-up-metric', edits: [['src/core/hunt/conditions.js', 'target_winding_up: (cx) => { const t = foeTarget(cx);', "target_winding_up: (cx) => { const t = cx.inst.world.units.find((x) => x.alive && x.cast && sideOf(x) !== sideOf(cx.u));"]] },
  { name: 'a cast never writes the last move (no rotation)', case: 'roads-rotation-span', edits: [['src/core/hunt/abilities.js', '{ [row.lane]: row.id, any: row.id });', '{});']] },
  { name: 'the last move is not persisted (a settle cut forgets it)', case: 'roads-rotation-span', edits: [['src/core/hunt/abilities.js', ", ['lastMove', 'json'], ['openOn'", ", ['openOn'"]] },
  { name: 'what an off-tank holds counts as loose', case: 'whom-an-enemy-is-after', edits: [['src/core/hunt/conditions.js', ' && !heldThere(m, t); };', '; };']] },
  { name: 'the rule reads any hero', case: 'whom-an-enemy-is-after', edits: [['src/core/hunt/conditions.js', 'return !!t && named(t) &&', 'return !!t &&']] },
  { name: 'the attack keeps the hero\'s own target', case: 'whom-an-enemy-is-after', edits: [['src/core/hunt/conditions.js', '!!foeWhere(cx, after)', 'engagedFoes(cx.inst, cx.u).some(after)']] },
  { name: 'a migration row drifts from the registry', case: 'sql-rows', edits: [['src/data/condition-metrics.js', "say: 'your target is a boss', value: 'bool', ops: Object.freeze(['eq'])", "say: 'your target is a boss', value: 'bool', ops: Object.freeze(['eq', 'ne'])"]] },
  { name: 'the start kit bar drifts from the server one', case: 'sql-rows', edits: [['src/data/start-kit.js', "startSlot('d_drink', 'thin_turnip_juice', 'self_mana_pct', 30)", "startSlot('d_drink', 'thin_turnip_juice', 'self_mana_pct', 35)"]] },
  { name: 'a store food is no slot item', case: 'sql-rows', edits: [['src/data/consumables.js', "    .map((b) => row(b.id, b.kind === 'heal' ? 'food' : 'drink', b.kind === 'heal' ? b.heals : b.mana, 'store', b.price, b.partner)),", "    .filter(() => false).map((b) => row(b.id, b.kind === 'heal' ? 'food' : 'drink', b.kind === 'heal' ? b.heals : b.mana, 'store', b.price, b.partner)),"]] },
];

function plant(edits) {
  const root = mkdtempSync(join(tmpdir(), 'hunt-cond-'));
  for (const d of ['src/core', 'src/data', 'src/session', 'supabase/functions/hr-accrue', 'supabase/migrations']) cpSync(join(ROOT, d), join(root, d), { recursive: true });
  cpSync(join(ROOT, 'src/build-info.js'), join(root, 'src/build-info.js'));
  for (const [file, from, to] of edits) {
    const f = join(root, file);
    const src = readFileSync(f, 'utf8');
    const n = src.split(from).length - 1;
    if (n !== 1) throw new Error('plant: ' + file + ' has ' + n + ' copies of the anchor ' + JSON.stringify(from.slice(0, 60)));
    writeFileSync(f, src.replace(from, () => to));
  }
  return { root, done: () => rmSync(root, { recursive: true, force: true }) };
}

const M = await load(ROOT);
if (process.argv.includes('--print')) {
  console.log('-- ⟦metrics⟧\n' + metricRowsSql(M) + '\n-- ⟦/metrics⟧\n');
  console.log('-- ⟦action-ids⟧\n' + actionIdRowsSql(M) + '\n-- ⟦/action-ids⟧\n');
  console.log('-- ⟦role-rules⟧\n' + roleRuleRowsSql(M) + '\n-- ⟦/role-rules⟧\n');
  console.log('-- ⟦limits⟧\n' + limitRowsSql(M) + '\n-- ⟦/limits⟧');
  process.exit(0);
}
const R = makeReport('hunt-core/conditions');
const only = process.argv.slice(2).filter((a) => !a.startsWith('-'));
if (!inMutantBatch()) for (const [cn, fn] of Object.entries(cases)) {
  if (only.length && !only.includes(cn)) continue;
  let why = null;
  CUR = M;
  try { why = fn(M); } catch (e) { why = 'threw ' + (e && e.stack || e); }
  R.ok(!why, cn + ': ' + why);
}
casesDone(R);
if (!process.argv.includes('--no-mutate')) {
  for (const mu of mutants) if (!cases[mu.case]) R.ok(false, 'mutant "' + mu.name + '" names no case ' + mu.case);
  const named = mutants.filter((mu) => cases[mu.case] && (!only.length || only.includes(mu.case)));
  /* a batch of mutants a process (fixtures/h1.js judgeMutants): one process held every planted copy, 1,254 MB at exit */
  const whys = await judgeMutants(named, async (mu) => {
    const p = plant(mu.edits);
    try {
      const PM = await load(p.root);
      CUR = PM;
      return cases[mu.case](PM);
    } finally { p.done(); }
  });
  named.forEach((mu, i) => R.ok(caughtBy(whys[i]), 'mutant "' + mu.name + '" was NOT caught by ' + mu.case + missWhy(whys[i])));
}
if (!R.fails.length) console.log('  ' + Object.keys(cases).length + ' cases, ' + mutants.length + ' mutants caught');
R.finish();
