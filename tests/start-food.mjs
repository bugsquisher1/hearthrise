#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/start-food.mjs — THE BAR A HERO NEVER TOUCHED BUYS THE STORE FOOD OF ITS LEVEL, AND A BAR THAT BUYS LESS IS TOLD
//   (the designer, lane/pace-20plus, 2026-12-03; docs/design/redesign/12-targets.md 22.8; src/core/store-food.js; 1120-start-food.sql).
//
// Every store food costs the same a point of health, so a Level 45 hero on Salted Shrimp (12% of its health a bite) had no choice made for it, only its
// healing capped: the four earned 0.60 of a reference hour at the Ford on it and 0.79 on Salted Lobster.
//   SF-RULE   at every Level to 400 the food heals START_FOOD_PM of the bare health and nothing weaker does, or it is the strongest; it never steps back
//   SF-BAR    the engine's bar (conditions.js heroSlots, through hunt-spawn.js heroSetup): an empty stored bar buys that food, its own food and its drink
//             unmoved; a bar that holds anything keeps what it names
//   SF-PLAY   BOTH PATHS, the real settle: a lone Level 45 club at Hask's Ford with an empty bar, the hunt viewed (10 s windows) and closed (10 min
//             windows), eats Salted Lobster and no other store food, and no hero dies. CONTROL: a bar stored on Salted Shrimp eats that
//   SF-SQL    the server's twin: hr_start_food is storeFoodAt at every Level to 400, and the bar hr_hunt_settings_view shows a hero made by the real verb names
//             it at each Level it steps (what the player sees is what the settle runs); a stored bar is unmoved
//   SF-ULT    THE ULTIMATE ABILITY ON THAT BAR (Tyler, 2026-12-28; 3504-free-ultimates-bar.sql): for every role, weapon and pair of learned Talent Trees the
//             server's default moves are the engine's, slot for slot, and the bar a hero with a learned tree is shown holds it
//   SF-OLD    a bar saved with the sword alone's moves (retired 2026-12-27) is shown as the moves and the food its fight plays, on every weapon
//   SF-SAID   the client's one weak-food rule (src/shell/weak-food.js) reads the same food in every open ground's band, under it nothing, and the Basic setup
//             buys it; a new food slot starts under the start bar's own 60% (CONSUMABLE_RULES.foodBelowPct: under 50% a lone hero climbed no depth)
// THE DRINK, AS THE FOOD (QA pass 14: 2,044 pressed Turnip Juice never drunk, the store sold Thin Turnip Juice; 1125-drink-own-first.sql):
//   SF-BAR / SF-SQL also hold the untouched bar's order in the engine and the view: own Cooked Shrimp, the Level's store food, own Turnip Juice,
//             the store's Thin Turnip Juice
//   SF-DRINK  BOTH PATHS, the real settle: a lone Level 3 Mage on an untouched bar with Turnip Juice in its bag drinks its own and buys no Thin Turnip
//             Juice, the hunt viewed (10 s windows) and closed (10 min windows) alike. CONTROL: with none carried it buys the store's
//   SF-PREP   Before you go on the server's own envelope (hr_state_of of a hero made by the real verb): juice only in Storage (2,044, more than its hunt is worth) reads "Drink: <its share> Turnip
//             Juice in Storage, then" the store's (the share its start draws, 1197), and offers Withdraw for it; carried, the line counts it, its share, and no "put
//             it on the bar"
//
//   node tests/start-food.mjs            the guard (about 20 s past the replay's cache)
//   node tests/start-food.mjs --mutate   planted rules, bars and SQL bodies must each turn their own arm red
// ci-step: in-page-9 | Start food - the bar a hero never touched buys its Level's store food, in the engine, the server's view and the words
// ci-run: node tests/start-food.mjs
// ci-run: node tools/mutant-gate.mjs node tests/start-food.mjs --mutate
// mutant-anchors: none — every mutant is a planted function or a live SQL body on a booted replay, never a file
// Exit: 0 green · 1 a red arm or a missed mutant · 2 a harness problem.
// ════════════════════════════════════════════════════════════════════════
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { loadPlay } from './hunt-core/fixtures/play-ground.mjs';
import { BASIC_SUPPLIES } from '../src/data/supply-basics.js';
import { START_BAR, START_FOOD_PM } from '../src/data/start-kit.js';
import { CONSUMABLE_RULES } from '../src/data/consumables.js';
import { HUNT_INDEX } from '../src/data/hunts.js';
import { DANGER_GROUNDS } from '../src/data/danger.js';
import { maxHpFor } from '../src/core/vitals.js';
import { storeFoodAt } from '../src/core/store-food.js';
import { heroSetup } from '../src/core/hunt-spawn.js';
import { placeBar } from '../src/core/hunt/conditions.js';
import { ABILITIES, learnedMove, moveOf, rivalsOf, withUltimates } from '../src/data/abilities.js';
import { ROLE_RULES } from '../src/data/rule-subjects.js';
import { groundFloor } from '../src/shell/weak-food.js';
import { basicBar } from '../src/shell/basic-setup.js';
import { beforeLines } from '../src/shell/hunt-go.js';
import { claimOracle, claimIn } from './party-storage-draw.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FOODS = BASIC_SUPPLIES.filter((b) => b.kind === 'heal');
const healOf = (id) => (FOODS.find((f) => f.id === id) || { heals: -1 }).heals;
const LEVELS = Array.from({ length: 400 }, (_, i) => i + 1);
const STEPS = LEVELS.filter((L) => L === 1 || storeFoodAt(L) !== storeFoodAt(L - 1));
const foodIn = (list, id) => { const s = (list || []).map((r) => r && (r.slot || r)).find((x) => x && x.id === id); return s ? s.action.id : null; };

/** SF-RULE on a rule (level -> food id). Pure. */
export function ruleRed(at) {
  const out = [];
  for (const L of LEVELS) {
    const id = at(L), need = maxHpFor(L, 0) * START_FOOD_PM, heals = healOf(id);
    const enough = FOODS.filter((f) => f.heals * 1000 >= need);
    if (enough.length ? heals * 1000 < need || enough.some((f) => f.heals < heals) : FOODS.some((f) => f.heals > heals)) out.push(`SF-RULE a Level ${L} hero (${maxHpFor(L, 0)} HP) buys ${id}`);
    else if (L > 1 && healOf(at(L)) < healOf(at(L - 1))) out.push(`SF-RULE Level ${L} steps back to ${id}`);
  }
  if (new Set(LEVELS.map(at)).size < 3) out.push('SF-RULE CONTROL: the rule names fewer than three foods');
  return out;
}

/* THE UNTOUCHED BAR'S SUPPLY SLOTS IN ORDER at Level L: own food, the Level's store food, own drink, the store's drink (own stock first, the store
   behind it, for food and drink alike). `list` the engine's rows or the view's slots. */
const SUPPLY_IDS = ['d_food', 'd_food_store', 'd_drink_own', 'd_drink'];
const supplyOrder = (list) => (list || []).map((r) => (r && r.slot) || r).filter((s) => s && SUPPLY_IDS.includes(s.id)).map((s) => s.id + '=' + s.action.id).join(',');
const supplyWant = (L) => `d_food=cooked_shrimp,d_food_store=${storeFoodAt(L)},d_drink_own=turnip_juice,d_drink=thin_turnip_juice`;
/* WHAT A FRESH HERO IS SHOWN (Tyler 2026-12-06: "Why is Turnip juice a default on the bar if it can't be used yet?"; 1180-starter-bar-usable.sql):
   holding no juice, the juice's place is empty, so the view names only what the kit holds and the store sells; the engine runs all four */
const shownWant = (L) => `d_food=cooked_shrimp,d_food_store=${storeFoodAt(L)},d_drink=thin_turnip_juice`;

/** SF-BAR on a bar builder (stored, level -> the engine's rows). Pure. */
export function barRed(rows) {
  const out = [];
  for (const L of [1, 14, 15, 34, 35, 72, 73, 110]) {
    const r = rows([], L);
    if (foodIn(r, 'd_food_store') !== storeFoodAt(L)) out.push(`SF-BAR an untouched bar at Level ${L} buys ${foodIn(r, 'd_food_store')}, want ${storeFoodAt(L)}`);
    for (const id of ['d_food', 'd_drink_own', 'd_drink']) if (foodIn(r, id) !== foodIn(START_BAR, id)) out.push(`SF-BAR the starter bar's ${id} moved to ${foodIn(r, id)} at Level ${L}`);
    if (supplyOrder(r) !== supplyWant(L)) out.push(`SF-BAR the untouched bar at Level ${L} spends ${supplyOrder(r)}, want ${supplyWant(L)}`);
  }
  const own = rows([{ id: 'mine', action: { type: 'consume', id: 'salted_shrimp' }, conditions: [], join: 'and' }], 85);
  if (foodIn(own, 'mine') !== 'salted_shrimp' || foodIn(own, 'd_food_store')) out.push('SF-BAR a stored bar does not keep the food it names');
  return out;
}

/** SF-PLAY's reading: the store foods a hero bought in an hour of hunts, by path. */
async function playFoods() {
  const { run } = await loadPlay(ROOT);
  const shrimp = START_BAR.map((s) => JSON.parse(JSON.stringify(s)));
  const buy = (bar, windowMs) => {
    const x = run('hasks_ford', 45, ['melee_dps'], { spanMs: 30 * 60000, windowMs, bar, bag: () => ({}), fullSet: true, holdLevel: true, plan: { risk: 'steady', danger: DANGER_GROUNDS.hasks_ford.floorStep } });
    const ids = {};
    for (const b of Object.values(x.totals.buys)) for (const [id, n] of Object.entries(b)) if (healOf(id) > 0) ids[id] = (ids[id] || 0) + n;
    return { ids, deaths: x.falls };
  };
  return { viewed: buy(() => [], 10000), closed: buy(() => [], 600000), control: buy(() => shrimp, 600000) };
}
export function playRed(p) {
  const out = [], want = storeFoodAt(45);
  for (const k of ['viewed', 'closed']) {
    const ids = Object.keys(p[k].ids);
    if (ids.length !== 1 || ids[0] !== want) out.push(`SF-PLAY the hunt ${k}: an untouched bar at Level 45 bought ${JSON.stringify(p[k].ids)}, want only ${want}`);
    if (p[k].deaths) out.push(`SF-PLAY the hunt ${k}: ${p[k].deaths} death(s) on Steady`);
  }
  if (!p.control.ids.salted_shrimp || p.control.ids[want]) out.push('SF-PLAY CONTROL: a bar stored on Salted Shrimp bought ' + JSON.stringify(p.control.ids));
  return out;
}

/** SF-DRINK's reading: what a lone Level 3 Mage on an untouched bar drank from its bag (`uses`) and bought (`buys`) in 20 minutes, by path. */
async function playDrinks() {
  const { run } = await loadPlay(ROOT);
  const drink = (bag, windowMs) => {
    const uses = {}, buys = {};
    const add = (to, from) => { for (const [id, n] of Object.entries(from || {})) if (/juice/.test(id)) to[id] = (to[id] || 0) + n; };
    /* (no holdLevel: it starts every window again at the first Level, so a 10 s cut and a 10 min one are two hunts, play-ground.mjs
       "compare cuts with neither"; they matched by chance until lane/engine-movement, 2026-12-06, read 19 against 16) */
    run('mill_cellar', 3, ['mage'], { spanMs: 20 * 60000, windowMs, secret: '42', bar: () => [], bag: () => JSON.parse(JSON.stringify(bag)),
      onWindow: (w) => { for (const m of w.members || []) { add(uses, m.hunt && m.hunt.uses); add(buys, m.hunt && m.hunt.buys); } } });
    return { uses, buys };
  };
  const juice = { turnip_juice: { loaded: 400 } };
  return { viewed: drink(juice, 10000), closed: drink(juice, 600000), control: drink({}, 600000) };
}
export function drinkRed(p) {
  const out = [];
  for (const k of ['viewed', 'closed']) {
    if (!(p[k].uses.turnip_juice > 0)) out.push(`SF-DRINK the hunt ${k}: an untouched Mage carrying Turnip Juice drank none of it (${JSON.stringify(p[k])})`);
    if (p[k].buys.thin_turnip_juice) out.push(`SF-DRINK the hunt ${k}: it bought ${p[k].buys.thin_turnip_juice} Thin Turnip Juice with its own juice in the bag`);
  }
  if (JSON.stringify(p.viewed) !== JSON.stringify(p.closed)) out.push(`SF-DRINK the paths part: viewed ${JSON.stringify(p.viewed)}, closed ${JSON.stringify(p.closed)}`);
  if (!(p.control.buys.thin_turnip_juice > 0) || p.control.uses.turnip_juice) out.push('SF-DRINK CONTROL: a Mage carrying no juice drank ' + JSON.stringify(p.control));
  return out;
}

/** SF-PREP on the server's envelope `env` (juice in Storage only, then carried) through Before you go (`lines(cs)`, hunt-go.js beforeLines).
 *  `want` = this hero's share of Storage each time (the claim oracle's, tests/party-storage-draw.mjs: what its start draws, 1197). */
export function prepRed(stored, carried, want, lines = beforeLines) {
  const out = [];
  const n = (x) => x.toLocaleString('en-US');
  const drinkOf = (env) => (lines({ read: (k) => env[k] }) || []).find((l) => l.id === 'drink') || {};
  /* CONTROL: the hunt's worth is under what Storage holds, so a line that counts all of Storage reads apart from the share */
  if (!(want.stored > 301 && want.stored < PREP_STOCK && want.carried > 0 && want.carried < PREP_STOCK - 40)) out.push('SF-PREP CONTROL: the shares ' + JSON.stringify(want) + ' are not under Storage\'s ' + PREP_STOCK);
  const s = drinkOf(stored);
  if (!new RegExp(`^Drink: ${n(want.stored)} Turnip Juice in Storage, then Thin Turnip Juice`).test(s.text || '')) out.push('SF-PREP juice only in Storage reads ' + JSON.stringify(s.text) + `, want its share ${n(want.stored)}`);
  if (JSON.stringify(s.take) !== JSON.stringify([{ item: 'turnip_juice', qty: want.stored }])) out.push('SF-PREP juice only in Storage offers ' + JSON.stringify(s.take) + `, want Withdraw ${n(want.stored)} Turnip Juice`);
  const c = drinkOf(carried);
  if (!new RegExp(`^Drink: 40 Turnip Juice \\(${n(want.carried)} in Storage\\), then Thin Turnip Juice`).test(c.text || '') || /Nothing uses/.test(c.text || '')) out.push('SF-PREP juice carried reads ' + JSON.stringify(c.text) + `, want 40 and its share ${n(want.carried)}`);
  return out;
}
/* SF-PREP's Storage: more juice than the hero's hunt is worth (1197-party-storage-draw.sql: a start draws its share, the rest stays) */
const PREP_STOCK = 2044;

const HERO = '00000000-0000-4000-8000-00000057f00d';
async function sqlRed(db, prep = null) {
  const out = [], one = async (q, v = []) => Object.values((await db.query(q, v)).rows[0] || {})[0];
  const rows = (await db.query('select l, public.hr_start_food(l) as f from unnest($1::int[]) l', [LEVELS])).rows;
  const bad = rows.filter((r) => r.f !== storeFoodAt(r.l));
  if (rows.length !== LEVELS.length || bad.length) out.push(`SF-SQL hr_start_food is not storeFoodAt at ${bad.length} of ${rows.length} Levels (Level ${bad[0] && bad[0].l}: ${bad[0] && bad[0].f})`);
  const view = async () => (await one('select public.hr_hunt_settings_view($1, 0)->\'slots\'', [HERO])) || [];
  await db.exec('begin');
  try {
    await db.query('insert into auth.users (id) values ($1) on conflict do nothing', [HERO]);
    await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'start-food') on conflict do nothing`, [HERO]);
    await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [HERO]);
    if ((await one('select public.hr_create_character(0)->>\'ok\'')) !== 'true') throw Object.assign(new Error('hr_create_character refused'), { harness: true });
    for (const L of STEPS) {
      await db.query('update public.player_state set level_xp = public.hr_char_xp_for_level($2) where user_id = $1 and slot = 0', [HERO, L]);
      const v = await view();
      if (foodIn(v, 'd_food_store') !== storeFoodAt(L)) out.push(`SF-SQL the bar a Level ${L} hero is shown buys ${foodIn(v, 'd_food_store')}, the engine's ${storeFoodAt(L)}`);
      for (const id of ['d_food', 'd_drink']) if (foodIn(v, id) !== foodIn(START_BAR, id)) out.push(`SF-SQL the shown bar's ${id} reads ${foodIn(v, id)}`);
      if (supplyOrder(v) !== shownWant(L)) out.push(`SF-SQL the bar a Level ${L} hero holding no juice is shown spends ${supplyOrder(v)}, want ${shownWant(L)}`);
      /* the juice's place is kept empty, so the store drink keeps the number the engine gives it */
      const at = v.findIndex((s) => s && s.id === 'd_drink');
      if (at < 1 || v[at - 1] !== null) out.push(`SF-SQL the juice's place is not kept empty before the store drink at Level ${L}`);
    }
    /* SF-PREP: the envelope the client applies, juice only in Storage, then 40 of it Withdrawn by the real verb into the bag */
    if (prep) {
      await db.query("insert into public.account_bank (user_id, item_id, qty) values ($1, 'turnip_juice', $2) on conflict (user_id, item_id) do update set qty = excluded.qty", [HERO, PREP_STOCK]);
      const stored = await one('select public.hr_state_of($1, 0)', [HERO]);
      const shareOf = async (stock) => Math.min(stock, claimOracle(await claimIn(db, HERO, 0, 'turnip_juice')));
      const want = { stored: await shareOf(PREP_STOCK) };
      await db.query('delete from public.hr_rate_counters where user_id = $1', [HERO]);
      const mv = await one("select public.hr_bank_move(0, 'turnip_juice', 40, 'withdraw', gen_random_uuid())");
      if (!mv || mv.ok !== true) throw Object.assign(new Error('hr_bank_move refused: ' + JSON.stringify(mv)), { harness: true });
      want.carried = await shareOf(PREP_STOCK - 40);
      out.push(...prep(stored, await one('select public.hr_state_of($1, 0)', [HERO]), want));
    }
    await db.query(`insert into public.player_action_sets (user_id, slot, preset, name, slots) values ($1, 0, public.hr_hunt_active_set($1, 0), 'Mine', $2::jsonb)
      on conflict (user_id, slot, preset) do update set slots = excluded.slots`, [HERO, JSON.stringify([{ id: 'mine', action: { type: 'consume', id: 'salted_shrimp' }, conditions: [], join: 'and' }])]);
    const v = await view();
    if (!v.some((s) => s && s.action && s.action.id === 'salted_shrimp') || foodIn(v, 'd_food_store')) out.push('SF-SQL a stored bar is shown as ' + JSON.stringify(v.map((s) => s && s.action && s.action.id)));
  } finally { await db.exec('rollback'); }
  return out;
}

/* a slot with its keys in one order, as jsonb gives them back */
const flat = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
/** SF-OLD: a bar saved with moves no weapon has any more (the sword alone's, archived 2026-12-27): every weapon is shown the moves and the food its fight plays.
    (Not held here: a bar of another weapon's living moves and no food is given start food unseen. Older than this, and the page draws those moves crossed out.) */
async function oldRed(db) {
  const slot = (id) => ({ id: 's_' + id, action: { type: 'ability', id }, conditions: [], join: 'and' }), food = { id: 'f', action: { type: 'consume', id: 'cooked_shrimp' }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 50 }], join: 'and' };
  const bars = [['parry'], ['lunge', 'kindled_edge', 'cross_cut', 'reprisal', 'parry'], ['press_on', 'rimed_edge', 'half_moon', 'measured_guard']].flatMap((ids) => [ids.map(slot), [...ids.map(slot), food]]);
  const arms = (await db.query('select distinct discipline as d, roles[1] as role from public.hr_hunt_weapon_roles where discipline is not null union select with_shield, \'tank\' from public.hr_hunt_weapon_roles where with_shield is not null')).rows;
  const said = (xs) => xs.filter((x) => x.type === 'ability' || (x.type === 'consume' && x.id !== 'turnip_juice')).map((x) => x.id), out = [];
  for (const { d, role } of arms) for (const bar of bars) {
    const plays = said(placeBar(bar, role, (id) => learnedMove(moveOf(d, id), null), 1).rows.map((x) => x.slot.action));
    const shown = said(Object.values((await db.query('select public.hr_hunt_place_bar($1::uuid, 0, $2::jsonb, $3, $4) as r', ['00000000-0000-4000-8000-0000000000f0', JSON.stringify(bar), role, d])).rows[0].r).filter(Boolean).map((x) => x.action));
    const hid = plays.filter((id) => !shown.includes(id)), dead = shown.filter((id) => !plays.includes(id) && !!ABILITIES[id] && !ABILITIES[id].active);
    if (hid.length || dead.length) out.push(`SF-OLD ${d} (${role}) with ${bar.map((x) => x.action.id)} plays ${hid} unseen, and is shown ${dead}`);
  }
  if (arms.length < 10) out.push('SF-OLD CONTROL: only ' + arms.length + ' weapons read');
  return out.length > 3 ? [...out.slice(0, 3), `SF-OLD ...and ${out.length - 3} more`] : out;
}

/** SF-ULT: the server's default moves with the Ultimate Ability on them against the engine's, then the bar a hero is shown. */
async function ultRed(db) {
  const out = [], one = async (q, v = []) => Object.values((await db.query(q, v)).rows[0] || {})[0];
  const trees = {};
  for (const a of Object.values(ABILITIES)) if (a.tree) for (const d of a.disciplines) (trees[d] = trees[d] || []).push(a);
  const asks = [];
  for (const [d, list] of Object.entries(trees)) for (const role of Object.keys(ROLE_RULES)) {
    const builds = [{}, ...list.map((a) => ({ [a.tree]: 7 })), ...list.map((a) => ({ [a.tree]: 8 })), ...list.flatMap((a) => list.filter((b) => b !== a).flatMap((b) => [{ [a.tree]: 8, [b.tree]: 8 }, { [a.tree]: 10, [b.tree]: 8 }]))];
    for (const steps of builds) asks.push({ d, role, steps, want: placeBar([], role, (id) => learnedMove(moveOf(d, id), steps), 1, { d, steps }).rows.slice().sort((x, y) => x.at - y.at).map((x) => x.slot).filter((x) => x.action.type === 'ability') });   // (the engine tries it first; `at` is its place)
  }
  const got = (await db.query(`select q.n, public.hr_talent_ultimate_on(coalesce((select jsonb_agg(r.slot order by r.ord) from public.hr_hunt_role_rules r where r.role = q.e->>'role'
      and exists (select 1 from public.hr_hunt_abilities ab where ab.ability_id = r.slot->'action'->>'id' and q.e->>'d' = any (ab.disciplines))), '[]'::jsonb), q.e->>'d', q.e->'steps') as bar
    from jsonb_array_elements($1::jsonb) with ordinality q(e, n) order by q.n`, [JSON.stringify(asks.map(({ d, role, steps }) => ({ d, role, steps })))])).rows;
  const bad = asks.map((a, i) => ({ ...a, got: got[i] && got[i].bar })).filter((a) => flat(a.got) !== flat(a.want));
  if (bad.length) out.push(`SF-ULT ${bad.length} of ${asks.length} bars: a ${bad[0].d} ${bad[0].role} with ${JSON.stringify(bad[0].steps)} is shown ${flat(bad[0].got)}, the engine plays ${flat(bad[0].want)}`);
  /* a bar that holds both abilities one blocks (no weapon's default does today) keeps neither */
  for (const u of Object.values(ABILITIES).filter((a) => a.tree)) {
    const early = rivalsOf(u.id).filter((id) => !ABILITIES[id].tree), ids = ['challenge', ...early, 'stand_fast'].filter((id, i, all) => all.indexOf(id) === i), steps = { [u.tree]: 8 };
    const b = await one('select public.hr_talent_ultimate_on($1::jsonb, $2, $3::jsonb)', [JSON.stringify(ids.map((id) => ({ id: 'd_' + id, action: { type: 'ability', id } }))), u.disciplines[0], JSON.stringify(steps)]);
    const want = withUltimates(ids, u.disciplines[0], steps).join();
    if ((b || []).map((x) => x.action.id).join() !== want) out.push(`SF-ULT ${u.id} on ${ids} leaves ${(b || []).map((x) => x.action.id)}, want ${want}`);
  }
  if (asks.filter((a) => a.want.some((x) => ABILITIES[x.action.id].tree)).length < 100) out.push('SF-ULT CONTROL: the engine puts an Ultimate Ability on hardly any bar');
  await db.exec('begin');
  try {
    await db.query('insert into auth.users (id) values ($1) on conflict do nothing', [HERO]);
    await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'start-food') on conflict do nothing`, [HERO]);
    await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [HERO]);
    if ((await one('select public.hr_create_character(0)->>\'ok\'')) !== 'true') throw Object.assign(new Error('hr_create_character refused'), { harness: true });
    const bigs = async () => ((await one('select public.hr_hunt_settings_view($1, 0)->\'slots\'', [HERO])) || []).filter((x) => x && x.action.type === 'ability' && ABILITIES[x.action.id].tree).map((x) => x.action.id);
    for (const [L, n] of [[1, 0], [40, 1]]) {
      await db.query('update public.player_state set talent_auto = true, level_xp = public.hr_char_xp_for_level($2) where user_id = $1 and slot = 0', [HERO, L]);
      const b = await bigs();
      if (b.length !== n) out.push(`SF-ULT a Level ${L} hero on Auto-Allocate is shown ${b.length} Ultimate Abilities (${b}), want ${n}`);
    }
  } finally { await db.exec('rollback'); }
  return out;
}

/** SF-SAID: the words' floor and the Basic setup. Pure. */
export function saidRed(floor, basic, pct = CONSUMABLE_RULES.foodBelowPct) {
  const out = [];
  for (const g of Object.keys(DANGER_GROUNDS).filter((x) => HUNT_INDEX[x] && HUNT_INDEX[x].staged !== true)) {
    const [lo, hi] = HUNT_INDEX[g].band;
    for (const L of [lo, hi]) if (floor(g, L) !== storeFoodAt(L)) out.push(`SF-SAID ${g} at Level ${L} says ${floor(g, L)}, want ${storeFoodAt(L)}`);
    if (lo > 1 && floor(g, lo - 1) !== null) out.push(`SF-SAID ${g} speaks under its band (${lo - 1})`);
    if (floor(g, null) !== null) out.push(`SF-SAID ${g} speaks with no Level sent`);
  }
  for (const L of [1, 45, 85]) {
    const bar = basic({ discipline: 'club', skills: null, carried: [], level: L }).filter(Boolean), got = bar.filter((s) => healOf(s.action.id) > 0);
    if (got.length !== 1 || got[0].action.id !== storeFoodAt(L)) out.push(`SF-SAID the Basic setup at Level ${L} buys ${got.map((s) => s.action.id).join(', ')}, want ${storeFoodAt(L)}`);
  }
  const own = START_BAR.find((s) => s.id === 'd_food_store').conditions[0].value;
  if (pct !== own) out.push(`SF-SAID a new food slot eats under ${pct}%, the start bar under ${own}%`);
  return out;
}

const setupRows = (stored, level) => heroSetup({ weaponType: 'club', options: {}, bar: stored, level }).slots;
const sqlSwap = async (db, sig, from, to) => {
  const def = Object.values((await db.query('select replace(pg_get_functiondef($1::regprocedure), chr(13), \'\')', [sig])).rows[0])[0];
  if (def.split(from).length !== 2) throw Object.assign(new Error(`mutant anchor held ${def.split(from).length - 1} times in ${sig}`), { harness: true });
  await db.exec(def.replace(from, to));
  return () => db.exec(def);
};

async function guard() {
  const { db } = await bootReplay({});
  const red = [...ruleRed(storeFoodAt), ...barRed(setupRows), ...playRed(await playFoods()), ...drinkRed(await playDrinks()), ...await sqlRed(db, prepRed), ...await ultRed(db), ...await oldRed(db),
    ...saidRed(groundFloor, basicBar)];
  for (const r of red) console.error('✗ ' + r);
  if (!red.length) console.log(`✓ start food: SF-RULE, SF-BAR, SF-PLAY (both paths), SF-DRINK (both paths), SF-SQL, SF-PREP, SF-ULT, SF-OLD, SF-SAID (${STEPS.map((L) => storeFoodAt(L).replace('salted_', '') + ' from ' + L).join(', ')})`);
  return red.length ? 1 : 0;
}

async function mutate() {
  const { db } = await bootReplay({});
  const misses = [];
  const want = (name, red, arm) => { const ok = red.some((r) => r.startsWith(arm)); console.log((ok ? '  ✓ caught: ' : '  ✗ MISSED: ') + name); if (!ok) misses.push(name); };
  const clean = [...ruleRed(storeFoodAt), ...barRed(setupRows), ...await sqlRed(db, prepRed), ...await ultRed(db), ...await oldRed(db), ...saidRed(groundFloor, basicBar)];
  if (clean.length) { console.error('HARNESS: the control is red: ' + clean[0]); return 2; }
  want('Salted Shrimp at every Level', ruleRed(() => 'salted_shrimp'), 'SF-RULE');
  want('a food one step too strong', ruleRed((L) => (FOODS[Math.min(FOODS.length - 1, FOODS.findIndex((f) => f.id === storeFoodAt(L)) + 1)] || FOODS[0]).id), 'SF-RULE');
  want('the engine places the Level 1 bar at every Level', barRed((s) => setupRows(s, 1)), 'SF-BAR');
  want('a stored bar is overwritten', barRed((s, L) => (s.length ? setupRows([], L) : setupRows(s, L))), 'SF-BAR');
  const p = await playFoods();
  want('the closed hunt still buys Salted Shrimp', playRed({ ...p, closed: p.control }), 'SF-PLAY');
  want('the viewed hunt dies on it', playRed({ ...p, viewed: { ...p.viewed, deaths: 1 } }), 'SF-PLAY');
  /* THE DRINK (QA pass 14) */
  const swapIds = (rows) => (s, L) => { const r = rows(s, L).slice(), a = r.findIndex((x) => x.rule === 'd_drink_own'), b = r.findIndex((x) => x.rule === 'd_drink');
    if (a >= 0 && b >= 0) [r[a], r[b]] = [r[b], r[a]]; return r; };
  want('the untouched bar buys the store\'s drink before its own', barRed(swapIds(setupRows)), 'SF-BAR');
  want('the untouched bar has no own drink (the old bar)', barRed((s, L) => setupRows(s, L).filter((x) => x.rule !== 'd_drink_own')), 'SF-BAR');
  const d = await playDrinks();
  want('the closed hunt buys Thin Turnip Juice with its own in the bag', drinkRed({ ...d, closed: d.control }), 'SF-DRINK');
  want('the viewed hunt never drinks its own juice', drinkRed({ ...d, viewed: { uses: {}, buys: d.viewed.buys } }), 'SF-DRINK');
  want('Before you go offers no Withdraw for the drink', await sqlRed(db, (a, b, w) => prepRed(a, b, w, (cs) => beforeLines(cs).map((l) => (l.id === 'drink' ? { ...l, take: [] } : l)))), 'SF-PREP');
  want('Before you go reads a bar with no own drink', await sqlRed(db, (a, b, w) => prepRed(a, b, w, (cs) => beforeLines({ read: (k) => (k === 'hunt_settings'
    ? { ...cs.read(k), slots: cs.read(k).slots.filter((x) => !x || x.id !== 'd_drink_own').map((x) => (x && x.own ? { ...x, own: null } : x)) } : cs.read(k)) }))), 'SF-PREP');   // nor the store drink's own version (1670)
  want('the words keep the old floors (only the Barrows and the Hold speak)', saidRed((g, L) => (['muster_barrows', 'krells_hold'].includes(g) ? groundFloor(g, L) : null), basicBar), 'SF-SAID');
  want('the words speak under a band', saidRed((g, L) => (Number.isInteger(L) ? storeFoodAt(L) : null), basicBar), 'SF-SAID');
  want('the Basic setup buys the first food', saidRed(groundFloor, (o) => basicBar({ ...o, level: undefined })), 'SF-SAID');
  want('a new food slot eats under 50%', saidRed(groundFloor, basicBar, 50), 'SF-SAID');
  /* the view's bar is the one rule's since 1181-prep-bar-one-rule.sql (hr_hunt_place_bar, which the preset read calls too): its SQL mutants live there */
  const BAR = 'public.hr_hunt_place_bar(uuid,integer,jsonb,text,text)';
  for (const [name, sig, from, to] of [
    ['the server asks for a fifth of the health', 'public.hr_start_food(integer)', '* 250 as need', '* 200 as need'],
    ['the server names the strongest food that heals enough', 'public.hr_start_food(integer)', 'else b.heals end', 'else -b.heals end'],
    ['the view shows the Level 1 food', BAR, 'to_jsonb(f.food)', `to_jsonb('salted_shrimp'::text)`],
    ['the view writes every slot\'s item', BAR, `x.e->>'id' = 'd_food_store'`, `x.e->>'id' like 'd_%'`],
    ['the view shows Turnip Juice to a hero that holds none', BAR,
      "and hb.item_id = 'turnip_juice' and hb.qty_loaded > 0) then", "and hb.item_id = 'turnip_juice' and hb.qty_loaded > 0) and false then"],
    ['the view drops the juice\'s place (every slot after it renumbered)', BAR,
      "from jsonb_array_elements(v_list) with ordinality x(e, n));", "from jsonb_array_elements(v_list) with ordinality x(e, n) where x.e->>'id' is distinct from 'd_drink_own');"],
  ]) { const back = await sqlSwap(db, sig, from, to); want(name, await sqlRed(db), 'SF-SQL'); await back(); }
  for (const [name, sig, from, to] of [
    ['the shown bar never holds the Ultimate Ability', BAR, 'if (select c.live from public.hr_talent_config c where c.id) then', 'if false then'],
    ['the shown bar gives it a point early', 'public.hr_talent_ultimate_on(jsonb,text,jsonb)', 'c_step constant int := 8', 'c_step constant int := 7'],
    ['the shown bar keeps the ability it blocks', 'public.hr_talent_ultimate_on(jsonb,text,jsonb)', "where d.n = v_at or not (u->'blocks' ? (d.e->'action'->>'id'))", ''],
    ['the tree walked less wins', 'public.hr_talent_ultimate_on(jsonb,text,jsonb)', '::int desc, x.n limit 1', '::int, x.n limit 1'],
  ]) { const back = await sqlSwap(db, sig, from, to); want(name, await ultRed(db), 'SF-ULT'); await back(); }
  { const back = await sqlSwap(db, BAR, "if v_d->'action'->>'type' = 'ability' and not exists (select 1 from public.hr_hunt_abilities ab", "if false and not exists (select 1 from public.hr_hunt_abilities ab");
    want('the shown bar keeps a retired move', await oldRed(db), 'SF-OLD'); await back(); }
  console.log(misses.length ? misses.length + ' MISSED' : 'every mutant caught');
  return misses.length ? 1 : 0;
}

if (isMain(import.meta.url)) {
  let code = 2;
  try { code = await (process.argv.includes('--mutate') ? mutate() : guard()); } catch (e) { console.error('start-food: HARNESS: ' + (e && e.stack || e)); code = 2; }
  await closeReplays();
  process.exit(code);
}
