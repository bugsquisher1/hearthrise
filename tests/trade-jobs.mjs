#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/trade-jobs.mjs — THE KIT TRADES' JOB SLICE: A JOB STARTS ON THE SERVER'S QUOTE, REFUSES IN ORDER, AND SETTLES FROM ITS OWN SEED
//   THE SAME WITH THE PAGE OPEN OR THE BROWSER CLOSED (lane/k1-job-slice; supabase/migrations/1073-k1-job-slice.sql,
//   1063-trade-formulas-catalogue.generated.sql (tools/gen-trades.mjs); src/core/trades.js jobRecipes and settleJob; CLAUDE.md §1, §4 both
//   paths; 09-crafting.md sections 4.9 and 6).
//
//   node tests/trade-jobs.mjs            the guard (every arm, the whole replayed chain, real CharacterSessions for the presses)
//   node tests/trade-jobs.mjs --mutate   the proof: each SQL mutant planted in the live body must turn its arm red
//
// mutant-anchors: none — every mutant is planted in a live function body read from the replayed chain (pg_get_functiondef), in a row of the
//   replay, or (TJ-RETRY) in 1073's own text in memory; no tracked file is patched
//
// ci-step: in-page-9 | Trade jobs - a kit-trade job on the server's quote, its refusals in order, the same goods viewed and closed, a stop returns the rest
// ci-run: node tests/trade-jobs.mjs
// ci-run: node tools/mutant-gate.mjs node tests/trade-jobs.mjs --mutate
//
//   TJ-DATA    the server's recipes are src/core/trades.js jobRecipes (kind, band, rung, face, inputs a set); each imbuement job takes
//              exactly imbueRecipe's set (its row's parts, 4 Remains of its band) at its band; every face and input is an item on
//              both sides; every Danger scale ground's band is its gearLevel over tierSteps
//   TJ-TWIN    the server's roller is settleJob to the last good: hr_trade_mulberry is mulberry32's draw at 2,000 states,
//              hr_trade_roll is settleJob for every recipe at several Levels, times and seeds (and with Mastery and a bench, quality
//              dark as shipped, every good Plain, and the cascade lit in a rolled-back transaction: 09 4.11 row 6),
//              hr_trade_band_rung is bandRung for every kind and band 0 to 12, hr_trade_work_stop is workStopMs over day states and times
//   TJ-ORDER   the start's refusals in the spec's order, each moving nothing: bad_recipe, busy, rung_locked, band_locked, work_cap,
//              count_cap, quote_changed, short_inputs; the chain ends lit (1079, the cut), and dark, not_open, no section and no read
//   TJ-BOTH    THE DONE LINE, BOTH DOORS: one hero starts a job from the Work window's quote (the read; a real CharacterSession: one RPC,
//              its answer taken as the envelope, no hr_load); then (a) VIEWED, the window's Collect at the job's end, and (b) CLOSED, nothing from the
//              browser and the server's sweep a while after the end: the same goods by quality, XP and work day on both, and both are
//              settleJob on the stored seed. Twice: a whole-count Cook Shrimp, and a band 2 imbuement started from the read with an
//              hour left: the read counts what the hour fits, so it ends on its own count, nothing unstarted (QA pass 7)
//   TJ-COMPANY ONE COMPANY, TWO HEROES, BOTH DOORS (re-aimed from company-trades' CT-SHARED, lane/bench-cut-server): hero 0's job is
//              collected with the window open, hero 1's by the sweep with the browser closed; company_trade_xp ends at the sum of both,
//              each hero's section and a hero made afterwards read that one total, and no hero's own skill row moves. THE STORE IS THE
//              JOURNAL (CT-SHARED's second half, restored by lane/bench-cut-guards): each trade's XP is exactly the sum of its journalled
//              trade_xp rows, one row a job, every one positive, under the job's own trade; a job's fee files as town_work
//   TJ-STOP    a stop an hour in lands exactly the first hour of the seeded sequence, hands every unattempted set back to Storage
//              (trade_refund) and their share of the fee (fee - ceil(fee x attempted / count), one trade_fee_refund credit: 09 4.11
//              row 5), and the restart is a new job with a new seed
//   TJ-PURSE   the fee and the inputs are one charge (the bench tax's T-GOLD and T-RACE, re-aimed by lane/bench-cut-guards): a purse one gold
//              short, or emptied by another hero after the quote, starts nothing: insufficient_gold, the inputs back where they lay, no row, no
//              job, THE KEY FREE; the same key then starts it once; a purse of exactly the fee ends at 0, never under
//   TJ-LAND    A RUNNING JOB LANDS ITS FINISHED TRIES (1365-job-landing.sql): three jobs, each run twice on one seed. One has the page open: the
//              real client's landDoneTries asks at uneven moments, Storage and the section grow by whole tries, the job runs on, and between
//              tries it asks nothing. The other has the browser closed. Both end the same (sweep, the day's cap, a Stop): goods, XP, work
//              day, purse, result and the journal's sums. A second ask lands nothing; a yield cut under a running job never takes back or
//              hands back what landed; anon and another account reach nothing
//   TJ-NO-LIMIT NO DAILY LIMIT ON TOWN WORK (Tyler 2027-01-01: "Remove it"; 4110 to 4112): a hero whose old day was worked through starts the longest job there
//              is, over a day long; 23 hours in, the sweep and a Collect both leave it running; it lands its whole count with the browser closed and with
//              the page open alike, nothing handed back; Premium makes no longer day. The arms in OLD_CLOCK (TJ-DAY, TJ-RULE, TJ-MIDNIGHT and the rest)
//              drive the inert clock instead, with the last rows the game held planted for the arm alone (tests/_work-clock.mjs)
//   TJ-DAY     a job the day ends stops at work_cap with the day used and the fee of its unattempted sets back; a work block bought
//              under a running job moves its end (the sweep at the old end answers not_due and later collects the whole count)
//   TJ-RULE    the standing work rule buys for a running job (09 4.11 row 7), the browser closed: nothing for a hero with no job; the
//              cron's sweep buys one block for a whole day's job on the day's last minutes, the job's end moves by the block, the rule's
//              count holds, and the job lands the bought time's attempts
//   TJ-MIDNIGHT THE UTC DAY TURNING OVER (lane/k1-server-fixes): 1073's own §9 self-check completes with the server clock pinned at
//              23:59:58, 23:56, 21:52, 22:30, 10:00 and 00:00:02 UTC (the rehearsal's red was 23:59:58); and a job keeps the work blocks
//              bought on its own day when it is read after midnight: a morning block carrying a job past midnight, and a job its block
//              ran to 20:00 collected after midnight, land the same goods viewed and closed, the section's end unmoved by the date
//   TJ-BAND    a band opens on a depth record at that band or deeper (the designer's ruling): a band 3 record opens bands 0 to 3 (a band
//              1 job starts, a band 2 quotes), a band 1 record leaves band 3 band_locked
//   TJ-TIME    THE QUOTE IS WHAT THE TIME LEFT FITS (QA pass 7, 1109-job-quote-time-left.sql): with 1 h 26 m left, Cook Shrimp and the
//              three gather rows count the tries those minutes fit, their fee and what they should make (made); the row's press ends on its
//              own count, nothing unstarted, the purse charged exactly the quote; a standing work rule's block counts (rule_ms) and the job
//              it starts wants it; a minute left is work_cap with need_ms
//   TJ-KIT     ONE MEAL-LINE SET MAKES A KIT (QA pass 7 item 5, the designer's ruling; 1110-meal-set-makes-a-kit.sql): every recipe's set
//              goods (a meal or a drink an hour of uses, every other kind 1) on both sides; at every band one set's fee a use is under the
//              store's use price; no set's goods sell to the NPC for more than its fee and inputs; a Cook Shrimp job lands 146 a made set, a rune set 1,500
//   TJ-TERMS   A JOB PAYS ITS START'S TERMS (Security part B, B-1; 1129-terms-at-start.sql): a Cook Shrimp job freezes the catalogue's 146
//              goods a set at its start (trade_jobs.out, the start's answer says it); the catalogue's `out` moved x10 under the open job (a
//              re-render applied while it ran), it lands made sets x 146 viewed (Collect) and closed (the sweep), never 1,460; a settled job's
//              `out` cannot be rewritten (HRJ22)
//   TJ-ROOM    THE START DECIDES THE ROOM ITS SETTLE NEEDS (Security part B, B-2): Storage at its room, a Catch Shrimp start (its face not
//              held) is refused storage_full {need 1, used, cap} and moves nothing; one space left, a Cook Shrimp fed from the bag needs two
//              (its face and the shrimp a stop hands back) and is refused; CONTROL: the Catch Shrimp job starts in that one space and its settle
//              leaves Storage at its room, never past it
//   TJ-SHUT    THE MASTERWORK JOBS ARE CLOSED (owner 2026-12-27): a hero with every bench, piece and bar is offered none, and either start refuses one
//   TJ-GEAR    THE SERVER KNOWS EVERY WEAPON (Security 2026-12-27, 3314 to 3316): each weapon in ITEMS (but those of a ground still closed) has its hunt role and chest family, and a Masterwork's
//              role, family and task tier are its plain piece's, the Shop has its price
//   TJ-LOCK    A JOB NEVER USES UP A LOCKED PIECE (Security 2026-12-27; 3317-work-item-lock.sql): with Steel Swords in the bag and Storage locked, the row,
//              its order and both starts answer item_locked and nothing moves; unlocked, or with only the bars locked, the job takes one
//   TJ-AFFORD  THE PURSE IS IN THE COUNT (lane/bench-cut-quotes): a new company's own first Cook Shrimp row starts; at every purse the quoted
//              count is the most sets the day, the stock and the purse allow (core/trades.js's own fee): the start takes that count to the
//              coin and refuses one set more; not one set paid for, the row says insufficient_gold and one set's fee, a job with no fee
//              stays open; a purse that drops since the read is refused with the fresh row, one that rises changes nothing
//   TJ-QUOTES  THE ONE READ (hr_trade_job_quotes, lane/bench-cut-quotes): every recipe that ships, its count what the hero's own bag and its
//              account's Storage feed (core/trades.js's own fee, time and count), each row the start's decision on it; another account's
//              read and another hero's bag reach none of it; 30 a minute an account; it writes nothing but its rate counter
//   TJ-STALE   A STALE OR FORGED QUOTE NEVER SETS A PRICE: the fee moved under the window, a fee forged low or high, the inputs, the day,
//              the Level, the band or the count gone since the read: each refused before anything moves, each with the row's fresh quote in
//              the refusal (the read's own row, exactly), and the fresh quote's press is charged the server's fee to the coin
//   TJ-LEAN    NO QUOTE IN THE SETTLE OR THE ENVELOPE (CLAUDE.md §6 rule 10): the section is { trades, job }; the envelope is the same bytes
//              and the same calls with 129 recipes and with 329; a town settle and a hunt settle (the shipped engine, the browser closed)
//              and every read of the engine's call no quote; nothing hr_engine, hr_tick or a section may run reaches one by name
//   TJ-DARK    NOTHING LIGHTS trade_jobs BEFORE THE CUT (1079's last statement): the chain replayed to the file before it holds the switch
//              dark. 1073's §9 cannot say so: it runs before a later file could light it, and again (a retried apply) when the cut has
//              (PLANTED 2026-11-28: a file between 1073 and 1079 lighting it left every other guard green)
//   TJ-RETRY   1073 APPLIED AGAIN AFTER THE CUT, whole: with the switch lit and with it turned off (1079's own way to close the jobs) it
//              completes, leaves the switch where it was and every function's body as it was; before the cut a lit switch refuses it
//   TJ-WALL    A GAME MASTER'S ACCOUNT REACHES NO JOB VERB: hr_gm_wall_allow is the door's whole list (default deny) and names none of the
//              three, so the quotes, the start, the collect and the stop are refused hr_gm_walled by the pre-request hook and, with the
//              hook lost, by each verb's own door, and nothing moves. CONTROL: past the door the same calls work
//   TJ-KEY     the start pressed twice with one key is one job and one fee; the pointer cannot leave idle while a job is open (HRJ01)
//   TJ-BUSY    (1080-job-busy-truth.sql) a hero at a job is busy at every hunt door, by name: Carry on's plan names it and leaves it
//              out, the press answers nothing_to_carry_on and never raises, and a door blind to the job still turns HRJ01 into that
//              hero's trade_job_open; another account's party member at a job reads not ready (ready_why trade_job_open) and the leader's
//              Start answers not_ready naming it, entering nobody; Burn all (a fuel run declared with no count) is counted bag + Storage
//   TJ-SURFACE anon reaches neither verb nor the read, no client reaches the settle, the sweep, the gates or the roller, and the seed
//              never leaves the server
//   TJ-AMOUNT  A JOB'S AMOUNT (QA pass 15 item 2, 1128-job-amount.sql): 143 Copper Ore in Storage and a deed that wants 20. Untouched, the
//              row's Start sends the list's whole count (the old default). A picked 123 (the real client's job-quotes.js pickCount) is
//              the server's own quote for 123 (hr_trade_job_count_quote: the start's fee, time and end; made by the list's rule); the
//              Work window's Start (work-jobs.js startRowOf) sends exactly it, the job takes 123, Storage keeps the deed's 20 and the purse
//              pays that fee to the coin; one RPC, its answer the envelope. 0 is one try, 999 or the whole count is no pick; anon reaches no read
// Exit: 0 green · 1 a red arm or a missed mutant · 2 a harness problem.
//
// ── WHAT IT CANNOT PROVE ────────────────────────────────────────────────
// TRUE CONCURRENCY: PGlite is one backend, so the sweep's try-locks never meet a busy hero here; the never-wait argument is 1073's
// header (CONCURRENCY). The cron itself is not run: the arms call hr_trade_jobs_sweep as the cron does.
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { isMain } from './_is-main.mjs';
import { finishKind } from '../src/data/trades.js';
import { MASTERWORK_BASES, masterworkOf } from '../src/data/gear-cuts.js';
import { bootReplay, chainFiles, ROOT } from './schema-replay.mjs';
/* The fuel runs left with the old Inner Flame skill (lane/cloud-retire-flame-skill); TJ-LEAN's town settle and TJ-BUSY's hearth run
   drive the artisan channel, inert machinery until its own retirement: the fixture rows are planted in the main replay (the edge's
   index by HARNESS.loadEdge; tests/_fuel-runs.mjs). */
import { plantFuelRuns } from './_fuel-runs.mjs';
import { pressMade } from './_slots.mjs';
import { plantWorkClock } from './_work-clock.mjs';

const MUTATE = process.argv.includes('--mutate');
const MIN = 60000;
const HOUR = 3600000;
const DAY_MS = 86400000;
const mod = (f) => import(pathToFileURL(join(ROOT, f)).href);
const { HARNESS: H } = await import('./hunt-sessions-settle.mjs');
const { CharacterSession } = await mod('src/session/character-session.js');
const { startTradeJob, endTradeJob } = await mod('src/session/trade-intents.js');
const { landDoneTries } = await mod('src/session/town-poll.js');
const { openJobOf } = await mod('src/session/trade-sections.js');
const { askJobQuotes, askAgain, jobListOf, pickCount, rowQuoteOf } = await mod('src/session/job-quotes.js');
const { startRowOf } = await mod('src/shell/windows/work-jobs.js');
const T = await mod('src/core/trades.js');
const { mulberry32 } = await mod('src/core/rng.js');
const { workStopMs } = await mod('src/core/work-day.js');
const { imbueRecipe } = await mod('src/core/imbue.js');
const { ITEMS } = await mod('src/data/items.js');
const { UNREACHABLE } = await mod('src/data/catalogue-coherence.js');
const { DANGER_GROUNDS, GEAR_STEPS } = await mod('src/data/danger.js');
const { KINDS, KIT_FACES } = await mod('src/data/trades.js');
const { STORE_KIT, storePriceOf, storeTerms } = await mod('src/data/store-kit.js');
const { CONSUMABLES } = await mod('src/data/consumables.js');
const { BASIC_SUPPLIES, BASIC_EFFECT_SHARE, storeUsePrice, sheafOf } = await mod('src/data/supply-basics.js');
const { DRINK_ITEMS } = await mod('src/data/drinks.js');
const { one, q } = H;
const { FIXTURES, measure } = await import('./per-player-cost.mjs');
const idem = () => crypto.randomUUID();
const js = (v) => String(JSON.stringify(v === undefined ? null : v)).slice(0, 400);
const COLORS = '{"head": 13, "body": 5, "legs": 3, "feet": 0}';
const CAT = T.tradeCatalogue();
const RECIPES = T.jobRecipes(CAT);
/* ONE RAW SHRIMP IS ONE COOKED SHRIMP (lane/job-input-ratio, the game designer 2026-12-03): a Cook Shrimp set spends SH Raw Shrimp (146),
   so every fixture below that stocks shrimp stocks it in sets: n sets are n x SH shrimp */
const SH = RECIPES.find((x) => x.id === 'meal_b0').inputs.shrimp;
/* THE PINNED DAY: the first UTC day whose 10:00 is more than an hour ahead of the real clock (work-blocks.mjs's rule). */
const DAY = new Date(Math.ceil((Date.now() + HOUR - 10 * HOUR) / DAY_MS) * DAY_MS + 10 * HOUR).toISOString().slice(0, 10);
const at = (hhmm) => DAY + 'T' + hhmm + ':00Z';
const msOf = (iso) => Date.parse(iso);

/* 1073 whole, as its retry applies it (TJ-RETRY's text mutants plant here, in memory). */
let SQL_1073 = readFileSync(join(ROOT, 'supabase', 'migrations', '1073-k1-job-slice.sql'), 'utf8').replace(/\r/g, '');

let seq = 0;
const nextUid = () => '000000c1-0000-4000-8000-' + String(107300000000 + (++seq)).padStart(12, '0');

async function as(db, uid, sql, params, role = 'authenticated') {
  await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [uid, JSON.stringify({ sub: uid, role })]);
  await db.query('savepoint tj_as');
  await db.exec('set role ' + role);
  try { const r = (await db.query(sql, params)).rows[0]; await db.exec('reset role'); await db.query('release savepoint tj_as'); return r ? Object.values(r)[0] : undefined; }
  catch (e) { await db.query('rollback to savepoint tj_as'); await db.exec('reset role'); return { thrown: String(e.message).split('\n')[0] }; }
  finally { await db.query("select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true)"); }
}
const pin = (db, iso) => db.query("select set_config('hr.test_now', $1, true)", [iso]);
const clear = (db) => db.query('delete from public.hr_rate_counters');
const sweep = async (db) => { await clear(db); return one(db, 'select public.hr_trade_jobs_sweep(50)'); };
const start = async (db, uid, recipe, count, fee, key = idem(), slot = 0) => {
  await clear(db);
  return as(db, uid, 'select public.hr_trade_job_start($1, $2, $3, $4::bigint, $5::uuid) as r', [slot, recipe, count, fee, key]);
};
const end = async (db, uid, early, slot = 0) => { await clear(db); return as(db, uid, 'select public.hr_trade_job_end($1, $2, $3::uuid) as r', [slot, early, idem()]); };
const quote = (db, uid, recipe, count, slot = 0) => one(db, 'select public.hr_trade_job_quote($1, $2, $3, $4)', [uid, slot, recipe, count]);
const section = (db, uid, slot = 0) => one(db, 'select public.hr_trade_jobs_view($1, $2)', [uid, slot]);
/* THE READ, as the client asks it; one recipe's row of it. */
const quotes = async (db, uid, slot = 0, role = 'authenticated') => { await clear(db); return as(db, uid, 'select public.hr_trade_job_quotes($1) as r', [slot], role); };
const rowOf = async (db, uid, recipe, slot = 0) => ((await quotes(db, uid, slot)).recipes || []).find((x) => x.id === recipe);
const sorted = (o) => (o && typeof o === 'object' ? (Array.isArray(o) ? o.map(sorted) : Object.fromEntries(Object.keys(o).sort().map((k) => [k, sorted(o[k])]))) : o);
const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
const record = (db, u, g, slot = 0) => db.query('insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) values ($1, $3, $2, 1, 10) on conflict (user_id, slot, hunt_id) do update set danger_held = 10', [u, g, slot]);
const setTrade = (db, u, trade, level) => db.query('insert into public.company_trade_xp as x (user_id, trade_id, xp) values ($1, $2, (select xp from public.hr_trade_xp where level = $3)) on conflict (user_id, trade_id) do update set xp = excluded.xp', [u, trade, level]);
/* every recipe open and fed: Level 99, a record on every ground, every input in Storage. Of the imbuements' only `imbues` (the two this file makes):
   the parts of all twenty-five are more kinds than Storage has room for. */
async function openAll(db, u, imbues = ['fire_ward_2', 'might_3']) {
  await db.query("insert into public.company_trade_xp as x (user_id, trade_id, xp) select $1::uuid, t.trade, (select xp from public.hr_trade_xp where level = 99) from (select distinct trade from public.hr_trade_kinds) t on conflict (user_id, trade_id) do update set xp = excluded.xp", [u]);
  await db.query('insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) select $1::uuid, 0, hunt_id, 1, 10 from public.hr_trade_ground_bands on conflict (user_id, slot, hunt_id) do update set danger_held = 10', [u]);
  await db.query('insert into public.account_bank (user_id, item_id, qty) select distinct $1::uuid, e.key, 5000 from public.hr_trade_recipes r, jsonb_object_keys(r.inputs) e(key) where r.imbue is null or r.imbue = any($2::text[]) on conflict (user_id, item_id) do update set qty = 5000', [u, imbues]);
}
/* what a press may move: the purse, the hero, its goods, its jobs, its ledger */
const snapshot = async (db, u) => js5(await q(db, `select (select gold::text from public.account_wallet where user_id = $1) as purse,
  (select jsonb_agg(to_jsonb(p) order by p.slot) from public.player_state p where p.user_id = $1) as st,
  (select jsonb_object_agg(item_id, qty) from public.account_bank where user_id = $1) as bank,
  (select jsonb_agg(jsonb_build_array(slot, item_id, qty) order by slot, item_id) from public.player_inventory where user_id = $1) as bag,
  (select count(*) from public.trade_jobs where user_id = $1) as jobs, (select count(*) from public.player_ledger where user_id = $1) as ledger,
  (select count(*) from public.player_intents where user_id = $1) as intents, (select jsonb_agg(to_jsonb(x) order by x.trade_id) from public.company_trade_xp x where x.user_id = $1) as xp`, [u]));
const js5 = (v) => JSON.stringify(v);
const openJob = async (db, uid, slot = 0) => (await q(db, 'select * from public.trade_jobs where user_id = $1 and slot = $2 and settled_at is null', [uid, slot]))[0] || null;
const bank = async (db, uid, item) => Number((await one(db, 'select qty::text from public.account_bank where user_id = $1 and item_id = $2', [uid, item])) || 0);
const stockOf = async (db, uid, item, qual) => Number((await one(db, 'select qty::text from public.company_stock where user_id = $1 and item_id = $2 and quality = $3', [uid, item, qual])) || 0);
const tradeXp = async (db, uid, trade) => Number((await one(db, 'select xp::text from public.company_trade_xp where user_id = $1 and trade_id = $2', [uid, trade])) || 0);
const setBank = (db, uid, item, n) => (n > 0
  ? db.query('insert into public.account_bank as b (user_id, item_id, qty) values ($1, $2, $3) on conflict (user_id, item_id) do update set qty = excluded.qty', [uid, item, n])
  : db.query('delete from public.account_bank where user_id = $1 and item_id = $2', [uid, item]));
const setPurse = (db, uid, g) => db.query(`insert into public.account_wallet as w (user_id, gold) values ($1, $2)
  on conflict (user_id) do update set gold = excluded.gold, version = w.version + 1, updated_at = now()`, [uid, g]);
const purse = async (db, uid) => Number(await one(db, 'select gold::text from public.account_wallet where user_id = $1', [uid]));
const lit = (db, on = true) => db.query("update public.hr_flags set enabled = $1 where key = 'trade_jobs'", [on]);
const freshDay = (db, uid, slot = 0) => db.query('update public.player_state set work_day = null, work_ms = 0 where user_id = $1 and slot = $2', [uid, slot]);

async function makeHero(db, uid = null, slot = 0) {
  const u = uid || nextUid();
  if (!uid) {
    await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [u]);
    await db.query('insert into public.profiles (id, display_name) values ($1, $2) on conflict (id) do update set display_name = excluded.display_name', [u, 'Maker ' + seq]);
  }
  const n = seq * 7 + slot;
  const name = 'Maker' + String.fromCharCode(97 + (n % 26)) + String.fromCharCode(97 + Math.floor(n / 26) % 26) + String.fromCharCode(97 + slot);
  await clear(db);
  if (slot > 0) await pressMade((sql) => db.query(sql), u);
  const h = await as(db, u, 'select public.hr_create_hero($1, $2, $3::jsonb, $4::uuid)', [slot, name, COLORS, idem()]);
  if (!h || h.ok !== true) throw Object.assign(new Error('hr_create_hero refused: ' + js(h)), { harness: true });
  await db.query('update public.player_state set premium_until = null where user_id = $1', [u]);
  await freshDay(db, u, slot);
  return u;
}

/* A real viewed CharacterSession: every rpc is the real verb as `authenticated`; hr_load calls are counted. */
function viewedClient(db, uid, slot = 0) {
  const calls = [];
  const server = {
    rpc: async (name, args) => {
      calls.push(name);
      await clear(db);
      const keys = Object.keys(args);
      const body = await as(db, uid, `select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as r`,
        keys.map((k) => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k])));
      return { ok: true, status: 200, body, closed: false };
    },
    accrue: async () => ({ ok: false, status: 0, error: 'network' }),
  };
  const cs = new CharacterSession({ slot, uid, server, viewed: true, setTimer: () => 0, clearTimer: () => {}, now: () => Date.now() });
  return { cs, calls, account: { server } };
}
async function loadClient(db, c, uid, slot = 0) {
  await clear(db);
  const env = await as(db, uid, 'select public.hr_state_of($1, $2) as r', [uid, slot]);
  await c.cs.load(env);
}

/* The goods a settled job landed, from the server's rows (Storage is the face's Plain; company_stock its Fine and Master). */
async function landed(db, uid, job) {
  const r = (await q(db, 'select result, end_reason from public.trade_jobs where id = $1', [job.id]))[0];
  return { end: r && r.end_reason, result: r && r.result, plain: await bank(db, uid, job.face), fine: await stockOf(db, uid, job.face, 1),
    master: await stockOf(db, uid, job.face, 2), xp: await tradeXp(db, uid, job.trade),
    work: (await q(db, 'select work_day::text as d, work_ms::text as ms from public.player_state where user_id = $1 and slot = 0', [uid]))[0] };
}
/* What settleJob says the job lands, at its true end (its count's time, or the day's stop): the GOODS, each made set its recipe's `out`
   (1110-meal-set-makes-a-kit.sql, core/trades.js setGoods: a Cook Shrimp set is 146 Cooked Shrimp), and the sets made beside them. */
function expected(job, elapsedMs) {
  const s = T.settleJob(CAT.kinds[job.kind], job.rung, job.level, { count: job.count, elapsedMs, seed: Number(job.seed) });
  const out = (RECIPES.find((r) => r.id === job.recipe) || { out: 1 }).out;
  return s && { ...s, plain: s.plain * out, fine: s.fine * out, master: s.master * out, sets: s.plain + s.fine + s.master, out };
}
/* The job's true end on the server: its count's time, cut by the day's stop from its start (the twin's own reading). */
async function trueEnd(db, job) {
  const stop = msOf(await one(db, 'select public.hr_trade_work_stop($1, $2, $3::timestamptz)::text', [job.user_id, job.slot, job.started_at]));
  const b = T.jobBound(CAT.kinds[job.kind], job.rung, job.level, { count: job.count, elapsedMs: 1e12 });
  return Math.min(new Date(job.started_at).getTime() + b.spentMs, stop);
}

const ARMS = {
  async 'TJ-DATA'(db) {
    const p = [];
    const rows = await q(db, 'select recipe, kind, trade, band, rung, r_level, face, inputs, imbue from public.hr_trade_recipes order by recipe');
    if (rows.length !== RECIPES.length) p.push('the server holds ' + rows.length + ' recipes, jobRecipes ' + RECIPES.length);
    for (const r of RECIPES) {
      const s = rows.find((x) => x.recipe === r.id);
      if (!s || s.kind !== r.kind || s.trade !== r.trade || s.band !== r.band || s.rung !== r.rung || s.r_level !== r.R || s.face !== r.face
          || js(Object.entries(s.inputs).sort()) !== js(Object.entries(r.inputs).sort())) p.push(r.id + ' is ' + js(s) + ' on the server, ' + js(r) + ' in JS');
      for (const id of [r.face, ...Object.keys(r.inputs)]) {
        if (!ITEMS[id]) p.push(r.id + ': ' + id + ' is no ITEMS row');
        if (!(await one(db, 'select count(*)::int from public.hr_items where item_id = $1', [id]))) p.push(r.id + ': ' + id + ' is no hr_items row');
      }
      if (r.imbue) {
        const want = imbueRecipe(r.imbue);
        const parts = Object.keys(want.inputs);
        const rem = Object.keys(r.inputs).filter((k) => !parts.includes(k));
        if (parts.some((k) => r.inputs[k] !== want.inputs[k]) || rem.length !== 1 || r.inputs[rem[0]] !== want.remains || r.band !== T.bandOf(want.band) || r.face !== want.item) {
          p.push(r.id + ' takes ' + js(r.inputs) + ' at band ' + r.band + '; imbueRecipe says ' + js(want));
        }
      }
    }
    for (const [g, d] of Object.entries(DANGER_GROUNDS)) {
      const b = await one(db, 'select band from public.hr_trade_ground_bands where hunt_id = $1', [g]);
      if (b !== Math.floor(d.gearLevel / GEAR_STEPS.tierSteps)) p.push(g + ' is band ' + b + ' on the server');
    }
    return p;
  },

  async 'TJ-TWIN'(db) {
    const p = [];
    /* mulberry32's draws, a run from a spread of seeds */
    for (const seed of [0, 1, 7, 2147483647, 2147483648, 4294967295, 123456789]) {
      const next = mulberry32(seed);
      let a = seed >>> 0;
      for (let i = 0; i < 300; i++) {
        a = (a + 0x6D2B79F5) % 4294967296;
        const u = next();
        const s = Number(await one(db, 'select public.hr_trade_mulberry($1::bigint)::text', [a]));
        if (s !== u) { p.push('draw ' + i + ' from seed ' + seed + ' is ' + s + ' in SQL, ' + u + ' in JS'); break; }
      }
    }
    /* the roll: every recipe, Levels across its window, times from nothing to a long day, seeds across the range */
    let n = 0;
    for (const r of RECIPES) {
      const k = CAT.kinds[r.kind];
      for (const L of [r.R, r.R + 7, Math.min(99, r.R + 30)]) for (const elapsedMs of [0, 3 * MIN, 5 * HOUR + 17, 16 * HOUR]) {
        for (const seed of [3, 2654435761, 4000000000]) {
          const js0 = T.settleJob(k, r.rung, L, { count: 400, elapsedMs, seed });
          const s = await one(db, 'select public.hr_trade_roll($1, $2, $3, false, 0, 1000, 400, $4::bigint, $5::bigint)', [r.kind, r.rung, L, elapsedMs, seed]);
          n++;
          if (!s || s.attempts !== js0.attempts || s.plain !== js0.plain || s.fine !== js0.fine || s.master !== js0.master || s.returned !== js0.returned
              || s.xp !== js0.xp || s.spent_ms !== js0.spentMs) { p.push(r.id + ' L' + L + ' ' + elapsedMs + ' ms seed ' + seed + ': SQL ' + js(s) + ' JS ' + js(js0)); break; }
        }
      }
    }
    /* Mastery and a bench (a yield over 1000: returned sets, and Master first). QUALITY IS DARK as shipped (09 4.11 row 6): the server's
       switch is 0 and every roll lands Plain; the lit cascade is pinned with the switch lit in this arm's rolled-back transaction */
    if (Number(await one(db, 'select quality_live from public.hr_trade_levers')) !== 0) p.push('the server ships the quality switch lit');
    for (const lit of [false, true]) {
      await db.query('update public.hr_trade_levers set quality_live = $1', [lit ? 1 : 0]);
      for (const kind of ['arrow', 'meal', 'ore', 'imbuement']) for (const seed of [11, 99]) {
        const js0 = T.settleJob(CAT.kinds[kind], 1, 60, { mastery: true, benchPm: 100, count: 300, elapsedMs: 9 * HOUR, seed, quality: lit });
        const s = await one(db, 'select public.hr_trade_roll($1, 1, 60, true, 100, 1000, 300, $2::bigint, $3::bigint)', [kind, 9 * HOUR, seed]);
        if (!s || s.plain !== js0.plain || s.fine !== js0.fine || s.master !== js0.master || s.returned !== js0.returned) p.push(kind + ' with the Mastery, quality ' + (lit ? 'lit' : 'dark') + ': SQL ' + js(s) + ' JS ' + js(js0));
        if (!lit && s && (s.fine || s.master)) p.push(kind + ' rolls ' + s.fine + ' Fine and ' + s.master + ' Master with quality dark');
      }
    }
    await db.query('update public.hr_trade_levers set quality_live = 0');
    /* bandRung */
    for (const k of Object.values(CAT.kinds)) for (let band = 0; band <= 12; band++) {
      const s = await one(db, 'select public.hr_trade_band_rung($1, $2)', [k.id, band]);
      if (s !== T.bandRung(k, band)) { p.push(k.id + ' band ' + band + ': rung ' + s + ' in SQL, ' + T.bandRung(k, band) + ' in JS'); break; }
    }
    /* workStopMs over the hero's day states and times of day (the server's base and bought work, read the way the engine reads them) */
    const u = await makeHero(db);
    const today = msOf(at('00:00'));
    for (const hhmm of ['00:00', '06:30', '10:00', '17:59', '20:00', '23:59']) {
      await pin(db, at(hhmm));
      for (const [day, used] of [[null, 0], [DAY, 0], [DAY, 3 * HOUR], [DAY, 8 * HOUR], [new Date(today - DAY_MS).toISOString().slice(0, 10), 5 * HOUR]]) {
        await db.query('update public.player_state set work_day = $2::date, work_ms = $3 where user_id = $1 and slot = 0', [u, day, used]);
        const w = await one(db, 'select public.hr_work_state($1, 0)', [u]);
        const from = msOf(at(hhmm));
        const want = workStopMs({ dayMs: day ? msOf(day + 'T00:00:00Z') : today, usedMs: day ? used : 0, baseMs: w.base_ms, extraMs: w.extra_ms, todayMs: today }, from);
        const got = msOf(await one(db, 'select public.hr_trade_work_stop($1, 0, $2::timestamptz)::text', [u, new Date(from).toISOString()]));
        if (got !== want) p.push('the stop from ' + hhmm + ' with day ' + day + ' used ' + used + ' is ' + new Date(got).toISOString() + ' in SQL, ' + new Date(want).toISOString() + ' in JS');
      }
    }
    /* and with bought work in today's cap (one block: the stop moves by it today, not tomorrow) */
    await pin(db, at('10:00'));
    await db.query('update public.player_state set work_day = $2::date, work_ms = $3 where user_id = $1 and slot = 0', [u, DAY, 8 * HOUR]);
    await setPurse(db, u, 500000000);
    await clear(db);
    const wq = await one(db, "select public.hr_time_quote($1, 0, 'work')", [u]);
    const buy = wq && wq.available ? await as(db, u, "select public.hr_time_buy('work', 0, $1::bigint, $2::uuid) as r", [wq.price, idem()]) : null;
    if (!buy || buy.ok !== true) p.push('no work block to test the stop with: ' + js(wq) + ' ' + js(buy));
    const wb = await one(db, 'select public.hr_work_state($1, 0)', [u]);
    if (!(wb.extra_ms > 0)) p.push('the bought block is not in the day: ' + js(wb));
    for (const hhmm of ['10:00', '21:00']) {
      const from = msOf(at(hhmm));
      const want = workStopMs({ dayMs: today, usedMs: 8 * HOUR, baseMs: wb.base_ms, extraMs: wb.extra_ms, todayMs: today }, from);
      const got = msOf(await one(db, 'select public.hr_trade_work_stop($1, 0, $2::timestamptz)::text', [u, new Date(from).toISOString()]));
      if (got !== want) p.push('with a bought block the stop from ' + hhmm + ' is ' + new Date(got).toISOString() + ' in SQL, ' + new Date(want).toISOString() + ' in JS');
    }
    if (n < 500) p.push('the roll was swept at ' + n + ' points, under 500');
    return p;
  },

  async 'TJ-ORDER'(db) {
    const p = [];
    await pin(db, at('10:00'));
    const u = await makeHero(db);
    await setPurse(db, u, 50000000);
    /* THE CUT LIGHTS IT (1079-one-town-work-cut.sql's last statement, 09 4.17): the replayed chain ends lit; the dark arm turns it off */
    if ((await one(db, "select enabled::text from public.hr_flags where key = 'trade_jobs'")) !== 'true') p.push('the chain end leaves trade_jobs dark: the cut did not light it');
    await lit(db, false);
    const dark = await start(db, u, 'meal_b0', 1, 0);
    const darkRead = await quotes(db, u);
    if (!dark || dark.error !== 'not_open' || (await section(db, u)) !== null || !darkRead || darkRead.error !== 'not_open' || darkRead.recipes) {
      p.push('dark: the start answered ' + js(dark) + ', the section ' + js(await section(db, u)) + ' and the read ' + js(darkRead)); }
    await lit(db);
    const g0 = await purse(db, u);
    const ledger0 = Number(await one(db, 'select count(*)::text from public.player_ledger where user_id = $1', [u]));
    const want = (got, code, w) => { if (!got || got.error !== code) p.push(w + ' answered ' + js(got) + ', want ' + code); };
    want(await start(db, u, 'meal_b77', 1, 0), 'bad_recipe', 'no such recipe');
    /* busy: a hero at the Great Hearth's fuel run, the one town work the bench cut keeps (gather left hr_activities at 1085) */
    await db.query("update public.player_state set active_kind = 'artisan', active_id = 'fuel_bones' where user_id = $1 and slot = 0", [u]);
    want(await start(db, u, 'meal_b0', 1, 0), 'busy', 'a hero at the fuel run');
    await db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1 and slot = 0", [u]);
    want(await start(db, u, 'temper_kit_b1', 1, 1), 'rung_locked', 'Smithing 1 on the Iron salts');
    await db.query("insert into public.company_trade_xp (user_id, trade_id, xp) values ($1, 'smithing', (select xp from public.hr_trade_xp where level = 21))", [u]);
    await db.query('delete from public.hunt_density where user_id = $1', [u]);
    want(await start(db, u, 'temper_kit_b1', 1, 1), 'band_locked', 'band 1 with no depth record');
    await db.query('update public.player_state set work_day = $2::date, work_ms = $3 where user_id = $1 and slot = 0', [u, DAY, 8 * HOUR]);
    want(await start(db, u, 'meal_b0', 1, 0), 'work_cap', 'a used day');
    await freshDay(db, u);
    const cap = (await quote(db, u, 'meal_b0', null)).count_cap;
    want(await start(db, u, 'meal_b0', cap + 1, 0), 'count_cap', 'one past the day');
    const fee = Number((await quote(db, u, 'meal_b0', 3)).fee);
    want(await start(db, u, 'meal_b0', 3, fee + 1), 'quote_changed', 'a wrong fee');
    await db.query("delete from public.player_inventory where user_id = $1 and item_id = 'shrimp'", [u]);
    await setBank(db, u, 'shrimp', 2 * SH);
    want(await start(db, u, 'meal_b0', 3, fee), 'short_inputs', 'two shrimp for three');
    if (await purse(db, u) !== g0 || Number(await one(db, 'select count(*)::text from public.player_ledger where user_id = $1', [u])) !== ledger0
        || await openJob(db, u) || await bank(db, u, 'shrimp') !== 2 * SH) p.push('a refusal moved something');
    return p;
  },

  async 'TJ-BOTH'(db) {
    const p = [];
    await lit(db);
    for (const plan of [
      { recipe: 'meal_b0', at: '06:00', name: 'a whole-count Cook Shrimp' },
      /* a band 2 imbuement started from the read with 1 h of the day left: the read counts what the hour fits (1109), so the job ends on
         its own count, nothing unstarted and no fee back (QA pass 7: the read quoted a whole day and the day cut it short) */
      { recipe: 'imbuement_fire_ward_2', at: '09:00', used: 7 * HOUR, depth: 'hasks_ford', xp: { artificing: 0 }, name: 'a band 2 imbuement with an hour left' },
    ]) {
      await pin(db, at(plan.at));
      const u = await makeHero(db);
      await setPurse(db, u, 50000000);
      if (plan.used) await db.query('update public.player_state set work_day = $2::date, work_ms = $3 where user_id = $1 and slot = 0', [u, DAY, plan.used]);
      if (plan.depth) await db.query('insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) values ($1, 0, $2, 1, 10) on conflict (user_id, slot, hunt_id) do update set danger_held = 10', [u, plan.depth]);
      const r = RECIPES.find((x) => x.id === plan.recipe);
      for (const [item, per] of Object.entries(r.inputs)) await setBank(db, u, item, per * 400);
      /* THE PRESS: the window's quote, one RPC, its answer the envelope */
      const c = viewedClient(db, u);
      await loadClient(db, c, u);
      const row = ((await c.account.server.rpc('hr_trade_job_quotes', { p_slot: 0 })).body.recipes || []).find((x) => x.id === plan.recipe);
      if (!row || !row.quote || !row.quote.ok) { p.push(plan.name + ': the read offers ' + js(row)); continue; }
      const calls0 = c.calls.length;
      const ans = await startTradeJob(c.account, c.cs, row.id, row.quote.count, row.quote.fee);
      if (!ans.ok || c.calls.slice(calls0).join() !== 'hr_trade_job_start') { p.push(plan.name + ': the start answered ' + js(ans) + ' with calls ' + c.calls.slice(calls0)); continue; }
      const seen = c.cs.read('trade_jobs');
      if (!seen || !seen.job || seen.job.recipe !== plan.recipe) p.push(plan.name + ': the answer\'s envelope shows ' + js(seen && seen.job));
      const job = await openJob(db, u);
      const endMs = await trueEnd(db, job);
      const want = expected(job, endMs - new Date(job.started_at).getTime());
      await db.query('savepoint tj_door');
      /* (a) VIEWED: the window's Collect at the end */
      await pin(db, new Date(endMs).toISOString());
      const got = await endTradeJob(c.account, c.cs, false);
      const a = await landed(db, u, job);
      const shown = c.cs.read('trade_jobs');
      const last = ((await quotes(db, u)).last || {}).result;
      if (!shown || shown.job !== null) p.push(plan.name + ': after the Collect the envelope shows ' + js(shown && shown.job));
      await db.query('rollback to savepoint tj_door');
      /* (b) CLOSED: nothing from the browser; the server's sweep half an hour after the end */
      await pin(db, new Date(endMs + 30 * MIN).toISOString());
      const sw = await sweep(db);
      const b = await landed(db, u, job);
      await db.query('release savepoint tj_door');
      if (!got.ok) p.push(plan.name + ': the viewed Collect answered ' + js(got));
      if (!sw || sw.settled !== 1) p.push(plan.name + ': the sweep answered ' + js(sw));
      for (const [door, x] of [['viewed', a], ['closed', b]]) {
        if (x.plain !== want.plain || x.fine !== want.fine || x.master !== want.master || x.xp !== want.xp || x.result.attempts !== want.attempts) {
          p.push(plan.name + ', ' + door + ': landed ' + js(x) + ', settleJob on the seed says ' + js(want));
        }
      }
      if (js(a) !== js(b)) p.push(plan.name + ': the doors differ: viewed ' + js(a) + ', closed ' + js(b));
      if (plan.used && (a.end !== 'done' || a.result.refunded !== 0 || a.result.fee_refund !== 0 || job.count !== row.quote.count
          || a.work.ms !== String(plan.used + (endMs - new Date(job.started_at).getTime())) || !(endMs <= msOf(at(plan.at)) + HOUR))) {
        p.push(plan.name + ': the read quoted ' + js(row.quote) + ' and the job landed ' + js(a) + ': not what the hour fits');
      }
      if (!plan.used && a.end !== 'done') p.push(plan.name + ': ended ' + a.end);
      if (!last || last.attempts !== want.attempts || last.plain !== want.plain) p.push(plan.name + ': the read\'s last job is ' + js(last));
    }
    return p;
  },

  async 'TJ-COMPANY'(db) {
    const p = [];
    await lit(db);
    await pin(db, at('06:00'));
    const u = await makeHero(db);
    await makeHero(db, u, 1);
    await setPurse(db, u, 50000000);
    const r = RECIPES.find((x) => x.id === 'meal_b0');
    for (const [item, per] of Object.entries(r.inputs)) await setBank(db, u, item, per * 400);
    const skills = () => one(db, "select coalesce(jsonb_object_agg(slot || ':' || skill_id, xp), '{}'::jsonb) from public.player_skills where user_id = $1 and slot in (0, 1)", [u]);
    const before = js(await skills()), x0 = await tradeXp(db, u, r.trade);
    const jobs = [];
    for (const [slot, count] of [[0, 20], [1, 35]]) {
      const qt = await quote(db, u, r.id, count, slot);
      const st = await start(db, u, r.id, count, Number(qt && qt.fee), idem(), slot);
      if (!st || st.ok !== true) return ['hero ' + slot + ' could not start: ' + js(st) + ' on ' + js(qt)];
      jobs.push(await openJob(db, u, slot));
    }
    const ends = [await trueEnd(db, jobs[0]), await trueEnd(db, jobs[1])];
    const want = jobs.map((j, i) => Number(expected(j, ends[i] - new Date(j.started_at).getTime()).xp));
    await pin(db, new Date(ends[0]).toISOString());
    const got = await end(db, u, false, 0);
    const mid = await tradeXp(db, u, r.trade);
    await pin(db, new Date(ends[1] + 30 * MIN).toISOString());
    const sw = await sweep(db);
    const total = await tradeXp(db, u, r.trade);
    if (!got || got.ok !== true || !sw || sw.settled !== 1) p.push('viewed ' + js(got && got.error) + ', closed ' + js(sw));
    if (!(want[0] > 0 && want[1] > want[0])) p.push('CONTROL: the two jobs are not two different sums: ' + js(want));
    if (mid !== x0 + want[0] || total !== x0 + want[0] + want[1]) p.push('the company reads ' + x0 + ' -> ' + mid + ' -> ' + total + ', want +' + want.join(' +'));
    await makeHero(db, u, 2);
    for (const slot of [0, 1, 2]) {
      const t = ((await section(db, u, slot)) || {}).trades;
      if (!t || !t[r.trade] || Number(t[r.trade].xp) !== total) p.push('hero ' + slot + ' reads ' + js(t && t[r.trade]) + ', not the company\'s ' + total);
    }
    if (js(await skills()) !== before) p.push('a job moved a hero\'s own skill row');
    /* THE JOURNAL: what the append-only ledger says was credited, by trade, is the store, to the last point */
    const store = js(await one(db, "select coalesce(jsonb_object_agg(x.trade_id, x.xp), '{}'::jsonb) from public.company_trade_xp x where x.user_id = $1", [u]));
    const rows = await q(db, `select meta->>'job' as job, meta->>'trade' as trade, (meta->>'xp')::bigint::int as xp, xp as hero_xp, xp_in from public.player_ledger
      where user_id = $1 and meta->>'reason' = 'trade_xp' order by id`, [u]);
    const sums = {};
    for (const w of rows) sums[w.trade] = (sums[w.trade] || 0) + w.xp;
    if (store !== js(sums)) p.push('the store reads ' + store + ', the journal sums to ' + js(sums));
    for (const [i, j] of jobs.entries()) {
      const mine = rows.filter((w) => w.job === j.id);
      if (mine.length !== 1 || mine[0].trade !== j.trade || mine[0].xp !== want[i] || !(mine[0].xp > 0)) p.push('hero ' + i + '\'s job is journalled ' + js(mine) + ', want one row of ' + want[i] + ' ' + j.trade);
    }
    if (rows.length !== jobs.length || rows.some((w) => w.hero_xp !== null || w.xp_in !== null)) p.push('the trade XP rows are ' + js(rows));
    const kinds = await q(db, "select distinct gold_kind as k from public.player_ledger where user_id = $1 and meta->>'reason' = 'trade_fee' and gold <> 0", [u]);
    if (js(kinds.map((x) => x.k)) !== '["town_work"]') p.push('the jobs\' fees file as ' + js(kinds.map((x) => x.k)));
    return p;
  },

  async 'TJ-STOP'(db) {
    const p = [];
    await lit(db);
    await pin(db, at('10:00'));
    const u = await makeHero(db);
    await setPurse(db, u, 50000000);
    await setBank(db, u, 'shrimp', 500 * SH);
    await db.query("delete from public.player_inventory where user_id = $1 and item_id = 'shrimp'", [u]);
    const qd = await quote(db, u, 'meal_b0', null);
    const count = Number(qd.count_cap);
    const fee = Number((await quote(db, u, 'meal_b0', count)).fee);
    const g0 = await purse(db, u);
    const s1 = await start(db, u, 'meal_b0', count, fee);
    if (!s1 || s1.ok !== true || 'seed' in (s1.job || {})) p.push('the start answered ' + js(s1 && (s1.error || s1.job)));
    const job = await openJob(db, u);
    await pin(db, new Date(new Date(job.started_at).getTime() + HOUR).toISOString());
    const stop = await end(db, u, true);
    const want = expected(job, HOUR);
    if (!stop || stop.ok !== true || stop.end !== 'stop' || stop.attempts !== want.attempts || stop.plain !== want.plain || stop.fine !== want.fine
        || stop.refunded !== count - want.attempts) p.push('the stop answered ' + js(stop) + ', settleJob at 1 h says ' + js(want));
    if (await bank(db, u, 'shrimp') !== (500 - want.attempts) * SH) p.push('Storage holds ' + (await bank(db, u, 'shrimp')) + ' shrimp, want ' + (500 - want.attempts) * SH);
    const refund = await q(db, "select qty::int as n from public.player_ledger where user_id = $1 and meta->>'reason' = 'trade_refund' and meta->>'job' = $2", [u, job.id]);
    if (refund.length !== 1 || refund[0].n !== (count - want.attempts) * SH) p.push('the refund row is ' + js(refund));
    /* THE FEE OF EVERY SET NEVER ATTEMPTED comes back (09 4.11 row 5): fee - ceil(fee x attempted / count), one credit, journalled */
    const feeBack = fee - Math.ceil((fee * want.attempts) / count);
    const feeRows = await q(db, "select gold::text as g from public.player_ledger where user_id = $1 and meta->>'reason' = 'trade_fee_refund' and meta->>'job' = $2", [u, job.id]);
    if (!(feeBack > 0) || stop.fee_refund !== feeBack || feeRows.length !== 1 || Number(feeRows[0].g) !== feeBack) p.push('the stop gave back ' + js(stop && stop.fee_refund) + ' (rows ' + js(feeRows) + '), want ' + feeBack + ' of ' + fee);
    if (await purse(db, u) !== g0 - fee + feeBack) p.push('the purse reads ' + (await purse(db, u)) + ' after a stop, want ' + (g0 - fee + feeBack) + ' (only the attempted sets keep their fee)');
    const s2 = await start(db, u, 'meal_b0', 3, Number((await quote(db, u, 'meal_b0', 3)).fee));
    const job2 = await openJob(db, u);
    if (!s2 || s2.ok !== true || !job2 || job2.id === job.id || String(job2.seed) === String(job.seed)) p.push('the restart is ' + js(job2 && { id: job2.id }) + ': not a new job with a new seed');
    return p;
  },

  async 'TJ-LAND'(db) {
    const p = [];
    await lit(db);
    const land = (u, role) => as(db, u, 'select public.hr_trade_job_land(0) as r', [], role);
    const sums = async (u, job) => js5(sorted(await one(db, `select jsonb_object_agg(x.reason, x.n) from (select meta->>'reason' as reason,
      sum(case when meta->>'reason' = 'trade_xp' then (meta->>'xp')::bigint + (meta->>'worked_ms')::bigint else coalesce(qty, gold) end)::text as n
      from public.player_ledger where user_id = $1 and meta->>'job' = $2 group by 1) x`, [u, job.id])));
    /* a whole count to its end; a day's cap under way (work left for part of it); a Stop midway with sets handed back (a yield over 1000, which no
       shipped job has yet, is planted for that job alone); a job that misses, a refine at its own Level */
    const hard = RECIPES.find((x) => x.kind === 'bar' && T.jobBound(CAT.kinds[x.kind], x.rung, x.R, { count: 1, elapsedMs: 1e12 }).yieldPm < 1000);
    const yieldFn = String(await one(db, "select pg_get_functiondef(oid) from pg_proc where pronamespace = 'public'::regnamespace and proname = 'hr_trade_yield_pm'"));
    const PLANS = [{ name: 'to its end', recipe: 'meal_b0', level: 1, count: 14, used: 0 }, { name: 'to the day\'s cap', recipe: 'fish_b0', level: 1, count: 60, used: 6 * HOUR },
      { name: 'stopped', recipe: 'bar_b0', level: 99, count: 60, used: 0, stopAt: 0.7, back: true },
      { name: 'with misses', recipe: hard.id, level: hard.R, count: 60, used: 0 }];
    for (const [i, plan] of PLANS.entries()) {
      const out = [];
      if (plan.back) await db.exec(yieldFn.replace(/\$function\$[^]*\$function\$/, () => '$function$ begin return 1250; end $function$').replace(/LANGUAGE sql/i, 'LANGUAGE plpgsql'));
      for (const open of [true, false]) {
        await pin(db, at('10:00'));
        const u = await makeHero(db);
        await openAll(db, u);
        await setTrade(db, u, RECIPES.find((x) => x.id === plan.recipe).trade, plan.level);
        await setPurse(db, u, 50000000);
        for (const [item, per] of Object.entries(RECIPES.find((x) => x.id === plan.recipe).inputs)) await setBank(db, u, item, per * plan.count);
        await setBank(db, u, RECIPES.find((x) => x.id === plan.recipe).face, 0);
        await db.query('update public.player_state set work_day = $2::date, work_ms = $3 where user_id = $1 and slot = 0', [u, DAY, plan.used]);
        const fee = Number(await one(db, 'select public.hr_trade_job_fee(kind, band, $2)::text from public.hr_trade_recipes where recipe = $1', [plan.recipe, plan.count]));
        const st = await start(db, u, plan.recipe, plan.count, fee);
        if (!st || st.ok !== true) return ['harness: ' + plan.name + ' could not start: ' + js(st && { ...st, envelope: 0 })];
        await db.query('update public.trade_jobs set seed = $2 where user_id = $1', [u, 77001 + i]);
        const job = await openJob(db, u), t0 = new Date(job.started_at).getTime();
        const whole = await trueEnd(db, job), endMs = plan.stopAt ? Math.round(t0 + (whole - t0) * plan.stopAt) : whole;
        const bank0 = await bank(db, u, job.face);
        let asks = 0, tries = 0;
        if (open) {
          const c = viewedClient(db, u);
          for (const part of [0.01, 0.11, 0.112, 0.34, 0.35, 0.8, 0.97]) {
            const t = Math.round(t0 + (endMs - t0) * part);
            await pin(db, new Date(t).toISOString());
            await loadClient(db, c, u);
            const n0 = c.calls.length, held = openJobOf(c.cs);
            const doneNow = expected(job, t - t0).attempts;
            if (!held || !held.landed || held.landed.tries !== tries) { p.push(plan.name + ': the section says ' + js(held) + ', want ' + tries + ' tries landed'); break; }
            c.cs.serverNow = () => t + 1001;   // the client's own slack, so it asks on the very try the server has
            const asked = landDoneTries(c.account, c.cs);
            for (let k = 0; k < 200 && asked && openJobOf(c.cs) && openJobOf(c.cs).landed.tries === tries && doneNow > tries; k++) await new Promise((r) => setTimeout(r, 5));
            const mine = c.calls.slice(n0);
            if (doneNow > tries ? !asked || js(mine) !== '["hr_trade_job_land"]' : asked && doneNow === expected(job, t + 1001 - t0).attempts) p.push(plan.name + ' at ' + part + ': asked ' + asked + ' ' + js(mine) + ', ' + doneNow + ' tries done, ' + tries + ' landed');
            if (asked) asks++;
            await new Promise((r) => setTimeout(r, 20));
            tries = Math.max(tries, doneNow);
            const w = expected(job, t - t0), got = await bank(db, u, job.face) - bank0, after = openJobOf(c.cs);
            if (got !== w.plain || !after || after.landed.tries !== tries || after.landed.made !== got) p.push(plan.name + ' at ' + part + ': Storage gained ' + got + ', the section ' + js(after && after.landed) + ', settleJob says ' + w.plain + ' in ' + w.attempts + ' tries');
            const again = await land(u), v = js({ again: again && again.landed, bank: await bank(db, u, job.face) - bank0 });
            if (v !== js({ again: null, bank: got })) p.push(plan.name + ' at ' + part + ': asked again ' + v);
          }
          if (asks < 3) p.push('CONTROL: ' + plan.name + ' landed only ' + asks + ' times');
          if (i === 0) {
            const no = [await land(u, 'anon'), await as(db, u, 'select public.hr_trade_job_land(9) as r')];
            if (!(no[0] && /permission denied/.test(no[0].thrown || '')) || !no[1] || no[1].error !== 'bad_slot') p.push('anon and a wrong slot answer ' + js(no));
            const other = await makeHero(db), o = await land(other), mine = await openJob(db, u);
            if (!o || o.ok !== true || o.landed !== null || !mine || mine.landed.attempts !== tries) p.push('another account\'s ask answered ' + js(o && { ...o, envelope: 0 }));
          }
        }
        await pin(db, new Date(endMs + (plan.stopAt ? 0 : MIN)).toISOString());
        if (open && !plan.stopAt) {
          /* asked past the end, before the sweep: the job's own end is the last instant it pays for */
          await pin(db, new Date(endMs + 2 * HOUR).toISOString());
          await land(u);
          const g = await bank(db, u, job.face) - bank0, w = expected(job, endMs - t0).plain;
          if (g !== w) p.push(plan.name + ': a landing two hours past the end holds ' + g + ', the job ends at ' + w);
          await pin(db, new Date(endMs + MIN).toISOString());
        }
        if (plan.stopAt) await end(db, u, true); else await sweep(db);
        const got = await landed(db, u, job);
        if (!got.result) { p.push(plan.name + ': never settled'); break; }
        const want = expected(job, endMs - t0);
        if (got.plain - bank0 !== want.plain || got.result.attempts !== want.attempts) p.push(plan.name + (open ? ' open' : ' closed') + ': landed ' + js(got) + ', settleJob says ' + js(want));
        const ins = {};
        for (const item of Object.keys(job.inputs)) ins[item] = await bank(db, u, item);
        out.push(js5({ ...sorted(got), result: { ...got.result, job: 0 }, ins, purse: await purse(db, u), sums: await sums(u, job) }));
        if (plan.back && !(got.result.returned > 0)) p.push('CONTROL: the job handed no set back');
        if (plan.name === 'with misses' && !(got.result.sets < got.result.attempts)) p.push('CONTROL: the job that misses missed nothing');
      }
      if (plan.back) await db.exec(yieldFn);
      const at0 = [...(out[0] || '')].findIndex((c, k) => c !== (out[1] || '')[k]);
      if (out[0] !== out[1]) p.push(plan.name + ': open ...' + String(out[0]).slice(Math.max(0, at0 - 60), at0 + 120) + ' is not closed ...' + String(out[1]).slice(Math.max(0, at0 - 60), at0 + 120));
    }
    /* THE CATALOGUE CUT UNDER A RUNNING JOB: every later roll smaller. What landed stays, no try that landed is refunded, nothing goes under */
    await pin(db, at('10:00'));
    const u = await makeHero(db);
    await setPurse(db, u, 50000000);
    await setBank(db, u, 'shrimp', 14 * SH);
    await db.query("delete from public.player_inventory where user_id = $1 and item_id = 'shrimp'", [u]);
    await start(db, u, 'meal_b0', 14, Number((await quote(db, u, 'meal_b0', 14)).fee));
    const job = await openJob(db, u), t0 = new Date(job.started_at).getTime(), endMs = await trueEnd(db, job);
    await pin(db, new Date(t0 + (endMs - t0) * 0.6).toISOString());
    await clear(db);
    const l1 = await land(u), had = (await openJob(db, u)).landed, goods = await bank(db, u, job.face), xp = await tradeXp(db, u, job.trade);
    await db.query('savepoint tj_cut');
    await db.query('alter table public.hr_trade_kinds drop constraint hr_trade_kinds_check');
    await db.query("update public.hr_trade_kinds set own_uh = own_uh * 3 where kind = 'meal'");
    const stop = await end(db, u, true);
    const now = [await bank(db, u, job.face), await tradeXp(db, u, job.trade), await bank(db, u, 'shrimp')];
    await db.query('rollback to savepoint tj_cut');
    if (!l1 || !l1.landed || !(had.attempts > 4)) p.push('harness: the cut job landed ' + js(l1 && l1.landed));
    else if (!stop || stop.ok !== true || js(now) !== js([goods, xp, (14 - had.attempts) * SH]) || stop.refunded !== 14 - had.attempts) p.push('a catalogue cut under a job that landed ' + had.attempts + ' tries: the stop answered ' + js(stop && { ...stop, envelope: 0 }) + ', left ' + js(now) + ', want ' + js([goods, xp, (14 - had.attempts) * SH]));
    return p;
  },

  async 'TJ-NO-LIMIT'(db) {
    const p = [], lands = {};
    await lit(db);
    for (const door of ['closed', 'viewed']) {
      await pin(db, at('10:00'));
      const u = await makeHero(db);
      await setPurse(db, u, 500000000);
      await db.query('update public.player_state set work_day = $2::date, work_ms = $3 where user_id = $1 and slot = 0', [u, DAY, 10 * HOUR]);
      const most = await quote(db, u, 'log_b0', null), count = Number(most && most.count_cap);
      if (!(count > 0)) { p.push(door + ': after ten hours of work no job is offered: ' + js(most)); continue; }
      const s1 = await start(db, u, 'log_b0', count, Number((await quote(db, u, 'log_b0', count)).fee));
      if (!s1 || s1.ok !== true) { p.push(door + ': after ten hours of work the longest job (' + js(most) + ') answered ' + js(s1)); continue; }
      const job = await openJob(db, u), from = msOf(at('10:00')), ends = new Date(job.ends_at).getTime();
      if (!(ends - from > DAY_MS)) p.push(door + ': the longest job ends after ' + (ends - from) / HOUR + ' h, want over a day');
      await pin(db, new Date(from + 23 * HOUR).toISOString());
      await sweep(db);
      const soon = await end(db, u, false);
      if (!(await openJob(db, u)) || !soon || soon.error !== 'not_due') p.push(door + ': 23 hours in, the job was stopped: ' + js(soon));
      await pin(db, new Date(ends + MIN).toISOString());
      if (door === 'closed') await sweep(db); else await end(db, u, false);
      const got = await landed(db, u, job), want = expected(job, 1e12);
      lands[door] = js([got.result && got.result.attempts, got.end]);
      if (!got.result || got.end !== 'done' || got.result.attempts !== count || got.result.refunded !== 0 || want.attempts !== count) p.push(door + ': the longest job landed ' + js(got) + ', want its whole count of ' + count);
    }
    if (lands.closed !== lands.viewed) p.push('closed it landed ' + lands.closed + ', with the page open ' + lands.viewed);
    const u = await makeHero(db), base = () => one(db, 'select public.hr_work_base_ms($1::uuid, 0)::text', [u]), free = await base();
    await db.query("update public.player_state set premium_until = now() + interval '30 days' where user_id = $1", [u]);
    if (await base() !== free) p.push('Premium makes a longer day: ' + free + ' and ' + await base());
    return p;
  },

  async 'TJ-DAY'(db) {
    const p = [];
    await lit(db);
    await pin(db, at('10:00'));
    const u = await makeHero(db);
    await setPurse(db, u, 500000000);
    await setBank(db, u, 'shrimp', 1000 * SH);
    await db.query('update public.player_state set work_day = $2::date, work_ms = $3 where user_id = $1 and slot = 0', [u, DAY, 6 * HOUR]);
    const count = Number((await quote(db, u, 'meal_b0', null)).count_cap);
    const s1 = await start(db, u, 'meal_b0', count, Number((await quote(db, u, 'meal_b0', count)).fee));
    if (!s1 || s1.ok !== true) { p.push('the start answered ' + js(s1)); return p; }
    const job = await openJob(db, u);
    if (new Date(job.ends_at).getTime() !== msOf(at('12:00'))) p.push('a job with 2 h of the day left ends at ' + job.ends_at);
    /* a work block bought under it: its end moves, so the sweep at the old end finds it not due */
    await clear(db);
    const wq = await one(db, "select public.hr_time_quote($1, 0, 'work')", [u]);
    const buy = wq && wq.available ? await as(db, u, "select public.hr_time_buy('work', 0, $1::bigint, $2::uuid) as r", [wq.price, idem()]) : null;
    if (!buy || buy.ok !== true) { p.push('the work block could not be bought: ' + js(wq) + ' ' + js(buy)); return p; }
    await pin(db, at('12:00'));
    const early = await sweep(db);
    const still = await openJob(db, u);
    if (!early || early.settled !== 0 || !still || new Date(still.ends_at).getTime() <= msOf(at('12:00'))) {
      p.push('the sweep at the old end answered ' + js(early) + ', the job ' + js(still && still.ends_at));
      return p;
    }
    const endMs = await trueEnd(db, still);
    await pin(db, new Date(endMs + MIN).toISOString());
    await sweep(db);
    const got = await landed(db, u, job);
    const want = expected(job, endMs - new Date(job.started_at).getTime());
    if (got.result.attempts !== want.attempts || got.plain !== want.plain) p.push('the lengthened job landed ' + js(got) + ', settleJob says ' + js(want));
    if (got.end !== (endMs < msOf(at('14:00')) ? 'done' : 'work_cap')) p.push('the lengthened job ended ' + got.end);
    /* a job the day's cap ends gives back the fee of its unattempted sets too (the fee is the sink on goods made, 09 4.11 row 5) */
    const fee = Number(job.fee), feeBack = fee - Math.ceil((fee * want.attempts) / job.count);
    const feeRow = await one(db, "select coalesce(sum(gold), 0)::text from public.player_ledger where user_id = $1 and meta->>'reason' = 'trade_fee_refund' and meta->>'job' = $2", [u, job.id]);
    if (got.end === 'work_cap' && (!(feeBack > 0) || Number(feeRow) !== feeBack || got.result.fee_refund !== feeBack)) p.push('the day\'s cap gave back ' + feeRow + ' of the fee, want ' + feeBack);
    /* the day spent: the 6 h before it and the job's own span (to the bought block's end, 14:00) */
    const spent = 6 * HOUR + (endMs - new Date(job.started_at).getTime());
    if (got.work.d !== DAY || got.work.ms !== String(spent)) p.push('the work day reads ' + js(got.work) + ', want ' + spent + ' ms on ' + DAY);
    return p;
  },

  /* THE STANDING WORK RULE BUYS FOR A RUNNING JOB (09 4.11 row 7), with nothing awake but the server: the hero sets the rule (its one
     client verb), starts a whole day's job on the day's last minutes, and the cron's own sweep buys the block; the job's end moves out by
     the block and the job then lands the bought time's attempts. With no job the rule buys nothing (not working) */
  async 'TJ-RULE'(db) {
    const p = [];
    await lit(db);
    await pin(db, at('10:00'));
    const u = await makeHero(db);
    await setPurse(db, u, 500000000);
    await setBank(db, u, 'shrimp', 2000 * SH);
    const lead = Number(await one(db, "select lead_min::bigint * 60000 from public.hr_time_blocks where kind = 'work'"));
    const block = Number(await one(db, "select block_min::bigint * 60000 from public.hr_time_blocks where kind = 'work'"));
    const base = Number((await one(db, 'select public.hr_work_state($1, 0)', [u])).base_ms);
    await db.query('update public.player_state set work_day = $2::date, work_ms = $3 where user_id = $1 and slot = 0', [u, DAY, base - lead / 2]);
    await clear(db);
    const set = await as(db, u, "select public.hr_time_auto_set('work', 0, 1, null, $1::uuid) as r", [idem()]);
    if (!set || set.ok !== true) { p.push('the rule could not be set: ' + js(set)); return p; }
    const autoRows = async () => Number(await one(db, "select count(*)::text from public.player_ledger where user_id = $1 and intent like 'time\\_buy:work:%' and meta->>'auto' = 'true'", [u]));
    await one(db, 'select public.hr_time_auto_sweep(50)');
    if (await autoRows() !== 0) p.push('the rule bought a block for a hero with no job');
    const count = Number((await quote(db, u, 'meal_b0', null)).count_cap);
    const s1 = await start(db, u, 'meal_b0', count, Number((await quote(db, u, 'meal_b0', count)).fee));
    if (!s1 || s1.ok !== true) { p.push('the start answered ' + js(s1)); return p; }
    const job = await openJob(db, u);
    const end0 = new Date(job.ends_at).getTime();
    if (end0 !== msOf(at('10:00')) + lead / 2) p.push('a whole day\'s job on the day\'s last ' + lead / 2 / MIN + ' minutes ends at ' + job.ends_at);
    const sw = await one(db, 'select public.hr_time_auto_sweep(50)');
    if (!sw || sw.bought !== 1 || await autoRows() !== 1) { p.push('the cron\'s sweep did not buy for the running job: ' + js(sw)); return p; }
    /* the server's own reading of the job (the section the Work window paints) has the block's end */
    const sec = await section(db, u);
    const end1 = sec && sec.job ? new Date(sec.job.ends_at).getTime() : 0;
    if (end1 !== end0 + block) p.push('after the bought block the job ends at ' + js(sec && sec.job && sec.job.ends_at) + ', want ' + new Date(end0 + block).toISOString());
    /* the rule's count is spent: the next minute buys nothing more */
    await one(db, 'select public.hr_time_auto_sweep(50)');
    if (await autoRows() !== 1) p.push('a rule of one bought a second block');
    /* the browser closed through the bought time: the trade sweep lands the job at its new end, the bought time's attempts included */
    await pin(db, new Date(end1 + MIN).toISOString());
    await sweep(db);
    const got = await landed(db, u, job);
    const want = expected(job, end1 - new Date(job.started_at).getTime());
    if (!got.result || got.result.attempts !== want.attempts || got.plain !== want.plain || got.end !== 'work_cap') p.push('the job landed ' + js(got.result) + ', settleJob through the bought block says ' + js(want));
    return p;
  },

  /* THE UTC MIDNIGHT (lane/k1-server-fixes). (1) 1073's own §9 self-check, run on the server clock pinned at the instants of the day
     that decide its answers: it must complete at every one, so a real apply is never refused by the hour it runs. 23:59:58 is the
     rehearsal's red (45958061052: the job's day ends before its last minutes of work, so it runs on into the next UTC day and wants no
     block); 21:52 is the second hour the old check read wrong (today can still use a whole block, so the rule buys it). (2) A JOB KEEPS
     ITS OWN DAY'S BOUGHT BLOCKS AFTER MIDNIGHT: read on the next UTC day (the sweep, a Collect, the section), its stop is the day it
     started on, that day's blocks included, the same as before midnight; both doors land the bought time's attempts */
  async 'TJ-MIDNIGHT'(db) {
    const p = [];
    const text = SQL_1073;
    const s9 = text.indexOf('-- ── §9 SELF-CHECK');
    const from = s9 < 0 ? -1 : text.indexOf('\ndo $$', s9);
    const to = text.lastIndexOf('end $$;');
    if (from < 0 || to < from) throw Object.assign(new Error('the §9 self-check block is not found in 1073-k1-job-slice.sql'), { harness: true });
    const check = text.slice(from + 1, to + 'end $$;'.length);
    for (const t of ['23:59:58', '23:56:00', '21:52:00', '22:30:00', '10:00:00', '00:00:02']) {
      await db.query('savepoint tj_s9');
      await pin(db, DAY + 'T' + t + 'Z');
      try { await db.exec(check); } catch (e) { p.push('1073\'s §9 self-check run at ' + t + ' UTC raised: ' + String(e.message).split('\n')[0].slice(0, 300)); }
      await db.query('rollback to savepoint tj_s9');
    }
    await lit(db);
    const next = new Date(msOf(DAY + 'T00:00:00Z') + DAY_MS).toISOString().slice(0, 10);
    const buyBlock = async (u) => {
      await clear(db);
      const wq = await one(db, "select public.hr_time_quote($1, 0, 'work')", [u]);
      const buy = wq && wq.available ? await as(db, u, "select public.hr_time_buy('work', 0, $1::bigint, $2::uuid) as r", [wq.price, idem()]) : null;
      return buy && buy.ok === true ? null : js(wq) + ' ' + js(buy);
    };
    for (const plan of [
      /* a block bought in the morning, a whole day's job started at 15:00: midnight comes before the day's 10 h (8 free and the
         block) are used, so the job runs on into the next UTC day's fresh cap and its whole count fits */
      { name: 'a job the morning\'s block carries past midnight', buyAt: '09:00', startAt: '15:00', used: 0, seen: [next + 'T00:30:00Z'] },
      /* the day used past its free hours, a block bought at the start: the day's cap ends the job an hour later, and the sweep is
         busy until after midnight; the next day's first block, bought before the collect, is that day's and never reaches back */
      { name: 'a job its block ran to 20:00, collected after midnight', buyAt: '19:00', startAt: '19:00', used: 9 * HOUR, seen: [], late: next + 'T00:10:00Z', nextBlock: true },
    ]) {
      await pin(db, at(plan.buyAt));
      const u = await makeHero(db);
      await setPurse(db, u, 500000000);
      await setBank(db, u, 'shrimp', 2000 * SH);
      if (plan.used) await db.query('update public.player_state set work_day = $2::date, work_ms = $3 where user_id = $1 and slot = 0', [u, DAY, plan.used]);
      const why = await buyBlock(u);
      if (why) { p.push(plan.name + ': no work block to buy: ' + why); continue; }
      await pin(db, at(plan.startAt));
      const count = Number((await quote(db, u, 'meal_b0', null)).count_cap);
      const s1 = await start(db, u, 'meal_b0', count, Number((await quote(db, u, 'meal_b0', count)).fee));
      if (!s1 || s1.ok !== true) { p.push(plan.name + ': the start answered ' + js(s1)); continue; }
      const job = await openJob(db, u);
      const endMs = await trueEnd(db, job);
      const ends0 = new Date(job.ends_at).getTime();
      if (endMs !== ends0) p.push(plan.name + ': on its own day the job ends at ' + new Date(endMs).toISOString() + ', its row says ' + job.ends_at);
      if (!plan.used && !(endMs > msOf(next + 'T00:00:00Z'))) p.push(plan.name + ': the job ends at ' + new Date(endMs).toISOString() + ', not past midnight');
      /* the server's reading after midnight, before the end: the same end (the section the Work window paints) */
      for (const iso of plan.seen) {
        await pin(db, iso);
        const sec = await section(db, u);
        const e1 = sec && sec.job ? new Date(sec.job.ends_at).getTime() : 0;
        if (e1 !== ends0 || sec.job.due) p.push(plan.name + ': at ' + iso + ' the section says the job ends ' + js(sec && sec.job && sec.job.ends_at) + ' (due ' + js(sec && sec.job && sec.job.due) + '), before midnight ' + job.ends_at);
      }
      const want = expected(job, ends0 - new Date(job.started_at).getTime());
      const collectAt = plan.late || new Date(ends0 + 30 * MIN).toISOString();
      if (plan.nextBlock) {
        await pin(db, collectAt);
        const why2 = await buyBlock(u);
        if (why2) p.push(plan.name + ': the next day\'s block could not be bought: ' + why2);
      }
      await db.query('savepoint tj_mid');
      await pin(db, collectAt);
      const got = await end(db, u, false);
      const a = await landed(db, u, job);
      await db.query('rollback to savepoint tj_mid');
      await pin(db, collectAt);
      const sw = await sweep(db);
      const b = await landed(db, u, job);
      await db.query('release savepoint tj_mid');
      if (!got || got.ok !== true) p.push(plan.name + ': the Collect after midnight answered ' + js(got));
      if (!sw || sw.settled !== 1) p.push(plan.name + ': the sweep after midnight answered ' + js(sw));
      for (const [door, x] of [['viewed', a], ['closed', b]]) {
        if (!x.result || x.result.attempts !== want.attempts || x.plain !== want.plain || x.xp !== want.xp) {
          p.push(plan.name + ', ' + door + ': landed ' + js(x.result) + ', the job\'s own day (its bought block in it) says ' + js(want));
        }
      }
      if (js(a) !== js(b)) p.push(plan.name + ': the doors differ: viewed ' + js(a) + ', closed ' + js(b));
      if (plan.used && (!a.work || a.work.d !== DAY || a.work.ms !== String(plan.used + (ends0 - new Date(job.started_at).getTime())))) {
        p.push(plan.name + ': the work day reads ' + js(a.work) + ', want ' + (plan.used + ends0 - new Date(job.started_at).getTime()) + ' ms on ' + DAY);
      }
    }
    return p;
  },

  /* A BAND OPENS ON A DEPTH RECORD AT THAT BAND OR DEEPER (the designer, HANDOFFS 2026-11-27 designer-kit-band1 item 4): a company whose
     only record is band 3's starts a band 1 job and quotes a band 2 one; a company whose only record is band 1's is band_locked at 3 */
  async 'TJ-BAND'(db) {
    const p = [];
    await lit(db);
    await pin(db, at('10:00'));
    const deep = await one(db, 'select hunt_id from public.hr_trade_ground_bands where band = 3 order by hunt_id limit 1');
    const shallow = await one(db, 'select hunt_id from public.hr_trade_ground_bands where band = 1 order by hunt_id limit 1');
    if (!deep || !shallow) throw Object.assign(new Error('no band 1 or band 3 ground in hr_trade_ground_bands'), { harness: true });
    const record = (u, g) => db.query('insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) values ($1, 0, $2, 1, 10) on conflict (user_id, slot, hunt_id) do update set danger_held = 10', [u, g]);
    const open = async (u, b) => one(db, 'select public.hr_trade_band_open($1, $2)', [u, b]);
    const a = await makeHero(db);
    await setPurse(db, a, 50000000);
    await db.query('delete from public.hunt_density where user_id = $1', [a]);
    await record(a, deep);
    for (const [b, want] of [[0, true], [1, true], [2, true], [3, true], [4, false]]) {
      if (await open(a, b) !== want) p.push('a band 3 record ' + (want ? 'does not open' : 'opens') + ' band ' + b);
    }
    await db.query("insert into public.company_trade_xp (user_id, trade_id, xp) values ($1, 'mining', (select xp from public.hr_trade_xp where level = 11))", [a]);
    const q1 = await quote(db, a, 'ore_b1', 1);
    const s1 = q1 && q1.ok ? await start(db, a, 'ore_b1', 1, Number(q1.fee)) : q1;
    if (!s1 || s1.ok !== true || !(await openJob(db, a))) p.push('Mine Iron Ore (band 1) on a band 3 record answered ' + js(s1 && (s1.ok ? s1.job : s1)));
    const q2 = await quote(db, a, 'imbuement_fire_ward_2', 1);
    if (!q2 || q2.ok !== true) p.push('Make Fire Ward II (band 2) on a band 3 record quotes ' + js(q2));
    const b = await makeHero(db);
    await setPurse(db, b, 50000000);
    await db.query('delete from public.hunt_density where user_id = $1', [b]);
    await record(b, shallow);
    if (await open(b, 1) !== true || await open(b, 2) !== false) p.push('a band 1 record opens band 1 ' + (await open(b, 1)) + ', band 2 ' + (await open(b, 2)));
    const s3 = await start(db, b, 'imbuement_might_3', 1, 1);
    if (!s3 || s3.error !== 'band_locked' || s3.band !== 5) p.push('Make Might III (band 5) on a band 1 record answered ' + js(s3));
    return p;
  },

  /* THE QUOTE IS WHAT THE TIME LEFT FITS (QA pass 7 items 1 and 2; 1109-job-quote-time-left.sql). With 1 h 26 m of work left each row
     counts the tries those minutes fit (core/trades.js over the time left), its fee is theirs and `made` is what they should make (a
     miss makes nothing, a meal set an hour of goods); the press of the row ends on its own count: nothing unstarted, no fee back, the
     purse charged exactly the quote. A standing work rule's block counts (rule_ms) and the job it starts wants that block. Under one
     try of time left the row is shut work_cap with need_ms. */
  async 'TJ-TIME'(db) {
    const p = [];
    await lit(db);
    await pin(db, at('10:00'));
    const left = 86 * MIN;
    const hero = async () => {
      const u = await makeHero(db);
      await setPurse(db, u, 200000);
      await db.query('delete from public.player_inventory where user_id = $1', [u]);
      await setBank(db, u, 'shrimp', 300 * SH);
      const w = await one(db, 'select public.hr_work_state($1, 0)', [u]);
      await db.query('update public.player_state set work_day = $2::date, work_ms = $3 where user_id = $1 and slot = 0', [u, DAY, Number(w.base_ms) - left]);
      return u;
    };
    const wantRow = (rec, lv, ms) => {
      const k = CAT.kinds[rec.kind], fits = T.jobBound(k, rec.rung, lv, { count: 100000, elapsedMs: ms }).attempts, y = T.yieldPm(lv, rec.R);
      return { fits, fee: T.jobFee(k, rec.band, fits), made: Math.floor((fits * (k.stage === 'gather' ? y : Math.min(y, 1000)) * rec.out + 500) / 1000),
        spent: T.jobBound(k, rec.rung, lv, { count: fits, elapsedMs: 1e12 }).spentMs };
    };
    /* (1) the QA repro: Cook Shrimp and the three gather rows it named */
    const u = await hero();
    for (const id of ['meal_b0', 'fish_b0', 'log_b0', 'rune_stone_b0']) {
      const rec = RECIPES.find((x) => x.id === id);
      const qt = ((await rowOf(db, u, id)) || {}).quote;
      const w = qt && qt.ok ? wantRow(rec, qt.level, left) : null;
      if (!w || qt.count !== w.fits || qt.fee !== w.fee || qt.made !== w.made || qt.rule_ms !== 0 || !(qt.count < qt.count_cap) || qt.spent_ms !== w.spent
          || msOf(qt.ends_at) > msOf(at('10:00')) + left || qt.made > qt.count * rec.out) {   // a sure first rung makes every set (lane/first-hour-rulings)
        p.push(id + ' with ' + left / MIN + ' min left quotes ' + js(qt) + ', want ' + js(w));
      }
    }
    /* (2) the row's press: the job ends on its own count, and the purse pays exactly the quote */
    const row = await rowOf(db, u, 'meal_b0');
    const g0 = await purse(db, u);
    const s1 = row && row.quote && row.quote.ok ? await start(db, u, 'meal_b0', row.quote.count, row.quote.fee) : null;
    if (!s1 || s1.ok !== true) return [...p, 'the row\'s press answered ' + js(s1 && (s1.error || s1.job))];
    const job = await openJob(db, u);
    const endMs = await trueEnd(db, job);
    await pin(db, new Date(endMs + MIN).toISOString());
    await sweep(db);
    const got = await landed(db, u, job);
    const want = expected(job, endMs - new Date(job.started_at).getTime());
    if (got.end !== 'done' || got.result.refunded !== 0 || got.result.fee_refund !== 0 || got.result.attempts !== row.quote.count
        || got.plain !== want.plain || got.result.sets !== want.sets || await purse(db, u) !== g0 - row.quote.fee) {
      p.push('the row ' + js(row.quote) + ' landed ' + js(got.result) + ' with the purse ' + (g0 - (await purse(db, u))) + ' down: not the quote');
    }
    /* (3) THE RULE: one block a day; the read counts it, and the job it starts wants it (so the cron buys it: TJ-RULE) */
    await pin(db, at('10:00'));
    const v = await hero();
    await clear(db);
    const set = await as(db, v, "select public.hr_time_auto_set('work', 0, 1, null, $1::uuid) as r", [idem()]);
    if (!set || set.ok !== true) return [...p, 'the rule could not be set: ' + js(set)];
    const block = Number(await one(db, "select block_min::bigint * 60000 from public.hr_time_blocks where kind = 'work'"));
    const rq = ((await rowOf(db, v, 'meal_b0')) || {}).quote;
    const rw = rq && rq.ok ? wantRow(RECIPES.find((x) => x.id === 'meal_b0'), rq.level, left + block) : null;
    if (!rw || rq.count !== rw.fits || rq.rule_ms !== Math.max(0, rw.spent - left) || !(rq.rule_ms > 0)) p.push('with a rule of one block the row quotes ' + js(rq) + ', want ' + js(rw));
    else {
      const s2 = await start(db, v, 'meal_b0', rq.count, rq.fee);
      if (!s2 || s2.ok !== true || !(await one(db, 'select public.hr_trade_job_wants_block($1, 0)', [v]))) p.push('the rule\'s row started ' + js(s2 && (s2.error || s2.job)) + ' and wants no block');
    }
    /* (4) a minute left: under one try of Cook Shrimp */
    const x = await hero();
    const w0 = await one(db, 'select public.hr_work_state($1, 0)', [x]);
    await db.query('update public.player_state set work_ms = $2 where user_id = $1 and slot = 0', [x, Number(w0.base_ms) - MIN]);
    const tq = ((await rowOf(db, x, 'meal_b0')) || {}).quote;
    const one1 = T.jobBound(CAT.kinds.meal, RECIPES.find((r) => r.id === 'meal_b0').rung, 1, { count: 1, elapsedMs: 1e12 }).spentMs;
    if (!tq || tq.ok !== false || tq.error !== 'work_cap' || tq.need_ms !== one1 || tq.left_ms !== MIN) p.push('a minute left quotes ' + js(tq) + ', want work_cap needing ' + one1);
    return p;
  },

  /* ONE MEAL-LINE SET MAKES A KIT (QA pass 7 item 5; the designer's ruling; 1110-meal-set-makes-a-kit.sql, core/trades.js setGoods).
     (1) every recipe's set goods: a meal or a drink round(refRestore x split / its face's restore), a material one catalogue unit of what
     its consumer spends (lane/job-input-ratio, Catch Shrimp 146), every other kind 1, the server's row
     the same; (2) THE RULING'S TEST: at every band one set's fee a use is under the store's use price there (with one good a set it is
     far over: the control); (3) no set's goods sell to the NPC for more than the set's fee and inputs (the server's vendor values);
     (4) the settle: a Cook Shrimp job lands 146 a made set, a Catch Shrimp job 146 */
  async 'TJ-KIT'(db) {
    const p = [];
    const rows = await q(db, 'select recipe, out from public.hr_trade_recipes');
    let meals = 0, charges = 0;
    for (const r of RECIPES) {
      const k = KINDS[r.kind], c = CONSUMABLES[r.face];
      /* lane/kit-sizes: a charge lands the shots an hour spends, by its ammoPerShot (a whetstone wears 0.02 a swing); a free shot (Bronze
         Arrows, 0) at its kind's least spent rate, so it lands what its neighbours do (QA pass 14: one arrow a set sold at 226 gp) */
      const rate = (f) => Number(ITEMS[f] && ITEMS[f].ammoPerShot) || 0;
      const spent = (KIT_FACES[r.kind] || []).map(rate).filter((x) => x > 0);
      const per = rate(r.face) || (spent.length ? Math.min(...spent) : 0);
      /* lane/job-input-ratio: a material lands one catalogue unit of what its consumer spends (Catch Shrimp 146, Mine Rune Essence 50) */
      /* a recipe that takes a share of it as the first band's good (KINDS `early`, 09 4.23) stood for a whole set of it: a drink its own hour's count, a bar or a plank both faces' */
      const hourOf = (x) => Math.max(1, Math.round((STORE_KIT.refRestore * KINDS[x.kind].split) / CONSUMABLES[x.face].amount));
      const setOf = (x, face) => (!x.early ? x.inputs[face] : KINDS[x.kind].line === 'meal' ? hourOf(x) : Object.values(x.inputs).reduce((a, n) => a + n, 0));
      const unit = CAT.named.flatMap((nm) => nm.inputs.filter((i) => i.face === r.face).map((i) => setOf(RECIPES.find((x) => x.id === nm.id) || { inputs: {} }, r.face) / i.n)).find((x) => x > 0);
      const want = k.line === 'meal' && c && c.amount > 0 ? Math.max(1, Math.round((STORE_KIT.refRestore * k.split) / c.amount))
        : k.line === 'charge' && per > 0 ? Math.max(1, Math.round(STORE_KIT.refCharges * k.split * per)) : unit || 1;
      const s = rows.find((x) => x.recipe === r.id);
      /* a drink of two crops lands its hour's count to the nearest small lots (09 4.23, src/core/trades.js smallLots): within a fortieth of it */
      const lands = k.line === 'meal' && r.early ? Math.abs(r.out / want - 1) <= 1 / 40 : r.out === want;
      if (!lands || !s || s.out !== r.out) p.push(r.id + ' lands ' + js(s && s.out) + ' on the server, ' + r.out + ' in JS, want ' + want + ' a set');
      /* the early share's own goods are tests/kit-recipes.mjs KR-EARLY's and catalogue-coherence C21's: here its own crop is the set less that share */
      if (k.line === 'meal' && Object.entries(r.inputs).some(([id, n]) => id !== r.early && (r.early ? Math.abs(n / (r.out * (1 - k.early.share)) - 1) > 1 / 20 : n !== r.out))) p.push(r.id + ' spends ' + js(r.inputs) + ' for ' + r.out + ': a cook is one raw good for one');
      if (k.line === 'charge' && per > 0) {
        /* (2b) a charge: one set's fee a shot under the store's shot (its use price over the sheaf) at the band's step */
        const basic = BASIC_SUPPLIES.find((b) => b.partner === r.face);
        if (basic) {
          charges++;
          const shot = storeUsePrice(basic.id, T.bandStep(r.band)) / sheafOf(basic), fee1 = T.jobFee(CAT.kinds[r.kind], r.band, 1);
          if (!((fee1 / s.out) * per < shot)) p.push(r.id + ': one set\'s fee a shot is ' + ((fee1 / s.out) * per).toFixed(3) + ' gp, the store\'s ' + shot);
          if (!(fee1 * per > shot)) p.push('CONTROL: ' + r.id + ' at one good a set costs ' + fee1 + ' a shot, not over the store\'s ' + shot);
        }
      }
      if (k.line !== 'meal') continue;
      meals++;
      /* (2) the store's use at the band's own step: the face's store partner, or the store's rule for one where none is sold */
      const step = T.bandStep(r.band), basic = BASIC_SUPPLIES.find((b) => b.partner === r.face), item = ITEMS[r.face] || DRINK_ITEMS[r.face];
      const use = basic ? storeUsePrice(basic.id, step)
        : storePriceOf(storeTerms({ line: 'meal', amount: Math.round(c.amount * BASIC_EFFECT_SHARE), partnerAmount: c.amount, book: Number(item && item.v) || 0 }), step);
      const fee1 = T.jobFee(CAT.kinds[r.kind], r.band, 1);
      if (!(fee1 / s.out < use)) p.push(r.id + ': one set\'s fee a use is ' + (fee1 / s.out).toFixed(2) + ' gp, the store\'s use ' + use + ' gp at step ' + step);
      if (r.band === 0 && !(fee1 > use)) p.push('CONTROL: ' + r.id + ' at one good a set costs ' + fee1 + ' a use, not over the store\'s ' + use);
      /* (3) the NPC's bid for the set's goods, against what the set cost: its fee and its inputs at the NPC's own bid */
      const bid = async (id) => Number((await one(db, 'select unit::text from public.hr_hunt_vendor_value where item_id = $1', [id])) || 0);
      const cost = fee1 + (await Promise.all(Object.entries(r.inputs).map(async ([id, n]) => n * await bid(id)))).reduce((a, b) => a + b, 0);
      if ((await bid(r.face)) * s.out > cost) p.push(r.id + ': ' + s.out + ' ' + r.face + ' sell for ' + (await bid(r.face)) * s.out + ' gp, the set cost ' + cost);
    }
    if (meals < 10) p.push('CONTROL: only ' + meals + ' meal-line recipes');
    if (charges < 20) p.push('CONTROL: only ' + charges + ' charge recipes with a store partner');
    /* (4) the settle */
    await lit(db);
    await pin(db, at('10:00'));
    const u = await makeHero(db);
    await setPurse(db, u, 50000000);
    await db.query('delete from public.player_inventory where user_id = $1', [u]);
    await setBank(db, u, 'shrimp', 8 * SH);
    await setBank(db, u, 'cooked_shrimp', 0);
    for (const [recipe, count, item] of [['meal_b0', 8, 'cooked_shrimp'], ['fish_b0', 6, 'shrimp']]) {
      const b0 = await bank(db, u, item);
      const s1 = await start(db, u, recipe, count, Number((await quote(db, u, recipe, count)).fee));
      if (!s1 || s1.ok !== true) { p.push(recipe + ' answered ' + js(s1 && s1.error)); continue; }
      const job = await openJob(db, u);
      const endMs = await trueEnd(db, job);
      await pin(db, new Date(endMs + MIN).toISOString());
      await sweep(db);
      const r = (await q(db, 'select result from public.trade_jobs where id = $1', [job.id]))[0].result;
      const s = T.settleJob(CAT.kinds[job.kind], job.rung, job.level, { count: job.count, elapsedMs: endMs - new Date(job.started_at).getTime(), seed: Number(job.seed) });
      const out = RECIPES.find((x) => x.id === recipe).out;
      const gain = (await bank(db, u, item)) - b0;
      if (!r || r.out !== out || r.sets !== s.plain + s.fine + s.master || r.plain !== s.plain * out || gain !== s.plain * out || !(recipe !== 'meal_b0' || (s.plain > 0 && out === 146))) {
        p.push(recipe + ' landed ' + js(r) + ' (Storage +' + gain + '), settleJob made ' + js({ plain: s.plain }) + ' sets of ' + out);
      }
      await pin(db, new Date(endMs + 2 * MIN).toISOString());
    }
    return p;
  },

  /* THE TERMS ARE THE START'S (Security part B, B-1; 1129-terms-at-start.sql). The reviewer's JOB-OUT-LATE: a Cook Shrimp job started at
     146 goods a set, the catalogue's `out` moved x10 under it (a re-render applied while it ran), collected: it landed 1,460 a set. */
  async 'TJ-TERMS'(db) {
    const p = [];
    await lit(db);
    await pin(db, at('10:00'));
    const u = await makeHero(db);
    await setPurse(db, u, 50000000);
    await db.query('delete from public.player_inventory where user_id = $1', [u]);
    const out = RECIPES.find((x) => x.id === 'meal_b0').out;
    for (const door of ['viewed', 'closed']) {
      await setBank(db, u, 'shrimp', 2 * SH);
      await setBank(db, u, 'cooked_shrimp', 0);
      const s1 = await start(db, u, 'meal_b0', 2, Number((await quote(db, u, 'meal_b0', 2)).fee));
      if (!s1 || s1.ok !== true) { p.push(door + ': the start answered ' + js(s1)); return p; }
      const job = await openJob(db, u);
      if (Number(job.out) !== out || Number(s1.job && s1.job.out) !== out) p.push(door + ': the job froze ' + job.out + ' goods a set (its answer ' + js(s1.job && s1.job.out) + '), the catalogue said ' + out);
      await db.query("update public.hr_trade_recipes set out = out * 10 where recipe = 'meal_b0'");   // the re-render, applied under the open job
      try {
        const endMs = await trueEnd(db, job);
        await pin(db, new Date(endMs + MIN).toISOString());
        if (door === 'viewed') { const r = await end(db, u, false); if (!r || r.ok !== true) p.push('viewed: the Collect answered ' + js(r)); }
        else if (Number((await sweep(db)).settled) !== 1) p.push('closed: the sweep settled no job');
        const want = expected(job, endMs - Date.parse(job.started_at));
        const got = await bank(db, u, 'cooked_shrimp');
        const res = (await q(db, 'select result from public.trade_jobs where id = $1', [job.id]))[0].result;
        if (!(want.plain > 0) || got !== want.plain || got > 2 * SH || !res || res.out !== out) {
          p.push(door + ': with the catalogue moved under it the job landed ' + got + ' Cooked Shrimp from ' + 2 * SH + ' shrimp (result out ' + js(res && res.out) + '), its start\'s terms make ' + want.plain);
        }
        /* nothing moves a job's terms after its start (hr_trade_job_terms) */
        await db.query('savepoint tj_terms');
        let moved = null;
        try { await db.query('update public.trade_jobs set out = 1460 where id = $1', [job.id]); moved = 'moved'; } catch (e) { moved = /HRJ22|its start/.test(String(e.message)) ? null : String(e.message).slice(0, 120); }
        await db.query('rollback to savepoint tj_terms');
        if (moved) p.push(door + ': a settled job\'s goods a set could be rewritten (' + moved + ')');
      } finally { await db.query("update public.hr_trade_recipes set out = out / 10 where recipe = 'meal_b0'"); }
      await pin(db, at('12:00'));
      await freshDay(db, u);
    }
    return p;
  },

  /* THE ROOM THE SETTLE NEEDS IS DECIDED AT THE START (Security part B, B-2; 1129-terms-at-start.sql). The reviewer's CAPS: Storage at its
     room, a Mine Copper job (its face not held) collected: 101 kinds in a room of 100, and the next deposit refused bank_full. */
  async 'TJ-ROOM'(db) {
    const p = [];
    await lit(db);
    await pin(db, at('10:00'));
    const u = await makeHero(db);
    await setPurse(db, u, 50000000);
    await db.query('delete from public.player_inventory where user_id = $1', [u]);
    await db.query('delete from public.account_bank where user_id = $1', [u]);
    const room = Number(await one(db, 'select public.hr_storage_room_cap($1)', [u]));
    const used = async () => Number(await one(db, 'select public.hr_storage_room_used($1)', [u]));
    const fill = (n) => db.query(`insert into public.account_bank (user_id, item_id, qty)
      select $1, i.item_id, 1 from public.hr_items i
       where i.item_id not in (select face from public.hr_trade_recipes) and i.item_id not in (select e.key from public.hr_trade_recipes r, jsonb_object_keys(r.inputs) e(key))
         and not exists (select 1 from public.account_bank b where b.user_id = $1 and b.item_id = i.item_id)
       order by i.item_id limit $2`, [u, n]);
    const freeOne = () => db.query('delete from public.account_bank where user_id = $1 and item_id = (select item_id from public.account_bank where user_id = $1 and qty = 1 order by item_id limit 1)', [u]);
    await fill(room);
    if (await used() !== room) { p.push('CONTROL: Storage holds ' + await used() + ' of its ' + room); return p; }
    /* (1) a gather job whose face Storage does not hold: one space, none left */
    const before = await snapshot(db, u);
    const r1 = await start(db, u, 'fish_b0', 1, Number((await quote(db, u, 'fish_b0', 1)).fee));
    if (!r1 || r1.error !== 'storage_full' || r1.need !== 1 || r1.cap !== room || r1.used !== room) p.push('a full Storage answered ' + js(r1) + ' to Catch Shrimp');
    const after = await snapshot(db, u);
    if (after !== before) p.push('a refused start moved something: ' + before.slice(0, 160) + ' -> ' + after.slice(0, 160));
    /* (2) a Cook Shrimp job fed from the BAG: its face and its input both open a kind in Storage (a stop hands the shrimp back there), so one
       space is not enough */
    await freeOne();
    await db.query("insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, 'shrimp', $2)", [u, SH]);
    const r2 = await start(db, u, 'meal_b0', 1, Number((await quote(db, u, 'meal_b0', 1)).fee));
    if (!r2 || r2.error !== 'storage_full' || r2.need !== 2) p.push('one space for a Cook Shrimp fed from the bag answered ' + js(r2) + ', want storage_full need 2');
    /* (3) CONTROL: with that one space the Catch Shrimp job starts, and its settle leaves Storage at its room, never past it */
    const r3 = await start(db, u, 'fish_b0', 1, Number((await quote(db, u, 'fish_b0', 1)).fee));
    if (!r3 || r3.ok !== true) { p.push('one space free, Catch Shrimp answered ' + js(r3)); return p; }
    const job = await openJob(db, u);
    await pin(db, new Date((await trueEnd(db, job)) + MIN).toISOString());
    await sweep(db);
    if (await used() > room || !(await bank(db, u, 'shrimp') > 0)) p.push('the settle left ' + await used() + ' kinds in a room of ' + room + ' (shrimp ' + await bank(db, u, 'shrimp') + ')');
    return p;
  },

  async 'TJ-AFFORD'(db) {
    const p = [];
    await lit(db);
    await pin(db, at('10:00'));
    const u = await makeHero(db);
    await db.query('delete from public.player_inventory where user_id = $1', [u]);
    await setBank(db, u, 'shrimp', 200 * SH);
    const feeOf = (n) => T.jobFee(CAT.kinds.meal, 0, n);
    const most = (n, gold, fee = feeOf) => { let c = 0; while (c < n && fee(c + 1) <= gold) c++; return c; };
    const meal = async () => ((await rowOf(db, u, 'meal_b0')) || {}).quote || {};
    /* the press of a row, and of one set more than it: the count on screen is taken to the coin, one set more is not */
    const presses = async (what, qt, top) => {
      const g0 = await purse(db, u);
      await db.query('savepoint tj_afford');
      const ans = await start(db, u, 'meal_b0', qt.count, qt.fee);
      const job = await openJob(db, u);
      if (!ans || ans.ok !== true || !job || job.count !== qt.count || Number(job.fee) !== qt.fee || await purse(db, u) !== g0 - qt.fee || await purse(db, u) < 0) {
        p.push(what + ': the row ' + js(qt) + ' on a purse of ' + g0 + ' answered ' + js(ans && (ans.error || ans.job)) + ', the purse reads ' + (await purse(db, u))); }
      await db.query('rollback to savepoint tj_afford');
      if (qt.count < top) {
        const s0 = await snapshot(db, u);
        const over = await start(db, u, 'meal_b0', qt.count + 1, feeOf(qt.count + 1));
        if (!over || over.error !== 'insufficient_gold' || await snapshot(db, u) !== s0) p.push(what + ': one set more than the row answered ' + js(over && (over.error || over.job)));
      }
    };
    /* (1) the first job a new company presses, its purse as the server made it */
    const born = await purse(db, u);
    const first = await meal();
    const day = first.count_cap;
    const top = Math.min(day, 200);
    if (!(born > 0 && feeOf(top) > born)) return ['CONTROL: a new company holds ' + born + ' gold and the whole row costs ' + feeOf(top) + ': the purse is not what binds'];
    if (first.ok !== true || first.count !== most(top, born) || first.fee !== feeOf(first.count) || !(first.count >= 1 && first.count < top)) {
      p.push('a new company with ' + born + ' gold and 200 shrimp is quoted ' + js(first) + ', want ' + most(top, born) + ' for ' + feeOf(most(top, born))); }
    else await presses('a new company', first, top);
    /* (2) every edge of the purse: one gold under, exactly, and one gold over the fee of 1, 2, 3, 28 sets and of the whole row */
    for (const n of [1, 2, 3, 28, top - 1, top]) for (const gold of [feeOf(n) - 1, feeOf(n), feeOf(n) + 1]) {
      await setPurse(db, u, gold);
      const want = most(top, gold);
      const qt = await meal();
      const what = 'a purse of ' + gold + ' (' + n + ' sets are ' + feeOf(n) + ')';
      if (want < 1) { if (qt.ok !== false || qt.error !== 'insufficient_gold' || qt.fee !== feeOf(1) || qt.count !== undefined) p.push(what + ' is quoted ' + js(qt) + ', want insufficient_gold with one set at ' + feeOf(1)); continue; }
      if (qt.ok !== true || qt.count !== want || qt.fee !== feeOf(want)) { p.push(what + ' is quoted ' + js(qt) + ', want ' + want + ' for ' + feeOf(want)); continue; }
      await presses(what, qt, top);
    }
    /* (3) an empty purse: the fee row is shut and says one set's fee, its press refused with nothing moved; a job with no fee is open */
    await setPurse(db, u, 0);
    const read0 = await quotes(db, u);
    if (!Array.isArray(read0.recipes)) return [...p, 'the read on an empty purse answered ' + js(read0)];
    const shut = read0.recipes.find((x) => x.id === 'meal_b0').quote, free = read0.recipes.find((x) => x.id === 'ore_b0').quote;
    if (shut.error !== 'insufficient_gold' || shut.fee !== feeOf(1) || shut.count_cap !== day) p.push('an empty purse quotes ' + js(shut));
    if (free.ok !== true || free.fee !== 0 || free.count !== free.count_cap) p.push('a job with no fee on an empty purse quotes ' + js(free));
    const s0 = await snapshot(db, u);
    const broke = await start(db, u, 'meal_b0', 1, feeOf(1));
    if (!broke || broke.error !== 'insufficient_gold' || !same(broke.quote, shut) || await snapshot(db, u) !== s0) p.push('one set on an empty purse answered ' + js(broke));
    /* (4) the stock and the day still bind a purse that pays for everything, and no goods is said before no gold */
    await setPurse(db, u, 50000000);
    if ((await meal()).count !== top) p.push('a full purse and 200 shrimp quote ' + js(await meal()) + ', want ' + top);
    await setBank(db, u, 'shrimp', 5 * SH);
    if ((await meal()).count !== 5) p.push('a full purse and 5 shrimp quote ' + js(await meal()));
    await setBank(db, u, 'shrimp', 5000 * SH);
    if ((await meal()).count !== day) p.push('a full purse and 5,000 shrimp quote ' + js(await meal()) + ', want the day, ' + day);
    await setBank(db, u, 'shrimp', 0 * SH);
    await setPurse(db, u, 0);
    if ((await meal()).error !== 'short_inputs') p.push('no goods and no gold quote ' + js(await meal()) + ', the start says short_inputs first');
    /* (5) the purse dropped between the read and the press: refused, nothing moved, the fresh row in the refusal, and it pays */
    await setBank(db, u, 'shrimp', 200 * SH);
    await setPurse(db, u, born);
    const seen = await meal();
    for (const gold of [feeOf(10), feeOf(1) - 1]) {
      await setPurse(db, u, gold);
      const a0 = await snapshot(db, u);
      const ans = await start(db, u, 'meal_b0', seen.count, seen.fee);
      const now = await meal();
      if (!ans || ans.error !== 'insufficient_gold' || await snapshot(db, u) !== a0) p.push('a purse dropped to ' + gold + ' answered ' + js(ans && (ans.error || ans.job)) + ' or moved something');
      if (!ans || !same(ans.quote, now)) p.push('a purse dropped to ' + gold + ': the refusal carries ' + js(ans && ans.quote) + ', the read says ' + js(now));
      if (gold === feeOf(10) ? now.count !== 10 : now.error !== 'insufficient_gold') p.push('a purse dropped to ' + gold + ' reads ' + js(now));
      if (now.ok) await presses('a purse dropped to ' + gold, now, top);
    }
    /* (6) a purse that rose since the read: the press stands at the count and the fee the player saw; (7) nobody else's purse counts */
    await setPurse(db, u, feeOf(2));
    const small = await meal();
    await setPurse(db, u, 50000000);
    if (small.count !== 2) p.push('a purse of two sets reads ' + js(small)); else await presses('a purse that rose', small, 0);
    const v = await makeHero(db);
    await setBank(db, v, 'shrimp', 200 * SH);
    await setPurse(db, v, 0);
    if ((await rowOf(db, v, 'meal_b0')).quote.error !== 'insufficient_gold') p.push('an empty purse beside a full one reads ' + js((await rowOf(db, v, 'meal_b0')).quote));
    /* (8) every recipe that charges, all open and fed, at purses across the range: the count is the most, by core/trades.js, every row */
    let paid = 0, bound = 0, judged = new Set();
    /* (the imbuements a few at a time, each batch fed on an emptied Storage; every other row with the first) */
    const every = RECIPES.filter((x) => x.imbue).map((x) => x.imbue), batches = [];
    for (let i = 0; i < every.length; i += 6) batches.push(every.slice(i, i + 6));
    for (const [n, batch] of batches.entries()) for (const gold of [0, 37, 1999, 25000, 120000]) {
      if (gold === 0) { await db.query('delete from public.account_bank where user_id = $1', [u]); await openAll(db, u, batch); }
      await setPurse(db, u, gold);
      for (const x of (await quotes(db, u)).recipes) {
        const rec = RECIPES.find((y) => y.id === x.id); const k = CAT.kinds[rec.kind];
        if (rec.imbue ? !batch.includes(rec.imbue) : n > 0) continue;
        judged.add(x.id);
        const full = Math.min(x.quote.count_cap, ...Object.values(rec.inputs).map((n) => Math.floor(5000 / n)));
        const fee = (n) => T.jobFee(k, rec.band, n);
        const want = most(full, gold, fee);
        if (fee(1) > 0) paid++;
        if (want < full) bound++;
        if (want < 1 ? x.quote.error !== 'insufficient_gold' || x.quote.fee !== fee(1) : x.quote.ok !== true || x.quote.count !== want || x.quote.fee !== fee(want)
            || x.quote.spent_ms !== T.jobBound(k, rec.rung, x.quote.level, { count: want, elapsedMs: 1e12 }).spentMs) {
          p.push(x.id + ' on ' + gold + ' gold quotes ' + js(x.quote) + ', want ' + want + ' of ' + full + ' for ' + fee(want)); break; }
      }
    }
    const unread = RECIPES.filter((r) => r.imbue && !judged.has(r.id)).map((r) => r.id);
    if (!p.length && unread.length) p.push('CONTROL: imbuements never judged: ' + unread.join(', '));
    if (!(paid > 300 && bound > 200)) p.push('CONTROL: ' + paid + ' rows that charge, ' + bound + ' bound by the purse');
    return p;
  },

  async 'TJ-QUOTES'(db) {
    const p = [];
    await lit(db);
    await pin(db, at('10:00'));
    const a = await makeHero(db);
    await makeHero(db, a, 1);
    const b = await makeHero(db);
    for (const u of [a, b]) { await setPurse(db, u, 50000000); await db.query('delete from public.player_inventory where user_id = $1', [u]); }
    await setTrade(db, a, 'cooking', 24);
    await setTrade(db, a, 'mining', 12);
    await record(db, a, await one(db, 'select hunt_id from public.hr_trade_ground_bands where band = 1 order by hunt_id limit 1'));
    await db.query('insert into public.account_bank (user_id, item_id, qty) select $1::uuid, e.key, 23 * max(e.value::int) from public.hr_trade_recipes r, jsonb_each_text(r.inputs) e where r.band <= 1 group by e.key on conflict (user_id, item_id) do update set qty = excluded.qty', [a]);
    await db.query("insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, 'shrimp', $2)", [a, 7 * SH]);
    for (const item of Object.keys(RECIPES.find((x) => x.id === 'drink_b0').inputs)) await setBank(db, a, item, 0);   // one open recipe with nothing to feed it
    await db.query("insert into public.company_stock (user_id, item_id, quality, qty) values ($1, 'cooked_shrimp', 1, 4)", [a]);
    /* a job done and collected, so the read has a last one */
    const s1 = await start(db, a, 'ore_b0', 2, Number((await quote(db, a, 'ore_b0', 2)).fee));
    const e1 = s1 && s1.ok ? await end(db, a, true) : s1;
    if (!e1 || e1.ok !== true) return ['a job for the last line could not be run: ' + js(e1)];
    await freshDay(db, a);
    const before = await snapshot(db, a);
    const r = await quotes(db, a);
    if (!r || r.ok !== true || r.at === undefined || msOf(r.until) !== msOf(DAY + 'T00:00:00Z') + DAY_MS) return ['the read answered ' + js(r)];
    if (r.version !== Number((await q(db, 'select version::text as v from public.player_state where user_id = $1 and slot = 0', [a]))[0].v)) p.push('the read names version ' + js(r.version));
    if (Object.keys(r).sort().join() !== 'at,last,ok,recipes,stock,until,use,version') p.push('the read answers ' + Object.keys(r).sort().join());
    if (!r.last || r.last.recipe !== 'ore_b0' || r.last.result.end !== 'stop' || !same(r.stock, { cooked_shrimp: { fine: 4, master: 0 } })) p.push('the last job and the stock read ' + js([r.last, r.stock]));
    if (JSON.stringify(r).includes('"seed"')) p.push('the read carries a seed');
    /* every row against core/trades.js and the hero's own goods, and against the start's decision on it */
    const want = [...RECIPES].filter((x) => CAT.kinds[x.kind].ships === 'v030').sort((x, y) => (x.trade < y.trade ? -1 : x.trade > y.trade ? 1 : x.band - y.band || (x.id < y.id ? -1 : 1)));
    if (r.recipes.map((x) => x.id).join() !== want.map((x) => x.id).join()) p.push('the read lists ' + r.recipes.length + ' recipes, jobRecipes ' + want.length + ', or another order');
    const held = Object.fromEntries((await q(db, 'select item_id, sum(qty)::int as n from (select item_id, qty from public.account_bank where user_id = $1 union all select item_id, qty from public.player_inventory where user_id = $1 and slot = 0) x group by 1', [a])).map((x) => [x.item_id, x.n]));
    const w = await one(db, 'select public.hr_work_state($1, 0)', [a]);
    const seen = { ok: 0, rung_locked: 0, band_locked: 0, short_inputs: 0 };
    for (const x of r.recipes) {
      const rec = RECIPES.find((y) => y.id === x.id); const k = CAT.kinds[rec.kind]; const qt = x.quote;
      seen[qt.ok ? 'ok' : qt.error] = (seen[qt.ok ? 'ok' : qt.error] || 0) + 1;
      if (qt.ok) {
        const b1 = T.jobBound(k, rec.rung, qt.level, { count: 100000, elapsedMs: w.base_ms + w.extra_ms });
        const feed = Math.min(b1.attempts, ...Object.entries(rec.inputs).map(([i, n]) => Math.floor((held[i] || 0) / n)));
        const full = T.jobBound(k, rec.rung, qt.level, { count: feed, elapsedMs: 1e12 });
        if (qt.count !== feed || qt.count_cap !== b1.attempts || qt.fee !== T.jobFee(k, rec.band, feed) || qt.spent_ms !== full.spentMs
            || msOf(qt.ends_at) - msOf(r.at) !== full.spentMs) p.push(x.id + ' quotes ' + js(qt) + ', core/trades.js says ' + js([feed, b1.attempts, T.jobFee(k, rec.band, feed), full.spentMs]));
      }
      const d = await quote(db, a, x.id, qt.ok ? qt.count : null);
      if (qt.ok ? !d.ok || d.fee !== qt.fee || d.ends_at !== qt.ends_at || d.level !== qt.level : qt.error === 'short_inputs' ? d.count_cap !== qt.count_cap : !same(d, qt)) p.push(x.id + ' quotes ' + js(qt) + ', the start decides ' + js(d));
    }
    if (!seen.ok || !seen.rung_locked || !seen.band_locked || !seen.short_inputs) p.push('CONTROL: the rows are not a mix of open, locked and short: ' + js(seen));
    /* the hero's own bag, its account's Storage, nobody else's */
    const meal = (x) => x.recipes.find((y) => y.id === 'meal_b0').quote;
    const second = await quotes(db, a, 1);
    const other = await quotes(db, b);
    if (!meal(r).ok || meal(r).count !== 30 || !meal(second).ok || meal(second).count !== 23) p.push('Cook Shrimp feeds ' + js(meal(r)) + ' from 7 in the bag and 23 in Storage, ' + js(meal(second)) + ' for the hero beside it');
    if (other.last !== null || !same(other.stock, {}) || meal(other).error !== 'short_inputs') p.push('another account reads ' + js([other.last, other.stock, meal(other)]));
    if (await snapshot(db, a) !== before) p.push('the read moved something');
    /* the refusals and the limit */
    for (const [slot, code] of [[2, 'no_character'], [6, 'bad_slot'], [-1, 'bad_slot'], [null, 'bad_slot']]) {
      const x = await quotes(db, a, slot);
      if (!x || x.error !== code || x.recipes) p.push('slot ' + slot + ' answered ' + js(x) + ', want ' + code);
    }
    await clear(db);
    const read = () => as(db, a, 'select public.hr_trade_job_quotes(0) as r', []);
    let okN = 0;
    for (let i = 0; i < 30; i++) if ((await read()).ok === true) okN++;
    const over = await read();
    const fresh = await as(db, b, 'select public.hr_trade_job_quotes(0) as r', []);
    if (okN !== 30 || !over || over.error !== 'rate_limited' || over.recipes || fresh.ok !== true) p.push('thirty reads answered ' + okN + ', the next ' + js(over) + ', another account ' + js(fresh && fresh.ok));
    return p;
  },

  async 'TJ-STALE'(db) {
    const p = [];
    await lit(db);
    await pin(db, at('10:00'));
    const u = await makeHero(db);
    await setPurse(db, u, 50000000);
    await db.query('delete from public.player_inventory where user_id = $1', [u]);
    await setBank(db, u, 'shrimp', 40 * SH);
    const ore1 = RECIPES.find((x) => x.id === 'ore_b1');
    const ground = await one(db, 'select hunt_id from public.hr_trade_ground_bands where band = 1 order by hunt_id limit 1');
    const levers = async () => Number(await one(db, 'select job_fee_pm from public.hr_trade_levers'));
    const base = await levers();
    const setFee = (n) => db.query('update public.hr_trade_levers set job_fee_pm = $1', [n]);
    /* THE PRESS of a quote the world has moved past: refused `code`, nothing moved, the read's own fresh row in the refusal */
    const refused = async (what, recipe, count, fee, code, quoted = true) => {
      const s0 = await snapshot(db, u);
      const ans = await start(db, u, recipe, count, fee);
      if (!ans || ans.ok !== false || ans.error !== code) { p.push(what + ' answered ' + js(ans && (ans.ok ? ans.job : ans)) + ', want ' + code); return null; }
      if (await snapshot(db, u) !== s0) p.push(what + ' moved something');
      const now = await rowOf(db, u, recipe);
      if (quoted ? !same(ans.quote, now && now.quote) : ans.quote !== undefined) p.push(what + ': the refusal carries ' + js(ans.quote) + ', the read says ' + js(now && now.quote));
      return ans.quote;
    };
    /* ...and the press of a quote the server has just answered: charged exactly that, to the coin */
    const pays = async (what, recipe, qt) => {
      const g0 = await purse(db, u);
      const ans = await start(db, u, recipe, qt.count, qt.fee);
      const job = await openJob(db, u);
      if (!ans || ans.ok !== true || !job || await purse(db, u) !== g0 - qt.fee || Number(job.fee) !== qt.fee || job.count !== qt.count) {
        p.push(what + ': the fresh quote ' + js(qt) + ' answered ' + js(ans && (ans.error || ans.job)) + ', the purse moved ' + (g0 - await purse(db, u))); return; }
      const st = await end(db, u, true);
      if (!st || st.ok !== true || await purse(db, u) !== g0) p.push(what + ': the stop answered ' + js(st && st.error));
      await freshDay(db, u);
    };
    const meal = (await rowOf(db, u, 'meal_b0')).quote;
    if (!meal.ok || meal.count !== 40 || !(meal.fee > 1)) return ['CONTROL: Cook Shrimp quotes ' + js(meal)];
    /* (1) the fee moved under the window, up and down: what the player saw is charged, or nothing is */
    for (const [w, n] of [['raised', base * 2], ['lowered', Math.floor(base / 2)]]) {
      await setFee(n);
      const fq = await refused('the fee ' + w + ' since the read', 'meal_b0', meal.count, meal.fee, 'quote_changed');
      if (fq && (fq.fee === meal.fee || fq.count !== 40)) p.push('the fee ' + w + ': the fresh quote is ' + js(fq));
      if (fq) await pays('the fee ' + w, 'meal_b0', fq);
      await setFee(base);
    }
    /* (2) a fee no read answered: forged low, high, and another count's */
    const one1 = Number((await quote(db, u, 'meal_b0', 1)).fee);
    for (const fee of [0, 1, meal.fee - 1, meal.fee + 1, 1000000000000, one1]) await refused('a forged fee of ' + fee, 'meal_b0', meal.count, fee, 'quote_changed');
    /* (3) the inputs, the count, the day, the Level and the band gone since the read */
    await setBank(db, u, 'shrimp', 3 * SH);
    const short = await refused('37 shrimp gone', 'meal_b0', meal.count, meal.fee, 'short_inputs');
    if (short && (!short.ok || short.count !== 3)) p.push('37 shrimp gone: the fresh quote is ' + js(short));
    if (short && short.ok) await pays('37 shrimp gone', 'meal_b0', short);
    await setBank(db, u, 'shrimp', 0 * SH);
    const none = await refused('every shrimp gone', 'meal_b0', meal.count, meal.fee, 'short_inputs');
    if (none && none.error !== 'short_inputs') p.push('every shrimp gone: the fresh quote is ' + js(none));
    await setBank(db, u, 'shrimp', 40 * SH);
    await refused('one past the day', 'meal_b0', meal.count_cap + 1, T.jobFee(CAT.kinds.meal, 0, meal.count_cap + 1), 'count_cap');
    await db.query('update public.player_state set work_day = $2::date, work_ms = $3 where user_id = $1 and slot = 0', [u, DAY, 8 * HOUR]);
    const day = await refused('the day used since', 'meal_b0', meal.count, meal.fee, 'work_cap');
    if (day && day.error !== 'work_cap') p.push('the day used: the fresh quote is ' + js(day));
    await freshDay(db, u);
    await setTrade(db, u, ore1.trade, ore1.R);
    await record(db, u, ground);
    const ore = (await rowOf(db, u, 'ore_b1')).quote;
    if (!ore.ok) return [...p, 'CONTROL: Mine Iron Ore quotes ' + js(ore)];
    await db.query('delete from public.hunt_density where user_id = $1', [u]);
    await refused('the depth record gone', 'ore_b1', ore.count, ore.fee, 'band_locked');
    await db.query('delete from public.company_trade_xp where user_id = $1', [u]);
    await refused('the trade Level gone', 'ore_b1', ore.count, ore.fee, 'rung_locked');
    /* (4) a Level gained since the read: the count and the fee the player saw are still the server's, so the press stands at them */
    await setTrade(db, u, 'cooking', 60);
    await pays('a Level gained since the read', 'meal_b0', meal);
    /* (5) busy and a recipe that is none carry no quote: the envelope's re-read is their fix */
    await refused('no such recipe', 'meal_b77', 1, 0, 'bad_recipe', false);
    const go = await start(db, u, 'meal_b0', 5, Number((await quote(db, u, 'meal_b0', 5)).fee));
    if (!go || go.ok !== true) p.push('a job to be busy with: ' + js(go));
    await refused('a job already open', 'meal_b0', 5, Number((await quote(db, u, 'meal_b0', 5)).fee), 'busy', false);
    return p;
  },

  async 'TJ-LEAN'(db) {
    const p = [];
    await lit(db);
    const QUOTES = ['hr_trade_job_quotes', 'hr_trade_quotes_of', 'hr_trade_open_of', 'hr_trade_job_quote', 'hr_trade_afford', 'hr_trade_job_rule_ms'];
    /* the calls this transaction has made so far: the quotes', and every trade formula's */
    const calls = async () => { const r = (await q(db, `select coalesce(sum(calls) filter (where funcname = any ($1::text[])), 0)::int as quotes,
        coalesce(sum(calls) filter (where funcname like 'hr\\_trade\\_%'), 0)::int as trade from pg_stat_xact_user_functions where schemaname = 'public'`, [QUOTES]))[0];
      return { quotes: Number(r.quotes), trade: Number(r.trade) }; };
    const grow = () => db.query("insert into public.hr_trade_recipes (recipe, kind, trade, band, rung, r_level, face, name, inputs) select 'lean_' || n, kind, trade, band, rung, r_level, face, name, inputs from public.hr_trade_recipes, generate_series(1, 200) n where recipe = 'meal_b0'");
    const tracked = async (fn) => { const a = await calls(); const r = await fn(); const b = await calls(); return { r, quotes: b.quotes - a.quotes, trade: b.trade - a.trade }; };
    await db.query("set local track_functions = 'all'");
    /* CONTROL: the counter sees the read */
    const u = await makeHero(db);
    await setPurse(db, u, 50000000);
    const c = await tracked(() => quotes(db, u));
    if (!c.r || c.r.ok !== true || !(c.quotes >= 3)) return ['CONTROL: the read made ' + c.quotes + ' counted quote calls: ' + js(c.r && c.r.ok)];
    /* (1) THE ENVELOPE, for a new company, one with every recipe open, and one with a job running: { trades, job }, and every read the
       engine and the client take of a hero: no quote called, and 200 recipes more change no byte and add no trade formula's call */
    const READS = [['hr_state_of', 'select public.hr_state_of($1, 0)'], ['hr_load', 'select public.hr_load(0)'], ['hr_accrue_read', 'select public.hr_accrue_read($1, 0)'],
      ['hr_tick_town_state', 'select public.hr_tick_town_state($1, 0)'], ['the section', 'select public.hr_trade_jobs_view($1, 0)']];
    const askAs = async (sql) => { await clear(db); await db.query("select set_config('request.jwt.claim.sub', $1, true)", [u]);
      const r = await one(db, sql, sql.includes('$1') ? [u] : []); await db.query("select set_config('request.jwt.claim.sub', '', true)"); return r; };
    for (const shape of ['a new company', 'every recipe open', 'a job running']) {
      if (shape === 'every recipe open') await openAll(db, u);
      if (shape === 'a job running') { const s1 = await start(db, u, 'meal_b0', 5, Number((await quote(db, u, 'meal_b0', 5)).fee)); if (!s1 || s1.ok !== true) { p.push('no job to read: ' + js(s1)); continue; } }
      const env = await askAs('select public.hr_state_of($1, 0)');
      const sec = env && env.trade_jobs;
      if (!sec || Object.keys(sec).sort().join() !== 'job,trades' || (sec.job !== null) !== (shape === 'a job running')) p.push(shape + ': the envelope\'s section holds ' + js(sec && Object.keys(sec)) + ', job ' + js(sec && sec.job));
      for (const [name, sql] of READS) {
        await askAs(sql);   // its plans and first-touch calls
        const a = await tracked(() => askAs(sql));
        await db.query('savepoint tj_lean');
        await grow();
        const b = await tracked(() => askAs(sql));
        await db.query('rollback to savepoint tj_lean');
        if (a.quotes || b.quotes) p.push(shape + ': ' + name + ' calls a quote ' + Math.max(a.quotes, b.quotes) + ' times');
        if (b.trade !== a.trade) p.push(shape + ': ' + name + ' makes ' + a.trade + ' trade calls with ' + RECIPES.length + ' recipes and ' + b.trade + ' with 200 more');
        const strip = (x) => { const o = sorted(x); if (o && o.state) delete o.state.now; return JSON.stringify(o); };
        if (name !== 'hr_load' && strip(a.r) !== strip(b.r)) p.push(shape + ': ' + name + ' grows with the recipes (' + strip(a.r).length + ' bytes, ' + strip(b.r).length + ')');
      }
    }
    /* (2) THE SETTLE: the shipped engine through the world tick, the browser closed, on the town hero and the lone hunter of the cost
       ratchet (tests/per-player-cost.mjs): no quote called, the same trade calls with 200 recipes more */
    const M = await H.loadEdge(ROOT);
    await db.query("select set_config('hr.test_now', '', true)");
    for (const name of ['town_hour_bench', 'lone_L10_meadowbrook_thicket']) {
      const seen = [];
      for (const more of [false, true]) {
        await db.query('savepoint tj_settle');
        if (more) await grow();
        const fx = await FIXTURES[name].build(db, M);
        const a = await tracked(() => measure(db, M, fx, FIXTURES[name].door, null, FIXTURES[name].minSettles));
        await db.query('rollback to savepoint tj_settle');
        seen.push(a);
        if (a.quotes) p.push(name + ': a settle calls a quote (' + a.quotes + ' calls in ' + js(a.r.statements_a_settle) + '-statement settles)');
      }
      if (seen[0].trade !== seen[1].trade) p.push(name + ': its settles make ' + seen[0].trade + ' trade calls with ' + RECIPES.length + ' recipes and ' + seen[1].trade + ' with 200 more');
    }
    /* (3) BY NAME: everything the engine or the tick may run, and every section of the envelope, with what they call in turn: no quote */
    const fns = await q(db, `select p.proname::text as n, string_agg(p.prosrc, E'\\n') as src,
        bool_or(has_function_privilege('hr_engine', p.oid, 'execute') or has_function_privilege('hr_tick', p.oid, 'execute')) as engine
      from pg_proc p where p.pronamespace = 'public'::regnamespace group by 1`);
    const src = new Map(fns.map((x) => [x.n, String(x.src).replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/--[^\n]*/g, ' ')]));
    const roots = [...fns.filter((x) => x.engine).map((x) => x.n), 'hr_state_of', 'hr_load', 'hr_state_sections_of', 'hr_tick_town_state', 'hr_accrue_read', 'hr_trade_jobs_sweep',
      ...(await q(db, 'select fn from public.hr_state_sections')).map((x) => String(x.fn))];
    const from = new Map(roots.map((r) => [r, null])); const todo = [...from.keys()];
    while (todo.length) { const n = todo.pop(); for (const m of (src.get(n) || '').matchAll(/\b(hr_[a-z0-9_]+)\b/g)) if (src.has(m[1]) && !from.has(m[1])) { from.set(m[1], n); todo.push(m[1]); } }
    if (from.size < 100 || !from.has('hr_apply')) p.push('CONTROL: the walk reached ' + from.size + ' functions');
    for (const bad of QUOTES) if (from.has(bad)) { const path = [bad]; while (from.get(path[0])) path.unshift(from.get(path[0])); p.push('a settle or envelope path reaches a quote: ' + path.join(' > ')); }
    return p;
  },

  async 'TJ-RETRY'(db) {
    const p = [];
    const bodies = () => one(db, "select md5(string_agg(p.oid::regprocedure::text || md5(p.prosrc) || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text)) from pg_proc p where p.pronamespace = 'public'::regnamespace");
    const apply = async (on) => {
      await lit(db, on);
      await db.query('savepoint tj_retry');
      try { await db.exec(SQL_1073); } catch (e) { await db.query('rollback to savepoint tj_retry'); return String(e.message).split('\n')[0].slice(0, 200); }
      const now = await one(db, "select enabled::text from public.hr_flags where key = 'trade_jobs'");
      const b = await bodies();
      await db.query('rollback to savepoint tj_retry');
      return { now, b };
    };
    const was = await bodies();
    /* after the cut: the operator's switch, either way */
    for (const on of [true, false]) {
      const r = await apply(on);
      if (typeof r === 'string') p.push('1073 applied again with trade_jobs ' + (on ? 'lit' : 'turned off') + ' refuses: ' + r);
      else {
        if (r.now !== String(on)) p.push('1073 applied again moves trade_jobs from ' + on + ' to ' + r.now);
        if (r.b !== was) p.push('1073 applied again after the cut moves a function body');
      }
    }
    /* before the cut (its bridge helper is not there): dark applies, lit is refused and says so */
    await db.query('savepoint tj_before');
    await db.exec('drop function public.hr_hearth_fuel_of(text)');
    const dark = await apply(false), early = await apply(true);
    await db.query('rollback to savepoint tj_before');
    if (typeof dark === 'string') p.push('1073 applied before the cut, dark, refuses: ' + dark);
    if (typeof early !== 'string' || !/VERIFY\(a\): trade_jobs is true at the apply, before the cut/.test(early)) p.push('1073 applied before the cut with trade_jobs lit answered ' + js(early));
    return p;
  },

  async 'TJ-WALL'(db) {
    const p = [];
    await lit(db);
    await pin(db, at('10:00'));
    const path = (r) => db.query("select set_config('request.path', $1, true)", [r]);
    /* the walled account, as tools/gm-allow.mjs makes one: the row first, its hero after (the list names hr_create_hero) */
    const g = nextUid();
    await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [g]);
    await db.query("insert into public.hr_gm_accounts (user_id, note) values ($1, 'trade-jobs TJ-WALL')", [g]);
    await path('/rpc/hr_create_hero');
    await clear(db);
    const h = await as(db, g, 'select public.hr_create_hero(0, $1, $2::jsonb, $3::uuid)', ['Wallab', COLORS, idem()]);
    if (!h || h.ok !== true) throw Object.assign(new Error('the walled hero was refused: ' + js(h)), { harness: true });
    await freshDay(db, g);
    await path('');
    const real = await makeHero(db);
    for (const u of [g, real]) { await setPurse(db, u, 50000000); await setBank(db, u, 'shrimp', 40 * SH); }
    const fee = T.jobFee(CAT.kinds.meal, 0, 3);
    const VERBS = [['hr_trade_job_quotes', 'the quotes', 'select public.hr_trade_job_quotes(0) as r', () => []],
      ['hr_trade_job_start', 'the start', "select public.hr_trade_job_start(0, 'meal_b0', 3, $1::bigint, $2::uuid) as r", () => [fee, idem()]],
      ['hr_trade_job_end', 'the collect', 'select public.hr_trade_job_end(0, false, $1::uuid) as r', () => [idem()]],
      ['hr_trade_job_end', 'the stop', 'select public.hr_trade_job_end(0, true, $1::uuid) as r', () => [idem()]]];
    const walledAt = (r) => !!r && typeof r.thrown === 'string' && r.thrown.includes('hr_gm_walled');
    const every = async (state) => {
      const s0 = await snapshot(db, g);
      for (const [verb, what, sql, args] of VERBS) {
        for (const at0 of ['/rpc/' + verb, '']) {
          await path(at0); await clear(db);
          const hook = await as(db, g, 'select public.hr_access_check() as r', []);
          if (!walledAt(hook)) p.push(state + ': the pre-request hook lets a walled account to ' + what + (at0 ? '' : ' with no path') + ': ' + js(hook));
          await clear(db);
          const own = await as(db, g, sql, args());
          if (!walledAt(own)) p.push(state + ': with the hook lost, ' + what + (at0 ? '' : ' with no path') + ' answers a walled account ' + js(own));
        }
      }
      await path('');
      if (await snapshot(db, g) !== s0) p.push(state + ': a refused verb moved something of the walled account');
    };
    await every('no job');
    /* CONTROL: the refusals are the door's. Past it (the path of a verb the list names) the same start works, and a real account is let in */
    await path('/rpc/hr_load'); await clear(db);
    const past = await as(db, g, VERBS[1][2], VERBS[1][3]());
    if (!past || past.ok !== true) p.push('CONTROL: past the door the start answered ' + js(past && (past.error || past.thrown)));
    for (const [verb, what, sql, args] of VERBS.slice(0, 2)) {
      await path('/rpc/' + verb); await clear(db);
      const ok = await as(db, real, sql, args());
      if (!ok || ok.ok !== true) p.push('CONTROL: a real account at ' + what + ' reads ' + js(ok && (ok.error || ok.thrown)));
    }
    await path('');
    /* and with a job open: neither collected nor stopped, the job still there */
    await every('a job open');
    if (!(await openJob(db, g))) p.push('the walled account\'s job is gone');
    await path('');
    return p;
  },

  async 'TJ-KEY'(db) {
    const p = [];
    await lit(db);
    await pin(db, at('10:00'));
    const u = await makeHero(db);
    await setPurse(db, u, 50000000);
    await setBank(db, u, 'shrimp', 50 * SH);
    const fee = Number((await quote(db, u, 'meal_b0', 5)).fee);
    const k = idem();
    const a = await start(db, u, 'meal_b0', 5, fee, k);
    const g = await purse(db, u);
    const b = await start(db, u, 'meal_b0', 5, fee, k);
    if (!a || a.ok !== true || !b || b.ok !== true || b.replayed !== true || !a.job || !b.job || a.job.id !== b.job.id) p.push('one key twice answered ' + js(a && a.job) + ' then ' + js(b));
    if (await purse(db, u) !== g || Number(await one(db, "select count(*)::text from public.player_ledger where user_id = $1 and meta->>'reason' = 'trade_fee'", [u])) !== 1) p.push('the key pressed again moved gold or wrote a second fee');
    const other = await start(db, u, 'meal_b0', 4, Number((await quote(db, u, 'meal_b0', 4)).fee), k);
    if (!other || other.error !== 'intent_mismatch') p.push('the key reused for another count answered ' + js(other));
    let thrown = null;
    await db.query('savepoint tj_guard');
    try { await db.query("update public.player_state set active_kind = 'combat', active_id = 'mill_cellar' where user_id = $1 and slot = 0", [u]); }
    catch (e) { thrown = String(e.message); }
    await db.query('rollback to savepoint tj_guard');
    if (!thrown || !/trade_job_open/.test(thrown)) p.push('the pointer left idle under an open job: ' + js(thrown));
    return p;
  },

  async 'TJ-PURSE'(db) {
    const p = [];
    await lit(db);
    await pin(db, at('10:00'));
    const u = await makeHero(db);
    await db.query("delete from public.player_inventory where user_id = $1 and item_id = 'shrimp'", [u]);
    await db.query("insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, 'shrimp', $2)", [u, 2 * SH]);
    await setBank(db, u, 'shrimp', 50 * SH);
    await setPurse(db, u, 50000000);
    const fee = Number((await quote(db, u, 'meal_b0', 5)).fee);
    if (!(fee > 1)) return ['CONTROL: five Cook Shrimp cost ' + fee + ' gold: nothing to be short of'];
    const face = async () => js([await purse(db, u), await bank(db, u, 'shrimp'), Number(await one(db, "select qty::text from public.player_inventory where user_id = $1 and slot = 0 and item_id = 'shrimp'", [u]) || 0),
      await one(db, 'select count(*)::int from public.player_ledger where user_id = $1', [u]), await one(db, 'select count(*)::int from public.trade_jobs where user_id = $1', [u]),
      await one(db, 'select version::text from public.player_state where user_id = $1 and slot = 0', [u])]);
    const k = idem();
    for (const [what, gold] of [['one gold short', fee - 1], ['emptied by another hero after the quote', 0]]) {
      await setPurse(db, u, gold);
      const was = await face();
      const r = await start(db, u, 'meal_b0', 5, fee, k);
      if (!r || r.error !== 'insufficient_gold') p.push('a purse ' + what + ' answered ' + js(r));
      if (await face() !== was) p.push('a purse ' + what + ' moved something: ' + was + ' -> ' + await face());
      if (await one(db, 'select count(*)::int from public.player_intents where user_id = $1 and intent_id = $2', [u, k]) !== 0) p.push('a purse ' + what + ' kept the key');
    }
    await setPurse(db, u, fee);
    const good = await start(db, u, 'meal_b0', 5, fee, k);
    const job = await openJob(db, u);
    if (!good || good.ok !== true || good.replayed || !job || await purse(db, u) !== 0 || await bank(db, u, 'shrimp') !== 47 * SH) p.push('the same key on a purse of exactly the fee answered ' + js(good && (good.error || { ok: good.ok, replayed: good.replayed })) + ', purse ' + await purse(db, u) + ', Storage ' + await bank(db, u, 'shrimp'));
    const again = await start(db, u, 'meal_b0', 5, fee, k);
    if (!again || again.replayed !== true || await purse(db, u) !== 0) p.push('the key pressed once more answered ' + js(again && (again.error || again.replayed)) + ', purse ' + await purse(db, u));
    return p;
  },

  /* TJ-BUSY (1080-job-busy-truth.sql): a hero at a job is busy at every hunt door, by name, and Burn all has the server's count */
  async 'TJ-BUSY'(db) {
    const p = [];
    await lit(db);
    await db.query('update public.hr_hunt_config set enabled = true where id');
    const ENTER = 'public.hr_hunt_enter_check(uuid,integer,text,jsonb,integer,integer,boolean)';
    const plantJob = (u, slot = 0) => db.query(`insert into public.trade_jobs (user_id, slot, idem, recipe, kind, trade, face, band, rung, level, count, fee,
        inputs, took, seed, started_at, ends_at)
      select $1::uuid, $2::int, gen_random_uuid(), r.recipe, r.kind, r.trade, r.face, r.band, r.rung, 1, 1, 0, r.inputs, '{}'::jsonb, 1, now(), now() + interval '1 hour'
        from public.hr_trade_recipes r order by r.recipe limit 1`, [u, slot]);
    const ground = await one(db, "select g.hunt_id from public.hr_hunt_grounds g where g.hunt_id = 'mill_cellar'");
    if (!ground) throw Object.assign(new Error('no mill_cellar ground'), { harness: true });
    /* (b) CARRY ON: the plan names the hero at a job and leaves it out; the press answers by name and never raises */
    const u = await makeHero(db);
    await db.query('insert into public.hero_plans (user_id, slot, hunt_id) values ($1, 0, $2) on conflict (user_id, slot) do update set hunt_id = excluded.hunt_id, updated_at = now()', [u, ground]);
    await plantJob(u);
    await clear(db);
    const plan = await as(db, u, 'select public.hr_carry_on_plan($1::int[]) as r', [null]);
    const h = ((plan && plan.heroes) || [])[0] || {};
    if (h.state !== 'no' || h.why !== 'trade_job_open' || !h.detail || !h.detail.job || plan.go !== 0) p.push('the Carry on plan of a hero at a job reads ' + js(plan));
    await clear(db);
    const press = await as(db, u, 'select public.hr_carry_on($1::int[], $2::bigint, $3::uuid) as r', [null, (plan && plan.gold) || 0, idem()]);
    if (!press || press.thrown || press.error !== 'nothing_to_carry_on') p.push('Carry on with its one hero at a job answered ' + js(press));
    /* ...and the second wall: a door blind to the job plans it `go`; its entry's HRJ01 is that hero's refusal by name, not the press's */
    const def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [ENTER])).split('\r').join('');
    const a = def.indexOf('  -- JOB-BUSY-TRUTH (1080'), b = def.indexOf('end if;\n', def.indexOf("'error', 'trade_job_open'", Math.max(a, 0)));
    if (a < 0 || b < 0) p.push('the hunt door has no JOB-BUSY-TRUTH lines');
    else {
      await db.exec(def.slice(0, a) + def.slice(b + 'end if;\n'.length));
      try {
        await clear(db);
        const blind = await as(db, u, 'select public.hr_carry_on_plan($1::int[]) as r', [null]);
        await clear(db);
        const r = await as(db, u, 'select public.hr_carry_on($1::int[], $2::bigint, $3::uuid) as r', [null, (blind && blind.gold) || 0, idem()]);
        const n = r && r.heroes && r.heroes[0];
        if (!blind || blind.go !== 1 || !r || r.ok !== true || r.went !== 0 || !n || n.state !== 'no' || n.why !== 'trade_job_open') {
          p.push('HRJ01 under a blind plan (go ' + (blind && blind.go) + ') answered ' + js(r));
        }
      } finally { await db.exec(def); }
    }
    if (Number(await one(db, 'select count(*)::text from public.hunt_sessions where user_id = $1', [u])) !== 0) p.push('a hero at a job was entered in a hunt');
    /* (a) ANOTHER ACCOUNT'S MEMBER AT A JOB: its seat reads not ready by name, and the leader's Start names it, enters nobody, never raises */
    const lead = await makeHero(db), mem = await makeHero(db);
    const memName = await one(db, 'select public.hr_character_name($1::uuid, 0)', [mem]);
    await clear(db);
    let r = await as(db, lead, 'select public.hr_hunt_party_invite(0, $1, $2::uuid) as r', [memName, idem()]);
    const inv = r && r.ok === true ? await one(db, 'select id::text from public.hunt_party_invites where to_user = $1 and to_slot = 0 order by created_at desc limit 1', [mem]) : null;
    await clear(db);
    r = inv ? await as(db, mem, 'select public.hr_hunt_party_accept(0, $1::uuid, $2::uuid) as r', [inv, idem()]) : r;
    if (!r || r.ok !== true) throw Object.assign(new Error('the party would not form: ' + js(r)), { harness: true });
    await plantJob(mem);
    const view = await one(db, 'select public.hr_hunt_party_view($1::uuid, 0)', [lead]);
    const seat = ((view && view.members) || []).find((m) => m.name === memName);
    if (!seat || seat.ready !== false || seat.ready_why !== 'trade_job_open') p.push('the party view\'s seat of a member at a job reads ' + js(seat && { ready: seat.ready, why: seat.ready_why }));
    await clear(db);
    const s = await as(db, lead, 'select public.hr_hunt_party_start(0, $1, $2::uuid) as r', [ground, idem()]);
    const entered = Number(await one(db, 'select count(*)::text from public.hunt_sessions where user_id = any ($1::uuid[]) and ended_at is null', [[lead, mem]]));
    if (!s || s.thrown || s.ok !== false || s.error !== 'not_ready' || !js(s).includes('trade_job_open') || entered !== 0) p.push('the leader\'s Start with a member at a job answered ' + js(s) + ', ' + entered + ' entered');
    /* (c) BURN ALL: a fuel run set with no count (the edge's own statement, set-activity.js activityDelta) is counted bag + Storage; Burn keeps 1 */
    const run = await one(db, "select a.activity_id from public.hr_activities a where a.kind = 'artisan' and public.hr_hearth_fuel_of(a.activity_id) is not null and coalesce(a.req_lv, 1) <= 1 order by a.activity_id limit 1");
    const fuel = run && await one(db, 'select public.hr_hearth_fuel_of($1)', [run]);
    if (!fuel) throw Object.assign(new Error('no level-1 hearth fuel run'), { harness: true });
    const burner = await makeHero(db);
    await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, 2) on conflict (user_id, slot, item_id) do update set qty = 2', [burner, fuel]);
    await setBank(db, burner, fuel, 5);
    const declare = async (count) => {
      await clear(db);
      const v = await one(db, 'select version::text from public.player_state where user_id = $1 and slot = 0', [burner]);
      const delta = { activity: { kind: 'artisan', id: run, restart: true, ...(count ? { count } : {}) }, journal: { kind: 'admin', intent: 'set_activity:artisan:' + run, meta: { from_kind: 'idle', from_id: null } } };
      await db.exec('set role hr_engine');
      try { return (await db.query('select public.hr_apply($1::uuid, 0, $2::bigint, $3::uuid, $4::text::jsonb) as r', [burner, v, idem(), JSON.stringify(delta)])).rows[0].r; }
      finally { await db.exec('reset role'); }
    };
    const idle = () => db.query("update public.player_state set active_kind = 'idle', active_id = null, active_left = null where user_id = $1 and slot = 0", [burner]);
    let d = await declare(null);
    let br = await one(db, 'select public.hr_bench_run_view($1::uuid, 0)', [burner]);
    if (!d || d.ok === false || !br || br.left !== 7 || br.count !== 7) p.push('Burn all of 2 in the bag and 5 in Storage reads ' + js(br) + ' (' + js(d && d.error) + '): the server gave it no count of 7');
    await idle();
    d = await declare(1);
    br = await one(db, 'select public.hr_bench_run_view($1::uuid, 0)', [burner]);
    if (!d || d.ok === false || !br || br.left !== 1 || br.count !== 1) p.push('Burn (a count of 1) reads ' + js(br));
    await idle();
    return p;
  },

  async 'TJ-SURFACE'(db) {
    const p = [];
    await lit(db);
    await pin(db, at('10:00'));
    const u = await makeHero(db);
    await setPurse(db, u, 50000000);
    await setBank(db, u, 'shrimp', 50 * SH);
    const fee = Number((await quote(db, u, 'meal_b0', 5)).fee);
    const s = await start(db, u, 'meal_b0', 5, fee);
    if (!s || s.ok !== true || 'seed' in (s.job || {}) || JSON.stringify((s.envelope || {}).trade_jobs || {}).includes('"seed"')) p.push('the start\'s answer carries the seed: ' + js(s && s.job));
    const sec = await section(db, u);
    if (!sec || JSON.stringify(sec).includes('"seed"') || !sec.job) p.push('the section carries the seed or no job: ' + js(sec && sec.job));
    for (const [w, sql] of [['anon start', "select public.hr_trade_job_start(0, 'meal_b0', 1, 0, gen_random_uuid())"], ['anon end', 'select public.hr_trade_job_end(0, false, gen_random_uuid())'], ['anon read', 'select public.hr_trade_job_quotes(0)']]) {
      const r = await as(db, u, sql, [], 'anon');
      if (!r || !r.thrown || !/permission denied/.test(r.thrown)) p.push(w + ' reached the server: ' + js(r));
    }
    for (const [w, sql] of [['a client settle', 'select public.hr_trade_job_close($1, 0, now(), true)'], ['a client sweep', 'select public.hr_trade_jobs_sweep(5)'],
      ['a client roll', "select public.hr_trade_roll('meal', 1, 1, false, 0, 1000, 5, 3600000, 1)"], ['a client quote', "select public.hr_trade_job_quote($1, 0, 'meal_b0', 1)"],
      ['a client list of any account', 'select public.hr_trade_quotes_of($1, 0, null)'], ['a client gate', 'select count(*) from public.hr_trade_open_of($1, 0, null)'],
      ['a client price search', "select public.hr_trade_afford('meal', 0, 5, 100)"],
      ['a client section of any account', 'select public.hr_trade_jobs_view($1, 0)']]) {
      const r = await as(db, u, sql, sql.includes('$1') ? [u] : [], 'authenticated');
      if (!r || !r.thrown || !/permission denied/.test(r.thrown)) p.push(w + ' reached the server: ' + js(r));
    }
    return p;
  },

  async 'TJ-AMOUNT'(db) {
    const p = [];
    await lit(db);
    await pin(db, at('10:00'));
    const u = await makeHero(db);
    await setPurse(db, u, 50000000);
    await setBank(db, u, 'copper_ore', 143);
    await setBank(db, u, 'shrimp', 10 * SH);
    /* the real client: the list, then a picked amount, through the session modules the Work window calls */
    const c = viewedClient(db, u);
    await loadClient(db, c, u);
    await new Promise((res) => { if (!askJobQuotes(c.account, c.cs, true, res)) res(); });
    const row = jobListOf(c.cs).rows.find((x) => x.id === 'bar_b0');
    if (!row || !row.quote || !row.quote.ok || row.quote.count !== 143) return ['the list offers Smelt as ' + js(row && row.quote)];
    const whole = startRowOf(c.cs, row);
    if (whole.quote !== row.quote || whole.picked) p.push('untouched, the Start sends ' + js(whole.quote) + ', not the list\'s whole count');
    /* the clamps: 0 is one try, 999 and the whole count are no pick */
    await new Promise((res) => pickCount(c.account, c.cs, 'bar_b0', 999, res));
    if (rowQuoteOf(c.cs, row).picked) p.push('999 picked something: ' + js(rowQuoteOf(c.cs, row)));
    await new Promise((res) => pickCount(c.account, c.cs, 'bar_b0', 0, res));
    if (rowQuoteOf(c.cs, row).count !== 1) p.push('0 picked ' + js(rowQuoteOf(c.cs, row).count) + ', want one try');
    /* MOVE TO STORAGE (playtest loop 11): goods another hero put in Storage are in the list's next ask at once, not after the wait */
    await setBank(db, u, 'copper_ore', 140);
    if (askJobQuotes(c.account, c.cs, false, () => {})) p.push('CONTROL: the list asked again by itself, so the press proved nothing');
    askAgain(c.cs);
    const moved = await new Promise((res) => { if (!askJobQuotes(c.account, c.cs, false, () => res(true))) res(false); });
    const after = jobListOf(c.cs).rows.find((x) => x.id === 'bar_b0');
    if (!moved || !after.quote || after.quote.count !== 140) p.push('after Move to Storage the list offers ' + js(after && after.quote) + ', want 140');
    await setBank(db, u, 'copper_ore', 143);
    askAgain(c.cs);
    await new Promise((res) => { if (!askJobQuotes(c.account, c.cs, false, res)) res(); });
    /* THE QA REPRO: 123 of 143, the deed's 20 kept */
    const calls0 = c.calls.length;
    await new Promise((res) => pickCount(c.account, c.cs, 'bar_b0', 123, res));
    const e = rowQuoteOf(c.cs, row), srv = await quote(db, u, 'bar_b0', 123);
    if (c.calls.slice(calls0).join() !== 'hr_trade_job_count_quote') p.push('the pick asked ' + c.calls.slice(calls0));
    if (!e.picked || e.count !== 123 || !e.quote || !e.quote.ok || e.quote.count !== 123 || e.quote.fee !== Number(srv.fee) || !(e.quote.made > 0)) {
      p.push('the picked 123 reads ' + js(e) + ', the start decides ' + js(srv));
    }
    /* a priced row (Smelt's bars pay no fee): a picked Cook Shrimp count is the start's own fee for it, never the whole row's */
    const meal = jobListOf(c.cs).rows.find((x) => x.id === 'meal_b0');
    if (!meal || !meal.quote || !meal.quote.ok || !(meal.quote.count >= 4) || !(meal.quote.fee > 0)) p.push('CONTROL: the list offers Cook Shrimp as ' + js(meal && meal.quote));
    else {
      const n = meal.quote.count - 3;
      await new Promise((res) => pickCount(c.account, c.cs, 'meal_b0', n, res));
      const m = rowQuoteOf(c.cs, meal), ms = await quote(db, u, 'meal_b0', n);
      if (!m.quote || m.quote.count !== n || m.quote.fee !== Number(ms.fee) || !(m.quote.fee < meal.quote.fee)) p.push(`a picked ${n} Cook Shrimp reads ${js(m.quote)}, the start decides ${js(ms)}`);
    }
    const s = startRowOf(c.cs, row);
    const g0 = await purse(db, u), calls1 = c.calls.length;
    const ans = await startTradeJob(c.account, c.cs, s.id, s.quote.count, s.quote.fee);
    const job = await openJob(db, u);
    if (!ans.ok || c.calls.slice(calls1).join() !== 'hr_trade_job_start' || !job || Number(job.count) !== 123) {
      p.push('the Start answered ' + js(ans) + ' with calls ' + c.calls.slice(calls1) + ', job ' + js(job && job.count));
    }
    if (await bank(db, u, 'copper_ore') !== 20 || await purse(db, u) !== g0 - Number(srv.fee)) {
      p.push(`Storage keeps ${await bank(db, u, 'copper_ore')} ore (want the deed's 20), the purse paid ${g0 - await purse(db, u)} (want ${srv.fee})`);
    }
    const seen = c.cs.read('trade_jobs');
    if (!seen || !seen.job || seen.job.recipe !== 'bar_b0') p.push('the answer\'s envelope shows ' + js(seen && seen.job));
    const r = await as(db, u, "select public.hr_trade_job_count_quote(0, 'bar_b0', 5)", [], 'anon');
    if (!r || !r.thrown || !/permission denied/.test(r.thrown)) p.push('anon reached the count read: ' + js(r));
    /* the list's own limit: 30 asks a minute an account, the 31st refused */
    await clear(db);
    for (let i = 0; i < 30; i++) await as(db, u, "select public.hr_trade_job_count_quote(0, 'bar_b0', 5)");
    const lim = await as(db, u, "select public.hr_trade_job_count_quote(0, 'bar_b0', 5)");
    if (!lim || lim.error !== 'rate_limited') p.push('the 31st count read in a minute answered ' + js(lim));
    return p;
  },

  'TJ-GEAR': async (db) => {
    const p = [], ids = async (sql) => new Map((await q(db, sql)).map((r) => [r.id, String(r.v)]));
    const role = await ids('select item_id as id, weapon_type as v from public.hr_hunt_weapons'), family = await ids('select item_id as id, family as v from public.hr_chest_weapon_families');
    const price = await ids('select item_id as id, unit as v from public.hr_hunt_vendor_value'), tier = await ids("select item_id as id, equip_slot || ' ' || tier as v from public.hr_tally_tiers");
    const bare = Object.keys(ITEMS).filter((id) => ITEMS[id].slot === 'weapon' && !UNREACHABLE.staged.includes(id) && (!role.has(id) || !family.has(id)));
    if (bare.length) p.push('the server has no role or family for ' + bare.length + ' weapon(s): ' + bare.slice(0, 5).join(', '));
    for (const base of MASTERWORK_BASES) {
      const id = masterworkOf(base);
      for (const [what, m] of [['role', role], ['chest family', family], ['task tier', tier]]) if (m.get(id) !== m.get(base)) p.push(`${id}: its ${what} is ${m.get(id)}, ${base}'s ${m.get(base)}`);
      if (!(Number(price.get(id)) > 0)) p.push(`${id}: the Shop has no price for it (tests/vendor-one-price.mjs holds each price)`);
    }
    return p;
  },

  'TJ-SHUT': async (db) => {
    const p = [];
    await lit(db);
    await db.query("update public.hr_flags set enabled = true where key = 'work_benches'");
    await pin(db, at('10:00'));
    const u = await makeHero(db);
    await openAll(db, u);
    await db.query("insert into public.account_work_benches (user_id, trade, tier) select $1, t, (select max(tier) from public.hr_bench_tiers where trade = t) from unnest(array['smithing', 'woodcrafting']) t", [u]);
    await setPurse(db, u, 50000000);
    for (const [item, n] of [...MASTERWORK_BASES.map((b) => [b, 5]), ['steel_bar', 5000]]) await setBank(db, u, item, n);
    if (!(await rowOf(db, u, 'bar_b0'))) return ['CONTROL: the hero has no job at all'];
    for (const base of MASTERWORK_BASES) {
      const R = finishKind(base) + '_b2', row = await rowOf(db, u, R);
      if (row) p.push(R + ' is on the list: ' + js(row.quote));
      const a = await start(db, u, R, 1, 0);
      await clear(db);
      const b = await as(db, u, 'select public.hr_trade_order_start(0, $1, 1, 0::bigint, $2::uuid) as r', [R, idem()]);
      await clear(db);
      if (a.error !== 'bad_recipe' || b.error !== 'bad_recipe') p.push(R + ' starts: ' + js([a.error || a, b.error || b]));
    }
    return p;
  },

  'TJ-LOCK': async (db) => {
    const p = [], R = 'finish_steel_sword_b2';
    await lit(db);
    /* the Masterwork jobs are closed (TJ-SHUT): opened here for the lock's own rule */
    await db.query("update public.hr_trade_kinds set ships = 'v030' where kind = 'finish_steel_sword'");
    await db.query("update public.hr_flags set enabled = true where key = 'work_benches'");
    await pin(db, at('10:00'));
    const u = await makeHero(db);
    await openAll(db, u);
    await db.query("insert into public.account_work_benches (user_id, trade, tier) values ($1, 'smithing', (select max(tier) from public.hr_bench_tiers where trade = 'smithing'))", [u]);
    await setPurse(db, u, 50000000);
    await setBank(db, u, 'steel_sword', 3);
    await db.query("insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, 'steel_sword', 2)", [u]);
    const lock = (item, on) => (on ? db.query('insert into public.player_item_rules (user_id, slot, item_id, locked) values ($1, 0, $2, true)', [u, item]) : db.query('delete from public.player_item_rules where user_id = $1 and item_id = $2', [u, item]));
    const order = async (n, gold) => { await clear(db); return as(db, u, 'select public.hr_trade_order_start(0, $1, $2, $3::bigint, $4::uuid) as r', [R, n, gold, idem()]); };
    const rest = async () => { const s = JSON.parse(await snapshot(db, u)); return js([s[0].purse, s[0].bank, s[0].bag, s[0].jobs]); };
    const open = await rowOf(db, u, R);
    if (!open || !open.quote.ok || !open.order.ok || open.quote.count !== 5) return ['CONTROL: unlocked, five swords open the job as ' + js(open && [open.quote, open.order])];
    await lock('steel_sword', true);
    const shut = await rowOf(db, u, R), was = await rest(), gold = Number(open.quote.work ? open.quote.work.gold : open.quote.fee);
    if (shut.quote.error !== 'item_locked' || shut.quote.item_id !== 'steel_sword' || shut.order.error !== 'item_locked') p.push('the row of a locked sword reads ' + js([shut.quote, shut.order]));
    const a = await start(db, u, R, 1, gold), b = await order(5, gold);
    if (a.error !== 'item_locked' || b.error !== 'item_locked') p.push('the starts of a locked sword answer ' + js([a.error || a.ok, b.error || b.ok]));
    if (await rest() !== was || await openJob(db, u)) p.push('a refused start moved something: ' + await rest());
    /* a locked bar is a material, and another hero's lock is not this one's: both still work */
    await lock('steel_sword', false); await lock('steel_bar', true);
    const ok = await start(db, u, R, 1, gold);
    if (!ok.ok) p.push('a locked bar shut the job: ' + js(ok));
    else if (await one(db, "select coalesce(sum(qty), 0)::int from public.player_inventory where user_id = $1 and item_id = 'steel_sword'", [u]) !== 1) p.push('the unlocked job did not take one sword from the bag');
    return p;
  },
};

/* the arms that drive the retired clock (tests/_work-clock.mjs), planted inside the arm's own transaction */
const OLD_CLOCK = new Set(['TJ-BOTH', 'TJ-STOP', 'TJ-STALE', 'TJ-RETRY', 'TJ-TWIN', 'TJ-ORDER', 'TJ-DAY', 'TJ-RULE', 'TJ-MIDNIGHT', 'TJ-TIME', 'TJ-LAND']);

async function runArms(db, only) {
  const out = {};
  for (const name of Object.keys(ARMS)) {
    if (only && !only.includes(name)) continue;
    try { out[name] = await H.inTx(db, async () => { if (OLD_CLOCK.has(name)) await plantWorkClock(db); return ARMS[name](db); }); } catch (e) { out[name] = [(e && e.harness ? 'harness: ' : 'threw: ') + String(e && e.message).slice(0, 400)]; }
  }
  return out;
}

/* TJ-DARK: the chain to the file before the cut, on its own replay; `plant` lights the switch before that last file (the proof). */
const CUT = '1079-one-town-work-cut.sql';
async function darkBeforeTheCut(plant = false) {
  const order = (await chainFiles()).map(([n]) => n);
  const i = order.indexOf(CUT);
  if (i < 1) throw Object.assign(new Error(CUT + ' is not in the chain'), { harness: true });
  const upTo = order[i - 1];
  const { db } = await bootReplay({ upTo, ...(plant ? { seedBefore: new Map([[upTo, "update public.hr_flags set enabled = true where key = 'trade_jobs';"]]) } : {}) });
  const r = (await db.query("select enabled from public.hr_flags where key = 'trade_jobs'")).rows;
  await db.close();
  return r.length === 1 && r[0].enabled === false ? [] : ['the chain up to ' + upTo + ' holds trade_jobs ' + js(r) + ': a file before the cut lights it'];
}

/* SQL MUTANTS, planted in the live body (each anchor found exactly once), and the arm that must go red. */
const MUTANTS = [
  { arm: 'TJ-NO-LIMIT', name: 'the old day of work is back', sql: 'update public.hr_work_day set free_min = 480, premium_extra_min = 120', undo: 'update public.hr_work_day set free_min = 2880, premium_extra_min = 0' },
  { arm: 'TJ-BUSY', name: 'the hunt door does not see a trade job', fn: 'public.hr_hunt_enter_check(uuid,integer,text,jsonb,integer,integer,boolean)',
    find: '  if exists (select 1 from public.trade_jobs j where j.user_id = p_uid and j.slot = p_slot and j.settled_at is null) then', repl: '  if false then' },
  { arm: 'TJ-BUSY', name: 'Carry on lets HRJ01 stop the press for all', fn: 'public.hr_carry_on(integer[],bigint,uuid,jsonb)',
    find: "    exception when sqlstate 'HRC70' or sqlstate 'HRJ01' then", repl: "    exception when sqlstate 'HRC70' then" },
  { arm: 'TJ-BUSY', name: 'Burn all runs with no server count', sql: 'alter table public.player_state disable trigger hr_work_run_count', undo: 'alter table public.player_state enable trigger hr_work_run_count' },
  { arm: 'TJ-TWIN', name: 'the draw ORs 63 where mulberry32 ORs 61', fn: 'public.hr_trade_mulberry(bigint)',
    find: 'x := t # (t >> 7); y := t | 61;', repl: 'x := t # (t >> 7); y := t | 63;' },
  { arm: 'TJ-TWIN', name: 'the cascade calls a Fine roll Plain', fn: 'public.hr_trade_roll(text,integer,integer,boolean,integer,integer,integer,bigint,bigint)',
    find: 'if public.hr_trade_mulberry(v_a) < v_fine then v_fn := v_fn + 1; else v_plain := v_plain + 1; end if;',
    repl: 'if public.hr_trade_mulberry(v_a) < v_fine then v_plain := v_plain + 1; else v_plain := v_plain + 1; end if;' },
  { arm: 'TJ-TWIN', name: 'a gathering attempt over 1000 rolls its second unit at the whole yield', fn: 'public.hr_trade_roll(text,integer,integer,boolean,integer,integer,integer,bigint,bigint)',
    find: 'if public.hr_trade_mulberry(v_a) < (v_y - 1000)::float8 / 1000::float8 then', repl: 'if public.hr_trade_mulberry(v_a) < v_y::float8 / 1000::float8 then' },
  { arm: 'TJ-TWIN', name: 'the day\'s stop ignores bought work', fn: 'public.hr_trade_work_stop(uuid,integer,timestamp with time zone)',
    find: 'v_x0 := case when v_d0 = v_tms then v_extra when', repl: 'v_x0 := case when v_d0 = v_tms then 0 when' },
  { arm: 'TJ-MIDNIGHT', name: 'a job read after midnight forgets the blocks bought on its own day', fn: 'public.hr_trade_work_stop(uuid,integer,timestamp with time zone)',
    find: 'v_x0 := case when v_d0 = v_tms then v_extra when v_d0 > v_tms or v_block is null then 0', repl: 'v_x0 := case when v_d0 = v_tms then v_extra when true then 0' },
  { arm: 'TJ-MIDNIGHT', name: 'a past day\'s blocks are counted up to now, not to its own midnight', fn: 'public.hr_trade_work_stop(uuid,integer,timestamp with time zone)',
    find: "and l.at < timestamptz '1970-01-01 00:00:00+00' + v_mid * interval '1 millisecond') end;", repl: ') end;' },
  { arm: 'TJ-BAND', name: 'a band opens only on a record at exactly that band', fn: 'public.hr_trade_band_open(uuid,integer)',
    find: 'd.danger_held is not null and g.band >= p_band);', repl: 'd.danger_held is not null and g.band = p_band);' },
  { arm: 'TJ-BAND', name: 'a record opens the bands deeper than it', fn: 'public.hr_trade_band_open(uuid,integer)',
    find: 'd.danger_held is not null and g.band >= p_band);', repl: 'd.danger_held is not null and g.band <= p_band);' },
  { arm: 'TJ-ORDER', name: 'a gathering hero is not busy', fn: 'public.hr_trade_job_begin(integer,text,integer,bigint,bigint,uuid)',
    find: "if v_st.active_kind <> 'idle' or v_h.id is not null", repl: "if v_h.id is not null" },
  { arm: 'TJ-COMPANY', name: 'a hero\'s credit replaces the company\'s total', fn: 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)',
    find: 'do update set xp = x.xp + excluded.xp, updated_at = now();', repl: 'do update set xp = excluded.xp, updated_at = now();' },
  { arm: 'TJ-COMPANY', name: 'a second hero\'s credit is dropped', fn: 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)',
    find: 'on conflict (user_id, trade_id) do update set xp = x.xp + excluded.xp, updated_at = now();', repl: 'on conflict (user_id, trade_id) do nothing;' },
  { arm: 'TJ-COMPANY', name: 'the journal row says 0 XP', fn: 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)',
    find: "'trade', j.trade, 'xp', v_xp,", repl: "'trade', j.trade, 'xp', 0," },
  { arm: 'TJ-COMPANY', name: 'the journal row is under the wrong trade', fn: 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)',
    find: "'trade', j.trade, 'xp', v_xp,", repl: "'trade', 'mining', 'xp', v_xp," },
  { arm: 'TJ-COMPANY', name: 'the XP is journalled nowhere', fn: 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)',
    find: "if v_xp > 0 then\n    insert into public.player_ledger", repl: 'if false then\n    insert into public.player_ledger' },
  { arm: 'TJ-COMPANY', name: 'the store is credited more than the journal says', fn: 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)',
    find: "values (p_user, j.trade, v_xp)", repl: "values (p_user, j.trade, v_xp + 1)" },
  { arm: 'TJ-COMPANY', name: 'a job\'s fee files as the bench tax', fn: 'public.hr_gold_kind(text,text,uuid)',
    find: '  select case\n', repl: "  select case\n    when p_kind = 'craft' then 'bench_tax'\n" },
  { arm: 'TJ-ORDER', name: 'every band is open', fn: 'public.hr_trade_band_open(uuid,integer)',
    find: 'return coalesce(p_band, -1) = 0 or exists', repl: 'return true or exists' },
  { arm: 'TJ-ORDER', name: 'the fee is never re-quoted', fn: 'public.hr_trade_job_begin(integer,text,integer,bigint,bigint,uuid)',
    find: 'if v_gold <> p_fee then', repl: 'if false then' },
  { arm: 'TJ-ORDER', name: 'the trade Level never gates', fn: 'public.hr_trade_open_of(uuid,integer,text)',
    find: 'when l.lv0 < r.r_level then', repl: 'when false then' },
  { arm: 'TJ-QUOTES', name: 'the read is not limited', fn: 'public.hr_trade_job_quotes(integer)',
    find: 'if not public.hr_rate_ok(', repl: 'if false and not public.hr_rate_ok(' },
  { arm: 'TJ-QUOTES', name: 'every account\'s Storage feeds the count', fn: 'public.hr_trade_quotes_of(uuid,integer,text)',
    find: 'left join public.account_bank b on b.user_id = p_user and b.item_id = e.key', repl: 'left join (select item_id, sum(qty) as qty from public.account_bank group by 1) b on b.item_id = e.key' },
  { arm: 'TJ-QUOTES', name: 'every hero\'s bag feeds the count', fn: 'public.hr_trade_quotes_of(uuid,integer,text)',
    find: 'left join public.player_inventory i on i.user_id = p_user and i.slot = p_slot and i.item_id = e.key', repl: 'left join (select item_id, sum(qty) as qty from public.player_inventory where user_id = p_user group by 1) i on i.item_id = e.key' },
  { arm: 'TJ-QUOTES', name: 'the last job is anyone\'s', fn: 'public.hr_trade_job_quotes(integer)',
    find: 'where t.user_id = v_uid and t.slot = p_slot and t.settled_at is not null', repl: 'where t.settled_at is not null' },
  { arm: 'TJ-QUOTES', name: 'the stock is everyone\'s', fn: 'public.hr_trade_job_quotes(integer)',
    find: 'from public.company_stock where user_id = v_uid group by item_id', repl: 'from public.company_stock group by item_id' },
  { arm: 'TJ-QUOTES', name: 'the list prices one set more than it quotes', fn: 'public.hr_trade_quotes_of(uuid,integer,text)',
    find: "'fee', m.fee, 'spent_ms'", repl: "'fee', public.hr_trade_job_fee(r.kind, r.band, m.n::int + 1), 'spent_ms'" },
  { arm: 'TJ-AFFORD', name: 'THE QUOTED COUNT IGNORES THE PURSE', fn: 'public.hr_trade_quotes_of(uuid,integer,text)',
    find: 'case when g.refusal is null then n.n else 0 end, v_purse) a', repl: 'case when g.refusal is null then n.n else 0 end, 1000000000000) a' },
  { arm: 'TJ-AFFORD', name: 'the count is one set more than the purse pays', fn: 'public.hr_trade_afford(text,integer,bigint,bigint)',
    find: 'end loop;', repl: 'end loop;\n  n := n + 1; fee := public.hr_trade_job_fee(p_kind, p_band, n::int);' },
  { arm: 'TJ-AFFORD', name: 'the count is one set fewer than the purse pays', fn: 'public.hr_trade_afford(text,integer,bigint,bigint)',
    find: 'end loop;', repl: 'end loop;\n  n := greatest(0, n - 1); fee := public.hr_trade_job_fee(p_kind, p_band, n::int);' },
  { arm: 'TJ-AFFORD', name: 'the fee of the last set asked is said, not the count\'s', fn: 'public.hr_trade_afford(text,integer,bigint,bigint)',
    find: 'end loop;', repl: 'end loop;\n  fee := v_fee;' },
  { arm: 'TJ-AFFORD', name: 'a purse of exactly the whole row\'s fee is short of it', fn: 'public.hr_trade_afford(text,integer,bigint,bigint)',
    find: 'if v_top <= v_gold then n := v_hi;', repl: 'if v_top < v_gold or v_top = 0 then n := v_hi;' },
  { arm: 'TJ-AFFORD', name: 'a purse of exactly some sets\' fee is short of the last', fn: 'public.hr_trade_afford(text,integer,bigint,bigint)',
    find: 'if v_fee <= v_gold then n := v_mid;', repl: 'if v_fee < v_gold then n := v_mid;' },
  { arm: 'TJ-AFFORD', name: 'a row the purse pays no set of is open', fn: 'public.hr_trade_quotes_of(uuid,integer,text)',
    find: 'when m.n < 1 then', repl: 'when false then' },
  { arm: 'TJ-AFFORD', name: 'the shut row names the whole row\'s fee, not one set\'s', fn: 'public.hr_trade_quotes_of(uuid,integer,text)',
    find: "'fee', public.hr_trade_job_fee(r.kind, r.band, 1))", repl: "'fee', public.hr_trade_job_fee(r.kind, r.band, n.n::int))" },
  { arm: 'TJ-AFFORD', name: 'the purse is the richest account\'s', fn: 'public.hr_trade_quotes_of(uuid,integer,text)',
    find: 'public.hr_purse_of(p_user)', repl: '(select max(w.gold) from public.account_wallet w)' },
  { arm: 'TJ-AFFORD', name: 'a purse that dropped since the read keeps the old row on screen', fn: 'public.hr_trade_job_begin(integer,text,integer,bigint,bigint,uuid)',
    find: "case when v_a->>'error' = 'insufficient_gold' then public.hr_trade_fresh_quote(", repl: 'case when false then public.hr_trade_fresh_quote(' },
  { arm: 'TJ-AFFORD', name: 'the time of the row is the whole day\'s, not the count\'s', fn: 'public.hr_trade_quotes_of(uuid,integer,text)',
    find: ', pc.n, m.n::int, 1000000000000)', repl: ', pc.n, n.n::int, 1000000000000)' },
  /* THE AMOUNT (1128-job-amount.sql) */
  { arm: 'TJ-AMOUNT', name: 'the count read answers the whole row whatever is picked', fn: 'public.hr_trade_job_count_quote(integer,text,integer)',
    find: "or p_count >= (v_row->'quote'->>'count')::int then", repl: 'or true then' },
  { arm: 'TJ-AMOUNT', name: 'the count read prices one try more than it says', fn: 'public.hr_trade_job_count_quote(integer,text,integer)',
    find: "'fee', v_q->'fee'", repl: "'fee', to_jsonb(public.hr_trade_job_fee(r.kind, r.band, v_n + 1))" },
  { arm: 'TJ-AMOUNT', name: 'the count read is not limited', fn: 'public.hr_trade_job_count_quote(integer,text,integer)',
    find: 'if not public.hr_rate_ok(', repl: 'if false and not public.hr_rate_ok(' },
  { arm: 'TJ-GEAR', name: 'the server has no role for the Masterwork staff', sql: "delete from public.hr_hunt_weapons where item_id = 'willow_staff_masterwork'",
    undo: "insert into public.hr_hunt_weapons (item_id, weapon_type) select 'willow_staff_masterwork', weapon_type from public.hr_hunt_weapons where item_id = 'willow_staff'" },
  { arm: 'TJ-SHUT', name: 'one Masterwork job is open', sql: "update public.hr_trade_kinds set ships = 'v030' where kind = 'finish_steel_sword'", undo: "update public.hr_trade_kinds set ships = 'later' where kind = 'finish_steel_sword'" },
  { arm: 'TJ-LOCK', name: 'a job uses up a locked sword', fn: 'public.hr_trade_open_of(uuid,integer,text)', find: 'when kp.item is not null then', repl: 'when false then' },
  { arm: 'TJ-LOCK', name: 'a locked bar shuts the job', fn: 'public.hr_trade_open_of(uuid,integer,text)',
    find: "and exists (select 1 from public.hr_item_slots s where s.item_id = e.key and s.equip_slot <> 'ammo')", repl: '' },
  { arm: 'TJ-RETRY', name: 'THE CHECK THIS REPLACED: the switch off after the cut refuses a retry',
    text: ["if v_lit is null or (v_lit and to_regprocedure('public.hr_hearth_fuel_of(text)') is null) then", "if v_lit is distinct from (to_regprocedure('public.hr_hearth_fuel_of(text)') is not null) then"] },
  { arm: 'TJ-RETRY', name: 'a lit switch before the cut is not refused',
    text: ["if v_lit is null or (v_lit and to_regprocedure('public.hr_hearth_fuel_of(text)') is null) then", 'if v_lit is null then'] },
  { arm: 'TJ-RETRY', name: 'a retry closes the jobs',
    text: ["designer''s read of the sample.')\n  on conflict (key) do nothing;", "designer''s read of the sample.')\n  on conflict (key) do update set enabled = false;"] },
  { arm: 'TJ-RETRY', name: 'the self-check moves the switch',
    text: ["raise exception using errcode = 'HRF73', message = 'k1-job-slice §9 complete - rolling back';\n  exception when sqlstate 'HRF73' then\n    null;\n  end;", "raise exception using errcode = 'HRF73', message = 'k1-job-slice §9 complete - rolling back';\n  exception when sqlstate 'HRF73' then\n    update public.hr_flags set enabled = not enabled where key = 'trade_jobs';\n  end;"] },
  ...['hr_trade_job_quotes', 'hr_trade_job_start', 'hr_trade_job_end'].map((rpc) => ({ arm: 'TJ-WALL', name: 'the Game Master\'s list names ' + rpc,
    sql: "insert into public.hr_gm_wall_allow (rpc, why) values ('" + rpc + "', 'a mutant')", undo: "delete from public.hr_gm_wall_allow where rpc = '" + rpc + "'" })),
  { arm: 'TJ-WALL', name: 'the read has no door of its own', fn: 'public.hr_trade_job_quotes(integer)',
    find: 'perform public.hr_access_check();', repl: 'null;' },
  { arm: 'TJ-WALL', name: 'the start has no door of its own', fn: 'public.hr_trade_job_start(integer,text,integer,bigint,uuid)',
    find: "not public.hr_rpc_gate('hunt')", repl: 'false' },
  { arm: 'TJ-WALL', name: 'the end has no door of its own', fn: 'public.hr_trade_job_end(integer,boolean,uuid)',
    find: "if not public.hr_rpc_gate('hunt') then", repl: 'if false then' },
  { arm: 'TJ-QUOTES', name: 'the list opens a band the start refuses', fn: 'public.hr_trade_quotes_of(uuid,integer,text)',
    find: 'case when g.refusal is not null then g.refusal', repl: "case when g.refusal is not null and g.refusal->>'error' <> 'band_locked' then g.refusal" },
  { arm: 'TJ-STALE', name: 'THE START CHARGES THE FEE THE CLIENT SENT', fn: 'public.hr_trade_job_begin(integer,text,integer,bigint,bigint,uuid)',
    find: "v_fee := (v_q->>'fee')::bigint;", repl: 'v_fee := p_fee;' },
  { arm: 'TJ-STALE', name: 'a stale fee above the server\'s is charged at the server\'s, not refused', fn: 'public.hr_trade_job_begin(integer,text,integer,bigint,bigint,uuid)',
    find: 'if v_gold <> p_fee then', repl: 'if v_gold > p_fee then' },
  { arm: 'TJ-STALE', name: 'a stale fee below the server\'s is charged the server\'s unseen', fn: 'public.hr_trade_job_begin(integer,text,integer,bigint,bigint,uuid)',
    find: 'if v_gold <> p_fee then', repl: 'if v_gold < p_fee then' },
  { arm: 'TJ-STALE', name: 'quote_changed keeps the old row on screen', fn: 'public.hr_trade_job_begin(integer,text,integer,bigint,bigint,uuid)',
    find: "'error', 'quote_changed', 'fee', v_gold, 'count', v_count))\n      || public.hr_trade_fresh_quote(v_uid, p_slot, p_recipe, p_amount is not null); end if;",
    repl: "'error', 'quote_changed', 'fee', v_gold, 'count', v_count)); end if;" },
  { arm: 'TJ-STALE', name: 'a refused gate keeps the old row on screen', fn: 'public.hr_trade_job_begin(integer,text,integer,bigint,bigint,uuid)',
    find: "return public.hr_note_rejection(c_verb, p_slot, v_q) || public.hr_trade_fresh_quote(v_uid, p_slot, p_recipe, p_amount is not null); end if;",
    repl: 'return public.hr_note_rejection(c_verb, p_slot, v_q); end if;' },
  { arm: 'TJ-STALE', name: 'short_inputs keeps the old row on screen', fn: 'public.hr_trade_job_begin(integer,text,integer,bigint,bigint,uuid)',
    find: "'error', 'short_inputs'))\n        || public.hr_trade_fresh_quote(v_uid, p_slot, p_recipe, p_amount is not null);", repl: "'error', 'short_inputs'));" },
  { arm: 'TJ-LEAN', name: 'THE SECTION QUOTES EVERY RECIPE AGAIN', fn: 'public.hr_trade_jobs_view(uuid,integer)',
    find: "    'job', v_job)", repl: "    'job', v_job, 'recipes', public.hr_trade_quotes_of(p_user, p_slot, null))" },
  { arm: 'TJ-LEAN', name: 'the section prices every recipe under another name, its keys unchanged', fn: 'public.hr_trade_jobs_view(uuid,integer)',
    find: "    'job', v_job)", repl: "    'job', (select case when max(public.hr_trade_job_fee(r.kind, r.band, 1)) >= 0 then v_job end from public.hr_trade_recipes r))" },
  { arm: 'TJ-LEAN', name: 'the section lists the recipes, unpriced', fn: 'public.hr_trade_jobs_view(uuid,integer)',
    find: "    'job', v_job)", repl: "    'job', v_job, 'names', (select jsonb_agg(r.name) from public.hr_trade_recipes r))" },
  { arm: 'TJ-LEAN', name: 'the town settle\'s read quotes a recipe', fn: 'public.hr_tick_town_state(uuid,integer)',
    find: "  return v_m || jsonb_build_object(\n", repl: "  perform public.hr_trade_job_quote(p_user, v_st.slot, 'meal_b0', null);\n  return v_m || jsonb_build_object(\n" },
  { arm: 'TJ-LEAN', name: 'an envelope read reaches a quote only for a hero at a bench', fn: 'public.hr_bench_run_view(uuid,integer)',
    find: 'begin\n', repl: "begin\n  if exists (select 1 from public.player_state x where x.user_id = p_user and x.slot = p_slot and x.active_kind = 'nothing_yet') then perform public.hr_trade_quotes_of(p_user, p_slot, null); end if;\n" },
  { arm: 'TJ-BOTH', name: 'the settle rolls to its own instant, not the job\'s end', fn: 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)',
    find: 'v_ms := floor(extract(epoch from (v_at - j.started_at)) * 1000)::bigint;', repl: 'v_ms := floor(extract(epoch from (p_at - j.started_at)) * 1000)::bigint;' },
  { arm: 'TJ-STOP', name: 'a stop lands the whole job', fn: 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)',
    find: 'v_at := greatest(j.started_at, least(p_at, v_end));', repl: 'v_at := v_end;' },
  { arm: 'TJ-STOP', name: 'the unattempted sets are kept', fn: 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)',
    find: 'v_n := l.per * (v_ret + v_unused) - ', repl: 'v_n := l.per * v_ret - ' },
  { arm: 'TJ-STOP', name: 'a stop keeps the fee of the sets it never attempted', fn: 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)',
    find: 'if v_unused > 0 and j.fee > 0 then', repl: 'if false then' },
  { arm: 'TJ-STOP', name: 'the refund is the whole fee, attempted sets included', fn: 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)',
    find: 'v_fee_back := j.fee - ((j.fee * (j.count - v_unused) + j.count - 1) / j.count);', repl: 'v_fee_back := j.fee;' },
  /* 1365-job-landing.sql */
  { arm: 'TJ-LAND', name: 'THE SETTLE PAYS AGAIN WHAT LANDED', fn: 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)', find: '  v_had := j.landed;', repl: "  v_had := '{}'::jsonb;" },
  { arm: 'TJ-LAND', name: 'a landing forgets what it landed', fn: 'public.hr_trade_job_land(integer)', find: 'update public.trade_jobs set landed = v_sum where id = j.id;', repl: '' },
  { arm: 'TJ-LAND', name: 'a landing pays the whole job so far, every time', fn: 'public.hr_trade_job_land(integer)', find: 'v_d := v_d || jsonb_build_object(v_k, v_now - v_was);', repl: 'v_d := v_d || jsonb_build_object(v_k, v_now);' },
  { arm: 'TJ-LAND', name: 'a landing runs past the day\'s cap', fn: 'public.hr_trade_job_land(integer)', find: "'spent_ms')::bigint * interval '1 millisecond'), v_stop));", repl: "'spent_ms')::bigint * interval '1 millisecond')));" },
  { arm: 'TJ-LAND', name: 'the settle pays the XP again', fn: 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)', find: "v_xp := (v_roll->>'xp')::bigint - coalesce((v_had->>'xp')::bigint, 0);", repl: "v_xp := (v_roll->>'xp')::bigint;" },
  { arm: 'TJ-LAND', name: 'the settle hands a returned set back again', fn: 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)', find: "v_ret := (v_roll->>'returned')::bigint - coalesce((v_had->>'returned')::bigint, 0);", repl: "v_ret := (v_roll->>'returned')::bigint;" },
  { arm: 'TJ-LAND', name: 'a retuned job refunds tries that landed', fn: 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)', find: "greatest((v_roll->>v_k)::bigint, coalesce((v_had->>v_k)::bigint, 0))", repl: "(v_roll->>v_k)::bigint" },
  { arm: 'TJ-LAND', name: 'the section never says what landed', fn: 'public.hr_trade_jobs_view(uuid,integer)', find: "coalesce((v_open.landed->>'attempts')::bigint, 0)", repl: '0' },
  { arm: 'TJ-LAND', name: 'the landing is not journalled', fn: 'public.hr_trade_job_land(integer)', find: '  if v_made > 0 then', repl: '  if false then' },
  { arm: 'TJ-DAY', name: 'a job the day ends keeps the fee of its unattempted sets', fn: 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)',
    find: 'if v_unused > 0 and j.fee > 0 then', repl: 'if v_unused > 0 and j.fee > 0 and v_at < v_end then' },
  { arm: 'TJ-RULE', name: 'the rule ignores a running job', fn: 'public.hr_time_auto_buy(uuid,integer,text)',
    find: '       and not public.hr_trade_job_wants_block(p_user, p_slot) then', repl: '       then' },
  { arm: 'TJ-RULE', name: 'the rule\'s sweep never visits a hero with a job', fn: 'public.hr_time_auto_sweep(integer)',
    find: 'or exists (select 1 from public.trade_jobs t where t.user_id = r.user_id and t.slot = r.slot and t.settled_at is null)', repl: 'or false' },
  { arm: 'TJ-TWIN', name: 'the roller ignores the quality switch', fn: 'public.hr_trade_roll(text,integer,integer,boolean,integer,integer,integer,bigint,bigint)',
    find: 'if k.rolls is null or c.quality_live <> 1 then v_plain := v_plain + 1; continue; end if;', repl: 'if k.rolls is null then v_plain := v_plain + 1; continue; end if;' },
  { arm: 'TJ-DAY', name: 'the work day is never spent', fn: 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)',
    find: "update public.player_state set work_day = (f->>'day')::date, work_ms = least(86400000, greatest(0, (f->>'used_ms')::bigint)),",
    repl: 'update public.player_state set work_day = work_day, work_ms = work_ms,' },
  { arm: 'TJ-DAY', name: 'the sweep collects a job bought work lengthened', fn: 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)',
    find: 'if not coalesce(p_early, false) and v_end > p_at then', repl: 'if false then' },
  /* QA pass 7 (1109): the quote is what the time left fits, and says what it should make */
  { arm: 'TJ-TIME', name: 'THE READ QUOTES A WHOLE DAY WHATEVER IS LEFT', fn: 'public.hr_trade_quotes_of(uuid,integer,text)',
    find: "pc.n, 100000, v_run)->>'attempts')::bigint, 0) end as n) t", repl: "pc.n, 100000, 1000000000000)->>'attempts')::bigint, 0) end as n) t" },
  { arm: 'TJ-TIME', name: 'the read says the tries are the goods', fn: 'public.hr_trade_quotes_of(uuid,integer,text)',
    find: "'made', (m.n * (case when k.stage = 'gather' then s.y else least(s.y, 1000) end) * greatest(1, r.out) + 500) / 1000,", repl: "'made', m.n," },
  { arm: 'TJ-TIME', name: 'the read ignores the work rule', fn: 'public.hr_trade_job_rule_ms(uuid,integer,timestamp with time zone)',
    find: '  if v_up is null then return 0; end if;', repl: '  return 0;' },
  { arm: 'TJ-TIME', name: 'a row with no time for a try is open', fn: 'public.hr_trade_quotes_of(uuid,integer,text)',
    find: 'when t.n < 1 then', repl: 'when false then' },
  /* QA pass 7 item 5 (1110): a meal-line set makes a kit */
  { arm: 'TJ-KIT', name: 'A MEAL SET LANDS ONE GOOD', fn: 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)',
    find: '  v_out := j.out;', repl: '  v_out := 1;' },
  /* Security part B (1129-terms-at-start.sql): B-1, a job's terms are its start's; B-2, the start decides the Storage room its settle needs */
  { arm: 'TJ-TERMS', name: 'THE SETTLE PRICES A SET BY THE CATALOGUE AT THE SETTLE (B-1)', fn: 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)',
    find: '  v_out := j.out;', repl: '  v_out := greatest(1, coalesce((select r.out from public.hr_trade_recipes r where r.recipe = j.recipe), 1));' },
  { arm: 'TJ-TERMS', name: 'the start freezes one good a set', fn: 'public.hr_trade_job_terms()',
    find: 'new.out := coalesce((select greatest(1, r.out) from public.hr_trade_recipes r where r.recipe = new.recipe), 1);', repl: 'new.out := 1;' },
  { arm: 'TJ-TERMS', name: 'a job\'s terms may be rewritten after its start', fn: 'public.hr_trade_job_terms()',
    find: '  elsif new.out is distinct from old.out then', repl: '  elsif false then' },
  { arm: 'TJ-ROOM', name: 'THE START NEVER COUNTS THE ROOM (B-2)', fn: 'public.hr_trade_job_begin(integer,text,integer,bigint,bigint,uuid)',
    find: '  if v_room > 0 and public.hr_storage_room_used(v_uid) + v_room > public.hr_storage_room_cap(v_uid) then', repl: '  if false then' },
  { arm: 'TJ-ROOM', name: 'the start counts the face alone, not the inputs a stop hands back', fn: 'public.hr_trade_job_begin(integer,text,integer,bigint,bigint,uuid)',
    find: "union select ik from jsonb_object_keys(coalesce(v_q->'inputs', '{}'::jsonb)) ik", repl: 'union select null::text where false' },
  { arm: 'TJ-KIT', name: 'the result counts goods as sets', fn: 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)',
    find: "* v_cut, 'sets', v_made, 'out', v_out,", repl: "* v_cut, 'sets', v_made * v_out, 'out', v_out," },
  { arm: 'TJ-KIT', name: 'the catalogue\'s Cook Shrimp set is one more good', sql: "update public.hr_trade_recipes set out = out + 1 where recipe = 'meal_b0'",
    undo: "update public.hr_trade_recipes set out = out - 1 where recipe = 'meal_b0'" },
  { arm: 'TJ-KIT', name: 'the NPC pays a meal good its whole set\'s bound', sql: "insert into public.hr_hunt_vendor_value (item_id, unit) values ('cooked_shrimp', 2) on conflict (item_id) do update set unit = 2",
    undo: "delete from public.hr_hunt_vendor_value where item_id = 'cooked_shrimp'" },
  { arm: 'TJ-KEY', name: 'the pointer leaves idle under a job', fn: 'public.hr_trade_job_busy()',
    find: 'if exists (select 1 from public.trade_jobs j where j.user_id = new.user_id', repl: 'if false and exists (select 1 from public.trade_jobs j where j.user_id = new.user_id' },
  { arm: 'TJ-PURSE', name: 'a fee the purse cannot pay starts the job free', fn: 'public.hr_trade_job_begin(integer,text,integer,bigint,bigint,uuid)',
    find: "if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRJ12'", repl: "if false then raise exception using errcode = 'HRJ12'" },
  { arm: 'TJ-PURSE', name: 'a refused fee keeps the inputs it took', fn: 'public.hr_trade_job_begin(integer,text,integer,bigint,bigint,uuid)',
    find: "if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRJ12', message = 'trade job: hr_apply refused'; end if;",
    repl: "if coalesce(v_a->>'ok', 'false') <> 'true' then return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false)); end if;" },
  { arm: 'TJ-PURSE', name: 'the fee is never charged', fn: 'public.hr_trade_job_begin(integer,text,integer,bigint,bigint,uuid)',
    find: "'gold', -v_gold,\n             'journal'", repl: "'gold', 0,\n             'journal'" },
  { arm: 'TJ-PURSE', name: 'the inputs are taken twice', fn: 'public.hr_trade_job_begin(integer,text,integer,bigint,bigint,uuid)',
    find: "    if coalesce(v_take->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRJ11'", repl: "    v_take := public.hr_materials_take(v_uid, p_slot, v_need, true);\n    if coalesce(v_take->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRJ11'" },
  { arm: 'TJ-SURFACE', name: 'the start hands back the seed', fn: 'public.hr_trade_job_begin(integer,text,integer,bigint,bigint,uuid)',
    find: "'job', (select to_jsonb(t) - 'seed' from public.trade_jobs t where t.id = v_job)", repl: "'job', (select to_jsonb(t) from public.trade_jobs t where t.id = v_job)" },
];

async function main() {
  const oi = process.argv.indexOf('--only');
  const only = oi > 0 ? process.argv[oi + 1].split(',') : null;
  let dark = [];
  if (!only || only.includes('TJ-DARK')) {
    try {
      dark = await darkBeforeTheCut();
      if (MUTATE) {
        const lit = await darkBeforeTheCut(true);
        console.log(dark.length ? '✗ harness: TJ-DARK is red on the clean chain' : lit.length ? '✓ TJ-DARK goes red on: a file before the cut lights the switch  (' + lit[0].slice(0, 110) + ')'
          : '✗ TJ-DARK stayed GREEN on: a file before the cut lights the switch');
        if (dark.length || !lit.length) process.exit(1);
      }
    } catch (e) { console.error('✗ the chain would not replay to the file before the cut: ' + String(e.message).slice(0, 600)); process.exit(2); }
  }
  let db;
  try { ({ db } = await bootReplay()); } catch (e) { console.error('✗ the chain would not replay: ' + String(e.message).slice(0, 600)); process.exit(2); }
  await plantFuelRuns(db);
  await H.pinDice(db);
  await db.query("update public.hr_flags set enabled = false where key = 'beta_premium'");
  /* the jobs with a fee, as they run with Workstations off (2370's undo); tests/work-benches.mjs plays them with Workstations on */
  await db.query("update public.hr_flags set enabled = false where key = 'work_benches'");
  if (MUTATE) {
    let bad = 0;
    const clean = await runArms(db, only), mine = MUTANTS.filter((m) => !only || only.includes(m.arm));
    for (const [name, pr] of Object.entries(clean)) if (pr.length) { console.error('✗ harness: ' + name + ' is red on the clean chain: ' + pr[0]); bad++; }
    if (bad) process.exit(1);
    for (const m of mine) {
      const text = SQL_1073;
      const def = m.fn ? String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).replace(/\r/g, '') : m.text ? text : null;
      const [find, repl] = m.text || [m.find, m.repl];
      if (def !== null && def.split(find).length !== 2) { console.error('✗ mutant "' + m.name + '": its anchor is not found exactly once in ' + (m.fn || '1073')); bad++; continue; }
      if (m.fn) await db.exec(def.replace(find, () => repl)); else if (m.text) SQL_1073 = def.replace(find, () => repl); else await db.exec(m.sql);
      try {
        const first = ((await runArms(db, [m.arm]))[m.arm] || [])[0];
        if (!first) { console.error('✗ ' + m.arm + ' stayed GREEN on: ' + m.name); bad++; }
        else if (/^threw|^harness/.test(first)) { console.error('✗ harness: ' + m.arm + ' broke on: ' + m.name + ' (' + first.slice(0, 200) + ')'); bad++; }
        else console.log('✓ ' + m.arm + ' goes red on: ' + m.name + '  (' + first.slice(0, 110) + ')');
      } finally { SQL_1073 = text; if (m.fn) await db.exec(def); else if (m.sql) await db.exec(m.undo); }
    }
    console.log(bad ? 'trade-jobs --mutate: ' + bad + ' failure(s)' : 'trade-jobs --mutate: all ' + (mine.length + (only ? 0 : 1)) + ' mutants killed');
    process.exit(bad ? 1 : 0);
  }
  const res = { ...(!only || only.includes('TJ-DARK') ? { 'TJ-DARK': dark } : {}), ...(await runArms(db, only)) };
  let red = 0;
  for (const [name, problems] of Object.entries(res)) {
    if (problems.length) { red++; for (const pr of problems) console.error('✗ ' + name + ': ' + pr); }
    else console.log('✓ ' + name);
  }
  console.log(red ? 'trade-jobs: ' + red + ' arm(s) red' : 'trade-jobs: all ' + Object.keys(res).length + ' arms green');
  process.exit(red ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
