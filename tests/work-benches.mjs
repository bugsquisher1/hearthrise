#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/work-benches.mjs — WORK WITH NO JOB FEE: A BENCH IS SOLD AND A TOOL REPLACED BY THE SERVER ONLY, AND NOTHING MOVES WHILE DARK
//   (1500-work-pace-*, 1501-work-benches-catalogue.generated.sql, 1502-work-benches.sql, 1521 to 1523-work-tools*, 1614 and 1615 full-price-tools*, 1662, 1676 bench-*, 1799 and 1800 tools-wear-from*; docs/design/redesign/09-crafting.md section 4.19).
//
//   node tests/work-benches.mjs            the guard (every arm)
//   node tests/work-benches.mjs --only WB-MADE,WB-TOOL [--mutate]   those arms alone
//   node tests/work-benches.mjs --mutate   the proof: each SQL mutant planted in a live body must turn its own arm red
//
// mutant-anchors: none — every mutant is planted in a live function body read from the booted replay (pg_get_functiondef); no tracked
//   file is patched
// ci-step: db-replay-16 | Workbenches and tools - sold by the server only, a tier opens its recipes and works faster, a tool wears by work done, a made one is used first (1501, 1502, 1523)
// ci-run: node tools/gen-work-benches.mjs --check
// ci-run: node tools/mutant-gate.mjs node tools/gen-work-benches.mjs --selftest
// ci-run: node tests/work-benches.mjs
// ci-run: node tools/mutant-gate.mjs node tests/work-benches.mjs --mutate
//
// THE MEASURE: the replayed chain (PGlite), the real verbs called as PostgREST calls them (the JWT subject set, `set role authenticated`).
//   WB-HOURS    (1703-kit-hours-no-training.sql) "Enough for N hours of hunting" reads hunts, never training, and no hero of the party is dropped
//   WB-EACH     (1689-work-row-each.sql) every row that cannot start says one lot's time, XP, Level, materials and what is missing, as worked by hand
//   WB-SAYS     (1681-work-switch-marker.sql) every envelope says `benches: true` while the switch is on, and no such key while it is off
//   WB-DARK     as shipped the switch is off: the bench verb is not_open, the read and a quote gain no key, a finished recipe keeps core/trades.js's
//               fee, a stop hands its share back, no wear is written, and a recipe past Level 20 needs no bench
//   WB-TWIN     the bound and the roll are core/trades.js jobBound and settleJob at every bench pace, and hold a pace past the top one there
//   WB-GATE     at every tier of every bench, exactly the recipes core/trades.js benchTierOf allows are free of bench_locked; the rest name the tier
//               and its price; a trade with no bench has no gate
//   WB-BUY      every bench bought to its top: each press takes the catalogue's price once, journals it once, answers the envelope with the hero's
//               next version and the next tier; past the top is bench_complete
//   WB-GOODS    (1676-bench-goods.sql) every tier shows its goods and takes them once, bag then Storage; one of any good short, or one gold short, moves
//               nothing; its key again takes none; a hero with an unpaid stretch of hunt is settled first
//   WB-FORGE    a forged price, a skipped tier, a tier under its trade Level, a trade with no bench, a purse one gold short and anon move nothing; the
//               short press's key buys once the purse holds the price; another account's benches do not move
//   WB-REPLAY   one key pressed twice buys once; the same key for another tier is intent_mismatch; a second press that waited on the locks (the
//               first key read cut out) answers the first one's decision
//   WB-BOTH     a job on tier 2, once with the page open (collected) and once with the browser closed (the sweep): it ends at the bench's pace, both land
//               settleJob's goods and its worked time in XP, both wear the tool by that time, and a tier bought while it runs moves neither
//   WB-WEAR     one job run whole and one cut into stops and starts wear the tool by the time worked; a landing adds none
//   WB-TOOL     a worn tool is in the quote; two heroes who both read it pay for one: the second start is quote_changed with a fresh quote, also when it
//               was replaced while that start waited for the depot key; two worn out cost two; an empty purse starts nothing and takes nothing, and its key starts the job once it can pay
//   WB-NEW      (1800-tools-wear-from.sql) under TOOL_WEARS_FROM two nights of four heroes on one trade, the browser closed, wear nothing and cost nothing; from
//               that Level on a job wears its own hours and none before, and the read names the Level only while it is ahead
//   WB-OPEN     a job open when the switch is lit keeps its fee's refund and its pace, and run to its end it lands every good and all its XP for that fee
//   WB-ITEM     a Shop tool is never an item: a replacement puts nothing in the bag or in Storage
//   WB-MADE     a tool's recipe is refused and unlisted while dark; lit, a finished one lands in Storage, page open or browser closed. A worn tool
//               takes it from there for no gold, once, also with two heroes on one quote, and says so in the start's answer; it lasts WORK_TOOL.madeHours;
//               two due and one in stock take it and buy one; one in a bag is not taken; one gone from Storage before the start, or while it
//               waited, is quote_changed and moves nothing
//   WB-FIT      (1693-tool-fittings.sql) dark, the choice is not_open. Lit, every fitting reads as src/data/trades.js has it; one chosen and not owned changes
//               nothing; the first start takes one from Storage, never the bag, journals it once and sets its planned time aside, and another hero's
//               start shares the time left; work past its life is owed by the next one; one that left Storage while the start waited is quote_changed.
//               Page open or browser closed, a job keeps the terms it started with, whatever is chosen after, and a stop hands back the time not worked
//   WB-FIT-DO   Quick is core/trades.js's job at its pace, Precise its job at its added success and never past the last failure, Keen 1.2 times the XP,
//               landed on the way or not; Precise is not spent on a job that never fails. An unknown fitting, a trade with no tool, another account and
//               anon move nothing
//   WB-TOOLS-OFF  NO TOOLS, AS IT SHIPS (4113-tools-off.sql; Tyler 2027-01-01): a start with a worn-out tool takes no gold and its settle wears none, page open or browser
//              closed; nothing the player owns moves; no list, order or start makes one; a tool job open as they went off lands. The page's TOOLS_OPEN is the switch.
//   WB-CLOSED   a bench tier or a trade's tool the catalogue lost shuts its recipes past Level 20, never opens them
//   WA-DARK     (1645-work-amounts.sql) dark, both amount verbs are not_open and no row has an `order`
//   WA-EXACT    for every recipe that ships: the lot is the fewest goods whose inputs are whole; an amount takes its goods' exact share of the inputs, and
//               its time and XP are that share of a batch's, worked out here from core/trades.js's levers; whole batches are the job bound itself
//   WA-BOTH     600 Turnip Juice, page open, landed on the way, and browser closed: 600 turnips, 600 juices, the same XP, wear and work day
//   WA-STOP     an order stopped at every kind of instant, landed first or not: what it used and what it gave back are what it took, for a sure and a failing recipe
//   WA-MAX      `max` is the materials in the bag and Storage, the work day left or the purse's tool, to the good; `max` starts and one lot more does not
//   WA-FORGE    part of a lot, 0, a negative, a huge amount, a forged price, another key's amount, anon: refused and nothing moves; a key pressed twice starts once
//   WB-GIFT     (1662-bench-gift.sql) the first lighting gives tier 2 to who is at Level 21 or more in a workstation's trade, once and at no gold; a Level
//               reached later, the switch off and on, a tier already held and a trade with no workstation get nothing
//   WB-ORDER    a Wanted order for a tool is not_tradeable while dark and takes no gold; lit it is placed
// Exit: 0 green · 1 a red arm or an escaped mutant · 2 a harness problem.
//
// ── WHAT IT CANNOT PROVE ────────────────────────────────────────────────
// TRUE CONCURRENCY: PGlite is one backend. Two presses racing are played as what the second runs after the lock (WB-REPLAY, and WB-TOOL's second
// start on a quote read before the first).
// ════════════════════════════════════════════════════════════════════════
import { TOOLS_OPEN, isToolKind } from '../src/session/open-jobs.js';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { isMain } from './_is-main.mjs';
import { bootReplay, ROOT } from './schema-replay.mjs';
import { pressMade } from './_slots.mjs';
import { WORK_DAY } from '../src/data/work-day.js';
import { HARNESS as H } from './hunt-sessions-settle.mjs';

const mod = (f) => import(pathToFileURL(join(ROOT, f)).href);
const T = await mod('src/core/trades.js');
const { WORK_BENCHES, WORK_TOOL, WORK_FITS, fitItemOf } = await mod('src/data/trades.js');
const { WORK_BENCH_GOODS, TOOL_WEARS_FROM } = await mod('src/data/bench-goods.js');
const { askJobQuotes, jobListOf } = await mod('src/session/job-quotes.js');
const { wageListPrice, wage } = await mod('src/data/wage.js');
const { toolPrice } = await mod('tools/gen-work-benches.mjs');
const { isShutKind } = await mod('src/session/open-jobs.js');

const HOUR = 3600000, MIN = 60000, DAY_MS = 86400000;
const LIFE = WORK_TOOL.hours * HOUR;
const CAT = T.tradeCatalogue();
/* every job the server lists: a closed one (ships 'later') has no row, tests/trade-jobs.mjs TJ-SHUT */
const RECIPES = T.jobRecipes(CAT).filter((r) => !isShutKind(r.kind));
const TOP = Object.fromEntries(Object.keys(WORK_BENCHES.trades).map((t) => [t, Math.max(...RECIPES.filter((r) => r.trade === t).map((r) => T.benchTierOf(r.R)))]));
/* the fastest any job goes: the top workstation's pace and the fastest fitting's */
const PACE_TOP = Math.floor((T.benchPacePm(WORK_BENCHES.hours.length) * Math.max(...Object.values(WORK_FITS).map((f) => f.pacePm))) / 1000);
const priceOf = (tier) => wageListPrice(WORK_BENCHES.hours[tier - 1] * 1000, 40 * (tier - 1));
const opensAt = (tier) => 1 + (tier - 1) * WORK_BENCHES.levelSpan;
/* a Cooking recipe on tier 2, and one on tier 1 with a fee */
const R2 = RECIPES.filter((r) => r.trade === 'cooking' && T.benchTierOf(r.R) === 2 && CAT.kinds[r.kind].final)[0];
const R1 = RECIPES.find((r) => r.id === 'meal_b0');
/* 10:00 on the first UTC day where it is more than an hour ahead of the real clock */
const DAY = new Date(Math.ceil((Date.now() + HOUR - 10 * HOUR) / DAY_MS) * DAY_MS + 10 * HOUR).toISOString().slice(0, 10);
const at = (hhmm) => DAY + 'T' + hhmm + ':00Z';
const js = (v) => String(JSON.stringify(v === undefined ? null : v)).slice(0, 300);
const idem = () => crypto.randomUUID();
const q = async (db, sql, params) => (await db.query(sql, params)).rows;
const one = async (db, sql, params) => { const r = await q(db, sql, params); return r[0] ? Object.values(r[0])[0] : undefined; };

let seq = 0;
async function as(db, uid, sql, params, role = 'authenticated') {
  await db.query('delete from public.hr_rate_counters');
  await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [uid, JSON.stringify({ sub: uid, role })]);
  await db.query('savepoint wb_as');
  await db.exec('set role ' + role);
  try { const r = (await db.query(sql, params)).rows[0]; await db.exec('reset role'); await db.query('release savepoint wb_as'); return r ? Object.values(r)[0] : undefined; }
  catch (e) { await db.query('rollback to savepoint wb_as'); await db.exec('reset role'); return { thrown: String(e.message).split('\n')[0] }; }
  finally { await db.query("select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true)"); }
}
/* through the client's door (2392), with the tier's own materials unless the press shows others */
const buy = async (db, u, trade, tier, price, key = idem(), role, goods) => as(db, u, 'select public.hr_bench_buy_shown(0, $1, $2, $3::bigint, $4::jsonb, $5::uuid)', [trade, tier, String(price),
  JSON.stringify(goods || await one(db, 'select goods from public.hr_bench_tiers where trade = $1 and tier = $2', [trade, tier]) || {}), key], role);
const goodsOf = (trade, tier) => WORK_BENCH_GOODS[trade][tier - 2];
/* exactly a tier's goods, one of each in slot 0's bag and the rest in Storage, less `short` {item: n}; what was held of them is gone */
async function stock(db, u, trade, tier, short = {}) {
  for (const [item, need] of Object.entries(goodsOf(trade, tier))) {
    const n = need - (short[item] || 0);
    await db.query('delete from public.player_inventory where user_id = $1 and item_id = $2', [u, item]);
    await db.query('delete from public.account_bank where user_id = $1 and item_id = $2', [u, item]);
    if (n > 0) await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, 1)', [u, item]);
    if (n > 1) await db.query('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, $3)', [u, item, n - 1]);
  }
}
const goodsHeld = async (db, u, trade, tier) => js((await q(db, `select item_id, sum(qty)::int as n from (select item_id, qty from public.player_inventory where user_id = $1 union all
  select item_id, qty from public.account_bank where user_id = $1) x where item_id = any ($2) group by 1 order by 1`, [u, Object.keys(goodsOf(trade, tier))])).map((r) => [r.item_id, r.n]));
const start = (db, u, recipe, count, gold, key = idem(), slot = 0) => as(db, u, 'select public.hr_trade_job_start($1, $2, $3, $4::bigint, $5::uuid)', [slot, recipe, count, String(gold), key]);
const order = (db, u, recipe, amount, gold, key = idem(), role) => as(db, u, 'select public.hr_trade_order_start(0, $1, $2::bigint, $3::bigint, $4::uuid)', [recipe, amount, String(gold), key], role);
const ask = (db, u, recipe, amount) => as(db, u, 'select public.hr_trade_order_quote(0, $1, $2::bigint)', [recipe, amount]);
const JUICE = RECIPES.find((r) => r.id === 'drink_b0');
/* AN AMOUNT BY HAND: the fewest goods whose inputs are whole, and the time and XP of n goods as n/out of a batch, in whole numbers */
const lotOf = (r) => { for (let n = 1; ; n++) if (Object.values(r.inputs).every((per) => (per * n) % r.out === 0)) return n; };
function timeOf(r, level, pace, n) {
  const per = BigInt(T.speedPm(level)) * BigInt(pace) * BigInt(r.out), work = BigInt(CAT.kinds[r.kind].ownUh) * BigInt(HOUR) * BigInt(n);
  const ms = Number((work + per - 1n) / per);
  return { ms, xp: Math.floor((ms * T.xpPm(level, r.R)) / 1000000) };
}
const fit = (db, u, trade, id, slot = 0, role) => as(db, u, 'select public.hr_work_fit_set($1, $2, $3)', [slot, trade, id], role);
const left = async (db, u, id) => Number((await one(db, 'select left_ms::text from public.account_work_fits where user_id = $1 and fit = $2', [u, id])) || 0);
const setLeft = (db, u, id, ms) => db.query('insert into public.account_work_fits (user_id, fit, left_ms) values ($1, $2, $3) on conflict (user_id, fit) do update set left_ms = excluded.left_ms', [u, id, ms]);
const setBank = async (db, u, item, n) => { await db.query('delete from public.account_bank where user_id = $1 and item_id = $2', [u, item]); if (n > 0) await db.query('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, $3)', [u, item, n]); };
const end = (db, u, early, slot = 0) => as(db, u, 'select public.hr_trade_job_end($1, $2, $3::uuid)', [slot, early, idem()]);
const read = (db, u, slot = 0) => as(db, u, 'select public.hr_trade_job_quotes($1)', [slot]);
const quote = (db, u, recipe, count, slot = 0) => one(db, 'select public.hr_trade_job_quote($1, $2, $3, $4)', [u, slot, recipe, count]);
const sweep = (db) => one(db, 'select public.hr_trade_jobs_sweep(50)');
const pin = (db, when) => db.query("select set_config('hr.test_now', $1, true)", [typeof when === 'number' ? new Date(when).toISOString() : when]);
const lit = (db, on = true) => db.query("update public.hr_flags set enabled = $1 where key = 'work_benches'", [on]);
const tools = (db, on = true) => db.query("update public.hr_flags set enabled = $1 where key = 'work_tools'", [on]);
const purse = async (db, u) => Number(await one(db, 'select gold::text from public.account_wallet where user_id = $1', [u]));
const setPurse = (db, u, g) => db.query('insert into public.account_wallet as w (user_id, gold) values ($1, $2) on conflict (user_id) do update set gold = excluded.gold, version = w.version + 1, updated_at = now()', [u, g]);
const setTrade = (db, u, trade, level) => db.query('insert into public.company_trade_xp as x (user_id, trade_id, xp) values ($1, $2, (select xp from public.hr_trade_xp where level = $3)) on conflict (user_id, trade_id) do update set xp = excluded.xp', [u, trade, level]);
const setTier = (db, u, trade, tier) => (tier < 2 ? db.query('delete from public.account_work_benches where user_id = $1 and trade = $2', [u, trade])
  : db.query('insert into public.account_work_benches (user_id, trade, tier) values ($1, $2, $3) on conflict (user_id, trade) do update set tier = excluded.tier', [u, trade, tier]));
const setWorn = (db, u, trade, ms) => db.query('insert into public.account_work_tools (user_id, trade, worn_ms) values ($1, $2, $3) on conflict (user_id, trade) do update set worn_ms = excluded.worn_ms', [u, trade, ms]);
const worn = async (db, u, trade = 'cooking') => Number((await one(db, 'select worn_ms::text from public.account_work_tools where user_id = $1 and trade = $2', [u, trade])) || 0);
const tradeXp = async (db, u, trade = 'cooking') => Number((await one(db, 'select xp::text from public.company_trade_xp where user_id = $1 and trade_id = $2', [u, trade])) || 0);
const bank = async (db, u, item) => Number((await one(db, 'select qty::text from public.account_bank where user_id = $1 and item_id = $2', [u, item])) || 0);
const lastJob = async (db, u, slot = 0) => (await q(db, 'select * from public.trade_jobs where user_id = $1 and slot = $2 order by started_at desc, settled_at desc nulls first limit 1', [u, slot]))[0];
const setHero = (db, u, level) => db.query('update public.player_state set level_xp = public.hr_char_xp_for_level($2) where user_id = $1 and slot = 0', [u, level]);
const freshDay = (db, u) => db.query('update public.player_state set work_day = null, work_ms = 0 where user_id = $1', [u]);
/* everything a press may move but the seen quote */
const moved = async (db, u) => JSON.stringify(await q(db, `select (select gold::text from public.account_wallet where user_id = $1) as purse,
  (select jsonb_object_agg(trade, tier) from public.account_work_benches where user_id = $1) as benches,
  (select jsonb_object_agg(trade, jsonb_build_array(worn_ms, replaced)) from public.account_work_tools where user_id = $1) as tools,
  (select jsonb_object_agg(item_id, qty) from public.account_bank where user_id = $1) as bank,
  (select jsonb_agg(jsonb_build_array(slot, item_id, qty) order by slot, item_id) from public.player_inventory where user_id = $1) as bag,
  (select count(*) from public.trade_jobs where user_id = $1) as jobs, (select count(*) from public.player_ledger where user_id = $1) as ledger,
  (select count(*) from public.player_intents where user_id = $1) as keys`, [u]));

/* An account made through the real verb (FIXTURE rows after it: a record on every ground, Cooking's Level, goods and gold), the clock at 10:00 */
async function company(db, { level = 21, heroes = 1, gold = 50000000, hero = TOOL_WEARS_FROM } = {}) {
  const u = '000000c1-0000-4000-8000-' + String(150200000000 + (++seq)).padStart(12, '0');
  await pin(db, at('10:00'));
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [u]);
  await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'work-benches test') on conflict (user_id) do nothing", [u]);
  await db.query('insert into public.profiles (id, display_name) values ($1, $2) on conflict (id) do update set display_name = excluded.display_name', [u, 'Bencher ' + seq]);
  for (let s = 0; s < heroes; s++) {
    if (s > 0) await pressMade((sql) => db.query(sql), u);
    const name = 'Bencho' + String.fromCharCode(97 + (seq % 26), 97 + Math.floor(seq / 26) % 26) + String.fromCharCode(97 + s);
    const h = await as(db, u, 'select public.hr_create_hero($1, $2, $3::jsonb, $4::uuid)', [s, name, '{"head": 13, "body": 5, "legs": 3, "feet": 0}', idem()]);
    if (!h || h.ok !== true) throw new Error('HARNESS: hr_create_hero answered ' + js(h));
  }
  await db.query('insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) select $1::uuid, 0, hunt_id, 1, 10 from public.hr_trade_ground_bands on conflict (user_id, slot, hunt_id) do update set danger_held = 10', [u]);
  await db.query('insert into public.account_bank (user_id, item_id, qty) select distinct $1::uuid, e.key, 1000000 from public.hr_trade_recipes r, jsonb_object_keys(r.inputs) e(key) on conflict (user_id, item_id) do update set qty = 1000000', [u]);
  /* room for every trade's inputs (over 100 kinds since the imbuements' recipes) and what the arms make */
  await db.query('update public.hr_depot_config set base_stacks = greatest(base_stacks, public.hr_storage_room_used($1) + 100) where only_row', [u]);
  await setTrade(db, u, 'cooking', level);
  await setHero(db, u, hero);
  await setPurse(db, u, gold);
  await freshDay(db, u);
  return u;
}
const toolGold = async (db, u) => toolPrice(WORK_TOOL, wage, await one(db, 'select public.hr_faction_top_level($1)', [u]));
const okd = (v) => !!v && v.ok === true;
const err = (v) => js(v && (v.error || v.thrown || { ok: v.ok }));

const ARMS = {
  'WB-DARK': async (db) => {
    const p = [];
    if ((await one(db, "select enabled::text from public.hr_flags where key = 'work_benches'")) !== 'false') p.push('the chain ends with work_benches lit');
    const u = await company(db);
    const before = await moved(db, u);
    const b = await buy(db, u, 'cooking', 2, priceOf(2));
    if (!b || b.error !== 'not_open' || await moved(db, u) !== before) p.push('dark, the bench press answered ' + err(b) + ' or moved something');
    const l = await read(db, u);
    if (!okd(l) || 'work' in l || l.recipes.some((r) => 'work' in r.quote || r.quote.error === 'bench_locked')) p.push('dark, the jobs read speaks of benches: ' + js(l && l.work));
    const qt = await quote(db, u, R2.id, 4);
    const fee = T.jobFee(CAT.kinds[R2.kind], R2.band, 4);
    if (!okd(qt) || Number(qt.fee) !== fee || !(fee > 0) || 'work' in qt || 'pace' in qt) p.push(`dark, ${R2.id} on no bench quotes ${js(qt)}, want its fee ${fee}`);
    await setWorn(db, u, 'cooking', 5 * LIFE);
    const s = await start(db, u, R2.id, 4, fee);
    const g = await purse(db, u);
    await pin(db, Date.parse(at('10:00')) + MIN);
    const e = await end(db, u, true);
    if (!okd(s) || !okd(e) || await purse(db, u) !== g + fee) p.push('dark, a stop before the first try answered ' + err(e) + ' and the purse moved ' + (await purse(db, u) - g) + ', want the fee ' + fee + ' back');
    if (await worn(db, u) !== 5 * LIFE) p.push('dark, a settle wrote wear');
    return p;
  },

  'WB-TWIN': async (db) => {
    const p = [];
    const paces = [1000, ...WORK_BENCHES.hours.map((_, i) => T.benchPacePm(i + 1)), PACE_TOP, PACE_TOP + 1, 5000];
    for (const r of [R1, R2, RECIPES.find((x) => x.trade === 'mining'), RECIPES.filter((x) => x.trade === 'smithing').at(-1)]) for (const pace of paces) for (const ms of [0, 17 * MIN + 3, 8 * HOUR]) {
      const k = CAT.kinds[r.kind], L = Math.min(99, r.R + 6), o = { toolPm: pace, count: 5000, elapsedMs: ms };
      const b = await one(db, 'select public.hr_trade_job_bound($1, $2, $3, false, 0, $4, 5000, $5::bigint)', [r.kind, r.rung, L, pace, ms]);
      const jb = T.jobBound(k, r.rung, L, o);
      const s = await one(db, 'select public.hr_trade_roll($1, $2, $3, false, 0, $4, 5000, $5::bigint, 77)', [r.kind, r.rung, L, pace, ms]);
      const jr = T.settleJob(k, r.rung, L, { ...o, seed: 77 });
      if (!b || b.attempts !== jb.attempts || b.spent_ms !== jb.spentMs || b.xp !== jb.xp || !s || s.plain !== jr.plain || s.returned !== jr.returned) { p.push(`${r.id} at pace ${pace} for ${ms} ms: SQL ${js(b)} ${js(s)}, JS ${js(jb)} ${js(jr)}`); break; }
    }
    const n = async (pace) => (await one(db, 'select public.hr_trade_job_bound($1, $2, 99, false, 0, $3, 100000, $4::bigint)', [R2.kind, R2.rung, pace, 80 * HOUR])).attempts;
    const base = await n(1000), top = await n(PACE_TOP), past = await n(5000);
    if (!(top > base) || past !== top) p.push(`80 h at paces 1000, ${PACE_TOP} and 5000 tries ${base}, ${top} and ${past}`);
    return p;
  },

  'WB-GATE': async (db) => {
    const p = [];
    const u = await company(db);
    await lit(db);
    await db.query('insert into public.company_trade_xp as x (user_id, trade_id, xp) select $1::uuid, t.trade, (select xp from public.hr_trade_xp where level = 99) from (select distinct trade from public.hr_trade_kinds) t on conflict (user_id, trade_id) do update set xp = excluded.xp', [u]);
    for (let tier = 1; tier <= WORK_BENCHES.hours.length; tier++) {
      for (const t of Object.keys(TOP)) await setTier(db, u, t, Math.min(tier, TOP[t]));
      const rows = (await read(db, u)).recipes;
      for (const r of RECIPES) {
        const row = rows.find((x) => x.id === r.id);
        if (!row) { p.push(r.id + ' has no row'); continue; }
        const need = TOP[r.trade] ? T.benchTierOf(r.R) : 1, have = TOP[r.trade] ? Math.min(tier, TOP[r.trade]) : 1;
        const shut = row.quote.error === 'bench_locked';
        if (shut !== need > have) p.push(`${r.id} (Level ${r.R}) with its bench at tier ${have} reads ${js(row.quote.error || 'open')}, want ${need > have ? 'bench_locked' : 'no bench gate'}`);
        else if (shut && (row.quote.need !== need || row.quote.tier !== have || row.quote.price !== priceOf(need))) p.push(r.id + ' is shut by ' + js(row.quote) + ', want tier ' + need + ' at ' + priceOf(need));
      }
    }
    await setTier(db, u, 'cooking', 1);
    const before = await moved(db, u);
    const s = await start(db, u, R2.id, 1, 0);
    if (!s || s.error !== 'bench_locked' || (await one(db, 'select count(*)::int from public.trade_jobs where user_id = $1', [u])) !== 0) p.push('a start with no bench for it answered ' + err(s));
    if (await moved(db, u) !== before) p.push('a start with no bench for it moved something');
    return p.slice(0, 6);
  },

  'WB-BUY': async (db) => {
    const p = [];
    const u = await company(db, { gold: 100000000 });
    await lit(db);
    for (const [trade, top] of Object.entries(TOP)) {
      await setTrade(db, u, trade, 99);
      for (let tier = 2; tier <= top; tier++) {
        const g = await purse(db, u), v0 = Number(await one(db, 'select version::text from public.player_state where user_id = $1 and slot = 0', [u]));
        const seen = ((await read(db, u)).work.benches.find((b) => b.trade === trade) || {}).next || {};
        await stock(db, u, trade, tier);
        const v = await buy(db, u, trade, tier, seen.price);
        const bench = v && v.work && v.work.benches.find((b) => b.trade === trade);
        if (seen.price !== priceOf(tier) || seen.opens !== opensAt(tier)) p.push(`${trade} tier ${tier} is shown as ${js(seen)}, want ${priceOf(tier)} from Level ${opensAt(tier)}`);
        if (!okd(v) || await purse(db, u) !== g - priceOf(tier)) { p.push(`${trade} tier ${tier} answered ${err(v)} and took ${g - await purse(db, u)}`); break; }
        if (!(Number(v.version) > v0) || !v.charged || v.charged.gold !== priceOf(tier) || !bench || bench.tier !== tier || bench.pace_pm !== T.benchPacePm(tier) || (tier < top) !== !!bench.next) p.push(`${trade} tier ${tier}'s answer is not the state it left: version ${v.version} after ${v0}, ${js(v.charged)}, ${js(bench)}`);
        const rows = await q(db, "select gold::text as g, purse::text as p, gold_kind as k from public.player_ledger where user_id = $1 and intent = $2", [u, `work_bench:${trade}:${tier}:${priceOf(tier)}`]);
        if (rows.length !== 1 || Number(rows[0].g) !== -priceOf(tier) || Number(rows[0].p) !== g - priceOf(tier) || rows[0].k !== 'town_work') p.push(`${trade} tier ${tier} is journalled as ${js(rows)}`);
      }
      const past = await buy(db, u, trade, top + 1, 9999999);
      if (!past || past.error !== 'bench_complete') p.push(`${trade} past its top answered ${err(past)}`);
    }
    return p;
  },

  'WB-GOODS': async (db) => {
    const p = [];
    const u = await company(db, { gold: 100000000 });
    await lit(db);
    for (const [trade, top] of Object.entries(TOP)) {
      await setTrade(db, u, trade, 99);
      for (let tier = 2; tier <= top; tier++) {
        const goods = goodsOf(trade, tier), bench = (await read(db, u)).work.benches.find((b) => b.trade === trade) || {}, seen = bench.next || {}, g = await purse(db, u);
        if (js(Object.entries(seen.goods || {}).sort()) !== js(Object.entries(goods).sort())) p.push(`${trade} tier ${tier} shows the goods ${js(seen.goods)}, want ${js(goods)}`);
        /* every tier after the next one, with its Level, price and goods */
        const later = (bench.later || []).map((l) => [l.tier, l.opens, l.price, js(Object.entries(l.goods).sort())].join()).join(' '), after = Array.from({ length: top - tier }, (_, i) => tier + 1 + i);
        if (later !== after.map((l) => [l, opensAt(l), priceOf(l), js(Object.entries(goodsOf(trade, l)).sort())].join()).join(' ')) p.push(`${trade} tier ${tier} shows the tiers after it as ${later}`);
        for (const item of Object.keys(goods)) {
          await stock(db, u, trade, tier, { [item]: 1 });
          const had = await goodsHeld(db, u, trade, tier), v = await buy(db, u, trade, tier, priceOf(tier));
          if (!v || v.error !== 'insufficient_item' || !v.detail || v.detail.item_id !== item || v.detail.have !== goods[item] - 1 || v.detail.need !== goods[item]) p.push(`${trade} tier ${tier} one ${item} short answered ${err(v)} ${js(v && v.detail)}`);
          if (await purse(db, u) !== g || await goodsHeld(db, u, trade, tier) !== had) p.push(`${trade} tier ${tier} one ${item} short moved something`);
        }
        await stock(db, u, trade, tier); await setPurse(db, u, priceOf(tier) - 1);
        const full = await goodsHeld(db, u, trade, tier), poor = await buy(db, u, trade, tier, priceOf(tier));
        if (!poor || poor.error !== 'insufficient_gold' || await goodsHeld(db, u, trade, tier) !== full) p.push(`${trade} tier ${tier} one gold short answered ${err(poor)} or took a good`);
        await setPurse(db, u, g);
        const key = idem(), v = await buy(db, u, trade, tier, priceOf(tier), key);
        if (!okd(v) || await goodsHeld(db, u, trade, tier) !== '[]' || !v.charged || js(Object.entries(v.charged.items || {}).sort()) !== js(Object.entries(goods).sort())) { p.push(`${trade} tier ${tier} answered ${err(v)}, left ${await goodsHeld(db, u, trade, tier)}`); break; }
        await stock(db, u, trade, tier);
        const again = await buy(db, u, trade, tier, priceOf(tier), key);
        if (!again || again.replayed !== true || await goodsHeld(db, u, trade, tier) !== full) p.push(`${trade} tier ${tier}'s key again took its goods again`);
      }
    }
    /* a hero whose hunt has an unpaid stretch: the bag feeds it, so it is paid first */
    await db.query("update public.player_state set active_kind = 'combat', active_id = 'mill_cellar', accrued_to = now() - interval '1 hour' where user_id = $1 and slot = 0", [u]);
    await db.query("delete from public.account_work_benches where user_id = $1 and trade = 'cooking'", [u]); await stock(db, u, 'cooking', 2);
    const busy = await buy(db, u, 'cooking', 2, priceOf(2));
    if (!busy || busy.error !== 'settle_first') p.push('a hero with an unpaid hunt answered ' + err(busy));
    return p;
  },

  'WB-FORGE': async (db) => {
    const p = [];
    const u = await company(db), other = await company(db);
    await lit(db);
    const price = priceOf(2);
    const before = await moved(db, u), theirs = await moved(db, other);
    const refuse = async (what, code, fn) => {
      const v = await fn();
      if (!v || v.ok === true || (code && v.error !== code)) p.push(what + ' answered ' + err(v) + ', want ' + code);
      if (await moved(db, u) !== before) p.push(what + ' moved something');
      return v;
    };
    await refuse('a price one gold under', 'quote_changed', () => buy(db, u, 'cooking', 2, price - 1));
    const over = await refuse('a price one gold over', 'quote_changed', () => buy(db, u, 'cooking', 2, price + 1));
    if (!over || !over.detail || over.detail.price !== price || !over.work) p.push('quote_changed does not carry the price: ' + js(over && over.detail));
    /* the materials the player was shown (2392): others, a short list or none is refused with the benches, whatever the hero holds */
    const m = await company(db);
    await stock(db, m, 'cooking', 2);
    const full = await moved(db, m);
    for (const [what, goods] of [['materials without the Turnip Juice', { ...goodsOf('cooking', 2), turnip_juice: undefined }], ['no materials', {}], ['one bar more', { ...goodsOf('cooking', 2), iron_bar: 26 }]]) {
      const v = await buy(db, m, 'cooking', 2, price, idem(), undefined, goods);
      if (!v || v.error !== 'quote_changed' || !v.work || !v.detail || !v.detail.goods || await moved(db, m) !== full) p.push(what + ' answered ' + err(v) + ' or moved something');
    }
    const old = await as(db, m, 'select public.hr_bench_buy(0, $1, 2, $2::bigint, $3::uuid)', ['cooking', String(price), idem()]);
    if (!old || !/permission denied/.test(old.thrown || '') || await moved(db, m) !== full) p.push('the door without materials answered ' + js(old));
    await refuse('no price', 'bad_quote', () => buy(db, u, 'cooking', 2, 0));
    await refuse('a skipped tier', 'bench_out_of_order', () => buy(db, u, 'cooking', 3, priceOf(3)));
    await refuse('the owned tier', 'bad_tier', () => buy(db, u, 'cooking', 1, price));
    await refuse('a trade under its Level', 'rung_locked', () => buy(db, u, 'smithing', 2, price));
    await refuse('a trade with no bench', 'bad_trade', () => buy(db, u, 'mining', 2, price));
    await refuse('anon', null, () => buy(db, u, 'cooking', 2, price, idem(), 'anon'));
    await setPurse(db, u, price - 1);
    await stock(db, u, 'cooking', 2);
    const key = idem(), short = await moved(db, u);
    const v = await buy(db, u, 'cooking', 2, price, key);
    if (!v || v.error !== 'insufficient_gold' || await moved(db, u) !== short) p.push('one gold short answered ' + err(v) + ' or moved something');
    await setPurse(db, u, price);
    const w = await buy(db, u, 'cooking', 2, price, key);
    if (!okd(w) || w.replayed || await purse(db, u) !== 0) p.push('the same key with the price in the purse answered ' + err(w));
    if (await moved(db, other) !== theirs) p.push("another account's rows moved");
    return p;
  },

  'WB-REPLAY': async (db) => {
    const p = [];
    const u = await company(db, { level: 99 });
    await lit(db);
    const key = idem(), g = await purse(db, u);
    await stock(db, u, 'cooking', 2);
    await buy(db, u, 'cooking', 2, priceOf(2), key);
    const again = await buy(db, u, 'cooking', 2, priceOf(2), key);
    if (!again || again.replayed !== true || await purse(db, u) !== g - priceOf(2)) p.push('the key again answered ' + err(again) + ', the purse ' + (await purse(db, u) - g));
    const other = await buy(db, u, 'cooking', 3, priceOf(3), key);
    if (!other || other.error !== 'intent_mismatch' || await purse(db, u) !== g - priceOf(2)) p.push('the key for another tier answered ' + err(other));
    /* the second press that read no key and then waited: the body with its first key read cut out */
    const def = String(await one(db, "select pg_get_functiondef('public.hr_bench_buy(integer,text,integer,bigint,uuid)'::regprocedure)")).replace(/\r/g, '');
    const first = '  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);\n';
    if (def.split(first).length < 2) throw new Error('HARNESS: hr_bench_buy reads no key');
    await db.exec(def.replace(first, () => '  v_r := null;\n'));
    const late = await buy(db, u, 'cooking', 2, priceOf(2), key);
    await db.exec(def);
    if (!late || late.replayed !== true || await purse(db, u) !== g - priceOf(2)) p.push('a second press that waited on the locks answered ' + err(late));
    return p;
  },

  'WB-BOTH': async (db) => {
    const p = [];
    const got = [];
    for (const closed of [false, true]) {
      const u = await company(db);
      await lit(db);
      const slow = await quote(db, u, R1.id, 6);
      await stock(db, u, 'cooking', 2); await buy(db, u, 'cooking', 2, priceOf(2));
      const xp0 = await tradeXp(db, u);
      const qt = await quote(db, u, R2.id, 5);
      const s = await start(db, u, R2.id, 5, 0);
      if (!okd(s) || !slow) { p.push('a free job on tier 2 answered ' + err(s)); continue; }
      await db.query("update public.trade_jobs set seed = 4242 where user_id = $1", [u]);
      /* a tier bought while it runs (Level 41 and gold in hand) moves nothing of this job; the XP is put back */
      const mid = await db.query('savepoint wb_mid').then(async () => { await setTrade(db, u, 'cooking', 41); await stock(db, u, 'cooking', 3); const v = await buy(db, u, 'cooking', 3, priceOf(3)); await setTrade(db, u, 'cooking', 21); return v; });
      if (!okd(mid)) p.push('tier 3 while a job runs answered ' + err(mid));
      const job = await lastJob(db, u), had = await bank(db, u, job.face);
      const b = T.jobBound(CAT.kinds[R2.kind], R2.rung, 21, { count: 5, elapsedMs: 1e12, toolPm: 1050 });
      if (job.pace !== 1050 || qt.spent_ms !== b.spentMs || b.spentMs >= T.jobBound(CAT.kinds[R2.kind], R2.rung, 21, { count: 5, elapsedMs: 1e12 }).spentMs) p.push(`the job's pace is ${job.pace} and its time ${qt.spent_ms}, want 1050 and ${b.spentMs}`);
      const done = new Date(job.started_at).getTime() + b.spentMs;
      await pin(db, closed ? done + 40 * MIN : done);
      const told = closed ? await sweep(db) : await end(db, u, false);
      const r = await lastJob(db, u);
      const want = T.settleJob(CAT.kinds[R2.kind], R2.rung, 21, { count: 5, elapsedMs: b.spentMs, toolPm: 1050, seed: 4242 });
      const row = { end: r.end_reason, made: await bank(db, u, job.face) - had, xp: await tradeXp(db, u) - xp0, worn: await worn(db, u), fee: Number(r.fee) };
      const w = { end: 'done', made: want.plain * R2.out, xp: want.xp, worn: b.spentMs, fee: 0 };
      if (JSON.stringify(row) !== JSON.stringify(w)) p.push((closed ? 'browser closed' : 'viewed') + ': answered ' + js(told) + ', landed ' + js(row) + ', settleJob says ' + js(w));
      got.push(JSON.stringify(row));
    }
    if (got[0] !== got[1]) p.push('viewed ' + got[0] + ' and closed ' + got[1] + ' differ');
    return p;
  },

  'WB-WEAR': async (db) => {
    const p = [];
    const u = await company(db);
    await lit(db);
    let t = Date.parse(at('10:00')), sum = 0;
    for (const m of [1, 7, 30, 61]) {
      await pin(db, t);
      const s = await start(db, u, R1.id, 60, 0);
      if (!okd(s)) { p.push('a start answered ' + err(s)); break; }
      t += m * MIN; sum += m * MIN;
      await pin(db, t);
      if (m === 61) {
        const before = await worn(db, u);
        const l = await as(db, u, 'select public.hr_trade_job_land(0)', []);
        if (!l || !l.landed || await worn(db, u) !== before) p.push('a landing answered ' + js(l && l.landed) + ' and put ' + (await worn(db, u) - before) + ' ms on the tool');
      }
      await end(db, u, true);
    }
    if (await worn(db, u) !== sum) p.push(`${sum / MIN} minutes over four stops wear ${(await worn(db, u)) / MIN}`);
    if ((await one(db, "select count(*)::int from public.account_work_tools where user_id = $1 and trade <> 'cooking'", [u])) !== 0) p.push("another trade's tool is worn");
    return p;
  },

  'WB-TOOL': async (db) => {
    const p = [];
    const u = await company(db, { heroes: 2 });
    await lit(db);
    const tool = await toolGold(db, u);
    await setWorn(db, u, 'cooking', LIFE - 1);
    if (((await quote(db, u, R1.id, 1)).work || {}).gold !== 0) p.push('a tool with a millisecond left is already charged');
    await setWorn(db, u, 'cooking', LIFE + 5 * MIN);
    const a = await quote(db, u, R1.id, 2), b = await quote(db, u, R1.id, 2, 1);
    if (!a.work || a.work.tools !== 1 || a.work.gold !== tool || b.work.gold !== tool) p.push(`a worn tool quotes ${js(a.work)} and ${js(b.work)}, want ${tool}`);
    const row = (await read(db, u)).recipes.find((x) => x.id === R1.id);
    if (!row.quote.work || row.quote.work.gold !== tool || Number(row.quote.fee) !== 0) p.push("the list's row reads " + js(row.quote));
    const g = await purse(db, u);
    const s0 = await start(db, u, R1.id, 2, a.work.gold);
    if (!okd(s0) || await purse(db, u) !== g - tool || await worn(db, u) !== 5 * MIN) p.push(`the first start answered ${err(s0)}, took ${g - await purse(db, u)} and left ${await worn(db, u)} ms worn`);
    const led = await q(db, "select gold::text as g, meta->>'tools' as n from public.player_ledger where user_id = $1 and meta->>'reason' = 'work_tool'", [u]);
    if (led.length !== 1 || Number(led[0].g) !== -tool || led[0].n !== '1') p.push('the tool is journalled as ' + js(led));
    const s1 = await start(db, u, R1.id, 2, b.work.gold, idem(), 1);
    if (!s1 || s1.error !== 'quote_changed' || Number(s1.fee) !== 0 || !s1.quote || s1.quote.work.gold !== 0) p.push('the second hero, on the old quote, answered ' + js(s1));
    const s2 = await start(db, u, R1.id, 2, 0, idem(), 1);
    if (!okd(s2) || await purse(db, u) !== g - tool) p.push('the second hero, on the fresh quote, answered ' + err(s2) + ' and the company paid ' + (g - await purse(db, u)));
    await pin(db, Date.parse(at('10:00')) + MIN);
    await end(db, u, true); await end(db, u, true, 1);
    /* another hero's start replaced the tool while this one waited for the depot key: its write planted just before the wait */
    await setWorn(db, u, 'cooking', LIFE);
    const def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [START])).replace(/\r/g, '');
    const wait = "  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));\n";
    if (def.split(wait).length !== 2) throw new Error('HARNESS: the start takes the depot key in no single place');
    await db.exec(def.replace(wait, () => "  update public.account_work_tools set worn_ms = 0 where user_id = v_uid and trade = 'cooking';\n" + wait));
    const g2 = await purse(db, u), late = await start(db, u, R1.id, 1, tool);
    await db.exec(def);
    if (!late || late.error !== 'quote_changed' || Number(late.fee) !== 0 || await purse(db, u) !== g2) p.push('a start whose tool was replaced while it waited answered ' + err(late) + ' and paid ' + (g2 - await purse(db, u)));
    /* and one that wore out while it waited: the start does not run on at the free quote */
    await setWorn(db, u, 'cooking', 0);
    await db.exec(def.replace(wait, () => "  update public.account_work_tools set worn_ms = " + LIFE + " where user_id = v_uid and trade = 'cooking';\n" + wait));
    const g3 = await purse(db, u), free = await start(db, u, R1.id, 1, 0);
    await db.exec(def);
    if (!free || free.error !== 'quote_changed' || Number(free.fee) !== tool || await purse(db, u) !== g3) p.push('a start whose tool wore out while it waited answered ' + err(free));
    /* two worn out, and a purse one gold short of both */
    await setWorn(db, u, 'cooking', 2 * LIFE);
    await setPurse(db, u, 2 * tool - 1);
    const key = idem(), before = await moved(db, u);
    const shut = (await read(db, u)).recipes.find((x) => x.id === R1.id).quote;
    if (shut.error !== 'insufficient_gold' || !shut.work || shut.work.gold !== 2 * tool) p.push('a purse short of two tools reads ' + js(shut));
    const poor = await start(db, u, R1.id, 1, 2 * tool, key);
    if (!poor || poor.error !== 'insufficient_gold' || await moved(db, u) !== before) p.push('a start one gold short answered ' + err(poor) + ' or moved something');
    if (!okd(await start(db, u, RECIPES.find((x) => x.trade === 'mining' && x.R === 1).id, 1, 0, idem(), 1))) p.push("another trade's job is shut by Cooking's tool");
    await setPurse(db, u, 2 * tool);
    const rich = await start(db, u, R1.id, 1, 2 * tool, key);
    if (!okd(rich) || await purse(db, u) !== 0 || await worn(db, u) !== 0) p.push('the same key with the gold answered ' + err(rich) + ', purse ' + await purse(db, u));
    return p;
  },

  'WB-SAYS': async (db) => {
    const p = [], u = await company(db);
    const said = async () => (await one(db, 'select public.hr_state_of($1, 0)', [u])).trade_jobs;
    const dark = await said();
    await lit(db);
    const on = await said();
    if (!dark || 'benches' in dark) p.push('dark, the envelope says ' + js(dark).slice(0, 120));
    if (!on || on.benches !== true) p.push('lit, the envelope says ' + js(on).slice(0, 120));
    return p;
  },

  'WB-HOURS': async (db) => {
    const p = [], u = await company(db, { heroes: 3 });
    const out = async (slot, hunt, mins, ate) => {
      const i = idem(), s = idem(), end = `now() - interval '6 hours' + ${mins} * interval '1 minute'`;
      await db.query('insert into public.hunt_instances (id, hunt_id, settled_to, next_swing_at) values ($1, $2, now(), now())', [i, hunt]);
      await db.query(`insert into public.hunt_sessions (id, user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id, ended_at, end_reason)
        values ($1, $2, $3, $4, now() - interval '6 hours', now() - interval '6 hours', ${end}, now(), $5, ${end}, 'left')`, [s, u, slot, hunt, i]);
      await db.query('insert into public.hunt_session_tally (session_id, user_id, slot, supplies, bought) values ($1, $2, $3, $4, $5)', [s, u, slot, { cooked_shrimp: ate }, {}]);
    };
    const use = async () => { const l = await read(db, u); return JSON.stringify(l && l.use && [Number(l.use.hours), Number(l.use.per_hour.cooked_shrimp || 0)]); };
    await out(0, 'training_yard_melee', 300, 0); await out(0, 'mill_cellar', 14, 4); await out(1, 'mill_cellar', 14, 32);
    if (await use() !== '[0,0]') p.push('five hours trained and 14 minutes hunted read ' + await use() + ' (want nothing to read)');
    await out(2, 'training_house_magic', 120, 0); await out(2, 'mill_cellar', 60, 40);
    /* 40 in an hour, and each 14 minutes over 15: 4 x 4 + 32 x 4 */
    if (await use() !== '[1.47,184]') p.push('a party with one hour hunted reads ' + await use() + ' (want 184 an hour over 1.47 h)');
    return p;
  },
  'WB-EACH': async (db) => {
    const p = [], u = await company(db);
    await setTrade(db, u, 'smithing', 41);
    await setTier(db, u, 'cooking', 2);
    const levels = { cooking: 21, smithing: 41 };
    let opened = 0;
    const many = RECIPES.filter((r) => Object.values(r.inputs).some((per) => (per * lotOf(r)) / r.out > 1)).slice(0, 3);
    if (many.length < 3) return ['HARNESS: no job takes two of a material a lot'];
    const holds = async (item, n) => { await db.query('delete from public.account_bank where user_id = $1 and item_id = $2', [u, item]);
      if (n > 0) await db.query('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, $3)', [u, item, n]); };
    for (const on of [false, true]) for (const held of ['none', 'all but one']) {
      await lit(db, on);
      await db.query('delete from public.player_inventory where user_id = $1', [u]);
      await db.query('delete from public.account_bank where user_id = $1', [u]);
      if (held !== 'none') for (const r of many) for (const [item, per] of Object.entries(r.inputs)) await holds(item, (on ? (per * lotOf(r)) / r.out : per) - 1);
      const l = await read(db, u), when = (on ? 'lit' : 'dark') + ', ' + held + ' held: ';
      const bad = [];
      for (const row of (l && l.recipes) || []) {
        const r = RECIPES.find((x) => x.id === row.id), lv = levels[r.trade] || 1, lot = on ? lotOf(r) : r.out, open = okd(row.order || row.quote), pace = on && r.trade === 'cooking' ? 1000 + 1000 * WORK_BENCHES.speedStep : 1000;
        const w = timeOf(r, Math.max(lv, r.R), pace, lot), needs = {}, short = {};
        for (const [item, per] of Object.entries(r.inputs)) {
          needs[item] = (per * lot) / r.out;
          const n = needs[item] - (held !== 'none' ? await bank(db, u, item) : 0);
          if (n > 0) short[item] = n;
        }
        const e = row.each, same = (a, b) => js(Object.entries(a || { no: 1 }).sort()) === js(Object.entries(b).sort());
        if (open) { opened++; if (e) bad.push(row.id + ' is open and says ' + js(e)); }
        else if (!e || e.lot !== lot || e.ms !== w.ms || e.xp !== w.xp || e.level !== lv || !same(e.needs, needs) || !same(e.short, short)) bad.push(row.id + ' ' + js(e) + ', want ' + js({ lot, ...w, level: lv, needs, short }));
        if (Object.keys(short).length && (open || row.quote.ok)) bad.push(row.id + ' is open with materials missing');
        if ((row.order || row.quote).error === 'short_inputs' && !Object.keys(e.short).length) bad.push(row.id + ' is short of materials and names none');
      }
      if (!l || !l.recipes || l.recipes.length < 40) p.push(when + 'the list reads ' + js(l && (l.error || l.thrown)));
      if (bad.length) p.push(when + bad.length + ' rows wrong: ' + bad[0]);
      const before = await moved(db, u), s = on ? await order(db, u, R1.id, lotOf(R1), 0) : await start(db, u, R1.id, 1, T.jobFee(CAT.kinds[R1.kind], R1.band, 1));
      if (!s || !/^(short_inputs|insufficient_item)$/.test(s.error) || await moved(db, u) !== before) p.push(when + 'the start answered ' + err(s) + ' or moved something');
      /* the page's reader hands the same numbers on */
      const cs = { slot: 0, status: 'ready', now: () => 1, record: { version: 1 }, read: (k) => (k === 'trade_jobs' ? { trades: {}, job: null } : null) };
      await new Promise((res) => { if (!askJobQuotes({ server: { rpc: async () => ({ ok: true, body: l }) } }, cs, true, res)) res(); });
      const mine = jobListOf(cs).rows.find((x) => x.id === R1.id), sent = l.recipes.find((x) => x.id === R1.id);
      if (!mine || !mine.each || mine.each.ms !== sent.each.ms || mine.each.xp !== sent.each.xp || js(mine.each.short) !== js(sent.each.short)) p.push(when + 'the page reads ' + js(mine && mine.each));
    }
    if (!opened) p.push('HARNESS: no job was open (gathering takes no materials)');
    return p;
  },

  'WB-NEW': async (db) => {
    const p = [], ORE = 'ore_b0';
    const u = await company(db, { heroes: 4, gold: 4000, hero: TOOL_WEARS_FROM - 1 });
    await lit(db);
    const from = async () => { const v = await read(db, u), w = (v && v.work && v.work.tool) || {}; return 'wears_from' in w ? w.wears_from : 'missing'; };
    if (await from() !== TOOL_WEARS_FROM) p.push('under the Level, the read says tools wear from ' + js(await from()));
    /* two nights of all four on one trade, the browser closed: the first alone was three tools */
    const night = async (n) => {
      await pin(db, Date.parse(at('10:00')) + n * DAY_MS);
      await freshDay(db, u);
      for (let s = 0; s < 4; s++) { const a = await start(db, u, ORE, 100, 0, idem(), s); if (!okd(a)) p.push('night ' + n + ', hero ' + s + ' was refused ' + err(a)); }
      await pin(db, Date.parse(at('10:00')) + n * DAY_MS + 10 * HOUR);
      await sweep(db);
    };
    await night(0); await night(1);
    const xp = await tradeXp(db, u, 'mining');
    if (!(xp > 0) || await worn(db, u, 'mining') !== 0 || await purse(db, u) !== 4000) p.push(`two nights of work under the Level: ${xp} XP, ${await worn(db, u, 'mining')} ms worn, a purse of ${await purse(db, u)}`);
    /* one hero there: from the next job on, exactly its hours, and none of those before; stopped by hand or by the sweep */
    await setHero(db, u, TOOL_WEARS_FROM);
    if (await from() !== null) p.push('at the Level, the read still says ' + js(await from()));
    await night(2);
    const all = await worn(db, u, 'mining'), did = Number(await one(db, "select sum(extract(epoch from (settled_at - started_at)) * 1000)::bigint::text from (select * from public.trade_jobs where user_id = $1 order by started_at desc limit 4) j", [u]));
    if (!(all > 0) || all > did) p.push(`at the Level, four jobs of ${did} ms wore ${all} ms`);
    await pin(db, Date.parse(at('10:00')) + 3 * DAY_MS);
    await freshDay(db, u);
    const due = Math.floor(all / LIFE), a = await start(db, u, ORE, 100, 0);
    if (due < 1 ? !okd(a) : a.error !== 'insufficient_gold' && a.error !== 'quote_changed') p.push(`at the Level, ${due} tools due and the next start answered ${err(a)}`);
    return p;
  },

  'WB-OPEN': async (db) => {
    const p = [];
    const u = await company(db);
    const fee = Number((await quote(db, u, R2.id, 6)).fee);
    const s = await start(db, u, R2.id, 6, fee);
    await lit(db);
    const g = await purse(db, u), job = await lastJob(db, u);
    await pin(db, Date.parse(at('10:00')) + MIN);
    const v = await one(db, 'select public.hr_trade_jobs_view($1, 0)', [u]);
    await end(db, u, true);
    if (!okd(s) || !(fee > 0) || job.pace !== 1000 || Number(v.job.fee) !== fee || await purse(db, u) !== g + fee) p.push(`a job open when the switch is lit is at pace ${job.pace}, shows fee ${v.job && v.job.fee} and its stop gave ${await purse(db, u) - g} back, want ${fee}`);
    /* ...and one left to run to its end, the browser closed or the window open: core/trades.js settleJob's goods and XP at the old pace, its fee kept
       and nothing more taken, its hours on the tool only from TOOL_WEARS_FROM */
    for (const [closed, hero] of [[true, TOOL_WEARS_FROM], [false, TOOL_WEARS_FROM], [true, TOOL_WEARS_FROM - 1]]) {
      await lit(db, false);
      const c = await company(db, { hero }), xp0 = await tradeXp(db, c), paid = Number((await quote(db, c, R2.id, 5)).fee);
      const began = await start(db, c, R2.id, 5, paid);
      await db.query('update public.trade_jobs set seed = 4242 where user_id = $1', [c]);
      await lit(db);
      const j = await lastJob(db, c), had = await bank(db, c, j.face), gold = await purse(db, c);
      const b = T.jobBound(CAT.kinds[R2.kind], R2.rung, 21, { count: 5, elapsedMs: 1e12 }), want = T.settleJob(CAT.kinds[R2.kind], R2.rung, 21, { count: 5, elapsedMs: b.spentMs, seed: 4242 });
      await pin(db, new Date(j.started_at).getTime() + b.spentMs + (closed ? 40 * MIN : 0));
      await (closed ? sweep(db) : end(db, c, false));
      const r = await lastJob(db, c);
      const got = js({ end: r.end_reason, made: await bank(db, c, j.face) - had, xp: await tradeXp(db, c) - xp0, fee: Number(r.fee), purse: await purse(db, c) - gold, worn: await worn(db, c) });
      const w = js({ end: 'done', made: want.plain * R2.out, xp: want.xp, fee: paid, purse: 0, worn: hero < TOOL_WEARS_FROM ? 0 : b.spentMs });
      if (!okd(began) || got !== w) p.push(`a job open when the switch is lit, ${closed ? 'browser closed' : 'viewed'} at hero Level ${hero}, landed ${got}, want ${w}`);
    }
    return p;
  },

  'WB-ITEM': async (db) => {
    const p = [];
    const u = await company(db);
    await lit(db);
    await setWorn(db, u, 'cooking', LIFE);
    /* the bag and Storage by item: a start only ever takes from them */
    const held = async () => Object.fromEntries((await q(db, `select item_id, sum(qty)::text as n from (select item_id, qty from public.player_inventory where user_id = $1
      union all select item_id, qty from public.account_bank where user_id = $1) x group by item_id`, [u])).map((r) => [r.item_id, Number(r.n)]));
    const was = await held();
    const s = await start(db, u, R1.id, 1, await toolGold(db, u));
    const more = Object.entries(await held()).filter(([id, n]) => n > (was[id] || 0));
    if (!okd(s) || more.length) p.push('a replaced tool (' + err(s) + ') left ' + js(more) + ' in the bag or in Storage');
    return p;
  },

  'WB-MADE': async (db) => {
    const p = [], KNIFE = 'tool_knife_b1', ITEM = 'kitchen_knife', MADE = WORK_TOOL.madeHours * HOUR;
    const u = await company(db, { heroes: 2 });
    await setTrade(db, u, 'smithing', 21);
    const setKnives = (n) => (n ? db.query('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, $3) on conflict (user_id, item_id) do update set qty = excluded.qty', [u, ITEM, n])
      : db.query('delete from public.account_bank where user_id = $1 and item_id = $2', [u, ITEM]));
    const inUse = (ms, life) => db.query(`insert into public.account_work_tools (user_id, trade, worn_ms, life_ms) values ($1, 'cooking', $2, $3)
      on conflict (user_id, trade) do update set worn_ms = excluded.worn_ms, life_ms = excluded.life_ms`, [u, ms, life]);
    const use = async () => { const r = (await q(db, "select worn_ms::text as w, life_ms::text as l from public.account_work_tools where user_id = $1 and trade = 'cooking'", [u]))[0]; return r.w + '/' + r.l; };
    const stopAll = async () => { await pin(db, Date.parse(at('10:00')) + (++mins) * MIN); await end(db, u, true); await end(db, u, true, 1); };
    let mins = 0;
    const dark = await quote(db, u, KNIFE, 1), listed = async () => (await read(db, u)).recipes.some((x) => x.id === KNIFE);
    if (dark.why !== 'ships_later' || await listed()) p.push('dark, its recipe answers ' + js(dark));
    const no = await start(db, u, KNIFE, 1, 0);
    if (!no || no.error !== 'bad_recipe') p.push('dark, its start answered ' + err(no));
    await lit(db);
    if (!(await listed())) p.push('lit, its recipe is not in the list');
    /* made: one job collected with the page open, one landed by the sweep */
    for (const closed of [false, true]) {
      await setKnives(0);
      const s = await start(db, u, KNIFE, 3, 0), job = await lastJob(db, u);
      if (!okd(s)) { p.push('its job answered ' + err(s)); continue; }
      const last = new Date(job.ends_at).getTime();
      await pin(db, last + (closed ? 5 * MIN : 0));
      if (closed) await sweep(db); else await end(db, u, false);
      const n = await bank(db, u, ITEM), r = await lastJob(db, u);
      if (!(n >= 1) || n !== Number(r.result.plain) || r.end_reason !== 'done') p.push((closed ? 'browser closed' : 'viewed') + ': three tries put ' + n + ' in Storage, the result says ' + js(r.result));
    }
    await pin(db, at('10:00')); await freshDay(db, u);
    const tool = await toolGold(db, u), g = await purse(db, u);
    /* one worn, one in Storage, two heroes on one quote */
    await setKnives(1); await inUse(LIFE + 5 * MIN, null);
    const a = await quote(db, u, R1.id, 1), b = await quote(db, u, R1.id, 1, 1);
    if (a.work.tools !== 1 || a.work.made !== 1 || a.work.gold !== 0) p.push('a worn tool with a made one in Storage quotes ' + js(a.work));
    const s0 = await start(db, u, R1.id, 1, a.work.gold), after0 = await use();
    const s1 = await start(db, u, R1.id, 1, b.work.gold, idem(), 1);
    if (!okd(s0) || !s0.work || s0.work.made !== 1) p.push('the first start answered ' + err(s0) + ' with ' + js(s0 && s0.work));
    if (after0 !== 5 * MIN + '/' + MADE) p.push('the made tool is in use at ' + after0 + ', want ' + 5 * MIN + '/' + MADE);
    if (!okd(s1) || !s1.work || s1.work.made !== 0 || await bank(db, u, ITEM) !== 0 || await purse(db, u) !== g) p.push('the second hero answered ' + err(s1) + ' ' + js(s1 && s1.work) + ', Storage holds ' + await bank(db, u, ITEM) + ', gold moved ' + (g - await purse(db, u)));
    const led = await q(db, "select qty::text as n, gold::text as g, item_id from public.player_ledger where user_id = $1 and meta->>'reason' = 'work_tool_made'", [u]);
    if (led.length !== 1 || led[0].n !== '-1' || led[0].item_id !== ITEM || Number(led[0].g) !== 0) p.push('the made tool is journalled as ' + js(led));
    await stopAll();
    /* it lasts its own life, not the Shop's */
    await inUse(MADE - 1, MADE);
    if ((await quote(db, u, R1.id, 1)).work.tools !== 0) p.push('a made tool a millisecond short of its life is already due');
    /* two due, one in Storage and five in a bag */
    await inUse(2 * MADE + 9, MADE); await setKnives(1);
    await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, 5) on conflict (user_id, slot, item_id) do update set qty = 5', [u, ITEM]);
    const s2 = await start(db, u, R1.id, 1, tool), bag = Number(await one(db, 'select qty::text from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2', [u, ITEM]));
    if (!okd(s2) || await use() !== '9/' + LIFE || await bank(db, u, ITEM) !== 0 || bag !== 5 || await purse(db, u) !== g - tool) p.push(`two due and one made answered ${err(s2)}, in use ${await use()}, bag ${bag}, paid ${g - await purse(db, u)}`);
    await stopAll();
    /* gone from Storage after the quote; and between the due read under the key and the take */
    await inUse(LIFE, null); await setKnives(1);
    const seen = await quote(db, u, R1.id, 1);
    await setKnives(0);
    const m0 = await moved(db, u), s3 = await start(db, u, R1.id, 1, seen.work.gold);
    if (!s3 || s3.error !== 'quote_changed' || Number(s3.fee) !== tool || await moved(db, u) !== m0) p.push('a start whose made tool was sold answered ' + js(s3));
    await setKnives(1);
    const def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [START])).replace(/\r/g, ''), take = '    if v_tools > 0 then\n';
    if (def.split(take).length !== 2) throw new Error('HARNESS: the start takes its tools in no single place');
    await db.exec(def.replace(take, () => "    delete from public.account_bank where user_id = v_uid and item_id = 'kitchen_knife';\n" + take));
    const m1 = await moved(db, u), s4 = await start(db, u, R1.id, 1, 0);
    await db.exec(def);
    if (!s4 || s4.error !== 'quote_changed' || await moved(db, u) !== m1) p.push('a start whose made tool left while it waited answered ' + err(s4) + ' or moved something');
    return p;
  },

  'WB-FIT': async (db) => {
    const p = [], QUICK = fitItemOf('quick'), MADE = WORK_TOOL.madeHours * HOUR;
    const u = await company(db, { heroes: 2 });
    const no = await fit(db, u, 'cooking', 'quick');
    if (!no || no.error !== 'not_open') p.push('dark, the choice answered ' + js(no));
    await lit(db);
    const want = Object.entries(WORK_FITS).map(([id, f]) => ({ id, item: fitItemOf(id), life_ms: MADE, pace_pm: f.pacePm, yield_pm: f.yieldPm, xp_pm: f.xpPm, left_ms: 0, stock: 0 })), key = (l) => JSON.stringify(l.map((f) => want.length && Object.keys(want[0]).map((k) => f[k])));
    const list = (await read(db, u)).work;
    if (!list || !Array.isArray(list.fits) || key(list.fits) !== key(want)) p.push('the fittings read ' + js(list && list.fits) + ', want ' + js(want));
    /* chosen, none owned but in a bag: nothing changes */
    const plain = await quote(db, u, R1.id, 6), set = await fit(db, u, 'cooking', 'quick'), own = () => read(db, u).then((r) => r.work.trades.cooking);
    if (!okd(set) || !set.work || !set.work.trades.cooking.fit || set.work.trades.cooking.fit.on !== false || !Array.isArray(set.skills) === !set.state) p.push('the choice answered ' + js(set && { ok: set.ok, work: set.work && set.work.trades.cooking }));
    await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, 5)', [u, QUICK]);
    const none = await quote(db, u, R1.id, 6);
    if (none.spent_ms !== plain.spent_ms || none.work.fit.on || none.work.fit.take !== 0) p.push('one chosen and not in Storage quotes ' + js(none));
    /* one in Storage: quoted at its pace in the list and by the start, taken once, its planned time off the pool */
    await setBank(db, u, QUICK, 1);
    const q1 = await quote(db, u, R1.id, 6), kind = CAT.kinds[R1.kind], b1 = T.jobBound(kind, R1.rung, 21, { count: 6, elapsedMs: 1e12, toolPm: WORK_FITS.quick.pacePm });
    if (q1.spent_ms !== b1.spentMs || !q1.work.fit.on || q1.work.fit.take !== 1 || q1.work.gold !== 0) p.push(`Quick quotes ${js(q1)}, want ${b1.spentMs} ms and one taken`);
    const s1 = await start(db, u, R1.id, 6, 0), j1 = (await lastJob(db, u)) || {};
    if (!okd(s1) || j1.fit !== 'quick' || await bank(db, u, QUICK) !== 0 || await left(db, u, 'quick') !== MADE - b1.spentMs) p.push(`the start answered ${err(s1)}, its job has ${j1 && j1.fit}, Storage ${await bank(db, u, QUICK)} and the fitting ${await left(db, u, 'quick')} ms, want ${MADE - b1.spentMs}`);
    const led = await q(db, "select qty::text as n, gold::text as g, item_id from public.player_ledger where user_id = $1 and meta->>'reason' = 'work_fit'", [u]);
    if (led.length !== 1 || led[0].n !== '-1' || led[0].item_id !== QUICK || Number(led[0].g) !== 0) p.push('the fitting is journalled as ' + js(led));
    /* the other hero shares the time left; stopped half way, both hand back what they did not work */
    const s2 = await start(db, u, R1.id, 5, 0, idem(), 1), j2 = (await lastJob(db, u, 1)) || {};
    if (!okd(s2) || j2.fit !== 'quick' || Number(j2.fit_ms) < 1 || await left(db, u, 'quick') !== MADE - b1.spentMs - Number(j2.fit_ms)) p.push(`the second hero's start answered ${err(s2)} and left ${await left(db, u, 'quick')} ms`);
    await fit(db, u, 'cooking', 'keen');
    await pin(db, Date.parse(at('10:00')) + 9 * MIN);
    await end(db, u, true); await end(db, u, true, 1);
    if (await left(db, u, 'quick') !== MADE - 18 * MIN) p.push(`two jobs stopped after 9 minutes took ${(MADE - await left(db, u, 'quick')) / MIN} minutes off it, want 18`);
    if ((await lastJob(db, u)).result.fit !== 'quick' || await left(db, u, 'keen') !== 0) p.push('a job settled with the fitting chosen after it started: ' + js((await lastJob(db, u)).result));
    /* finished with the page open, and with the browser closed: the same time leaves it, and what it ran over is owed by the next */
    await fit(db, u, 'cooking', 'quick');
    for (const closed of [false, true]) {
      await freshDay(db, u);
      await setLeft(db, u, 'quick', 5 * MIN);
      const t0 = Date.parse(at(closed ? '13:00' : '11:00')); await pin(db, t0);
      const g = await quote(db, u, R1.id, 3), s = await start(db, u, R1.id, 3, 0);
      await fit(db, u, 'cooking', null);
      await pin(db, t0 + g.spent_ms + (closed ? 40 * MIN : 0));
      if (closed) await sweep(db); else await end(db, u, false);
      const r = await lastJob(db, u);
      if (!okd(s) || r.end_reason !== 'done' || await left(db, u, 'quick') !== 5 * MIN - g.spent_ms) p.push(`${closed ? 'browser closed' : 'viewed'}: a whole job answered ${err(s)}, ended ${r.end_reason} and left ${await left(db, u, 'quick')} ms, want ${5 * MIN - g.spent_ms}`);
      await fit(db, u, 'cooking', 'quick');
      const owed = (await own()).fit;
      if (owed.left_ms !== 0 || owed.on) p.push('a fitting worked past its life reads ' + js(owed));
      await setBank(db, u, QUICK, 1); await freshDay(db, u);
      const n = await quote(db, u, R1.id, 1);
      if (!okd(await start(db, u, R1.id, 1, 0)) || await left(db, u, 'quick') !== MADE + 5 * MIN - g.spent_ms - n.spent_ms) p.push(`the next one has ${await left(db, u, 'quick')} ms, want ${MADE + 5 * MIN - g.spent_ms - n.spent_ms}`);
      await end(db, u, true);
    }
    /* gone from Storage between the read under the key and the take, and before it: nothing moves */
    await setLeft(db, u, 'quick', 0); await setBank(db, u, QUICK, 1);
    const def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [START])).replace(/\r/g, '');
    for (const [what, line] of [['the take', "    if (v_q #>> '{work,fit,on}')::boolean then\n"], ['the lock', "  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));\n"]]) {
      if (def.split(line).length !== 2) throw new Error('HARNESS: the start has no single ' + what);
      await db.exec(def.replace(line, () => '  delete from public.account_bank where user_id = v_uid and item_id = \'' + QUICK + '\';\n' + line));
      const m0 = await moved(db, u), s = await start(db, u, R1.id, 1, 0);
      await db.exec(def);
      const had = what === 'the lock' ? await moved(db, u).then((m) => m === m0 || JSON.parse(m)[0].jobs === JSON.parse(m0)[0].jobs) : await moved(db, u) === m0;
      if (!s || s.error !== 'quote_changed' || !had) p.push(`a start whose fitting left before ${what} answered ${err(s)} or moved something`);
      await setBank(db, u, QUICK, 1);
    }
    /* another hero's start took the last of its time while this one waited: it does not run on with a fitting that is not there */
    await setLeft(db, u, 'quick', 5 * MIN); await setBank(db, u, QUICK, 0);
    const lock = "  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));\n";
    await db.exec(def.replace(lock, () => "  update public.account_work_fits set left_ms = -1 where user_id = v_uid and fit = 'quick';\n" + lock));
    const late = await start(db, u, R1.id, 1, 0);
    await db.exec(def);
    if (!late || late.error !== 'quote_changed') p.push('a start whose fitting ran out while it waited answered ' + err(late));
    return p;
  },

  'WB-FIT-DO': async (db) => {
    const p = [], kind = CAT.kinds[R2.kind], add = WORK_FITS.precise.yieldPm;
    /* the roll and the list's count at the added success are core/trades.js's */
    for (const L of [21, 25, 33, 36, 60]) {
      const y = await one(db, "select public.hr_work_fit_yield(jsonb_build_object('yield', $1::int), $2, $3)", [add, L, R2.R]), base = T.yieldPm(L, R2.R);
      if (y !== Math.min(add, Math.max(0, 1000 - base))) p.push(`at Level ${L} Precise adds ${y} to a success of ${base}`);
      for (const seed of [7, 4242]) {
        const s = await one(db, 'select public.hr_trade_order_roll($1, $2, $3, 1000, 400, 0, $4, 1000000000000, $5::bigint, $6)', [R2.kind, R2.rung, L, R2.out, seed, y]), w = T.settleJob(kind, R2.rung, L, { benchPm: y, count: 400, elapsedMs: 1e12, seed });
        if (!s || s.plain !== w.plain || s.returned !== 0) p.push(`400 batches at Level ${L} with Precise make ${js(s)}, core/trades.js ${w.plain}`);
      }
    }
    const u = await company(db, { level: 21 });
    await lit(db); await setTier(db, u, 'cooking', 2);
    for (const id of Object.keys(WORK_FITS)) await setBank(db, u, fitItemOf(id), 50);
    const row = async () => (await read(db, u)).recipes.find((x) => x.id === R2.id).quote;
    /* a seed whose five batches fail once more without Precise, so a settle that leaves it out shows */
    let seed = 1; const made5 = (benchPm) => T.settleJob(kind, R2.rung, 21, { benchPm, count: 5, elapsedMs: 1e12, seed }).plain;
    while (made5(add) === made5(0)) seed++;
    let hour = 10 * 60;   // each run at its own time: the last job is the newest started
    const run1 = async (id, land) => {
      await freshDay(db, u); await fit(db, u, 'cooking', id);
      const t0 = Date.parse(at('00:00')) + (hour += 30) * MIN; await pin(db, t0);
      const x0 = await tradeXp(db, u), r0 = await row(), g = await quote(db, u, R2.id, 5), s = await start(db, u, R2.id, 5, 0);
      await db.query('update public.trade_jobs set seed = $2 where user_id = $1 and settled_at is null', [u, seed]);
      if (land) { await pin(db, t0 + Math.floor(g.spent_ms / 2)); await as(db, u, 'select public.hr_trade_job_land(0)', []); }
      await pin(db, t0 + g.spent_ms); await end(db, u, false);
      const j = await lastJob(db, u), xp = await tradeXp(db, u) - x0;
      await setTrade(db, u, 'cooking', 21);
      return { ok: okd(s), made: r0.made / r0.count / R2.out, ms: g.spent_ms, xp, plain: j.result.plain, terms: [j.fit, j.pace, j.yield_pm, j.xp_pm] };
    };
    for (const land of [false, true]) for (const [id, f] of [[null, { pacePm: 1000, yieldPm: 0, xpPm: 1000 }], ...Object.entries(WORK_FITS)]) {
      const pace = 1050 * f.pacePm / 1000 | 0, w = T.settleJob(kind, R2.rung, 21, { benchPm: f.yieldPm, toolPm: pace, count: 5, elapsedMs: 1e12, seed }), b = T.jobBound(kind, R2.rung, 21, { toolPm: pace, count: 5, elapsedMs: 1e12 });
      const got = await run1(id, land), wl = { ms: b.spentMs, xp: Math.floor(b.xp * f.xpPm / 1000), plain: w.plain * R2.out, terms: [id, pace, f.yieldPm, f.xpPm] };
      const same = got.ok && got.ms === wl.ms && got.xp === wl.xp && got.plain === wl.plain && js(got.terms) === js(wl.terms) && Math.abs(got.made - (T.yieldPm(21, R2.R) + f.yieldPm) / 1000) < 0.02;
      if (!same) p.push(`${id || 'no fitting'}${land ? ', landed half way' : ''}: ${js(got)}, want ${js(wl)}`);
    }
    /* a job that never fails: Precise stays off it, whole */
    await fit(db, u, 'cooking', 'precise'); await freshDay(db, u); await pin(db, at('20:00'));
    const pool = await left(db, u, 'precise'), n = await bank(db, u, fitItemOf('precise')), sure = (await read(db, u)).recipes.find((x) => x.id === R1.id).quote;
    const s = await start(db, u, R1.id, 2, 0);
    if (!okd(s) || sure.work.fit.on || sure.work.fit.idle !== true || (await lastJob(db, u)).fit !== null || await left(db, u, 'precise') !== pool || await bank(db, u, fitItemOf('precise')) !== n) p.push(`Precise on a job that never fails reads ${js(sure.work.fit)}, its start ${err(s)}, and the fitting moved ${pool - await left(db, u, 'precise')} ms`);
    await end(db, u, true);
    /* forged */
    const other = await company(db), m = await moved(db, u), chosen = async (x) => js(await q(db, 'select trade, fit from public.account_work_tools where user_id = $1 order by 1', [x])), c0 = await chosen(u);
    for (const [what, v, code] of [['an unknown fitting', await fit(db, u, 'cooking', 'sturdy'), 'bad_fit'], ['a trade with no tool', await fit(db, u, 'alchemy', 'quick'), 'bad_trade'], ['no trade', await fit(db, u, null, 'quick'), 'bad_trade'],
      ['a slot past the last', await fit(db, u, 'cooking', 'quick', 9), 'bad_slot'], ['an empty slot', await fit(db, u, 'cooking', 'quick', 4), 'no_character']]) if (!v || v.error !== code) p.push(`${what} answered ${js(v)}`);
    const anon = await fit(db, u, 'cooking', 'quick', 0, 'anon');
    if (!anon || !anon.thrown) p.push('anon answered ' + js(anon));
    await fit(db, other, 'cooking', 'quick');
    if (await moved(db, u) !== m || await chosen(u) !== c0) p.push('a forged or another account\'s choice moved something');
    return p;
  },

  'WB-CLOSED': async (db) => {
    const p = [];
    const u = await company(db);
    await lit(db);
    for (const [what, sql] of [['a tier the catalogue lost', "insert into public.account_work_benches (user_id, trade, tier) values ('" + u + "', 'cooking', 9)"],
      ['a trade with no tool row', "delete from public.hr_trade_tools where trade = 'cooking'"]]) {
      await db.exec('savepoint wb_c'); await db.exec(sql);
      const v = await quote(db, u, R2.id, 1);
      if (v.error !== 'bench_locked') p.push(what + ' reads ' + js(v));
      await db.exec('rollback to savepoint wb_c');
    }
    return p;
  },

  'WA-DARK': async (db) => {
    const u = await company(db), before = await moved(db, u);
    const s = await order(db, u, JUICE.id, 600, 0), a = await ask(db, u, JUICE.id, 600), l = await read(db, u);
    const p = [];
    if (!s || s.error !== 'not_open' || !a || a.error !== 'not_open' || await moved(db, u) !== before) p.push('dark, the start answered ' + err(s) + ', the quote ' + err(a) + ', or something moved');
    if (!okd(l) || l.recipes.some((r) => 'order' in r)) p.push('dark, a row of the jobs read has an order');
    return p;
  },

  'WA-EXACT': async (db) => {
    const p = [];
    const u = await company(db);
    await db.query('insert into public.company_trade_xp as x (user_id, trade_id, xp) select $1::uuid, t.trade, (select xp from public.hr_trade_xp where level = 99) from (select distinct trade from public.hr_trade_kinds) t on conflict (user_id, trade_id) do update set xp = excluded.xp', [u]);
    await lit(db);
    for (const t of Object.keys(TOP)) await setTier(db, u, t, TOP[t]);
    const rows = (await read(db, u)).recipes;
    for (const r of RECIPES) {
      const row = rows.find((x) => x.id === r.id), o = row && row.order, lot = lotOf(r);
      if (!okd(o) || o.lot !== lot || o.max % lot) { p.push(`${r.id}'s order reads ${js(o)}, want lot ${lot}`); continue; }
      for (const n of [lot, r.out + lot, 3 * r.out, 4 * r.out + (Math.floor(r.out / lot / 3) || 0) * lot]) {
        if (n > o.max) continue;
        const d = await one(db, 'select public.hr_trade_order_decide($1, 0, $2, $3::bigint)', [u, r.id, n]);
        const w = timeOf(r, 99, d.pace, n);
        const needs = Object.fromEntries(Object.entries(r.inputs).map(([k, per]) => [k, per * n / r.out]));
        if (!okd(d) || d.spent_ms !== w.ms || Object.entries(needs).some(([k, v]) => d.needs[k] !== v) || Object.keys(d.needs).length !== Object.keys(needs).length) p.push(`${n} of ${r.id} takes ${js([d.spent_ms, d.needs, d.error])}, want ${js([w.ms, needs])}`);
        const b = await one(db, 'select public.hr_trade_order_bound($1, $2, 99, $3, $4, $5, $6, 1000000000000, 0)', [r.kind, r.rung, d.pace, d.count, d.tail, r.out]);
        if (b.xp !== w.xp || b.attempts !== Math.ceil(n / r.out)) p.push(`${n} of ${r.id} is worth ${js(b)}, want ${w.xp} XP`);
        const early = await one(db, 'select public.hr_trade_order_bound($1, $2, 99, $3, $4, $5, $6, $7::bigint, 0)', [r.kind, r.rung, d.pace, d.count, d.tail, r.out, w.ms - 1]);
        if (early.attempts !== b.attempts - 1) p.push(`${n} of ${r.id} is done a millisecond early`);
      }
    }
    return p.slice(0, 6);
  },

  'WA-BOTH': async (db) => {
    const p = [], got = [];
    const inp = Object.keys(JUICE.inputs)[0];
    for (const how of ['open', 'landed', 'closed']) {
      const u = await company(db);
      await lit(db);
      const had = [await bank(db, u, inp), await bank(db, u, JUICE.face)], xp0 = await tradeXp(db, u);
      const a = await ask(db, u, JUICE.id, 600), s = await order(db, u, JUICE.id, 600, 0);
      if (!okd(a) || !okd(a.order) || a.order.amount !== 600 || a.order.made !== 600 || !okd(s)) { p.push(how + ': 600 asked reads ' + js(a) + ', started ' + err(s)); continue; }
      const w = timeOf(JUICE, 21, 1000, 600), t0 = Date.parse(at('10:00'));
      const v = await one(db, 'select public.hr_trade_jobs_view($1, 0)', [u]);
      if (v.job.amount !== 600 || Date.parse(v.job.ends_at) !== t0 + w.ms || a.order.spent_ms !== w.ms) p.push(how + ': the job on screen reads ' + js(v.job) + ', want 600 in ' + w.ms);
      if (how === 'landed') for (const m of [0.3, 0.7, 1]) {
        await pin(db, t0 + Math.floor(w.ms * m));
        const l = await as(db, u, 'select public.hr_trade_job_land(0)', []);
        if (!okd(l) || (await bank(db, u, JUICE.face)) - had[1] !== Math.min(4, Math.floor(600 * m / JUICE.out)) * JUICE.out) p.push('a landing at ' + m + ' put ' + ((await bank(db, u, JUICE.face)) - had[1]) + ' in Storage');
      }
      await pin(db, t0 + w.ms - 1);
      if (how === 'open') { const e = await end(db, u, false); if (!e || e.error !== 'not_due') p.push('a millisecond early the end answered ' + err(e)); }
      await pin(db, t0 + w.ms + (how === 'closed' ? 40 * MIN : 0));
      const told = how === 'closed' ? await sweep(db) : await end(db, u, false);
      const j = await lastJob(db, u);
      const row = { end: j.end_reason, used: had[0] - await bank(db, u, inp), made: (await bank(db, u, JUICE.face)) - had[1], xp: (await tradeXp(db, u)) - xp0, worn: await worn(db, u),
        day: Number(await one(db, 'select work_ms::text from public.player_state where user_id = $1 and slot = 0', [u])), said: j.result && [j.result.amount, j.result.plain] };
      const want = { end: 'done', used: 600, made: 600, xp: w.xp, worn: w.ms, day: w.ms, said: [600, 600] };
      if (JSON.stringify(row) !== JSON.stringify(want)) p.push(how + ': answered ' + js(told) + ', left ' + js(row) + ', want ' + js(want));
      const led = await one(db, "select sum(qty)::int from public.player_ledger where user_id = $1 and meta->>'reason' = 'trade_out'", [u]);
      if (led !== 600) p.push(how + ': the ledger says ' + led + ' were made');
      got.push(JSON.stringify(row));
    }
    if (new Set(got).size > 1) p.push('open, landed and closed differ: ' + got.join(' '));
    return p;
  },

  'WA-STOP': async (db) => {
    const p = [];
    const FAIL = RECIPES.find((r) => r.id === 'meal_b1');
    for (const r of [JUICE, FAIL]) for (const f of [0, 0.1, 0.5, 0.97, 0.9999, 1]) for (const land of [false, true]) for (const seed of [7, 4242]) {
      const u = await company(db), inp = Object.keys(r.inputs)[0], n = 2 * r.out + 9;
      await setTrade(db, u, 'cooking', Math.max(r.R, 1));
      await lit(db);
      const had = [await bank(db, u, inp), await bank(db, u, r.face)], xp0 = await tradeXp(db, u);
      const s = await order(db, u, r.id, n, 0);
      if (!okd(s)) { p.push(r.id + ' answered ' + err(s)); continue; }
      await db.query('update public.trade_jobs set seed = $2 where user_id = $1', [u, seed]);
      const lv = (await lastJob(db, u)).level, w = timeOf(r, lv, 1000, n), ms = Math.floor(w.ms * f);
      await pin(db, Date.parse(at('10:00')) + ms);
      if (land) await as(db, u, 'select public.hr_trade_job_land(0)', []);
      const e = await end(db, u, true);
      const whole = T.settleJob(CAT.kinds[r.kind], r.rung, lv, { count: 3, elapsedMs: 1e12, seed }), two = T.settleJob(CAT.kinds[r.kind], r.rung, lv, { count: 2, elapsedMs: ms, seed });
      const done = ms >= w.ms, worked = done ? n : two.attempts * r.out;
      const all2 = T.settleJob(CAT.kinds[r.kind], r.rung, lv, { count: 2, elapsedMs: 1e12, seed });
      const made = done ? all2.plain * r.out + (whole.plain - all2.plain) * 9 : two.plain * r.out;
      const row = [had[0] - await bank(db, u, inp), (await bank(db, u, r.face)) - had[1], (await tradeXp(db, u)) - xp0], want = [worked, made, done ? w.xp : two.xp];
      if (!okd(e) || js(row) !== js(want)) p.push(`${n} of ${r.id} stopped at ${f}${land ? ', landed first' : ''}, seed ${seed}: used, made and XP ${js(row)}, want ${js(want)} (${err(e)})`);
    }
    return p.slice(0, 6);
  },

  'WA-MAX': async (db) => {
    const p = [];
    const u = await company(db), inp = Object.keys(JUICE.inputs)[0];
    await setTrade(db, u, 'smithing', 21);
    await lit(db);
    const max = async (id) => ((await read(db, u)).recipes.find((x) => x.id === id) || {}).order;
    const stock = (item, n) => db.query('update public.account_bank set qty = $3 where user_id = $1 and item_id = $2', [u, item, n]);
    const day = (await max(JUICE.id)).max, stop = WORK_DAY.freeMin * 60000;   // the longest one order runs: no daily limit, so over a day
    if (!(stop > 24 * HOUR)) p.push('the longest job is ' + stop / HOUR + ' h, not over a day');
    if (timeOf(JUICE, 21, 1000, day).ms > stop || timeOf(JUICE, 21, 1000, day + 1).ms <= stop) p.push('the longest job holds ' + day + ' juices, not the most its ' + stop / HOUR + ' hours do');
    const past = await order(db, u, JUICE.id, day + 1, 0);
    if (!past || past.error !== 'count_cap' || !past.order || past.order.max !== day) p.push('one past the day answered ' + js(past));
    await stock(inp, 450);
    await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, 50) on conflict (user_id, slot, item_id) do update set qty = 50', [u, inp]);
    const o = await max(JUICE.id);
    if (!okd(o) || o.max !== 500 || o.needs[inp] !== 500) p.push('450 in Storage and 50 in the bag read ' + js(o));
    await stock('bronze_bar', 3);
    const three = await max('honing_stone_b0');
    await db.query("delete from public.account_bank where user_id = $1 and item_id = 'bronze_bar'", [u]);
    const none = await max('honing_stone_b0');
    if (!okd(three) || three.max !== 45 || three.lot !== 15) p.push('three bars make ' + js(three) + ', want 45 whetstones');
    if (!none || none.error !== 'short_inputs' || none.lot !== 15 || none.needs.bronze_bar !== 1) p.push('no bars read ' + js(none) + ', want short_inputs and what one lot needs');
    const before = await moved(db, u);
    const over = await order(db, u, JUICE.id, 501, 0);
    if (!over || over.error !== 'short_inputs' || await moved(db, u) !== before) p.push('501 from 500 turnips answered ' + err(over) + ' or moved something');
    await pin(db, Date.parse(at('10:00')));
    await db.query("update public.player_state set work_day = $2::date, work_ms = public.hr_work_base_ms($1, 0) - $3 where user_id = $1", [u, DAY, 2 * MIN]);
    const late = await max(JUICE.id);
    if (!okd(late) || timeOf(JUICE, 21, 1000, late.max).ms > 2 * MIN || timeOf(JUICE, 21, 1000, late.max + 1).ms <= 2 * MIN) p.push('two minutes left in the day read ' + js(late));
    await freshDay(db, u);
    await setWorn(db, u, 'cooking', LIFE);
    const tool = await toolGold(db, u);
    await setPurse(db, u, tool - 1);
    if ((await max(JUICE.id)).error !== 'insufficient_gold') p.push("a purse short of the worn tool reads " + js(await max(JUICE.id)));
    await setPurse(db, u, tool);
    const all = await order(db, u, JUICE.id, 500, (await max(JUICE.id)).work.gold);
    if (!okd(all) || await purse(db, u) !== 0 || await bank(db, u, inp) !== 0 || await worn(db, u) !== 0) p.push('the whole max answered ' + err(all) + ', purse ' + await purse(db, u));
    return p;
  },

  'WA-FORGE': async (db) => {
    const p = [];
    const u = await company(db);
    await setTrade(db, u, 'smithing', 21);
    await lit(db);
    const before = await moved(db, u);
    const refuse = async (what, code, fn) => { const v = await fn(); if (!v || v.ok === true || (code && v.error !== code) || await moved(db, u) !== before) p.push(what + ' answered ' + err(v) + ', want ' + code + ', or moved something'); return v; };
    const part = await refuse('40 whetstones', 'bad_amount', () => order(db, u, 'honing_stone_b0', 40, 0));
    if (part.lot !== 15) p.push('part of a lot does not say the lot: ' + js(part));
    for (const n of [0, -600, 100000001, null]) await refuse(n + ' juices', 'bad_amount', () => order(db, u, JUICE.id, n, 0));
    await refuse('99999999 juices', 'count_cap', () => order(db, u, JUICE.id, 99999999, 0));
    await refuse('a gold the server did not say', 'quote_changed', () => order(db, u, JUICE.id, 600, 5));
    await refuse('no recipe', 'bad_recipe', () => order(db, u, 'nothing_b0', 600, 0));
    await refuse('a recipe past its bench', 'bench_locked', () => order(db, u, R2.id, 100, 0));
    await refuse('anon', null, () => order(db, u, JUICE.id, 600, 0, idem(), 'anon'));
    await refuse('the start under both verbs', null, () => as(db, u, 'select public.hr_trade_job_begin(0, $1, 5, 600, 0, $2::uuid)', [JUICE.id, idem()]));
    const key = idem();
    const a = await order(db, u, JUICE.id, 600, 0, key), held = await moved(db, u), b = await order(db, u, JUICE.id, 600, 0, key), c = await order(db, u, JUICE.id, 700, 0, key), d = await start(db, u, JUICE.id, 5, 0, key);
    if (!okd(a) || !okd(b) || b.replayed !== true || !c || c.error !== 'intent_mismatch' || !d || d.error !== 'intent_mismatch' || await moved(db, u) !== held) p.push('one key pressed for 600, 600, 700 and 5 batches answered ' + [a, b, c, d].map(err).join(', '));
    const busy = await order(db, u, JUICE.id, 10, 0);
    if (!busy || busy.error !== 'busy') p.push('a second order while one runs answered ' + err(busy));
    return p;
  },

  'WB-GIFT': async (db) => {
    const out = [], SW = "update public.hr_flags set enabled = $1, opened_at = null where key = 'work_benches'";
    /* a world whose switch was never lit, whatever an arm before did */
    await db.exec('alter table public.hr_flags disable trigger hr_bench_gift'); await db.query(SW, [false]); await db.exec('alter table public.hr_flags enable trigger hr_bench_gift');
    const a = await company(db), b = await company(db);
    for (const [u, t, l] of [[a, 'cooking', 21], [a, 'smithing', 45], [a, 'runecutting', 20], [a, 'mining', 60], [b, 'cooking', 20], [b, 'smithing', 21]]) await setTrade(db, u, t, l);
    await setTier(db, b, 'smithing', 3); await setPurse(db, a, 1000);
    const tiers = async (u) => JSON.stringify(Object.fromEntries((await q(db, 'select trade, tier from public.account_work_benches where user_id = $1 order by trade', [u])).map((r) => [r.trade, r.tier])));
    const rows = () => one(db, "select count(*)::int from public.player_ledger where user_id in ($1, $2) and intent like 'work\\_bench\\_gift:%' and gold = 0", [a, b]);
    await lit(db);
    if (await tiers(a) !== '{"cooking":2,"smithing":2}') out.push('WB-GIFT Cooking 21, Smithing 45, Runecutting 20 and Mining 60 were given ' + await tiers(a));
    if (await tiers(b) !== '{"smithing":3}') out.push('WB-GIFT a held tier 3 and Cooking 20 read ' + await tiers(b));
    if (await purse(db, a) !== 1000 || await rows() !== 2) out.push('WB-GIFT the purse reads ' + await purse(db, a) + ' and the journal ' + await rows() + ' gifts');
    const at = await one(db, "select opened_at::text from public.hr_flags where key = 'work_benches'");
    for (const t of ['cooking', 'woodcrafting']) await setTrade(db, b, t, 30);
    await lit(db, false); await lit(db); await db.query(SW, [false]); await db.query(SW, [true]);
    if (await tiers(b) !== '{"smithing":3}' || await rows() !== 2) out.push('WB-GIFT a Level reached after the first lighting was given ' + await tiers(b));
    if (!at || await one(db, "select opened_at::text from public.hr_flags where key = 'work_benches'") !== at) out.push('WB-GIFT the moment moved');
    return out;
  },
  'WB-TOOLS-OFF': async (db) => {
    const p = [], KNIFE = 'tool_knife_b1', on = await one(db, "select enabled from public.hr_flags where key = 'work_tools'");
    if (on !== TOOLS_OPEN) p.push('the switch is ' + on + ', the page says ' + TOOLS_OPEN);
    await tools(db, false);
    for (const closed of [false, true]) {
      const door = closed ? 'browser closed' : 'viewed', u = await company(db);
      await lit(db); await setTrade(db, u, 'smithing', 21);
      /* a tool three times past its life with a fitting picked, a made one and two brushes in Storage: nothing of it is asked for or touched */
      await db.query("insert into public.account_work_tools (user_id, trade, worn_ms, fit) values ($1, 'cooking', $2, 'keen')", [u, 3 * LIFE]);
      await setBank(db, u, 'kitchen_knife', 1); await setBank(db, u, 'marking_brush', 2); await setBank(db, u, R1.face, 0);
      const mine = () => one(db, `select jsonb_build_array((select to_jsonb(w) from public.account_work_tools w where user_id = $1), (select jsonb_object_agg(item_id, qty) from public.account_bank where user_id = $1
        and item_id in ('kitchen_knife', 'marking_brush')), (select gold from public.account_wallet where user_id = $1))::text`, [u]), had = await mine();
      const r = await read(db, u), made = r.recipes.filter((x) => isToolKind((RECIPES.find((y) => y.id === x.id) || {}).kind)).map((x) => x.id);
      if (r.work.tool !== null || js(r.work.fits) !== '[]' || made.length) p.push(door + ': the list still has a tool: ' + js([r.work.tool, r.work.fits, made]));
      const s = await start(db, u, R1.id, 3, 0), job = await lastJob(db, u);
      if (!okd(s) || !job) { p.push(door + ': a start with a worn-out tool answered ' + err(s)); continue; }
      await pin(db, new Date(job.ends_at).getTime() + (closed ? 5 * MIN : 0));
      if (closed) await sweep(db); else await end(db, u, false);
      const got = await lastJob(db, u);
      if (got.end_reason !== 'done' || await bank(db, u, R1.face) !== Number(got.result.plain) || !(got.result.plain > 0)) p.push(door + ': the job landed ' + js(got.result));
      if (await mine() !== had) p.push(door + ': what the player owns moved: ' + had + ' -> ' + await mine());
      const fit = await as(db, u, "select public.hr_work_fit_set(0, 'cooking', 'keen')", []), no = await start(db, u, KNIFE, 1, 0);
      if (!fit || fit.error !== 'not_open' || !no || no.error !== 'bad_recipe') p.push(door + ': picking a fitting answered ' + err(fit) + ', making a tool ' + err(no));
      await db.query('update public.hr_market_config set enabled = true, min_level = 1, min_skill_level = 1');
      const w = await as(db, u, "select public.hr_market_want_place($1::uuid, 0, $2::uuid, 'graver', 2, 100)", [u, idem()], 'hr_engine');
      if (!w || w.error !== 'not_tradeable') p.push(door + ': an order for a Graver answered ' + js(w));
      /* a tool's job open as the switch goes off lands its tools */
      await tools(db); await setBank(db, u, 'kitchen_knife', 0);
      const k = await start(db, u, KNIFE, 3, 0), kj = await lastJob(db, u);
      await tools(db, false);
      await pin(db, new Date(kj.ends_at).getTime() + (closed ? 5 * MIN : 0));
      if (closed) await sweep(db); else await end(db, u, false);
      if (!okd(k) || !(await bank(db, u, 'kitchen_knife') > 0)) p.push(door + ': a tool job open as the tools went off landed ' + js((await lastJob(db, u)).result) + ' (' + err(k) + ')');
    }
    return p;
  },
  'WB-ORDER': async (db) => {
    const p = [];
    const u = await company(db, { level: 99 });
    await db.query('update public.hr_market_config set enabled = true, min_level = 1, min_skill_level = 1');
    const want = () => as(db, u, "select public.hr_market_want_place($1::uuid, 0, $2::uuid, 'graver', 2, 100)", [u, idem()], 'hr_engine');
    const g = await purse(db, u), v = await want();
    if (!v || v.error !== 'not_tradeable' || await purse(db, u) !== g) p.push('dark, an order for a Graver answered ' + js(v) + ' and moved ' + (g - await purse(db, u)));
    await lit(db);
    const w = await want();
    if (!okd(w)) p.push('lit, an order for a Graver answered ' + js(w));
    return p;
  },
};

/* the arms that drive trade tools, their jobs and fittings (off for now, 4113-tools-off.sql): the switch lit inside the arm's own transaction. Every other arm runs as it ships */
const OLD_TOOLS = new Set(['WB-DARK', 'WB-GATE', 'WB-BOTH', 'WB-WEAR', 'WB-TOOL', 'WB-NEW', 'WB-OPEN', 'WB-ITEM', 'WB-MADE', 'WB-FIT', 'WB-FIT-DO', 'WA-EXACT', 'WA-BOTH', 'WA-MAX', 'WB-ORDER']);

async function run(db, only) {
  const problems = [];
  for (const [name, arm] of Object.entries(ARMS)) {
    if (only && !only.includes(name)) continue;
    await db.exec('begin');
    if (OLD_TOOLS.has(name)) await tools(db);
    try { problems.push(...(await arm(db)).map((x) => name + ' ' + x)); }
    catch (e) { if (/HARNESS/.test(String(e && e.message))) throw e; problems.push(`${name} THREW ${String(e && e.message).split('\n')[0].slice(0, 200)}`); }
    finally { await db.exec('rollback'); }
  }
  return problems;
}

const GIFT = 'public.hr_bench_gift()', BUY = 'public.hr_bench_buy(integer,text,integer,bigint,uuid)', START = 'public.hr_trade_job_begin(integer,text,integer,bigint,bigint,uuid)';
const OPEN = 'public.hr_trade_open_of(uuid,integer,text)', QUOTE = 'public.hr_trade_job_quote(uuid,integer,text,integer)', TOWN = 'public.hr_work_town_of(uuid)';
const DUE = 'public.hr_work_tools_due(bigint,bigint,bigint,bigint,bigint)', ORDER = 'public.hr_market_wanted_open_good()';
const FITSET = 'public.hr_work_fit_set(integer,text,text)';
const CLOSE = 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)', ROWS = 'public.hr_trade_quotes_of(uuid,integer,text)';
const EACH = 'public.hr_trade_row_each(uuid,integer,text,integer,integer,integer,jsonb,integer,integer,boolean)';
const HOURS = 'public.hr_trade_hour_use(uuid)';
const MUTANTS = [
  { arm: 'WB-HOURS', name: 'training counts as hunting', fn: HOURS, find: 'where g.hunt_id = h.hunt_id', repl: 'where g.hunt_id is null' },
  { arm: 'WB-HOURS', name: 'a hero with a short hunt is dropped', fn: HOURS, find: 'where exists (select 1 from sums y where y.hrs >= 0.25)', repl: 'where x.hrs >= 0.25' },
  { arm: 'WB-HOURS', name: 'a few minutes alone are a rate', fn: HOURS, find: 'y.hrs >= 0.25', repl: 'y.hrs >= 0' },
  { arm: 'WB-EACH', name: 'a job below its Level says nothing of its time', fn: EACH, find: 'greatest(p_level, p_r_level)', repl: 'p_level' },
  { arm: 'WB-EACH', name: 'the workstation\'s pace is left out', fn: EACH, find: 'p_r_level), p_pace, 1,', repl: 'p_r_level), 1000, 1,' },
  { arm: 'WB-EACH', name: 'the time is a whole batch\'s, not one lot\'s', fn: EACH, find: 'v_lot % v_out', repl: '0' },
  { arm: 'WB-EACH', name: 'with the switch off a lot is still one good', fn: EACH, find: 'case when p_whole then v_out else', repl: 'case when false then v_out else' },
  { arm: 'WB-EACH', name: 'an open row carries it too', fn: 'public.hr_trade_quotes_of(uuid,integer,text)', find: "->>'ok' = 'true' then '{}'::jsonb else jsonb_build_object('each'", repl: "->>'ok' = 'never' then '{}'::jsonb else jsonb_build_object('each'" },
  { arm: 'WB-EACH', name: 'what is held is not counted', fn: EACH, find: 'coalesce(k.qty, 0)::bigint as have', repl: '0 as have' },
  { arm: 'WB-EACH', name: 'the Level said is the recipe\'s', fn: EACH, find: "'level', p_level", repl: "'level', p_r_level" },
  { arm: 'WB-SAYS', name: 'the envelope says the switch is on while it is off', fn: 'public.hr_trade_jobs_view(uuid,integer)', find: "|| case when public.hr_flag_on('work_benches') then jsonb_build_object('benches', true)", repl: "|| case when true then jsonb_build_object('benches', true)" },
  { arm: 'WB-SAYS', name: 'the envelope never says the switch is on', fn: 'public.hr_trade_jobs_view(uuid,integer)', find: "|| case when public.hr_flag_on('work_benches') then jsonb_build_object('benches', true)", repl: "|| case when false then jsonb_build_object('benches', true)" },
  { arm: 'WB-DARK', name: 'the switch is not read', fn: TOWN, find: "  if not public.hr_flag_on('work_benches') then return null; end if;\n", repl: '' },
  { arm: 'WB-DARK', name: 'wear is written while dark', fn: CLOSE, find: "  if v_ms > 0 and public.hr_flag_on('work_benches') and", repl: '  if v_ms > 0 and' },
  { arm: 'WB-TWIN', name: 'the bound holds a pace at 1000', fn: 'public.hr_trade_job_bound(text,integer,integer,boolean,integer,integer,integer,bigint)', find: 'least(1320, greatest(1', repl: 'least(1000, greatest(1' },
  { arm: 'WB-GATE', name: 'no bench gate', fn: OPEN, find: "coalesce((v_w->r.trade->>'tier')::int, 0) < bn.tier then", repl: 'false then' },
  { arm: 'WB-GATE', name: 'the gate asks for the first tier that fits, not the highest', fn: OPEN, find: 'order by t.tier desc limit 1', repl: 'order by t.tier limit 1' },
  { arm: 'WB-BUY', name: 'the purse is never debited', fn: BUY, find: 'public.hr_purse_move(v_uid, -n.price, 0)', repl: 'public.hr_purse_move(v_uid, 0, 0)' },
  { arm: 'WB-BUY', name: 'no journal row', fn: BUY, find: '  insert into public.player_ledger (user_id, slot, kind, intent, gold, gold_in, xp_in, qty_in, purse, gold_kind, meta)\n  values (', repl: '  perform (' },
  { arm: 'WB-FORGE', name: 'the price is not compared', fn: BUY, find: 'when p_price <> n.price then', repl: 'when false then' },
  { arm: 'WB-FORGE', name: 'the materials shown are not compared', fn: 'public.hr_bench_buy_shown(integer,text,integer,bigint,jsonb,uuid)', find: 'if found and v_goods is distinct from p_goods then', repl: 'if false then' },
  { arm: 'WB-FORGE', name: 'the order is not compared', fn: BUY, find: 'when p_tier <> n.tier then', repl: 'when false then' },
  { arm: 'WB-FORGE', name: 'the trade Level is not asked for', fn: BUY, find: 'when v_level < n.opens then', repl: 'when false then' },
  { arm: 'WB-FORGE', name: 'a short purse keeps the key claimed', fn: BUY, find: '    delete from public.player_intents where user_id = v_uid and intent_id = p_idem;\n', repl: '' },
  { arm: 'WB-REPLAY', name: 'the key is not read again under the locks', fn: BUY, find: "answers the first one's decision (2027-04-19-key-under-lock.sql).\n  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);", repl: 'cut\n  v_r := null;' },
  { arm: 'WB-BOTH', name: "the start drops the bench's pace", fn: START, find: "coalesce((v_q->>'pace')::int, 1000), v_tail,\n", repl: '1000, v_tail,\n' },
  { arm: 'WB-BOTH', name: 'the settle rolls at the base pace', fn: CLOSE, find: 'j.pace, j.count, j.tail, j.out, v_ms, j.seed, j.yield_pm)', repl: '1000, j.count, j.tail, j.out, v_ms, j.seed, j.yield_pm)' },
  { arm: 'WB-BOTH', name: 'the fee is still charged', fn: QUOTE, find: 'else 0 end;', repl: 'else 1 end;' },
  { arm: 'WB-WEAR', name: 'the wear is a flat amount', fn: CLOSE, find: 'values (p_user, j.trade, v_ms)', repl: 'values (p_user, j.trade, 60000)' },
  { arm: 'WB-NEW', name: "a new company's tools wear", fn: CLOSE, find: '>= (select t.wears_from from public.hr_work_tool t)', repl: '>= 1' },
  { arm: 'WB-NEW', name: 'no tool ever wears', fn: CLOSE, find: '>= (select t.wears_from from public.hr_work_tool t)', repl: '>= 1000' },
  { arm: 'WB-NEW', name: 'the read names the Level for good', fn: 'public.hr_work_view(uuid)', find: 'case when public.hr_faction_top_level(p_user) < t.wears_from then t.wears_from end', repl: 't.wears_from' },
  { arm: 'WB-TOOL', name: 'the tools due are not read again under the depot key', fn: START, find: "  if v_q ? 'work' and (", repl: "  if false and v_q ? 'work' and (" },
  { arm: 'WB-TOOL', name: 'a replaced tool stays worn', fn: START, find: '    if v_tools > 0 then\n', repl: '    if false then\n' },
  { arm: 'WB-TOOL', name: 'the tool is quoted and not charged', fn: START, find: "             'gold', -v_gold,\n", repl: "             'gold', -v_fee,\n" },
  { arm: 'WB-TOOL', name: 'a worn tool is free', fn: TOWN, find: 'd.bought * v_price', repl: 'd.bought * 0' },
  { arm: 'WB-TOOL', name: "the list hides a tool the purse can't pay", fn: ROWS, find: "when (v_w->r.trade->>'tool_gold')::bigint > v_purse then", repl: 'when false then' },
  { arm: 'WB-MADE', name: "a tool's recipe opens while dark", fn: OPEN, find: "(k.ships = 'tools' and v_w is not null and ", repl: "(k.ships = 'tools' and " },
  { arm: 'WB-MADE', name: 'the made tool stays in Storage', fn: START, find: 'and item_id = v_tool and qty = v_made;', repl: "and item_id = v_tool and qty = v_made and false;" },
  { arm: 'WB-MADE', name: "a made tool lasts the Shop's hours", fn: START, find: 's.life_ms, i.life_ms, v_made)', repl: 's.life_ms, s.life_ms, v_made)' },
  { arm: 'WB-MADE', name: "the start's answer hides the tool it took", fn: START, find: "case when v_q ? 'work' then jsonb_build_object('work', v_q->'work') else", repl: 'case when false then null else' },
  { arm: 'WB-MADE', name: 'made tools are quoted and never used', fn: DUE, find: 'greatest(0, p_stock) >= v_all', repl: 'false' },
  { arm: 'WB-MADE', name: 'a made tool gone from Storage is used all the same', fn: START, find: "if not found then raise exception using errcode = 'HRJ14', message = 'trade job: the made tools left Storage'; end if;", repl: 'null;' },
  { arm: 'WB-FIT', name: 'the choice opens while dark', fn: FITSET, find: "if not public.hr_flag_on('work_benches') or ", repl: 'if ' },
  { arm: 'WB-FIT', name: 'one chosen and not owned works all the same', fn: TOWN, find: 'f.fit is not null and n.stock >= n.take as on_', repl: 'f.fit is not null as on_' },
  { arm: 'WB-FIT', name: 'the fitting taken stays in Storage', fn: START, find: '      if v_fresh > 0 then\n', repl: '      if false then\n' },
  { arm: 'WB-FIT', name: 'one gone from Storage is used all the same', fn: START, find: "if not found then raise exception using errcode = 'HRJ14', message = 'trade job: the fittings left Storage'; end if;", repl: 'null;' },
  { arm: 'WB-FIT', name: 'a fitting never runs out', fn: START, find: "v_fresh * v_f.life_ms - (v_q->>'spent_ms')::bigint)", repl: 'v_fresh * v_f.life_ms)' },
  { arm: 'WB-FIT', name: 'the fitting is not read again under the depot key', fn: START, find: "t.w #> '{fit,left_ms}', t.w #> '{fit,stock}') from", repl: "v_q #> '{work,fit,left_ms}', v_q #> '{work,fit,stock}') from" },
  { arm: 'WB-FIT', name: 'a stop keeps the time it did not work', fn: CLOSE, find: 'if j.fit_ms > v_ms then', repl: 'if false then' },
  { arm: 'WB-FIT', name: 'what a fitting ran over is forgiven', fn: TOWN, find: 'else -coalesce(l.left_ms, 0) / f.life_ms + 1 end', repl: 'else 0 end' },
  { arm: 'WB-FIT', name: 'the read hides the fittings', fn: 'public.hr_work_view(uuid)', find: "'life_ms', f.life_ms, 'pace_pm'", repl: "'life_ms', 0, 'pace_pm'" },
  { arm: 'WB-FIT-DO', name: 'the settle leaves the success out', fn: CLOSE, find: 'v_ms, j.seed, j.yield_pm)', repl: 'v_ms, j.seed, 0)' },
  { arm: 'WB-FIT-DO', name: 'a landing pays its own XP', fn: 'public.hr_trade_job_land(integer)', find: "(v_roll->>'xp')::bigint * j.xp_pm / 1000", repl: "(v_roll->>'xp')::bigint * 5" },
  { arm: 'WB-FIT-DO', name: 'Keen pays plain XP', fn: CLOSE, find: '* j.xp_pm / 1000)', repl: ')' },
  { arm: 'WB-FIT-DO', name: 'the success goes past the last failure', fn: 'public.hr_work_fit_yield(jsonb,integer,integer)', find: 'least(coalesce(', repl: 'greatest(coalesce(' },
  { arm: 'WB-FIT-DO', name: 'the list does not count the success', fn: ROWS, find: 'public.hr_work_fit_yield(v_w->r.trade, g.lv, r.r_level), pc.n', repl: '0, pc.n' },
  { arm: 'WB-FIT-DO', name: 'Precise is spent on a job that never fails', fn: 'public.hr_work_fit_for(jsonb,integer,integer)', find: 'p_level, p_r_level) = 0', repl: 'p_level, p_r_level) < 0' },
  { arm: 'WB-FIT-DO', name: 'any fitting is taken', fn: FITSET, find: 'if p_fit is not null and not exists', repl: 'if false and not exists' },
  { arm: 'WB-FIT-DO', name: 'any trade is taken', fn: FITSET, find: 'if p_trade is null or not exists', repl: 'if false and not exists' },
  { arm: 'WB-CLOSED', name: 'a lost tier opens the recipe', fn: OPEN, find: "coalesce((v_w->r.trade->>'tier')::int, 0) < bn.tier", repl: "(v_w->r.trade->>'tier')::int < bn.tier" },
  { arm: 'WB-ORDER', name: 'orders for a tool are taken while dark', fn: ORDER, find: "(not public.hr_flag_on('work_benches') or ", repl: '(' },
  { arm: 'WB-TOOLS-OFF', name: 'a start still replaces a worn tool', fn: TOWN, find: 'left join public.account_work_tools w on v_tools and', repl: 'left join public.account_work_tools w on' },
  { arm: 'WB-TOOLS-OFF', name: 'a settle still wears one', fn: CLOSE, find: " and public.hr_flag_on('work_tools')", repl: '' },
  { arm: 'WB-TOOLS-OFF', name: 'a tool is still made', fn: OPEN, find: " and (select public.hr_flag_on('work_tools'))", repl: '' },
  { arm: 'WB-TOOLS-OFF', name: 'the list still makes tools', fn: ROWS, find: " and (select public.hr_flag_on('work_tools'))", repl: '' },
  { arm: 'WB-TOOLS-OFF', name: 'the read still has a tool', fn: 'public.hr_work_view(uuid)', find: "from public.hr_work_tool t where public.hr_flag_on('work_tools')", repl: 'from public.hr_work_tool t' },
  { arm: 'WB-TOOLS-OFF', name: 'a fitting is still picked', fn: FITSET, find: " or not public.hr_flag_on('work_tools')", repl: '' },
  { arm: 'WB-TOOLS-OFF', name: 'an order for a tool is still taken', fn: ORDER, find: " or not public.hr_flag_on('work_tools')", repl: '' },
  { arm: 'WA-DARK', name: 'an amount starts while dark', fn: 'public.hr_trade_order_start(integer,text,bigint,bigint,uuid)', find: "if not public.hr_flag_on('work_benches') then", repl: 'if false then' },
  { arm: 'WA-EXACT', name: 'a short batch takes a whole batch of time', fn: 'public.hr_trade_order_bound(text,integer,integer,integer,integer,integer,integer,bigint,integer)', find: '(p_count - 1) * p_out + p_tail', repl: 'p_count * p_out' },
  { arm: 'WA-EXACT', name: 'inputs are counted by the whole batch', fn: 'public.hr_trade_order_decide(uuid,integer,text,bigint)', find: 'e.value::bigint * p_amount / v_out', repl: 'e.value::bigint * v_n' },
  { arm: 'WA-BOTH', name: 'a short batch lands whole', fn: CLOSE, find: 'then v_out - j.tail else 0 end;', repl: 'then 0 else 0 end;' },
  { arm: 'WA-BOTH', name: 'a landing lands the short batch whole', fn: 'public.hr_trade_job_land(integer)', find: 'j.count - case when j.tail > 0 then 1 else 0 end, v_ms, j.seed)', repl: 'j.count, 1000000000000, j.seed)' },
  { arm: 'WA-STOP', name: 'a stop hands back a whole batch for the short one', fn: CLOSE, find: 'l.per * v_cut * case when v_unused > 0 then 1 else', repl: 'l.per * v_cut * case when v_unused > 0 then 0 else' },
  { arm: 'WA-STOP', name: 'the short batch never fails', fn: 'public.hr_trade_order_roll(text,integer,integer,integer,integer,integer,integer,bigint,bigint,integer)', find: "(r->>k)::bigint - (w->>k)::bigint)", repl: "case k when 'plain' then 1 else 0 end)" },
  { arm: 'WA-MAX', name: 'the most goods stop at whole batches', fn: 'public.hr_trade_order_row(uuid,integer,text,integer,jsonb,bigint,bigint,bigint,timestamp with time zone,jsonb,bigint)', find: 'v_max := v_max - v_max % v_lot;', repl: 'v_max := v_max - v_max % v_out;' },
  { arm: 'WA-MAX', name: 'an amount past the work day starts', fn: 'public.hr_trade_order_decide(uuid,integer,text,bigint)', find: 'if p_amount > v_cap then', repl: 'if false then' },
  { arm: 'WA-FORGE', name: 'part of a lot starts', fn: 'public.hr_trade_order_decide(uuid,integer,text,bigint)', find: 'or p_amount % v_lot <> 0 then', repl: 'then' },
  { arm: 'WA-FORGE', name: 'the amount is not in the key', fn: START, find: "'a' || p_amount end", repl: "'a' end" },
  { arm: 'WB-GOODS', name: 'the goods are shown and not taken', fn: BUY, find: 'public.hr_materials_take(v_uid, p_slot, n.goods, true)', repl: "public.hr_materials_take(v_uid, p_slot, '{}'::jsonb, true)" },
  { arm: 'WB-GOODS', name: 'Storage is not read', fn: BUY, find: 'n.goods, true)', repl: 'n.goods, false)' },
  { arm: 'WB-GOODS', name: 'goods short are let through', fn: BUY, find: "if coalesce(v_take->>'ok', 'false') <> 'true' then", repl: 'if false then' },
  { arm: 'WB-GOODS', name: 'one gold short keeps the goods', fn: BUY, find: "raise exception using errcode = 'HRJ16', message = 'work bench: gold'; end if;", repl: 'return public.hr_state_of(v_uid, p_slot) || v_take; end if;' },
  { arm: 'WB-GOODS', name: 'the tiers after the next one start one late', fn: 'public.hr_work_view(uuid)', find: 'l.tier > b.tier + 1', repl: 'l.tier > b.tier + 2' },
  { arm: 'WB-GOODS', name: 'the read hides the goods', fn: 'public.hr_work_view(uuid)', find: "'goods', n.goods, ", repl: '' },
  { arm: 'WB-GOODS', name: 'a hunt is not settled first', fn: BUY, find: 'v_r := public.hr_settle_first_of(v_uid, p_slot);', repl: 'v_r := null;' },
  { arm: 'WB-GIFT', name: 'every lighting gives', fn: GIFT, find: 'or old.opened_at is not null then', repl: 'then' },
  { arm: 'WB-GIFT', name: 'the moment can be cleared', fn: GIFT, find: 'new.opened_at := old.opened_at; return new;', repl: 'return new;' },
  { arm: 'WB-GIFT', name: 'Level 20 is given one', fn: GIFT, find: '>= b.opens', repl: '>= b.opens - 1' },
  { arm: 'WB-GIFT', name: 'the third tier is given', fn: GIFT, find: 'where b.tier = 2 and', repl: 'where b.tier = 3 and' },
  { arm: 'WB-GIFT', name: 'a held tier is taken down', fn: GIFT, find: 'on conflict (user_id, trade) do nothing', repl: 'on conflict (user_id, trade) do update set tier = 2' },
  { arm: 'WB-OPEN', name: 'a lit switch keeps an old fee', fn: CLOSE, find: '  if v_unused > 0 and j.fee > 0 then', repl: "  if v_unused > 0 and j.fee > 0 and not public.hr_flag_on('work_benches') then" },
];

async function main() {
  const { db } = await bootReplay();
  /* the server's clock reads hr.test_now, so an arm can pass time */
  await H.pinDice(db);
  await db.query("update public.hr_flags set enabled = false where key = 'beta_premium'");
  /* the one gift of 1662 is spent before any arm lights the switch, so an arm's tiers are its own; WB-GIFT opens a world where it is not */
  await lit(db); await lit(db, false);
  const oi = process.argv.indexOf('--only'), only = oi > 0 ? process.argv[oi + 1].split(',') : null;
  if (process.argv.includes('--mutate')) {
    const clean = await run(db, only);
    if (clean.length) { console.log('  HARNESS the clean chain is red: ' + clean[0]); process.exitCode = 2; return; }
    let escaped = 0;
    const mutants = MUTANTS.filter((m) => !only || only.includes(m.arm));
    for (const m of mutants) {
      const def = String((await one(db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])) || '').replace(/\r/g, '');
      if (def.split(m.find).length !== 2) { console.log('  HARNESS ' + m.name + ': ' + m.fn + ' has no single ' + JSON.stringify(m.find.slice(0, 80))); process.exitCode = 2; return; }
      await db.exec(def.replace(m.find, () => m.repl));
      const hit = (await run(db, [m.arm])).find((x) => !/THREW/.test(x));
      await db.exec(def);
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + (hit || 'every check held').slice(0, 170));
    }
    console.log(escaped ? 'work-benches --mutate: ' + escaped + ' ESCAPED' : 'work-benches --mutate: ' + mutants.length + '/' + mutants.length + ' caught');
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const problems = await run(db, only);
  for (const x of problems) console.log('FAIL  ' + x);
  console.log(problems.length ? 'work-benches: ' + problems.length + ' FAILED' : 'work-benches: green (' + Object.keys(ARMS).length + ' arms)');
  process.exitCode = problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
