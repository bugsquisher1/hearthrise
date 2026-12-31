#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/clan-requests-db.mjs — SUPPLY REQUESTS ON THE REPLAYED CHAIN (3903-clan-requests.sql).
// ci-step: db-replay-4 | Supply Requests - goods move once a key and are made nowhere, both days capped by worth, off means nothing
// ci-run: node tests/clan-requests-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/clan-requests-db.mjs --mutate
//
//   node tests/clan-requests-db.mjs            the guard
//   node tests/clan-requests-db.mjs --mutate   every planted defect must turn it red
//
// mutant-anchors: supabase/migrations/3903-clan-requests.sql src/data/clan-requests.js
//
//   CQ-DATA  the server's rule is the data's, number for number; every good is one the page can name, no rare find among them
//   CQ-OFF   the switch as it ships: nothing in the roster, all four presses refused
//   CQ-MOVE  a give takes from one Storage exactly what it puts in the other, never more than is wanted or held; a key sent again moves nothing; both sides journalled
//   CQ-CAP   neither side passes the day's worth, whoever sends, and leaving the clan resets nothing
//   CQ-SHUT  a locked item, an account under three days old, one's own request, another clan's, a cancelled one, a banned asker and one who left are refused and move nothing
//   CQ-PAGE  the page's own reader (clan-supply.js) offers what the server then sends
//
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { CLAN_REQUESTS } from '../src/data/clan-requests.js';
import { ITEMS } from '../src/data/items.js';
import { HUNT_GROUNDS } from '../src/data/hunt-grounds.js';
import { MONSTERS } from '../src/data/monsters.js';
import { hoursOf, rowChance } from '../src/core/drop-rate.js';
import { mostFor, supplyOf } from '../src/session/clan-supply.js';
import { H, as, bossFour, idem, num } from './_boss-four.mjs';

const { one, q } = H;
const [A, B, C, D] = ['0a', '0b', '0c', '0d'].map((n) => '00000000-0000-4000-8000-0000003903' + n);
const NAMES = { [A]: 'Aldor', [B]: 'Brena', [C]: 'Corin', [D]: 'Dagny' };
const ask = (db, u, item, n) => as(db, u, 'select public.hr_clan_ask($1, $2)', [item, n]), cancel = (db, u) => as(db, u, 'select public.hr_clan_ask_cancel()');
const give = (db, u, id, n, key) => as(db, u, 'select public.hr_clan_give(0, $1::uuid, $2, $3::uuid)', [id, n, key || idem()]);
const viewOf = async (db, u) => supplyOf((await as(db, u, 'select public.hr_clan_roster()')).supply);
const held = (db, u, item) => num(db, 'select coalesce((select qty from public.account_bank where user_id = $1 and item_id = $2), 0)', [u, item]);
const openId = (db, u) => one(db, 'select id from public.hr_clan_requests where user_id = $1 and closed_at is null', [u]);
const stock = (db, u, item, n) => db.query('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, $3) on conflict (user_id, item_id) do update set qty = excluded.qty', [u, item, n]);

async function guard(boot) {
  const bad = [], { db } = await boot(), M = await H.loadEdge(H.ROOT), { hero0 } = bossFour({ room: 'hasks_ford', names: NAMES }), c = CLAN_REQUESTS;
  await H.pinDice(db);
  const r = (await q(db, 'select * from public.hr_clan_request_rule where id'))[0];
  for (const [k, v] of Object.entries({ switch_id: c.switch, hours: c.hours, day_value: c.dayValue, book_max: c.bookMax, qty_max: c.qtyMax, asks_day: c.asksDay, young_days: c.youngDays })) if ((typeof v === 'number' ? Number(r[k]) : r[k]) !== v) bad.push('CQ-DATA the rule\'s ' + k + ' is ' + r[k] + ', the data says ' + v);
  const goods = await q(db, 'select item_id, worth from public.hr_clan_supply_goods()'), odd = goods.filter((g) => !ITEMS[g.item_id] || !(Number(g.worth) > 0)).map((g) => g.item_id);
  const shop = await q(db, 'select item_id, max(price)::int p from public.hr_shop_supply_offers group by 1'), cheap = shop.filter((o) => goods.some((g) => g.item_id === o.item_id && Number(g.worth) < o.p)).map((o) => o.item_id);
  if (cheap.length) bad.push('CQ-DATA worth less here than in the Shop: ' + cheap.slice(0, 5));
  /* a rare find is not a supply: none under the data's hours is a good, and the list holds nothing else */
  const hours = {}, note = (id, h) => { if (h > 0 && !(hours[id] < h)) hours[id] = h; };
  for (const g of Object.values(HUNT_GROUNDS)) {
    for (const r of g.drops || []) note(r.id, hoursOf(rowChance(r, null, g), null, g));
    for (const m of new Set(g.route.flatMap((p) => (g.pockets[p].pack || g.pockets[p].spawns).map((s) => s.monster)))) for (const r of MONSTERS[m].drops || []) note(r.id, hoursOf(rowChance(r, m, g), m, g));
  }
  const rare = goods.filter((g) => hours[g.item_id] > c.rareHours).map((g) => g.item_id), idle = c.never.filter((i) => !(hours[i] > c.rareHours));
  if (rare.length || idle.length || JSON.stringify([...r.never].sort()) !== JSON.stringify([...c.never].sort())) bad.push('CQ-DATA rarer than one in ' + c.rareHours + ' h yet a good: ' + rare + '; listed and not rare: ' + idle);
  if (odd.length) bad.push('CQ-DATA goods the page cannot name: ' + odd.slice(0, 5));

  for (const u of [A, B, C, D]) await hero0(db, M, u, { level: 25, inv: { cooked_shrimp: 5 }, gold: 1000 });
  const clan = async (name, ...us) => {
    const id = await one(db, "insert into public.clans (name, join_policy, created_by) values ($1, 'open', $2) returning id", [name, us[0]]);
    for (const [i, u] of us.entries()) await db.query('insert into public.clan_members (clan_id, user_id, role) values ($1, $2, $3)', [id, u, i ? 'member' : 'leader']);
    return id;
  };
  const home = await clan('Quillhall', A, B, C); await clan('Elsewhere', D);
  const it = 'iron_bar', worth = Number((goods.find((g) => g.item_id === it) || {}).worth), dayN = Math.floor(c.dayValue / worth);
  if (!worth) { bad.push('CQ-DATA Iron Bar is no good'); return bad; }
  for (const u of [B, C, D]) await stock(db, u, it, 5000);

  const shipped = await one(db, 'select scope from public.hr_feature_switches where switch_id = $1', [c.switch]);
  if (shipped !== 'off') bad.push('CQ-OFF the switch ships ' + shipped);
  if (await viewOf(db, A)) bad.push('CQ-OFF the roster carries requests');
  for (const [n, v] of [['ask', await ask(db, A, it, 10)], ['cancel', await cancel(db, A)], ['give', await give(db, B, idem(), 1)], ['goods', await as(db, A, 'select public.hr_clan_goods()')]]) if (v.error !== 'clan_requests_closed') bad.push('CQ-OFF ' + n + ' answered ' + JSON.stringify(v).slice(0, 120));
  await db.query("update public.hr_feature_switches set scope = 'everyone' where switch_id = $1", [c.switch]);

  /* one give, sent twice */
  const posted = await ask(db, A, it, 100), first = await openId(db, A);
  if (!posted.ok || !first) { bad.push('CQ-MOVE the request was refused: ' + JSON.stringify(posted).slice(0, 160)); return bad; }
  if ((await ask(db, A, it, 5)).error !== 'clan_request_open') bad.push('CQ-SHUT a second request stands beside the first');
  const own = await give(db, A, first, 1), out = await give(db, D, first, 1);
  if (own.error !== 'clan_request_own' || out.error !== 'clan_request_gone') bad.push('CQ-SHUT one\'s own answered ' + own.error + ', another clan\'s ' + out.error);
  /* an account made today receives but sends nothing */
  const young = await give(db, B, first, 1), told = (await viewOf(db, B)).opensMs;
  if (young.error !== 'clan_give_new' || !(told > Date.now()) || mostFor(await viewOf(db, B), (await viewOf(db, B)).list[0])) bad.push('CQ-SHUT an account made today sent ' + JSON.stringify(young.error || young.paid));
  await db.query("update public.player_state set created_at = now() - interval '4 days'");
  await db.query('insert into public.player_item_rules (user_id, slot, item_id, locked) values ($1, 0, $2, true)', [B, it]);
  const lock = await give(db, B, first, 1);
  if (lock.error !== 'item_locked') bad.push('CQ-SHUT a locked item answered ' + JSON.stringify(lock.error || lock.paid));
  await db.query('delete from public.player_item_rules where user_id = $1', [B]);
  const key = idem(), g1 = await give(db, B, first, 40, key), g2 = await give(db, B, first, 40, key);
  if (!g1.paid || g1.paid.qty !== 40 || !g2.replayed || await held(db, A, it) !== 40 || await held(db, B, it) !== 4960) bad.push('CQ-MOVE one key sent twice left ' + JSON.stringify([await held(db, A, it), await held(db, B, it), g1.error, !!g2.replayed]));
  await stock(db, C, it, 7);
  const v = await viewOf(db, C), page = mostFor(v, v.list.find((x) => x.id === first));
  const short = await give(db, C, first, 20), fits = await give(db, C, first, page);
  if (page !== 7 || short.error !== 'clan_give_short' || !fits.paid || fits.paid.qty !== 7) bad.push('CQ-PAGE 7 held: the page offers ' + page + ', 20 answered ' + short.error + ', the offer ' + JSON.stringify(fits.paid || fits.error));
  const rest = await give(db, B, first, 999);
  if (!rest.paid || rest.paid.qty !== 53 || await openId(db, A)) bad.push('CQ-MOVE 53 were wanted, the last give moved ' + JSON.stringify(rest.paid || rest.error));
  await db.query("update public.account_bank set qty = 5000 where user_id = $1 and item_id = $2", [C, it]);
  const books = await q(db, "select user_id, sum(qty)::int n from public.player_ledger where item_id = $1 and intent in ('clan_give', 'clan_given') group by 1", [it]), by = Object.fromEntries(books.map((b) => [b.user_id, b.n]));
  if (by[A] !== 100 || by[B] !== -93 || by[C] !== -7) bad.push('CQ-MOVE the ledger reads ' + JSON.stringify(by));

  /* the day's worth, on both sides */
  const got = async (u) => num(db, 'select coalesce(sum(worth), 0) from public.hr_clan_request_gives where asker_id = $1', [u]), went = async (u) => num(db, 'select coalesce(sum(worth), 0) from public.hr_clan_request_gives where giver_id = $1', [u]);
  if ((await ask(db, A, it, dayN + 1)).error !== 'clan_request_large') bad.push('CQ-CAP a request over the day\'s worth stands');
  await ask(db, A, it, dayN);
  const second = await openId(db, A);
  const big = await give(db, B, second, dayN), more = await give(db, C, second, dayN);
  if (await got(A) > c.dayValue || await went(B) > c.dayValue || (big.paid || {}).qty !== dayN - 100 || more.error !== 'clan_got_cap') bad.push('CQ-CAP after a full day the asker got ' + await got(A) + ', a second giver answered ' + JSON.stringify(more.error || more.paid));
  /* B leaves for D's clan: what it sent today still counts */
  await cancel(db, A);
  if (await openId(db, A) || (await give(db, C, second, 1)).error !== 'clan_request_gone') bad.push('CQ-SHUT a cancelled request still takes');
  const sentB = await went(B), elsewhere = await one(db, "select id from public.clans where name = 'Elsewhere'");
  await db.query('delete from public.clan_members where user_id = $1', [B]);
  await db.query("insert into public.clan_members (clan_id, user_id, role) values ($1, $2, 'member')", [elsewhere, B]);
  await ask(db, D, it, dayN);
  const over = await give(db, B, await openId(db, D), dayN);
  if (await went(B) > c.dayValue || await went(B) < sentB) bad.push('CQ-CAP after a change of clan the day holds ' + await went(B) + ' of ' + c.dayValue + ', it sent ' + JSON.stringify(over.paid || over.error));
  /* an asker banned: off the list, and nothing reaches it */
  await db.query('delete from public.hr_clan_requests where user_id = $1', [C]);
  await ask(db, C, it, 10);
  await stock(db, A, it, 100);
  await db.query("insert into public.hr_bans (user_id) values ($1)", [C]);
  const barred = await give(db, A, await openId(db, C), 5);
  if (barred.error !== 'clan_request_gone' || (await viewOf(db, A)).list.length) bad.push('CQ-SHUT a banned asker got ' + JSON.stringify(barred.paid || barred.error) + ', listed: ' + (await viewOf(db, A)).list.length);
  await db.query('delete from public.hr_bans where user_id = $1', [C]);
  await cancel(db, C);
  /* what moved is kept when the request goes */
  const kept = await num(db, 'select count(*) from public.hr_clan_request_gives');
  await db.query('delete from public.hr_clan_requests where user_id = $1', [A]);
  if (await num(db, 'select count(*) from public.hr_clan_request_gives') !== kept) bad.push('CQ-CAP a request deleted takes the record of what moved');
  /* an asker who left */
  await ask(db, C, it, 10);
  const gone = await openId(db, C);
  await stock(db, A, it, 100);
  await db.query('delete from public.clan_members where user_id = $1', [C]);
  if ((await give(db, A, gone, 5)).error !== 'clan_request_gone' || (await viewOf(db, A)).list.length) bad.push('CQ-SHUT a request outlives its asker\'s place in the clan');
  const waits = [];
  await db.query('insert into public.clan_members (clan_id, user_id, role) values ($1, $2, $3)', [home, C, 'member']);
  for (let i = 0; i < c.asksDay + 1; i++) { waits.push((await ask(db, C, it, 1)).error || 'ok'); await cancel(db, C); }
  if (!waits.includes('clan_request_wait')) bad.push('CQ-CAP requests a day: ' + waits.join());
  return bad;
}

const G = 'public.hr_clan_give(integer,uuid,integer,uuid)';
const MUTANTS = [
  { name: 'the rule is not the data\'s', sql: 'update public.hr_clan_request_rule set day_value = 60000', want: /CQ-DATA/ },
  { name: 'the switch ships on', sql: "update public.hr_feature_switches set scope = 'everyone' where switch_id = 'clan_requests'", want: /CQ-OFF/ },
  { name: 'a give makes goods', fn: G, find: 'set qty = x.qty - v_n', repl: 'set qty = x.qty - 0 * v_n', want: /CQ-MOVE one key/ },
  { name: 'a repeat moves again', fn: G, find: 'if v_r is not null then', repl: 'if false then', want: /CQ-MOVE|CQ-THREW/ },
  { name: 'more goes than is wanted', fn: G, find: 'least(p_qty, q.qty - q.given,', repl: 'least(p_qty,', want: /CQ-MOVE|CQ-THREW/ },
  { name: 'the receiver\'s day has no end', fn: G, find: "when r.day_value - public.hr_clan_supply_day(q.user_id, false) < v_worth then 'clan_got_cap'", repl: "when false then 'clan_got_cap'", want: /CQ-CAP/ },
  { name: 'the sender\'s day is not read', fn: 'public.hr_clan_supply_day(uuid,boolean)', find: 'then g.giver_id = p_user', repl: 'then false', want: /CQ-CAP/ },
  { name: 'a banned asker receives', fn: G, find: 'not public.hr_admitted(q.user_id) or', repl: '', want: /CQ-SHUT a banned/ },
  { name: 'a rare find is a good', sql: "update public.hr_clan_request_rule set never = '{}'", want: /CQ-DATA rarer/ },
  { name: 'a lock is passed over', fn: G, find: 'and x.locked)', repl: 'and false)', want: /CQ-SHUT a locked/ },
  { name: 'a new account sends', fn: G, find: 'when public.hr_clan_supply_opens(v_uid) > now() then', repl: 'when false then', want: /CQ-SHUT an account made today/ },
  { name: 'one\'s own request pays', fn: G, find: 'when q.user_id = v_uid then', repl: 'when false then', want: /CQ-SHUT one/ },
];

async function main() {
  const planted = async (m) => {
    const b = await bootReplay();
    if (m.sql) await b.db.exec(m.sql);
    else {
      const def = String(await one(b.db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).replace(/\r/g, '');
      if (!def.includes(m.find)) throw new Error('HARNESS: ' + m.fn + ' has no ' + JSON.stringify(m.find));
      await b.db.exec(def.replace(m.find, () => m.repl));
    }
    return b;
  };
  if (process.argv.includes('--mutate')) {
    let escaped = 0;
    for (const m of process.env.HR_MUTANT_CONTROL ? [] : MUTANTS) {
      let got;
      try { got = await guard(() => planted(m)); } catch (e) { if (/HARNESS/.test(String(e.message))) throw e; got = ['CQ-THREW ' + String(e && e.message).slice(0, 200)]; }
      await closeReplays();
      const hit = got.some((p) => m.want.test(p));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + String(got[0] || 'every check held').slice(0, 160));
    }
    if (process.env.HR_MUTANT_CONTROL) { const bad = await guard(() => bootReplay()); console.log('clan-requests-db --mutate: control ran the clean tree: ' + (bad.join('; ') || 'green')); process.exit(0); }
    console.log(escaped ? `clan-requests-db --mutate: ${escaped} ESCAPED` : `clan-requests-db --mutate: ${MUTANTS.length}/${MUTANTS.length} caught`);
    process.exit(escaped ? 1 : 0);
  }
  const bad = await guard(() => bootReplay());
  await closeReplays();
  for (const p of bad) console.log('FAIL  ' + p);
  console.log(bad.length ? 'clan-requests-db: ' + bad.length + ' FAILED' : 'clan-requests-db: green (the data, the switch off, goods move once and are made nowhere, both days capped, what is shut stays shut)');
  process.exit(bad.length ? 1 : 0);
}
if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
