#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/store-day-budget.mjs — THE STORE BUYS AT MOST ONE HOUR OF PAY IN TOWN GOODS FROM AN ACCOUNT A DAY, AND THE SERVER DECIDES IT
//   (1288-store-day-budget.sql; 13-security-list.md N-17; the rule is docs/design/redesign/12-targets.md 25.3).
//
//   node tests/store-day-budget.mjs                         the guard (every arm)
//   node tests/store-day-budget.mjs --mutate [--only <words>]  the proof: each mutant (the SQL in the live body, the client in a temp copy) turns its arm red
//
// ci-step: db-replay | The store's day for town goods - one gold past it refused, the account's heroes share it, a hunt's own loot at Dispatch stands outside (N-17)
// ci-run: node tests/store-day-budget.mjs
// ci-run: node tools/mutant-gate.mjs node tests/store-day-budget.mjs --mutate
//
// mutant-anchors: src/shell/bag-model.js src/shell/back-in-town.js src/shell/intent-words.js src/shell/loot-dispatch.js src/session/refusal.js
//   (the client mutants plant into a temp copy of src and the edge, tests/_pure-guard.mjs planted; every SQL mutant is planted in the live
//   function read from the replayed chain, pg_get_functiondef, and put back after its arm)
// mutant-writes-tree: no — the client mutants go to a temp copy, the SQL ones to the booted replay
//
// THE MEASURE: the replayed chain (PGlite), the REAL edge sales (supabase/functions/hr-accrue/vendor-sell.js, as hr_engine), the real Dispatch
// (hr_loot_dispatch, as the signed-in player) and the shipped client's plan. Every price, good and limit is read from the server's own rows.
//   SD-LIMIT     the day is an hour of the wage at the account's HIGHEST hero's Level, the JavaScript twin's number (src/data/wage.js, trades.js),
//                and Premium does not raise it
//   SD-SELL      one gold past the day is refused store_budget WHOLE (purse, bag and journal unmoved) with the server's numbers and the envelope;
//                the day to the last gold sells; then not one unit more, by either sale; a good no town job makes still sells, uncounted
//   SD-ACCOUNT   two heroes of one account share the day; another account has its own
//   SD-DAY       a sale one millisecond before UTC midnight is yesterday's, one at midnight is today's
//   SD-SECTION   the shop section states the day while the bag holds a town good and after the account sold one, and nothing otherwise
//   SD-CLIENT    the client's own plan (item-sections.js shopOf, bag-model.js sellPlan) of a bag worth more than the day sells in one press up to it
//                and is never refused; the end card's Sell says to the gold what its press pays (back-in-town.js townSteps, company-chores.js sellOut)
//                over several sales, and the day's line beside it; a plan another hero's sale outran is asked again (saleMoved), and the refusal it
//                would meet says what is left
//   SD-DISPATCH  A REAL HUNT on a ground that drops town goods, its meals a town good too, the day all but spent: Dispatch sells exactly the units the
//                hunt landed, and of the rest (ore held before it, meals carried out and home) only what the day has left; pressed again it sells none
//   SD-TOLD      the line under Dispatch loot (the real client around the real verb) names the gold the store still pays: a dear stack it would not
//                take with some left, the day spent, and another hero's sale landing between Dispatch's read of the day and its sale, beside a
//                stored stack and alone
//   SD-ROADS     nothing else moves a good into a hunt's loot or pays the store's price: the live bodies that write the tally's loot and its
//                dispatched, that open a hunt's journal scope and that read the store's bid are the named ones, and the hourly fold keeps every sale
// Exit: 0 green · 1 a red arm or a missed mutant · 2 a harness problem.
//
// ── WHAT IT CANNOT PROVE ────────────────────────────────────────────────
// TRUE CONCURRENCY: PGlite is one backend, so two heroes selling the day at the same instant are raced on a real PostgreSQL 17 instead
// (tests/market-race.mjs R12 to R14, in GitHub's pg17 job). Here a sale that lands in between is planted inside the one press (SD-TOLD).
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { isMain } from './_is-main.mjs';
import { bootReplay, ROOT } from './schema-replay.mjs';
import { goldOf } from './_gold.mjs';
import { planted } from './_pure-guard.mjs';

const MUTATE = process.argv.includes('--mutate');
const ONLY = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
const mod = (base, f) => import(pathToFileURL(join(base, f)).href);
const { HARNESS: H } = await import('./hunt-sessions-settle.mjs');
const { one, q } = H;
const [A, B] = H.UIDS;
const idem = () => crypto.randomUUID();
const num = async (p) => Number(await p);

const purse = (db, uid) => goldOf((sql, p) => db.query(sql, p).then((r) => r.rows), uid, 0);
const bag = async (db, uid, slot) => (await one(db, "select coalesce(jsonb_object_agg(item_id, qty), '{}') from public.player_inventory where user_id = $1 and slot = $2", [uid, slot])) || {};
const sales = async (db, uid) => num(one(db, "select count(*)::int from public.player_ledger where user_id = $1 and intent like 'vendor\\_sell%'", [uid]));
const limitOf = (db, uid) => num(one(db, 'select public.hr_store_budget_of($1)', [uid]));
const usedOf = (db, uid) => num(one(db, 'select public.hr_store_budget_used($1)', [uid]));
const envOf = (db, uid, slot) => one(db, 'select public.hr_state_of($1, $2)', [uid, slot]);
const fresh = (db, uid) => db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);   // a real player presses seconds apart
async function asAuth(db, uid, sql, params) {
  await db.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
  await db.exec('set role authenticated');
  /* (a verb that raised has aborted the transaction: the caller's rollback takes the role back) */
  try { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; } finally { await db.exec('reset role').catch(() => {}); }
}
async function put(db, uid, slot, items) {
  for (const [id, n] of Object.entries(items)) {
    await db.query(`insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, $2, $3, $4)
      on conflict (user_id, slot, item_id) do update set qty = excluded.qty`, [uid, slot, id, n]);
  }
}
async function secondHero(db, uid, items) {
  const c = await asAuth(db, uid, 'select public.hr_create_character(1)');
  if (!c || c.created !== true) throw new Error('harness: no second hero: ' + JSON.stringify(c));
  await db.query('delete from public.player_inventory where user_id = $1 and slot = 1', [uid]);
  await put(db, uid, 1, items);
}
/* the two real sales, as the engine runs them */
async function sellMany(cx, uid, slot, lines, key = idem()) {
  await fresh(cx.db, uid);
  const r = await cx.V.runVendorSellMany({ exec: H.makeExec(cx.db), user: uid, slot, intentId: key, lines });
  return { status: r.status, ...(r.body || {}) };
}
async function sellOne(cx, uid, slot, item, qty) {
  await fresh(cx.db, uid);
  const r = await cx.V.runVendorSell({ exec: H.makeExec(cx.db), user: uid, slot, intentId: idem(), item, qty });
  return { status: r.status, ...(r.body || {}) };
}
const told = (r) => JSON.stringify({ status: r.status, error: r.error, detail: r.detail && { limit: r.detail.limit, used: r.detail.used, left: r.detail.left, add: r.detail.add }, gold: r.receipt && r.receipt.gold });
const refusedAt = (r, limit, used) => r.status === 409 && r.error === 'store_budget' && !!r.detail && r.detail.limit === limit && r.detail.used === used && r.detail.left === limit - used
  && Number.isSafeInteger(r.version) && !!r.shop;

/* `run()` inside a savepoint: its answer, or { threw } with nothing it wrote kept */
async function tryIt(db, run) {
  await db.query('savepoint sd_try');
  try { return await run(); } catch (e) { await db.query('rollback to savepoint sd_try'); return { threw: String(e && e.message).slice(0, 200) }; }
}

/* THE PROBE GOODS, from the server's rows: `one` a town good the store pays 1 gold for, `dear` the dearest one a single line of 1,000 can spend a
   whole day on, `junk` a good no town job makes. */
async function probeGoods(db) {
  const town = await q(db, `select distinct r.face as id, v.unit::int as unit from public.hr_trade_recipes r join public.hr_hunt_vendor_value v on v.item_id = r.face
    where v.unit > 0 and public.hr_loot_plan_refusal(r.face, 'sell') is null order by 2 desc, 1`);
  const junk = (await q(db, `select v.item_id as id, v.unit::int as unit from public.hr_hunt_vendor_value v join public.hr_items i on i.item_id = v.item_id
    where v.unit > 0 and public.hr_loot_plan_refusal(v.item_id, 'sell') is null and not exists (select 1 from public.hr_trade_recipes r where r.face = v.item_id)
    order by v.unit, v.item_id limit 1`))[0];
  const cheap = town.find((g) => g.unit === 1), dear = town.find((g) => /_bar$/.test(g.id));
  if (!junk || !cheap || !dear) throw new Error('harness: the store bids on no such goods: ' + JSON.stringify({ junk, cheap, dear }));
  return { one: cheap, dear, junk };
}
/* Lines of the two town goods worth exactly `gold`. */
const worth = (g, gold) => [{ item: g.dear.id, qty: Math.floor(gold / g.dear.unit) }, { item: g.one.id, qty: gold % g.dear.unit }].filter((l) => l.qty > 0);
async function spend(cx, uid, slot, gold) {
  const g = await probeGoods(cx.db), lines = worth(g, gold), had = await bag(cx.db, uid, slot);
  await put(cx.db, uid, slot, Object.fromEntries(lines.map((l) => [l.item, (had[l.item] || 0) + l.qty])));
  const r = await sellMany(cx, uid, slot, lines);
  if (r.ok !== true) throw new Error('harness: the day would not sell: ' + told(r));
  await put(cx.db, uid, slot, Object.fromEntries(lines.map((l) => [l.item, had[l.item] || 0]).filter(([, n]) => n > 0)));
}
/* Dispatch loot as its button sends it (the real client, the real verb): the server's answer, and the line the window then shows. */
async function dispatch(cx, uid) {
  const { runDispatch } = await mod(cx.base, 'src/shell/loot-dispatch.js'), sc = { pending: false, msg: '' };
  let body = null;
  await fresh(cx.db, uid);
  /* the hero as the client holds it: the server's projection. Dispatch reads the bag and the plans from it to decide whether a stack moves
     at all (src/shell/loot-dispatch.js dispatchAll, since the planned caches), so a hero that reads nothing never reaches the verb. */
  const env = (await envOf(cx.db, uid, 0)) || {};
  const rpc = async (name, a) => ({ ok: true, status: 200, body: (body = await tryIt(cx.db, () => asAuth(cx.db, uid, 'select public.' + name + '($1, $2::uuid)', [a.p_slot, a.p_idem]))) });
  await runDispatch({ server: { rpc } }, { slot: 0, status: 'open', load: async () => {}, read: (k) => env[k] }, sc, () => {});
  return { ...body, said: sc.msg };
}
async function planAs(db, uid, rules) {
  for (const [i, rule] of Object.entries(rules)) {
    const r = await asAuth(db, uid, 'select public.hr_loot_rule_set(0, $1, $2, $3::uuid)', [i, rule, idem()]);
    if (!r || r.ok !== true) throw new Error('harness: no ' + rule + ' plan for ' + i + ': ' + JSON.stringify(r));
  }
}
/* A hero as the client's readers see it. */
const reader = (env) => ({ slot: env.state ? env.state.slot : 0, read: (k) => env[k], serverNow: () => Date.parse(env.now) });

const ARMS = {
  'SD-LIMIT': async ({ db, M }) => {
    const p = [];
    const { wage } = await mod(ROOT, 'src/data/wage.js');
    const { TRADE_PM } = await mod(ROOT, 'src/core/trades.js');
    await H.character(db, M, A, { inv: {} });
    await secondHero(db, A, {});
    for (const [l0, l1] of [[1, 1], [20, 1], [1, 50], [99, 50]]) {
      for (const [slot, l] of [[0, l0], [1, l1]]) await db.query('update public.player_state set level_xp = $3 where user_id = $1 and slot = $2', [A, slot, M.XP.charXpForLevel(l)]);
      const want = Math.floor((wage(Math.max(l0, l1)) * TRADE_PM.storeBudget) / 1000), got = await limitOf(db, A);
      if (!(want > 0) || got !== want) p.push(`with heroes at Level ${l0} and ${l1} the store's day is ${got}, an hour of the wage is ${want}`);
    }
    const before = await limitOf(db, A);
    await db.query("select public.hr_premium_grant($1, 0, now() + interval '30 days', 'store-day-budget')", [A]);
    if ((await one(db, 'select public.hr_premium_active($1, 0, now())', [A])) !== true) p.push('harness: the hero holds no Premium');
    if (await limitOf(db, A) !== before) p.push(`Premium moves the store's day from ${before} to ${await limitOf(db, A)}`);
    return p;
  },

  'SD-SELL': async (cx) => {
    const p = [], { db, M } = cx, g = await probeGoods(db);
    await H.character(db, M, A, { inv: {}, gold: 100 });
    const limit = await limitOf(db, A), day = worth(g, limit);
    const past = day.map((l) => (l.item === g.one.id ? { ...l, qty: l.qty + 1 } : l));
    if (past.length !== 2) return ['harness: the day splits evenly, no line to push one gold past it'];
    await put(db, A, 0, { [g.dear.id]: day[0].qty + 5, [g.one.id]: day[1].qty + 5, [g.junk.id]: 9 });
    const g0 = await purse(db, A), b0 = JSON.stringify(await bag(db, A, 0));
    const over = await sellMany(cx, A, 0, past);
    if (!refusedAt(over, limit, 0) || over.detail.add !== limit + 1) p.push(`a sale one gold past the day of ${limit} answered ${told(over)}`);
    if (await purse(db, A) !== g0 || JSON.stringify(await bag(db, A, 0)) !== b0 || await sales(db, A) !== 0) p.push('a refused sale moved the purse, the bag or the journal');
    const whole = await sellMany(cx, A, 0, day);
    const row = (await q(db, "select gold::int as gold, meta from public.player_ledger where user_id = $1 and intent like 'vendor\\_sell%'", [A]))[0];
    if (whole.ok !== true || await purse(db, A) !== g0 + limit || !row || row.gold !== limit || row.meta.town_gold !== limit || !whole.shop || !whole.shop.store || whole.shop.store.left !== 0) {
      p.push(`the day to the last gold answered ${told(whole)}, journalled ${JSON.stringify(row && [row.gold, row.meta.town_gold])}, the section says ${JSON.stringify(whole.shop && whole.shop.store)}`);
    }
    for (const r of [await sellOne(cx, A, 0, g.one.id, 1), await sellMany(cx, A, 0, [{ item: g.junk.id, qty: 1 }, { item: g.one.id, qty: 1 }])]) {
      if (!refusedAt(r, limit, limit)) p.push(`with the day spent one ${g.one.id} answered ${told(r)}`);
    }
    const junk = await sellOne(cx, A, 0, g.junk.id, 9);
    if (junk.ok !== true || await purse(db, A) !== g0 + limit + 9 * g.junk.unit || await usedOf(db, A) !== limit) p.push(`with the day spent 9 ${g.junk.id} answered ${told(junk)}, the day reads ${await usedOf(db, A)} of ${limit}`);
    return p;
  },

  'SD-ACCOUNT': async (cx) => {
    const p = [], { db, M } = cx, g = await probeGoods(db);
    await H.character(db, M, A, { inv: { [g.one.id]: 900 }, gold: 0 });
    await secondHero(db, A, { [g.dear.id]: 900, [g.one.id]: 900 });
    await H.character(db, M, B, { inv: { [g.one.id]: 50 }, gold: 0 });
    const limit = await limitOf(db, A);
    const first = await sellOne(cx, A, 0, g.one.id, 700);
    const over = await sellMany(cx, A, 1, worth(g, limit - 700 + 1));
    const rest = await sellMany(cx, A, 1, worth(g, limit - 700));
    if (first.ok !== true || !refusedAt(over, limit, 700) || rest.ok !== true) p.push(`one hero's 700, then another's day less 700 and one more: ${[first, over, rest].map(told).join(' / ')}`);
    for (const slot of [0, 1]) {
      const r = await sellOne(cx, A, slot, g.one.id, 1);
      if (!refusedAt(r, limit, limit)) p.push(`with the account's day spent hero ${slot} answered ${told(r)}`);
    }
    const other = await sellOne(cx, B, 0, g.one.id, 50);
    if (other.ok !== true || await usedOf(db, B) !== 50) p.push(`another account's sale answered ${told(other)}, its day reads ${await usedOf(db, B)}`);
    return p;
  },

  'SD-DAY': async ({ db, M }) => {
    const p = [];
    await H.character(db, M, A, { inv: {}, gold: 5000 });
    const limit = await limitOf(db, A);
    const row = (gold, at) => tryIt(db, () => db.query(`insert into public.player_ledger (user_id, slot, kind, intent, gold, at, meta)
      values ($1, 0, 'shop', 'vendor_sell_many:1:probe', $2::bigint, public.hr_utc_day_start(now()) + $3::interval, '{"lines": {}}')`, [A, gold, at]));
    const r0 = await row(limit, '-1 millisecond'), eve = await usedOf(db, A);
    const r1 = await row(40, '0'), today = await usedOf(db, A);
    if (r0.threw || r1.threw || eve !== 0 || today !== 40) p.push(`a sale a millisecond before midnight leaves the day at ${eve}, one at midnight at ${today} (want 0 and 40)${r0.threw || r1.threw ? ', refused ' + (r0.threw || r1.threw) : ''}`);
    if ((await row(limit - 39, '0')).threw !== 'store_budget') p.push('gold a row explains by no line does not count against the day');
    return p;
  },

  'SD-SECTION': async (cx) => {
    const p = [], { db, M } = cx, g = await probeGoods(db);
    await H.character(db, M, A, { inv: { [g.junk.id]: 3 }, gold: 0 });
    await secondHero(db, A, { [g.one.id]: 30, [g.dear.id]: 1 });
    const limit = await limitOf(db, A), store = async (slot) => ((await envOf(db, A, slot)).shop || {}).store;
    const say = async (slot, want, when) => { const s = await store(slot);
      if (JSON.stringify(s && [s.limit, s.left, s.goods]) !== JSON.stringify(want)) p.push(`${when} hero ${slot}'s section says ${JSON.stringify(s)}, want ${JSON.stringify(want)}`); };
    await say(0, undefined, 'with no town good held and none sold');
    await say(1, [limit, limit, [g.dear.id, g.one.id].sort()], 'before a sale');
    const r = await sellOne(cx, A, 1, g.one.id, 30);
    if (r.ok !== true) return [`harness: 30 ${g.one.id} answered ${told(r)}`];
    await say(0, [limit, limit - 30, []], 'after another hero sold 30 gold');
    await say(1, [limit, limit - 30, [g.dear.id]], 'after its own sale');
    return p;
  },

  'SD-CLIENT': async (cx) => {
    const p = [], { db, M, base } = cx, g = await probeGoods(db);
    const IS = await mod(base, 'src/session/item-sections.js'), BM = await mod(base, 'src/shell/bag-model.js');
    const BT = await mod(base, 'src/shell/back-in-town.js'), CC = await mod(base, 'src/shell/company-chores.js');
    const IW = await mod(base, 'src/shell/intent-words.js'), RF = await mod(base, 'src/session/refusal.js');
    await H.character(db, M, A, { inv: { [g.dear.id]: 900, [g.one.id]: 2500, [g.junk.id]: 9 }, gold: 0 });
    const limit = await limitOf(db, A);
    const view = async () => { const cs = reader(await envOf(db, A, 0)); return { cs, items: IS.bagOf(cs), shop: IS.shopOf(cs) }; };
    /* one press of everything the bag holds: the plan's own lines, as the Shop and the bag send them */
    await db.query('savepoint sd_client');
    const v = await view(), ids = v.items.map((r) => r.id), plan = BM.sellPlan(v.items, ids, BM.saleTerms(null, v.shop));
    const sold = await sellMany(cx, A, 0, plan.lines), after = await view();
    if (!plan.short.includes(g.dear.id) && !plan.short.includes(g.one.id)) p.push(`a bag worth more than the day is cut nowhere: ${JSON.stringify(plan.lines)} for ${plan.total}`);
    if (sold.ok !== true || sold.receipt.gold !== plan.total || !plan.lines.some((l) => l.item === g.junk.id)) p.push(`the plan's own lines (${plan.total} gold, ${plan.town} of town goods, the day ${limit}) answered ${told(sold)}`);
    else if (after.shop.store.left !== limit - plan.town || after.shop.store.left >= g.dear.unit) p.push(`a Sell of everything left ${after.shop.store.left} of the day unsold (the plan took ${plan.town} of ${limit})`);
    const next = BM.sellPlan(after.items, after.items.map((r) => r.id), BM.saleTerms(null, after.shop));
    if (next.town > after.shop.store.left) p.push(`the next plan asks ${next.town} of a day with ${after.shop.store.left} left`);
    await db.query('rollback to savepoint sd_client');
    /* the end card's Sell: what its title says is what its press, sale after sale, pays (a thousand of a stack a sale, so the day runs out in the third) */
    await put(db, A, 0, { [g.dear.id]: Math.floor((limit - 2000) / g.dear.unit) });
    const sellAll = { locked: new Set(), loot: Object.fromEntries(ids.map((id) => [id, 'sell'])) };
    const step = async () => { const w = await view(); return BT.townSteps({ bag: w.items, rules: sellAll, bids: w.shop.bids, store: w.shop.store }).steps.find((s) => s.id === 'sell') || null; };
    const s0 = await step();
    if (!s0.words.endsWith(' · Town goods limit: ' + limit.toLocaleString('en-US') + ' gp left today')) p.push(`the end card's Sell leaves town goods in the bag and reads ${JSON.stringify(s0.words)}`);
    let presses = 0, lines = s0.lines;
    const r = await CC.sellOut(async (ls) => { presses++; const a = await sellMany(cx, A, 0, ls); const s = await step(); lines = s ? s.lines : []; return a.ok === true ? { ok: true, paid: a.receipt.gold } : { ok: false, error: a.error }; }, () => lines, s0.lines);
    if (!r.ok || r.paid !== s0.gold || s0.storeGold !== await usedOf(db, A) || presses !== 3) p.push(`the end card says ${s0.gold} gold (${s0.storeGold} of the day), its press paid ${r.paid} in ${presses} sale(s)${r.ok ? '' : ', then ' + r.error}`);
    /* another hero sold meanwhile: the standing question is dropped, and the refusal a press would meet says the server's number */
    if (!BM.saleMoved(plan, v.items, v.shop.bids, { ...v.shop.store, left: plan.town - 1 }) || BM.saleMoved(plan, v.items, v.shop.bids, v.shop.store)) p.push('a confirmation past what the day has left still stands, or one inside it is dropped');
    const asWords = (status, body) => IW.refusalText(RF.refusalOf({ ok: false, status, body }), null);
    const left = asWords(409, { ok: false, verb: 'vendor_sell_many', error: 'store_budget', stage: 'apply', detail: { ok: false, error: 'store_budget', limit, used: limit - 700, left: 700, add: 900 } });
    const none = asWords(409, { ok: false, verb: 'vendor_sell_many', error: 'store_budget', stage: 'apply', detail: { ok: false, error: 'store_budget', limit, used: limit, left: 0, add: 900 } });
    if (left !== 'Town goods limit: 700 gp left today' || none !== 'Daily limit on town goods reached') p.push(`the refusals read ${JSON.stringify([left, none])}`);
    return p;
  },

  'SD-DISPATCH': async (cx) => {
    const p = [], { db, M } = cx, MEAL = 'cooked_trout', HELD = { coal: 7, copper_ore: 3 }, planned = ['coal', MEAL, 'copper_ore', 'iron_ore'];
    let limit = 0;
    const h = await H.hunter(db, M, { level: 45, gold: 0, minutesAgo: 25, realGround: true, hunt: 'coppercap_warrens', inv: { [MEAL]: 60, ...HELD }, bag: [{ item: MEAL, qty: 50 }],
      beforeEnter: async () => {
        await fresh(db, A);
        await planAs(db, A, Object.fromEntries(planned.map((i) => [i, 'sell'])));
        limit = await limitOf(db, A);
        await spend(cx, A, 0, limit - 3);   // three gold of the day are left
      } });
    const cuts = H.ticksOf(90000, 22 * 60000)(h.from);
    for (const t of cuts) { const r = await H.settleTo(db, M, t); if (r.skipped === 'no_hunt') break; }
    const lv = await asAuth(db, A, 'select public.hr_hunt_leave(0, $1::uuid)', [idem()]);
    await db.query("update public.hunt_sessions set leave_at = leave_at - interval '60 seconds' where id = $1 and leave_at is not null", [h.sid]);
    const nowMs = await num(one(db, 'select floor(extract(epoch from now()) * 1000)::bigint'));
    for (const at of [...H.ticksOf(30000, 4 * 60000)(cuts.at(-1)).filter((x) => x < nowMs), nowMs]) if ((await H.settleTo(db, M, at, { raw: true })).skipped === 'no_hunt') break;
    if (await one(db, 'select end_reason from public.hunt_sessions where id = $1', [h.sid]) !== 'left') return ['harness: the hero did not come home: ' + JSON.stringify(lv)];
    const loot = (await one(db, 'select loot from public.hunt_session_tally where session_id = $1', [h.sid])) || {}, home = await bag(db, A, 0), units = {};
    for (const i of planned) units[i] = await num(one(db, 'select coalesce((select unit from public.hr_hunt_vendor_value where item_id = $1), 0)', [i]));
    /* what the rule says this press sells: the units the hunt landed whole, the rest in item order while three gold last */
    let left = 3, gold = 0;
    const want = {}, cut = [];
    for (const i of [...planned].sort()) {
      const own = Math.min(home[i] || 0, Math.floor(loot[i] || 0)), rest = Math.min((home[i] || 0) - own, Math.floor(left / units[i]));
      left -= rest * units[i]; gold += (own + rest) * units[i];
      if (own + rest > 0) want[i] = own + rest;
      if (own + rest < (home[i] || 0)) cut.push(i);
    }
    const landed = planned.reduce((n, i) => n + Math.min(home[i] || 0, Math.floor(loot[i] || 0)), 0);
    if (!(landed > 0) || (home[MEAL] || 0) < 10 || loot[MEAL] || left === 3) return [`harness: the hunt landed ${JSON.stringify(loot)} and came home with ${JSON.stringify(home)}`];
    const g0 = await purse(db, A), u0 = await usedOf(db, A), r = await dispatch(cx, A);
    const canon = (o) => JSON.stringify(Object.entries(o || {}).map(([k, n]) => [k, Number(n)]).sort());
    if (!r || r.ok !== true || canon(r.sold.items) !== canon(want) || await purse(db, A) !== g0 + gold || r.kept.store !== cut.length || r.store_left !== left) {
      p.push(`Dispatch with 3 gold of the day left sold ${r && r.sold ? canon(r.sold.items) : JSON.stringify(r)} for ${await purse(db, A) - g0}, want ${canon(want)} for ${gold} (the hunt landed ${canon(loot)}, the bag held ${canon(home)}), and says ${r && r.store_left} is left of ${left}`);
    }
    if (await usedOf(db, A) !== u0 + 3 - left) p.push(`the press took ${await usedOf(db, A) - u0} of the day, want ${3 - left} (a hunt's own loot is outside it)`);
    const b1 = canon(await bag(db, A, 0)), again = await dispatch(cx, A);
    if (!again || again.error !== 'store_budget' || again.left !== left || canon(await bag(db, A, 0)) !== b1) p.push(`pressed again it answered ${JSON.stringify(again).slice(0, 300)}`);
    return p;
  },

  'SD-TOLD': async (cx) => {
    const p = [], { db, M } = cx, g = await probeGoods(db), second = [g.one.id, g.dear.id].sort()[1];
    await H.character(db, M, A, { inv: { [g.dear.id]: 1, [g.junk.id]: 4 }, gold: 0 });
    await secondHero(db, A, {});
    await planAs(db, A, { [g.one.id]: 'sell', [g.dear.id]: 'sell', [g.junk.id]: 'deposit' });
    const limit = await limitOf(db, A), short = g.dear.unit - 1;
    /* one press, undone after it: what the server answered, the line the window shows, and the goods and the gold where they were */
    const tell = async (when, want) => {
      await db.query('savepoint sd_told');
      const b0 = await bag(db, A, 0), g0 = await purse(db, A), r = await dispatch(cx, A), b1 = await bag(db, A, 0), ok = r.ok === true;
      const still = [g.one.id, g.dear.id].every((i) => b0[i] === b1[i]) && await purse(db, A) === g0;
      const got = [ok ? r.stored.stacks : 0, ok ? r.sell_refused : r.error, ok ? r.store_left : r.left, r.said];
      if (!still || JSON.stringify(got) !== JSON.stringify(want)) p.push(`${when} Dispatch answered ${JSON.stringify(got)}${still ? '' : ', and the goods or the gold moved'}, want ${JSON.stringify(want)}`);
      await db.query('rollback to savepoint sd_told');
    };
    /* THE SALE IN BETWEEN: Dispatch reads the day at its first town good and each good's hunt loot before it, so a sale planted in the second one's loot
       read lands after the day was read and before the press sells: 900 gold planned on a whole day, 700 of it left when they sell */
    await db.query('savepoint sd_between');
    await put(db, A, 0, { [g.one.id]: 900 });
    await db.exec(`create or replace function public.hr_hunt_loot_unsold(p_user uuid, p_slot int, p_item text) returns bigint language plpgsql volatile security definer set search_path = public, pg_catalog as $between$
      begin
        if p_item = '${second}' then insert into public.player_ledger (user_id, slot, kind, intent, gold, meta) values (p_user, 1, 'shop', 'vendor_sell_many:1:between', ${limit - 700}, '{"lines": {}}'); end if;
        return 0;
      end $between$`);
    await tell('with another hero\'s sale in between, a stack stored,', [1, 'store_budget', 700, 'Stored 1 stack. Nothing sold. Town goods limit: 700 gp left today.']);
    await db.query('delete from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2', [A, g.junk.id]);
    await tell('with another hero\'s sale in between, nothing stored,', [0, 'store_budget', 700, 'Town goods limit: 700 gp left today']);
    await db.query('rollback to savepoint sd_between');
    /* a bar dearer than what is left, then the day spent */
    await spend(cx, A, 1, limit - short);
    await tell('with less left than a bar costs', [1, null, short, `Stored 1 stack. Town goods limit: ${short} gp left today.`]);
    await spend(cx, A, 1, short);
    await tell('with the day spent', [1, null, 0, 'Stored 1 stack. Daily limit on town goods reached.']);
    return p;
  },

  'SD-ROADS': async ({ db }) => {
    const p = [];
    const named = async (what, re, want) => {
      const got = (await q(db, "select p.proname as n from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosrc ~* $1 order by 1", [re])).map((r) => r.n);
      if (JSON.stringify(got) !== JSON.stringify(want)) p.push(`${what}: ${got.join(', ') || 'nobody'} (named here: ${want.join(', ')}). A new one is a new road past the store's day: read it, then name it`);
    };
    await named('who writes a hunt tally\'s loot', '(update\\s+(public\\.)?hunt_session_tally\\M[^;]*\\mloot\\s*=|insert\\s+into\\s+(public\\.)?hunt_session_tally\\M[^)]*\\mloot\\M)', ['hr_hunt_settle_session']);
    await named('who writes what Dispatch sold of it', '\\mset\\s+dispatched\\s*=', ['hr_hunt_loot_book']);
    await named('who opens a hunt\'s journal scope', "set_config\\('hr\\.hunt_session'", ['hr_hunt_apply_instance', 'hr_hunt_apply_member']);
    /* hr_cache_open_best (3190) reads it to rank a cache's rewards and sells nothing: the gold it pays is the cache's own gold reward */
    await named('who reads the store\'s bid', 'hr_hunt_vendor_value', ['hr_cache_open_best', 'hr_flame_settle', 'hr_hunt_analyzer_of', 'hr_hunt_stats_of', 'hr_loot_dispatch', 'hr_loot_plan_refusal', 'hr_shop_view']);
    /* the hourly fold keeps every sale to the store as its own row, so the day is whole until midnight */
    for (const i of ['vendor_sell:coal:5', 'vendor_sell_many:2:0123456789abcdef']) if (await one(db, "select public.hr_ledger_fold_model('shop', $1)", [i]) !== null) p.push(`the hourly fold folds ${i}`);
    return p;
  },
};

/* SQL MUTANTS, planted in the live function (each anchor found exactly once) or beside the live ones, and the arm that must go red. */
const GATE = 'public.hr_ledger_store_budget()', USED = 'public.hr_store_budget_used(uuid)', OF = 'public.hr_store_budget_of(uuid)', DISPATCH = 'public.hr_loot_dispatch(integer,uuid)', VIEW = 'public.hr_shop_view(uuid,integer)';
/* a body nobody named, beside the live ones (dropped after its arm) */
const road = (does) => ({ plant: 'create function public.sd_new_road() returns void language plpgsql as $road$ begin ' + does + ' end $road$', undo: 'drop function public.sd_new_road()' });
const SQL_MUTANTS = [
  { arm: 'SD-SELL', name: 'the gate judges no sale', fn: GATE, find: 'if v_used + v_add > v_limit then', repl: 'if false then' },
  { arm: 'SD-SELL', name: 'the last gold of the day is refused', fn: GATE, find: 'if v_used + v_add > v_limit then', repl: 'if v_used + v_add >= v_limit then' },
  { arm: 'SD-SELL', name: 'a good no town job makes counts', fn: GATE, find: 'exists (select 1 from public.hr_trade_recipes r where r.face = e.key) as town', repl: 'true as town' },
  { arm: 'SD-SELL', name: 'what a sale took is never stamped', fn: GATE, find: "new.meta := new.meta || jsonb_build_object('town_gold', v_add);", repl: '' },
  { arm: 'SD-LIMIT', name: 'the day reads the first hero, not the highest', fn: OF, find: 'public.hr_faction_top_level(p_user)', repl: 'public.hr_level_of(p_user, 0)' },
  { arm: 'SD-ACCOUNT', name: 'each hero has a day of its own', fn: USED, find: 'where l.user_id = p_user and', repl: "where l.user_id = p_user and l.slot = (select min(x.slot) from public.player_ledger x where x.user_id = p_user and x.intent like 'vendor\\_sell%') and" },
  { arm: 'SD-DAY', name: 'yesterday\'s last sale is today\'s', fn: USED, find: 'l.at >= public.hr_utc_day_start(now())', repl: "l.at >= public.hr_utc_day_start(now()) - interval '1 second'" },
  { arm: 'SD-DAY', name: 'gold no line explains is free', fn: GATE, find: 'v_add := greatest(0, new.gold - floor(v_free))::bigint;', repl: "v_add := case when v_lines = '{}'::jsonb then 0 else greatest(0, new.gold - floor(v_free)) end::bigint;" },
  { arm: 'SD-SECTION', name: 'a sale is told only to a hero that holds a town good', fn: VIEW, find: 'if v_goods is not null or v_used > 0 then', repl: 'if v_goods is not null then' },
  { arm: 'SD-SECTION', name: 'the section states the limit as what is left', fn: VIEW, find: 'greatest(0, v_limit - v_used)', repl: 'v_limit' },
  { arm: 'SD-DISPATCH', name: 'every unit in the bag is hunt loot', fn: DISPATCH, find: 'v_own := least(v_q, public.hr_hunt_loot_unsold(v_uid, p_slot, v_row.item_id));', repl: 'v_own := v_q;' },
  { arm: 'SD-DISPATCH', name: 'a hunt\'s own loot counts against the day', fn: DISPATCH, find: 'v_own := least(v_q, public.hr_hunt_loot_unsold(v_uid, p_slot, v_row.item_id));', repl: 'v_own := 0;' },
  { arm: 'SD-DISPATCH', name: 'loot Dispatch sold is loot again', fn: DISPATCH, find: 'perform public.hr_hunt_loot_book(v_uid, p_slot, v_hunted);', repl: 'null;' },
  { arm: 'SD-DISPATCH', name: 'the stacks the day cut are not said', fn: DISPATCH, find: 'if v_cut then v_short := v_short + 1; elsif', repl: 'if v_cut then null; elsif' },
  { arm: 'SD-TOLD', name: 'Dispatch never sends what is left', fn: DISPATCH, find: "'store_left', case when v_short > 0 or v_refused = 'store_budget'", repl: "'store_left', case when false" },
  { arm: 'SD-TOLD', name: 'what is left is the plan\'s, not the day\'s', fn: DISPATCH, find: 'then greatest(0, public.hr_store_budget_of(v_uid) - public.hr_store_budget_used(v_uid)) end,', repl: 'then v_left end,' },
  { arm: 'SD-ROADS', name: 'a new body writes a hunt\'s loot', ...road("update public.hunt_session_tally set loot = '{}'::jsonb;") },
  { arm: 'SD-ROADS', name: 'a new body opens a tally with loot in it', ...road("insert into public.hunt_session_tally (session_id, user_id, slot, loot) values (null, null, 0, '{}');") },
  { arm: 'SD-ROADS', name: 'a new body journals as a hunt', ...road("perform set_config('hr.hunt_session', 'x', true);") },
  { arm: 'SD-ROADS', name: 'a new body pays the store\'s price', ...road('perform unit from public.hr_hunt_vendor_value;') },
  { arm: 'SD-ROADS', name: 'the hourly fold takes the store\'s sales', fn: 'public.hr_ledger_fold_model(text,text)', find: '  return null;\nend', repl: "  return case when p_intent like 'vendor\\_sell%' then '{}'::jsonb end;\nend" },
];
/* CLIENT MUTANTS, planted in a temp copy of src (and the edge): [arm, name, file, find, repl]. */
const CLIENT_MUTANTS = [
  ['SD-CLIENT', 'a Sell of everything asks past the day', 'src/shell/bag-model.js', 'const n = counts ? Math.min(sellQty(qty), Math.floor((store.left - town) / bid)) : sellQty(qty);', 'const n = sellQty(qty);'],
  ['SD-CLIENT', 'each stack is cut on the whole day', 'src/shell/bag-model.js', 'Math.floor((store.left - town) / bid)', 'Math.floor(store.left / bid)'],
  ['SD-CLIENT', 'a question past the day still stands', 'src/shell/bag-model.js', '(!!store && plan.town > store.left) || ', ''],
  ['SD-CLIENT', 'the end card says every thousand at its price', 'src/shell/back-in-town.js', 'store: lessSpent(terms.store, paid.town) });', 'store: terms.store });'],
  ['SD-CLIENT', 'the refusal never says what is left', 'src/shell/intent-words.js', "if (r && r.error === 'store_budget') return", 'if (false) return'],
  ['SD-CLIENT', 'the refusal\'s reader drops what is left', 'src/session/refusal.js', "'limit', 'used', 'left', 'cap',", "'limit', 'used', 'cap',"],
  ['SD-CLIENT', 'the end card never says why goods stay', 'src/shell/back-in-town.js', "const day = lines.length && pays.cut ? storeWords(store) : '';", "const day = '';"],
  ['SD-TOLD', 'Dispatch says the limit is reached with gold left', 'src/shell/loot-dispatch.js', 'const day = { left: num(a.store_left) },', 'const day = { left: 0 },'],
  ['SD-TOLD', 'Dispatch is silent on a stack the day cut', 'src/shell/loot-dispatch.js', '  if (num(kept.store) && !beaten) said.push(storeWords(day));\n', ''],
];

async function runArms(cx, only) {
  const out = {};
  for (const name of Object.keys(ARMS)) {
    if (only && !only.includes(name)) continue;
    try { out[name] = await H.inTx(cx.db, () => ARMS[name](cx)); } catch (e) { out[name] = ['threw: ' + String(e && e.message).slice(0, 400)]; }
  }
  return out;
}

async function main() {
  let db;
  try { ({ db } = await bootReplay()); } catch (e) { console.error('✗ the chain would not replay: ' + String(e.message).slice(0, 600)); process.exit(2); }
  const cx = { db, M: await H.loadEdge(H.ROOT), V: await mod(ROOT, 'supabase/functions/hr-accrue/vendor-sell.js'), base: ROOT };
  if (MUTATE) {
    const sql = SQL_MUTANTS.filter((m) => !ONLY || m.name.includes(ONLY)), client = CLIENT_MUTANTS.filter(([, n]) => !ONLY || n.includes(ONLY));
    if (!sql.length && !client.length) { console.error('✗ --only ' + ONLY + ' names no mutant'); process.exit(2); }
    let bad = 0;
    const clean = await runArms(cx, [...new Set([...sql.map((m) => m.arm), ...client.map(([a]) => a)])]);
    for (const [name, pr] of Object.entries(clean)) if (pr.length) { console.error('✗ harness: ' + name + ' is red on the clean chain: ' + pr[0]); bad++; }
    if (bad) process.exit(2);
    const judgeOne = (arm, name, first) => {
      if (!first) { console.error('✗ ' + arm + ' stayed GREEN on: ' + name); return 1; }
      if (/^threw|^harness/.test(first)) { console.error('✗ harness: ' + arm + ' broke on: ' + name + ' (' + first.slice(0, 200) + ')'); return 1; }
      console.log('✓ ' + arm + ' goes red on: ' + name + '  (' + first.slice(0, 110) + ')');
      return 0;
    };
    for (const m of sql) {
      const def = m.fn && String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).replace(/\r/g, '');
      if (m.fn && def.split(m.find).length !== 2) { console.error('✗ mutant "' + m.name + '": its anchor is not found exactly once in ' + m.fn); bad++; continue; }
      await db.exec(m.plant || def.replace(m.find, () => m.repl));
      try { bad += judgeOne(m.arm, m.name, ((await runArms(cx, [m.arm]))[m.arm] || [])[0]); } finally { await db.exec(m.undo || def); }
    }
    for (const [arm, name, file, find, repl] of client) {
      const text = readFileSync(join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');
      if (text.split(find).length !== 2) { console.error('✗ mutant "' + name + '": its anchor is not found exactly once in ' + file); bad++; continue; }
      bad += judgeOne(arm, name, await planted({ [file]: text.replace(find, () => repl) }, async (base) => ((await runArms({ ...cx, base }, [arm]))[arm] || [])[0]));
    }
    const n = sql.length + client.length;
    console.log(bad ? 'store-day-budget --mutate: ' + bad + ' failure(s)' : 'store-day-budget --mutate: all ' + n + ' mutants killed');
    process.exit(bad ? 1 : 0);
  }
  const res = await runArms(cx);
  let red = 0;
  for (const [name, problems] of Object.entries(res)) {
    if (problems.length) { red++; for (const pr of problems) console.error('✗ ' + name + ': ' + pr); } else console.log('✓ ' + name);
  }
  console.log(red ? 'store-day-budget: ' + red + ' arm(s) red' : 'store-day-budget: all ' + Object.keys(res).length + ' arms green');
  process.exit(red ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
