#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/store-buyback-race.mjs — A SALE BOUGHT BACK TWICE AT ONCE, ON REAL BACKENDS: THE RACE PGLITE CAN'T RUN
//   (Security review of supabase/migrations/1992-store-buyback.sql, 2026-12-23/24.)
//
//   HR_PG_PORT=<free port> HR_PG_DATA=<scratch dir> node tests/store-buyback-race.mjs [--mutate] [--only=R1,R3]
//
// PostgreSQL 17, real connections, each press its own transaction as PostgREST sends it. tests/all-heroes-db.mjs plays the buyback on PGlite, ONE
// backend, so there a second call only ever runs after the first committed. Each race here is pinned open by a GATE until pg_stat_activity shows
// each press parked on a Lock.
//   R1 one sale bought back by two heroes at once (the gate holds the purse): one lands, the other is buyback_gone; the gold leaves once, one stack comes
//   R2 a buyback whose transaction began before the sale it names landed: buyback_gone, nothing moves; asked again it lands
//   R3 a Signature found by hero 1, who has no lifetime row, bought back by hero 0 while hero 1's row is held (a settle): it lands and waits for nobody
// THE SERIALIZERS. Two presses of one account already queue on its rate bucket (hr_rpc_gate) BY ACCIDENT; the CONTRACT is the account's sale key.
// So the control takes the bucket out and must stay green, and the concurrency mutant takes the bucket out with the defect it plants.
// mutant-anchors: supabase/migrations/1992-store-buyback.sql
// ci-step: pg17 | Store buyback races - one sale bought back twice at once, one lands (PostgreSQL 17)
// ci-run: node tests/store-buyback-race.mjs
// ci-run: node tools/mutant-gate.mjs node tests/store-buyback-race.mjs --mutate
// Never touches production or the machine's own PostgreSQL service: it starts tools/pg-replay.mjs's scratch cluster.
// Exit: 0 green (--mutate: every mutant caught, the control green) · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { bootPg, attachPg } from '../tools/pg-replay.mjs';
import { ownHeroSlots } from './_slots.mjs';

const MUTATE = process.argv.includes('--mutate');
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const TEMPLATE = process.env.HR_PG_TEMPLATE || undefined;
const idem = () => crypto.randomUUID(), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), js = (x) => JSON.stringify(x);
const harness = (m) => Object.assign(new Error(m), { harness: true });
let serial = 0;

const BUY = 'public.hr_store_buyback(integer,bigint,text,uuid)', LIST = 'public.hr_store_sales_of(uuid)', LIFE = 'public.hr_life_rare()';
const BUCKET = [BUY, "if not public.hr_rpc_gate('bank_move') then", 'if false then'];
const CONTROLS = { sale_key_alone: { race: 'R1', why: 'with no rate bucket in the way, the account\'s sale key alone lets one buyback land', edits: [BUCKET] } };
const MUTANTS = {
  no_sale_key: { race: 'R1', why: 'no bucket and no sale key: both read the sale as open, and both land', edits: [BUCKET, [BUY, "perform pg_advisory_xact_lock(hashtextextended('piece_sell:' || v_uid::text, 0));", 'null;']] },
  newer_sale: { race: 'R2', why: 'a sale newer than the caller is bought back', edits: [[LIST, 'and l.at <= now()', '']] },
  counts_again: { race: 'R3', why: 'the buyback writes the finder\'s lifetime row, so it waits for the finder\'s settle', edits: [[LIFE, "if current_setting('hr.buyback', true) = 'on' then return null; end if;", '']] },
};

async function world(plant) {
  const { db, name } = await bootPg({ template: TEMPLATE, log: (s) => console.log(s) });
  for (const [fn, find, repl] of (plant && plant.edits) || []) {
    const body = String((await db.query('select pg_get_functiondef($1::regprocedure) d', [fn])).rows[0].d).split(String.fromCharCode(13)).join('');
    if (body.split(find).length !== 2) throw harness('mutant anchor not found once: ' + find.slice(0, 80));
    await db.exec(body.replace(find, () => repl));
  }
  const conns = [], open = async () => { const c = await attachPg(name); c.pid = (await c.query('select pg_backend_pid() as p')).rows[0].p; conns.push(c); return c; };
  const w = { db, gate: await open(), watch: await open(), A: await open(), B: await open() };
  w.val = async (s, p) => Object.values((await db.query(s, p)).rows[0] || {})[0];
  w.close = async () => { for (const c of conns) await c.close().catch(() => {}); await db.close().catch(() => {}); };
  return w;
}
const claim = async (c, uid) => {
  await c.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true), set_config('request.headers', $3, true)`,
    [uid, js({ sub: uid, role: 'authenticated' }), js({ 'cf-connecting-ip': '198.51.100.7' })]);
  await c.exec('set local role authenticated');
};
/* one client press: its own transaction; `begun` runs inside it, after it began and before the call */
async function press(c, uid, sql, params, begun = null) {
  await c.exec('begin');
  try {
    await claim(c, uid);
    if (begun) await begun();
    const r = await c.query(sql, typeof params === 'function' ? params() : params);
    await c.exec('commit');
    return Object.values(r.rows[0])[0];
  } catch (e) { await c.exec('rollback').catch(() => {}); throw e; }
}
const buy = (c, uid, slot, r, begun) => press(c, uid, 'select public.hr_store_buyback($1::int, $2::bigint, $3, $4::uuid) r', () => [slot, r.sale, r.item, idem()], begun);
const said = (r) => js(r && typeof r === 'object' ? { ok: r.ok, error: r.error, constraint: r.constraint } : r);

/* two heroes, 1,000 gold, and a stack of six the first hero may sell */
async function account(w) {
  const u = '000000c0-0000-4000-a000-00001992' + String(++serial).padStart(4, '0'), q = (s, p) => w.db.query(s, p);
  await q('insert into auth.users (id) values ($1) on conflict (id) do nothing', [u]);
  await q("insert into public.hr_access_allowlist (user_id, note) values ($1, 'store-buyback-race') on conflict (user_id) do nothing", [u]);
  const dye = await w.val('select min(idx) m from public.hr_outfit_dyes');
  for (const s of [0, 1]) {
    if (s === 1) await ownHeroSlots((sql, params) => w.db.query(sql, params), u, 1);
    const r = await press(w.watch, u, 'select public.hr_create_hero($1::int, $2, $3::jsonb, $4::uuid) r',
      [s, 'Buyer' + 'abcdefghijklmnopqrstuvwxyz'[serial % 26] + 'ab'[s], js({ head: dye, body: dye, legs: dye, feet: dye }), idem()]);
    if (!r || r.ok !== true) throw harness('hr_create_hero: ' + js(r));
  }
  await q('update public.account_wallet set gold = 1000 where user_id = $1', [u]);
  const item = await w.val("select item_id from public.hr_items where item_id ~ '^[a-z0-9_]+$' and item_id not in (select item_id from public.player_inventory where user_id = $1) order by 1 limit 1", [u]);
  await q('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, 6)', [u, item]);
  return { u, item };
}
const gold = async (w, u) => Number(await w.val('select gold::text from public.account_wallet where user_id = $1', [u]));
const held = async (w, u, item) => Number(await w.val('select coalesce(sum(qty), 0)::text from public.player_inventory where user_id = $1 and item_id = $2', [u, item]));
/* the edge's own sale of the six, at seven each */
async function sell(w, { u, item }) {
  const v = await w.val('select version::text from public.player_state where user_id = $1 and slot = 0', [u]);
  await w.db.exec('begin');   // the edge's own role: anyone else asking for an account is forbidden_impersonation
  let r;
  try {
    await w.db.exec('set local role hr_engine');
    r = await w.val('select public.hr_apply($1, 0, $2, gen_random_uuid(), $3::jsonb)', [u, v, js({ gold: 42, items: { [item]: -6 },
      journal: { kind: 'shop', intent: 'vendor_sell_many:1:0123456789abcdef', meta: { lines: { [item]: [6, 7] } } } })]);
    await w.db.exec('commit');
  } catch (e) { await w.db.exec('rollback').catch(() => {}); throw e; }
  if (!r || r.ok !== true) throw harness('the sale answered ' + js(r));
  const id = await w.val("select id::text from public.player_ledger where user_id = $1 and gold = 42 order by id desc limit 1", [u]);
  return { sale: id, item };
}
/* until pg_stat_activity shows this press parked on a lock (true), or it answered first (false) */
async function parked(w, c, promise, ms = 15000) {
  let done = false;
  promise.then(() => { done = true; }, () => { done = true; });
  for (const until = Date.now() + ms; Date.now() < until;) {
    if (done) return false;
    const r = (await w.watch.query('select wait_event_type t from pg_stat_activity where pid = $1', [c.pid])).rows[0];
    if (r && r.t === 'Lock') return true;
    await sleep(25);
  }
  throw harness('a press neither parked nor answered within ' + ms + ' ms');
}
async function both(pa, pb) {
  const s = await Promise.race([Promise.allSettled([pa, pb]), sleep(30000).then(() => null)]);
  if (!s) return { problems: ['the two presses never finished'] };
  return { a: s[0].value, b: s[1].value, problems: s.map((x, i) => (x.status === 'rejected' ? ['first', 'second'][i] + ' press threw: ' + String(x.reason && x.reason.message).slice(0, 200) : null)).filter(Boolean) };
}

const RACES = {
  R1: async (w) => {
    const out = [], acc = await account(w), { u, item } = acc, r = await sell(w, acc);
    await w.gate.exec('begin'); await w.gate.query('select 1 from public.account_wallet where user_id = $1 for update', [u]);
    const pa = buy(w.A, u, 0, r), ba = await parked(w, w.A, pa), pb = buy(w.B, u, 1, r), bb = await parked(w, w.B, pb);
    await w.gate.exec('commit');
    const s = await both(pa, pb);
    if (!ba || !bb) out.push('the race never opened: ' + js({ ba, bb }));
    if (s.problems.length) return out.concat(s.problems);
    const landed = [s.a, s.b].filter((x) => x && x.ok === true), gone = [s.a, s.b].filter((x) => x && x.error === 'buyback_gone');
    if (landed.length !== 1 || gone.length !== 1) out.push('ONE SALE BOUGHT BACK TWICE AT ONCE answered ' + said(s.a) + ' and ' + said(s.b));
    if (await gold(w, u) !== 1000 || await held(w, u, item) !== 6) out.push('the account holds ' + await gold(w, u) + ' gold and ' + await held(w, u, item) + ' of the stack, not 1000 and 6');
    const marks = Number(await w.val("select count(*)::text from public.player_ledger where user_id = $1 and intent like 'store\\_buyback:%' and gold < 0", [u]));
    if (marks !== 1) out.push('the journal holds ' + marks + ' buybacks of one sale');
    return out;
  },
  R2: async (w) => {
    const out = [], acc = await account(w), { u, item } = acc, r = { sale: null, item };
    /* the press's transaction began, and its now() is fixed; then the sale lands and commits; then the call goes out */
    const early = await buy(w.A, u, 0, r, async () => { await sleep(20); Object.assign(r, await sell(w, acc)); });
    if (!early || early.error !== 'buyback_gone') out.push('A SALE NEWER THAN ITS CALLER answered ' + said(early));
    if (await gold(w, u) !== 1042 || await held(w, u, item) !== 0) out.push('the refused press moved something: ' + await gold(w, u) + ' gold, ' + await held(w, u, item) + ' held');
    const again = await buy(w.B, u, 0, r);
    if (!again || again.ok !== true || await gold(w, u) !== 1000 || await held(w, u, item) !== 6) out.push('asked again it answered ' + said(again));
    return out;
  },
  R3: async (w) => {
    const out = [], { u } = await account(w), q = (s, p) => w.db.query(s, p);
    await q("insert into public.hr_flags (key, enabled) values ('trait_pieces', true) on conflict (key) do update set enabled = true");
    const inst = idem(), sig = await w.val('select signature_id from public.hr_piece_signatures order by 1 limit 1');
    await q("insert into public.hunt_instances (id, hunt_id) values ($1, 'mill_cellar')", [inst]);
    const id = await w.val(`insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      select $1, 1, 'steel_sword', 'weapon', 40, 'signature', '[]'::jsonb, $2, 'mill_cellar', 1, 2, $3, 7, (extract(epoch from now() - interval '1 minute') * 1000)::bigint returning id`, [u, sig, inst]);
    const bid = await w.val("select public.hr_piece_store_bid('signature', 40, 1)::text");
    const sold = await press(w.watch, u, 'select public.hr_piece_sell(0, $1::uuid, $2::bigint, $3::uuid) r', [id, bid, idem()]);
    if (!sold || sold.ok !== true) throw harness('hr_piece_sell: ' + js(sold));
    await q("delete from public.player_progress where user_id = $1 and key = 'life:rares'", [u]);   // bought on the market: the finder's hero never counted one
    const r = { sale: await w.val("select id::text from public.player_ledger where user_id = $1 and intent like 'piece\\_sell:%' order by id desc limit 1", [u]), item: 'steel_sword' };
    await w.gate.exec('begin'); await w.gate.query('select 1 from public.player_state where user_id = $1 and slot = 1 for update', [u]);
    const p = buy(w.A, u, 0, r), waits = await parked(w, w.A, p);
    /* what the settle does next: the purse. With the buyback waiting on hero 1 and holding the purse, this is the deadlock. */
    await w.gate.query('select 1 from public.account_wallet where user_id = $1 for update', [u]); await w.gate.exec('commit');
    const s = await both(p, Promise.resolve(null));
    if (waits) out.push('THE BUYBACK WAITED for the finder\'s hero');
    if (s.problems.length) return out.concat(s.problems);
    if (!s.a || s.a.ok !== true) out.push('the buyback answered ' + said(s.a));
    if (Number(await w.val('select count(*)::text from public.trait_pieces where id = $1', [id])) !== 1) out.push('the Rare did not come back');
    if (Number(await w.val("select count(*)::text from public.player_progress where user_id = $1 and key = 'life:rares'", [u])) !== 0) out.push('the buyback counted a find');
    return out;
  },
};

async function runRace(id, plant) {
  const w = await world(plant);
  try { return await RACES[id](w); } catch (e) { if (e.harness) throw e; return ['threw: ' + String((e && e.stack) || e).slice(0, 500)]; } finally { await w.close(); }
}
async function main() {
  const wanted = (o) => Object.entries(o).filter(([id]) => !ONLY.length || ONLY.includes(id));
  let red = 0;
  if (!MUTATE) {
    for (const [id] of wanted(RACES)) { const p = await runRace(id, null); if (p.length) { red++; for (const m of p) console.error(`✗ ${id}: ${m}`); } else console.log(`✓ ${id}`); }
    console.log(red ? `store-buyback-race: ${red} race(s) RED` : 'store-buyback-race: all races green, one buyback lands');
    process.exit(red ? 1 : 0);
  }
  for (const [id, m] of wanted(CONTROLS)) { const p = await runRace(m.race, m); if (p.length) { red++; console.error(`✗ the control ${id} went RED: ${p.join('; ').slice(0, 300)}`); } else console.log(`✓ control ${id}: ${m.why}`); }
  for (const [id, m] of wanted(MUTANTS)) {
    const p = await runRace(m.race, m);
    if (p.length) console.log(`✓ ${m.race} goes red on ${id}: ${m.why} (${p[0].slice(0, 140)})`); else { red++; console.error(`✗ ${m.race} stayed GREEN on ${id}: ${m.why}`); }
  }
  console.log(red ? `store-buyback-race --mutate: ${red} survived or red` : `store-buyback-race --mutate: all ${Object.keys(MUTANTS).length} caught, the control green`);
  process.exit(red ? 1 : 0);
}
main().catch((e) => { console.error('store-buyback-race: HARNESS ' + String((e && e.message) || e).slice(0, 800)); process.exit(2); });
