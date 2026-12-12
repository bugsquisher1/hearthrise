#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hall-work-buy.mjs — THE HALL'S WORKS ARE SOLD BY THE SERVER ONLY: ITS PRICE, ITS ORDER, ITS HALL, ITS DAY, ONE PURSE
//   (1098-hall-works-catalogue.generated.sql, 1099-hall-work-buy.sql, its purchase hr_hall_work_take since 1102-hall-works-plan.sql;
//   lane/sw2-hall-work-buy, backend-architect, 2026-11-30;
//   docs/design/redesign/12-targets.md section 9.5, 11-build-audit.md SW-2; CLAUDE.md §1 and §6 rule 11).
//
//   node tests/hall-work-buy.mjs            the guard (every arm)
//   node tests/hall-work-buy.mjs --mutate   the proof: each SQL mutant planted in a live body must turn its own arm red
//
// mutant-anchors: none — every mutant is planted in a live function body read from the booted replay (pg_get_functiondef); no tracked
//   file is patched
// ci-step: db-replay-16 | Hall works - sold by the server only, at its price, in order, once the hall is whole (1098, 1099)
// ci-run: node tools/gen-hall-works.mjs --check
// ci-run: node tools/mutant-gate.mjs node tools/gen-hall-works.mjs --selftest
// ci-run: node tests/hall-work-buy.mjs
// ci-run: node tools/mutant-gate.mjs node tests/hall-work-buy.mjs --mutate
//
// THE MEASURE: the replayed chain (PGlite), the real verb called as PostgREST calls it (the JWT subject set, `set role authenticated`).
//   HW-TWIN     the server's catalogue is the data: one row a work of src/data/hall-works.js HALL_WORKS.rows, its milli-hours the rule's JS
//               twin (ledger.mjs workHoursPm); hr_hall_work_price is src/data/wage.js wagePrice for every work at every Level 1 to 400 and
//               the wage's last step; nothing is priced past the last row
//   HW-SURFACE  anon may not buy; the signed-in player may; the section `hall_works` rides every envelope
//   HW-HALL     an account with no House deed is hall_incomplete, and the press moves nothing (no gold, no row, no journal, no key); the
//               works open with the House alone (1219-works-open-with-the-house.sql, 12-targets 9.5b), not a whole hall
//   HW-FORGE    a forged price (one gold under, 1 gold, none) and a forged work (the second, the last) move nothing: quote_changed carrying
//               the server's price, work_out_of_order, bad_quote
//   HW-BUY      the right press debits exactly the server's price at the top hero's Level, writes one work row and one journal row (shop,
//               house, the purse after) and answers the envelope (rule 11) carrying the work and the hero's next version
//   HW-REPLAY   the same key answers replayed and charges nothing; a new key for the bought work is work_out_of_order
//   HW-KEY      a second press of one key that waited on the locks (the body with its first key read cut out) answers the first one's
//               decision and charges nothing
//   HW-RELOAD   a reload (hr_load) shows the work owned and the next one priced
//   HW-ACCOUNT  a second hero reads the same works; raised above the first its Level prices the next work, and its press buys it
//   HW-GOLD     one gold short is insufficient_gold, nothing moved, and the same key buys once the purse holds the price
//   HW-DAY      the day's cap refuses work_daily_cap; every work owned is works_complete with nothing next
// Exit: 0 green · 1 a red arm or an escaped mutant · 2 a harness problem.
//
// ── WHAT IT CANNOT PROVE ────────────────────────────────────────────────
// TRUE CONCURRENCY: PGlite is one backend. Two presses racing on the hero's lock and the account sink key are played as what the second
// runs after the lock (HW-KEY, the house pattern of tests/key-under-lock.mjs). A new UTC day is not waited for: the day's count reads
// account_hall_works.bought_at, the server's clock, which the arm moves back a day as a fixture.
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { isMain } from './_is-main.mjs';
import { bootReplay, ROOT } from './schema-replay.mjs';

const mod = (f) => import(pathToFileURL(join(ROOT, f)).href);
const { HALL_WORKS } = await mod('src/data/hall-works.js');
const { workHoursPm } = await mod('tools/balance-program/redesign/sinks/ledger.mjs');
const { wagePrice } = await mod('src/data/wage.js');
const { DANGER } = await mod('src/data/danger.js');

const UID = '000000c0-0000-4000-a000-00000000a299';
const VERB = 'public.hr_hall_work_buy(integer,integer,bigint,uuid)';
const QUOTE = 'public.hr_hall_work_quote(uuid)';
const MISSING = 'public.hr_hall_missing(uuid)';
/* the one purchase the press and the plan share (1102-hall-works-plan.sql): the quote under the locks, the key, the purse, the row, the journal */
const TAKE = 'public.hr_hall_work_take(uuid,integer,integer,bigint,uuid,bigint,boolean)';
const idem = () => crypto.randomUUID();
const q = async (db, sql, params) => (await db.query(sql, params)).rows;
const one = async (db, sql, params) => { const r = await q(db, sql, params); return r[0] ? Object.values(r[0])[0] : undefined; };
const BIG = 9000000000000000n;

/* As PostgREST calls it: the JWT subject set, `set role <role>`, inside a savepoint so a refusal by the database (a permission) leaves
   the arm's transaction usable. A thrown error answers { thrown }. */
async function as(db, sql, params, role = 'authenticated') {
  await db.query('delete from public.hr_rate_counters where user_id = $1', [UID]);
  await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [UID, JSON.stringify({ sub: UID, role })]);
  await db.query('savepoint hw_as');
  await db.exec('set role ' + role);
  try { const r = (await db.query(sql, params)).rows[0]; await db.exec('reset role'); await db.query('release savepoint hw_as'); return r ? Object.values(r)[0] : undefined; }
  catch (e) { await db.query('rollback to savepoint hw_as'); await db.exec('reset role'); return { thrown: String(e.message).split('\n')[0] }; }
  finally { await db.query("select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true)"); }
}
const buy = (db, slot, work, price, key = idem(), role = 'authenticated') =>
  as(db, 'select public.hr_hall_work_buy($1, $2, $3::bigint, $4::uuid)', [slot, work, String(price), key], role);
const quote = (db) => one(db, `select ${QUOTE.replace('(uuid)', '')}($1::uuid)`, [UID]);
const purse = async (db) => BigInt(await one(db, 'select coalesce((select gold from public.account_wallet where user_id = $1), 0)::text', [UID]));
const setPurse = (db, g) => db.query('update public.account_wallet set gold = $2::bigint where user_id = $1', [UID, String(g)]);
/* what a press may move: the purse, the works, the journal rows of the works, the keys of the works */
const moved = async (db) => JSON.stringify({
  purse: String(await purse(db)),
  works: await one(db, 'select count(*)::int from public.account_hall_works where user_id = $1', [UID]),
  journal: await one(db, "select count(*)::int from public.player_ledger where user_id = $1 and intent like 'hall\\_work:%'", [UID]),
  keys: await one(db, "select count(*)::int from public.player_intents where user_id = $1 and intent like 'hall\\_work:%'", [UID]),
});

/* A hero made through the real verb and named (a FIXTURE row: hr_load lets a hero into the world only with a claimed name) */
async function hero(db, slot) {
  const v = await as(db, 'select public.hr_create_character($1)', [slot]);
  if (!v || v.ok !== true) throw new Error('HARNESS: hr_create_character(' + slot + ') answered ' + JSON.stringify(v).slice(0, 200));
  const name = ['Hallward', 'Hallmaren'][slot];
  await db.query('insert into public.character_names (user_id, slot, name, canonical) values ($1, $2, $3, public.hr_canon_display_name($3))', [UID, slot, name]);
}
/* The account: hero 0 made through the real verb, its purse set (a FIXTURE write), its hall whole but for `but` (an unlock id, or NO_DEEDS:
   every room rung and no deed, the Cottage) */
const NO_DEEDS = 'no-deeds';
async function account(db, but = null) {
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [UID]);
  await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'hall-work-buy test') on conflict (user_id) do nothing", [UID]);
  await hero(db, 0);
  await db.query(`insert into public.player_progress (user_id, slot, kind, key, value, period_key)
                  select $1, 0, u.progress_kind, o.unlock_id, max(o.value), ''
                    from public.hr_unlock_offers o join public.hr_unlocks u on u.unlock_id = o.unlock_id
                   where o.refusal is null and u.namespace in ('room', 'property') and o.unlock_id is distinct from $2
                     and not (coalesce($2, '') = '${NO_DEEDS}' and u.namespace = 'property')
                   group by u.progress_kind, o.unlock_id
                  on conflict (user_id, slot, kind, key, period_key) do update set value = greatest(player_progress.value, excluded.value)`, [UID, but]);
  await setPurse(db, BIG);
}
async function inTx(db, fn) {
  await db.exec('begin');
  try { return await fn(); } finally { await db.exec('rollback'); }
}

const ARMS = {
  'HW-TWIN': async (db) => {
    const p = [];
    const rows = await q(db, 'select ordinal, hours_pm::text as h from public.hr_hall_works order by ordinal');
    const want = HALL_WORKS.rows.map((_, n) => ({ ordinal: n, h: String(workHoursPm(n)) }));
    if (JSON.stringify(rows) !== JSON.stringify(want)) p.push(`HW-TWIN the server holds ${rows.length} works ${JSON.stringify(rows.slice(0, 3))}..., the data ${want.length} ${JSON.stringify(want.slice(0, 3))}...`);
    if (workHoursPm(HALL_WORKS.rows.length) !== null) p.push('HW-TWIN CONTROL: the JS rule prices a work past the last row');
    const levels = [...Array.from({ length: 400 }, (_, i) => i + 1), 1000, 2000, DANGER.stepMax];
    const got = await q(db, `select k, l, public.hr_hall_work_price(k, l)::text as g from generate_series(0, $1::int) k, unnest($2::int[]) l`,
      [HALL_WORKS.rows.length, '{' + levels.join(',') + '}']);
    let off = 0, first = '';
    for (const r of got) {
      const w = r.k < HALL_WORKS.rows.length ? String(wagePrice(workHoursPm(r.k), r.l)) : null;
      if (r.g !== w) { off++; if (!first) first = `work ${r.k} at Level ${r.l}: SQL ${r.g}, JS ${w}`; }
    }
    if (off) p.push(`HW-TWIN ${off} of ${got.length} prices disagree with src/data/wage.js wagePrice (${first})`);
    return p;
  },

  'HW-SURFACE': async (db) => inTx(db, async () => {
    const p = [];
    await account(db);
    const anon = await buy(db, 0, 0, 1, idem(), 'anon');
    if (!anon || !anon.thrown || !/permission denied/.test(anon.thrown)) p.push('HW-SURFACE anon pressed a work and got ' + JSON.stringify(anon).slice(0, 160));
    const env = await as(db, 'select public.hr_load(0)', []);
    if (!env || env.ok !== true || !env.hall_works || env.hall_works.owned !== 0 || !env.hall_works.next) p.push('HW-SURFACE the envelope carries hall_works ' + JSON.stringify(env && env.hall_works));
    return p;
  }),

  'HW-HALL': async (db) => inTx(db, async () => {
    const p = [];
    await account(db, NO_DEEDS);
    const qt = await quote(db);
    if (!qt || qt.missing !== 1 || qt.open !== false || qt.why !== 'hall_incomplete') p.push('HW-HALL no House quotes ' + JSON.stringify(qt));
    const before = await moved(db);
    const v = await buy(db, 0, 0, qt && qt.next ? qt.next.price : 1);
    if (!v || v.error !== 'hall_incomplete') p.push('HW-HALL a press with no House answered ' + JSON.stringify(v && (v.error || v.ok)));
    if (await moved(db) !== before) p.push('HW-HALL a press with no House moved ' + before + ' -> ' + await moved(db));
    return p;
  }),

  'HW-FORGE': async (db) => inTx(db, async () => {
    const p = [];
    await account(db);
    const qt = await quote(db);
    const price = qt.next.price;
    const before = await moved(db);
    for (const [name, work, sent, code] of [
      ['one gold under', 0, price - 1, 'quote_changed'], ['1 gold', 0, 1, 'quote_changed'], ['one gold over', 0, price + 1, 'quote_changed'],
      ['the second work', 1, price, 'work_out_of_order'], ['the last work', HALL_WORKS.rows.length - 1, price, 'work_out_of_order'],
      ['no gold', 0, 0, 'bad_quote'], ['a negative price', 0, -price, 'bad_quote'], ['a negative work', -1, price, 'bad_work']]) {
      const v = await buy(db, 0, work, sent);
      if (!v || v.ok !== false || v.error !== code) p.push(`HW-FORGE ${name} answered ${JSON.stringify(v && (v.error || v.ok || v.thrown))}, want ${code}`);
      if (code === 'quote_changed' && (!v.detail || v.detail.price !== price || !v.hall_works || v.hall_works.next.price !== price || typeof v.version !== 'number')) {
        p.push(`HW-FORGE ${name}: quote_changed did not carry the server's price and the envelope (${JSON.stringify(v.detail)})`); }
    }
    if (await moved(db) !== before) p.push('HW-FORGE a forged press moved ' + before + ' -> ' + await moved(db));
    return p;
  }),

  'HW-BUY': async (db) => inTx(db, async () => {
    const p = [];
    await account(db);
    await setPurse(db, 5000000000n);
    const L = Number(await one(db, 'select public.hr_faction_top_level($1)', [UID]));
    const price = wagePrice(workHoursPm(0), L);
    const ver = Number(await one(db, 'select version from public.player_state where user_id = $1 and slot = 0', [UID]));
    const key = idem();
    const v = await buy(db, 0, 0, price, key);
    if (!v || v.ok !== true) { p.push('HW-BUY the right press answered ' + JSON.stringify(v && (v.error || v.thrown))); return p; }
    if (!v.state || v.version !== ver + 1 || !v.hall_works || v.hall_works.owned !== 1 || !v.charged || v.charged.gold !== price || v.charged.work !== 0) {
      p.push(`HW-BUY the answer is not the envelope with the work (version ${v.version} want ${ver + 1}, owned ${v.hall_works && v.hall_works.owned}, charged ${JSON.stringify(v.charged)})`); }
    if (!v.state || Number(v.state.gold) !== 5000000000 - price) p.push(`HW-BUY the envelope's purse reads ${v.state && v.state.gold}, want ${5000000000 - price}`);
    if (await purse(db) !== 5000000000n - BigInt(price)) p.push(`HW-BUY the purse holds ${await purse(db)}, want ${5000000000 - price} (the price ${price} at Level ${L})`);
    const rows = await q(db, 'select ordinal, price::text as price, level, slot from public.account_hall_works where user_id = $1', [UID]);
    if (JSON.stringify(rows) !== JSON.stringify([{ ordinal: 0, price: String(price), level: L, slot: 0 }])) p.push('HW-BUY the works read ' + JSON.stringify(rows));
    const j = await q(db, `select kind, intent, gold::text as gold, purse::text as purse, gold_kind, meta from public.player_ledger
                            where user_id = $1 and intent like 'hall\\_work:%'`, [UID]);
    if (j.length !== 1 || j[0].kind !== 'shop' || j[0].intent !== 'hall_work:0:' + price || j[0].gold !== String(-price)
        || j[0].purse !== String(5000000000 - price) || j[0].gold_kind !== 'house' || j[0].meta.reason !== 'hall_work' || j[0].meta.level !== L) {
      p.push('HW-BUY the journal reads ' + JSON.stringify(j)); }
    return p;
  }),

  'HW-REPLAY': async (db) => inTx(db, async () => {
    const p = [];
    await account(db);
    const price = (await quote(db)).next.price;
    const key = idem();
    const a = await buy(db, 0, 0, price, key);
    if (!a || a.ok !== true) { p.push('HW-REPLAY CONTROL: the first press answered ' + JSON.stringify(a && (a.error || a.thrown))); return p; }
    const before = await moved(db);
    const b = await buy(db, 0, 0, price, key);
    if (!b || b.ok !== true || b.replayed !== true || !b.hall_works || b.hall_works.owned !== 1) p.push('HW-REPLAY the same key answered ' + JSON.stringify(b && (b.error || b.thrown || b.replayed)));
    const c = await buy(db, 0, 0, price);
    if (!c || c.error !== 'work_out_of_order') p.push('HW-REPLAY a new key for the bought work answered ' + JSON.stringify(c && (c.error || c.ok)));
    if (await moved(db) !== before) p.push('HW-REPLAY a replay moved ' + before + ' -> ' + await moved(db));
    return p;
  }),

  /* The second press after the locks: the live body with its key read BEFORE the locks cut out (that read ran before the first press
     committed and saw nothing), installed as a throwaway function inside the arm's transaction, called on the first press's key. */
  'HW-KEY': async (db) => inTx(db, async () => {
    const p = [];
    await account(db);
    const price = (await quote(db)).next.price;
    const key = idem();
    const a = await buy(db, 0, 0, price, key);
    if (!a || a.ok !== true) { p.push('HW-KEY CONTROL: the first press answered ' + JSON.stringify(a && (a.error || a.thrown))); return p; }
    const def = (await one(db, `select pg_get_functiondef('${VERB}'::regprocedure)`)).replace(/\r/g, '');
    const first = def.indexOf('  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);');
    const gate = def.indexOf("  if not public.hr_rpc_gate('hunt')");
    if (first < 0 || gate < first) throw new Error('HARNESS: hr_hall_work_buy has no key read before its gate');
    const waited = def.slice(0, first) + def.slice(gate);
    await db.exec(waited.replace('FUNCTION public.hr_hall_work_buy(', 'FUNCTION public.hr_hall_work_buy_waited(')
      + ';\ngrant execute on function public.hr_hall_work_buy_waited(integer, integer, bigint, uuid) to authenticated;');
    const before = await moved(db);
    const b = await as(db, 'select public.hr_hall_work_buy_waited($1, $2, $3::bigint, $4::uuid)', [0, 0, String(price), key]);
    if (!b || b.ok !== true || b.replayed !== true) p.push('HW-KEY the press that waited answered ' + JSON.stringify(b && (b.error || b.thrown || b.ok)));
    if (await moved(db) !== before) p.push('HW-KEY the press that waited moved ' + before + ' -> ' + await moved(db));
    return p;
  }),

  'HW-RELOAD': async (db) => inTx(db, async () => {
    const p = [];
    await account(db);
    const price = (await quote(db)).next.price;
    const a = await buy(db, 0, 0, price);
    if (!a || a.ok !== true) { p.push('HW-RELOAD CONTROL: the press answered ' + JSON.stringify(a && (a.error || a.thrown))); return p; }
    const env = await as(db, 'select public.hr_load(0)', []);
    const L = Number(await one(db, 'select public.hr_faction_top_level($1)', [UID]));
    const h = env && env.hall_works;
    if (!h || h.owned !== 1 || !h.next || h.next.work !== 1 || h.next.price !== wagePrice(workHoursPm(1), L) || !h.last || h.last.work !== 0) {
      p.push('HW-RELOAD the reloaded envelope carries ' + JSON.stringify(h)); }
    return p;
  }),

  'HW-ACCOUNT': async (db) => inTx(db, async () => {
    const p = [];
    await account(db);
    const a = await buy(db, 0, 0, (await quote(db)).next.price);
    if (!a || a.ok !== true) { p.push('HW-ACCOUNT CONTROL: the press answered ' + JSON.stringify(a && (a.error || a.thrown))); return p; }
    await hero(db, 1);
    const L0 = Number(await one(db, 'select public.hr_level_of($1, 0)', [UID]));
    await db.query('update public.player_state set level_xp = public.hr_char_xp_for_level($2) where user_id = $1 and slot = 1', [UID, L0 + 60]);
    const want = wagePrice(workHoursPm(1), L0 + 60);
    const e0 = await as(db, 'select public.hr_load(0)', []);
    const e1 = await as(db, 'select public.hr_load(1)', []);
    if (JSON.stringify(e0 && e0.hall_works) !== JSON.stringify(e1 && e1.hall_works)) p.push('HW-ACCOUNT the two heroes read different works');
    if (!e1 || !e1.hall_works || e1.hall_works.owned !== 1 || e1.hall_works.level !== L0 + 60 || e1.hall_works.next.price !== want) {
      p.push(`HW-ACCOUNT the next work reads ${JSON.stringify(e1 && e1.hall_works && e1.hall_works.next)} at Level ${e1 && e1.hall_works && e1.hall_works.level}, want ${want} at Level ${L0 + 60} (the top hero)`); }
    const b = await buy(db, 1, 1, want);
    if (!b || b.ok !== true || b.hall_works.owned !== 2) p.push('HW-ACCOUNT the second hero\'s press answered ' + JSON.stringify(b && (b.error || b.thrown)));
    const cheap = await buy(db, 0, 2, wagePrice(workHoursPm(2), L0));
    if (!cheap || cheap.error !== 'quote_changed') p.push('HW-ACCOUNT the first hero bought at its own (lower) Level: ' + JSON.stringify(cheap && (cheap.error || cheap.ok)));
    return p;
  }),

  'HW-GOLD': async (db) => inTx(db, async () => {
    const p = [];
    await account(db);
    const price = (await quote(db)).next.price;
    await setPurse(db, BigInt(price) - 1n);
    const key = idem();
    const before = await moved(db);
    const v = await buy(db, 0, 0, price, key);
    if (!v || v.error !== 'insufficient_gold' || !v.detail || v.detail.price !== price) p.push('HW-GOLD one gold short answered ' + JSON.stringify(v && (v.error || v.ok)));
    if (await moved(db) !== before) p.push('HW-GOLD one gold short moved ' + before + ' -> ' + await moved(db));
    await setPurse(db, BigInt(price));
    const w = await buy(db, 0, 0, price, key);
    if (!w || w.ok !== true || w.replayed === true || await purse(db) !== 0n) p.push('HW-GOLD the same key with the price in the purse answered ' + JSON.stringify(w && (w.error || w.replayed || w.thrown)) + ', purse ' + await purse(db));
    return p;
  }),

  'HW-DAY': async (db) => inTx(db, async () => {
    const p = [];
    await account(db);
    const per = (await quote(db)).per_day;
    if (!(per >= 1 && per < HALL_WORKS.rows.length)) p.push('HW-DAY CONTROL: per_day reads ' + per);
    for (let n = 0; n < per; n++) {
      const v = await buy(db, 0, n, (await quote(db)).next.price);
      if (!v || v.ok !== true) { p.push(`HW-DAY work ${n} of the day answered ` + JSON.stringify(v && (v.error || v.thrown))); return p; }
    }
    const qt = await quote(db);
    const over = await buy(db, 0, per, qt.next.price);
    if (qt.why !== 'work_daily_cap' || !over || over.error !== 'work_daily_cap') p.push(`HW-DAY a press past the day's ${per} answered ${JSON.stringify(over && (over.error || over.ok))} (quote ${qt.why})`);
    /* the next UTC day (a fixture: the day's works moved back a day) */
    await db.query("update public.account_hall_works set bought_at = bought_at - interval '1 day' where user_id = $1", [UID]);
    const next = await buy(db, 0, per, (await quote(db)).next.price);
    if (!next || next.ok !== true) p.push('HW-DAY the next day\'s press answered ' + JSON.stringify(next && (next.error || next.thrown)));
    await db.query(`insert into public.account_hall_works (user_id, ordinal, price, level, slot, bought_at)
                    select $1, h.ordinal, 1, 1, 0, now() - interval '2 days' from public.hr_hall_works h
                     where not exists (select 1 from public.account_hall_works w where w.user_id = $1 and w.ordinal = h.ordinal)`, [UID]);
    const all = await quote(db);
    const past = await buy(db, 0, HALL_WORKS.rows.length, 1);
    if (all.why !== 'works_complete' || all.next !== null || all.owned !== HALL_WORKS.rows.length || !past || past.error !== 'works_complete') {
      p.push(`HW-DAY every work owned quotes ${all.why} next ${JSON.stringify(all.next)}, and a press past the last answered ${JSON.stringify(past && past.error)}`); }
    return p;
  }),
};

async function run(db, only) {
  const problems = [];
  for (const [name, arm] of Object.entries(ARMS)) {
    if (only && !only.includes(name)) continue;
    try { problems.push(...await arm(db)); }
    catch (e) { if (/HARNESS/.test(String(e && e.message))) throw e; problems.push(`${name} THREW ${String(e && e.message).split('\n')[0].slice(0, 200)}`); }
  }
  return problems;
}

/* SQL mutants, planted in the booted replay: the body as it landed, one change. `want`: the arm that must turn red. */
const MUTANTS = [
  { name: 'the price is not compared', fn: TAKE, find: '  if p_price is not null and v_price <> p_price then', repl: '  if false then', want: /^HW-FORGE / },
  { name: 'the order is not compared', fn: TAKE, find: "  if (v_q #>> '{next,work}')::int is distinct from p_work then", repl: '  if false then', want: /^HW-FORGE / },
  { name: 'the hall is never asked for', fn: QUOTE, find: "                when v_missing > 0 then 'hall_incomplete'\n", repl: '', want: /^HW-HALL / },
  { name: 'the House is never asked for', fn: MISSING, find: 'then 0 else 1 end', repl: 'then 0 else 0 end', want: /^HW-HALL / },
  { name: 'a deed past the House is asked for', fn: MISSING, find: 'hr_account_property_tier(p_user) >= 1', repl: 'hr_account_property_tier(p_user) >= 6', want: /^HW-(BUY|REPLAY|KEY|RELOAD|ACCOUNT|GOLD|DAY|FORGE) / },
  { name: 'no day cap', fn: QUOTE, find: "                when v_today >= c_per_day then 'work_daily_cap' end;", repl: '                end;', want: /^HW-DAY / },
  { name: 'priced at Level 1, not the top hero', fn: QUOTE, find: '  v_level := public.hr_faction_top_level(p_user);', repl: '  v_level := 1;', want: /^HW-(TWIN|BUY|RELOAD|ACCOUNT) / },
  { name: 'the purse is never debited', fn: TAKE, find: '  v_purse := public.hr_purse_move(p_user, -v_price, v_keep);', repl: '  v_purse := public.hr_purse_move(p_user, 0, v_keep);', want: /^HW-(BUY|GOLD) / },
  { name: 'no journal row', fn: TAKE, find: "  insert into public.player_ledger (user_id, slot, kind, intent, gold, gold_in, xp_in, qty_in, purse, gold_kind, meta)\n  values (", repl: '  perform (', want: /^HW-BUY / },
  { name: 'the answer is not the envelope (rule 11)', fn: VERB, find: "  return public.hr_state_of(v_uid, p_slot)\n         || jsonb_build_object('charged'", repl: "  return jsonb_build_object('ok', true)\n         || jsonb_build_object('charged'", want: /^HW-(BUY|ACCOUNT) / },
  { name: 'the key is not read again under the locks', fn: VERB, find: "  -- A SECOND PRESS OF ONE KEY that waited on those locks answers the first one's decision (2027-04-19-key-under-lock.sql).\n  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);", repl: "  -- (cut)\n  v_r := null;", want: /^HW-KEY / },
  { name: 'a short purse keeps the key claimed', fn: TAKE, find: '    delete from public.player_intents where user_id = p_user and intent_id = p_idem;\n', repl: '', want: /^HW-GOLD / },
  { name: 'the version is not bumped', fn: TAKE, find: '  update public.player_state set version = version + 1, updated_at = now() where user_id = p_user and slot = p_slot;', repl: '  perform 1;', want: /^HW-BUY / },
];

async function main() {
  if (process.argv.includes('--mutate')) {
    let escaped = 0;
    for (const m of MUTANTS) {
      const b = await bootReplay();
      const def = (await one(b.db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])) || '';
      const body = def.replace(/\r/g, '');
      if (body.split(m.find).length !== 2) { console.log('  HARNESS ' + m.name + ': ' + m.fn + ' has no single ' + JSON.stringify(m.find.slice(0, 80))); process.exitCode = 2; return; }
      await b.db.exec(body.replace(m.find, () => m.repl));
      let got;
      try { got = await run(b.db); } catch (e) { console.log('  HARNESS ' + m.name + ': ' + String(e && e.message).slice(0, 200)); process.exitCode = 2; return; }
      const hit = got.find((x) => m.want.test(x));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + (hit || got[0] || 'every check held').slice(0, 170));
    }
    console.log(escaped ? 'hall-work-buy --mutate: ' + escaped + ' ESCAPED' : 'hall-work-buy --mutate: ' + MUTANTS.length + '/' + MUTANTS.length + ' caught');
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const { db } = await bootReplay();
  const problems = await run(db);
  for (const p of problems) console.log('FAIL  ' + p);
  console.log(problems.length ? 'hall-work-buy: ' + problems.length + ' FAILED'
    : `hall-work-buy: green (${Object.keys(ARMS).length} arms: the catalogue is the data and the twin the JS, anon refused, the hall, forged prices and works, the buy and its journal and envelope, replay, the key under the lock, reload, the account's top hero, the purse, the day)`);
  process.exitCode = problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
