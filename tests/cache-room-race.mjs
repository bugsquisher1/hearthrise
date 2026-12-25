#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/cache-room-race.mjs — A PLANNED STACK OF CACHES WHILE ANOTHER HERO SPENDS THE GOLD OR FILLS STORAGE, ON REAL BACKENDS
//   (supabase/migrations/2345-caches-to-storage.sql, docs/design/redesign/13-security-list.md S-343).
//
//   HR_PG_PORT=<free port> HR_PG_DATA=<scratch dir> node tests/cache-room-race.mjs [--mutate] [--only=CR1,CR2]
//
// PostgreSQL 17, real connections, each press its own transaction as PostgREST sends it. The rules are played on one backend by
// tests/ground-caches-db.mjs GC-6 and GC-8. A GATE connection holds the lock a press waits for until pg_stat_activity shows it parked.
//   CR1 GOLD     the gold is spent while the press waits, for the day's row, for Storage and for the purse in turn: it opens what is still paid for, or
//                says insufficient_gold with no `have`, and nothing moves
//   CR2 STORAGE  Storage fills while the press waits for it: bag_and_storage_full, nothing opened, nothing paid
//   CR3 HERO     another hero, its row held, waits for Storage while the press leads caches to that hero's gear: no deadlock, both land
// mutant-anchors: supabase/migrations/2345-caches-to-storage.sql
// ci-step: pg17 | Sealed caches - the gold spent and Storage filled while a stack waits to open (PostgreSQL 17)
// ci-run: node tests/cache-room-race.mjs
// ci-run: node tools/mutant-gate.mjs node tests/cache-room-race.mjs --mutate
// Never touches production: tools/pg-replay.mjs's scratch cluster. Exit: 0 green (--mutate: every mutant caught) · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { bootPg, attachPg } from '../tools/pg-replay.mjs';
import { answerVerdict, caseMiss } from './_mutant-verdict.mjs';

const MUTATE = process.argv.includes('--mutate');
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const MANY = 'public.hr_cache_open_many(integer,text,bigint,uuid)', DRAW = 'public.hr_cache_draw(uuid,integer,text)', KEY = "hashtextextended('hr:depot:' || $1::text, 0)";
const CACHE = 'cache_mosslight_glade', HELD = 40;
const js = JSON.stringify, idem = () => crypto.randomUUID(), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const harness = (m) => Object.assign(new Error(m), { harness: true });
let serial = 0;

const LOCK = "    perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));\n    v_n := least(v_n, public.hr_purse_lock(v_uid) / v_fee);\n";
const MUTANTS = {
  gold_once: { race: 'CR1', why: 'the purse is read before the waits only', edits: [[MANY, LOCK, LOCK.split('\n')[0] + '\n']] },
  gold_unheld: { race: 'CR1', why: 'the purse is read again but not held', edits: [[MANY, 'public.hr_purse_lock(v_uid) / v_fee', 'public.hr_purse_of(v_uid) / v_fee']] },
  storage_late: { race: 'CR2', why: 'Storage\'s room is counted without its key', edits: [[MANY, LOCK, LOCK.split('\n')[1] + '\n']] },
  hero_waited_for: { race: 'CR3', why: 'the draw waits for the hero it leads to', edits: [[DRAW, 'for key share skip locked', 'for key share']] },
};

async function world(plant) {
  const { db, name } = await bootPg({ template: process.env.HR_PG_TEMPLATE || undefined, log: (s) => console.log(s) });
  await db.exec("update public.hr_flags set enabled = true where key in ('ground_caches', 'trait_pieces')");
  for (const [fn, find, repl] of plant ? plant.edits : []) {
    const body = String((await db.query('select pg_get_functiondef($1::regprocedure) d', [fn])).rows[0].d).replace(/\r/g, '');
    if (body.split(find).length !== 2) throw harness('mutant anchor not found once in ' + fn + ': ' + find.slice(0, 80));
    await db.exec(body.replace(find, () => repl));
  }
  const conns = [];
  const open = async () => { const c = await attachPg(name); c.pid = (await c.query('select pg_backend_pid() as p')).rows[0].p; conns.push(c); return c; };
  const w = { db, gate: await open(), watch: await open(), P1: await open(), P2: await open() };
  w.fee = Number(await one(db, 'select fee::text from public.hr_cache_grounds where item_id = $1', [CACHE]));
  w.close = async () => { for (const c of conns) await c.close().catch(() => {}); await db.close().catch(() => {}); };
  return w;
}
const one = async (c, sql, p) => Object.values((await c.query(sql, p)).rows[0] || {})[0];

async function press(c, uid, sql, params) {
  await c.exec('begin');
  try {
    await c.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [uid, js({ sub: uid, role: 'authenticated' })]);
    await c.exec('set local role authenticated');
    const r = await one(c, sql, params);
    await c.exec('commit');
    return { ok: r.ok, error: r.error || null, have: r.have === undefined ? null : r.have, n: r.opened ? r.opened.n : null, stored: r.stored || null };
  } catch (e) { await c.exec('rollback').catch(() => {}); return { threw: String(e.message).slice(0, 160) }; }
}
const many = (w, c, a) => press(c, a.u, 'select public.hr_cache_open_many(0, $1, $2::bigint, $3::uuid) r', [CACHE, w.fee, idem()]);

/* two heroes, the first with caches under an open plan and room for all they hold */
async function account(w, gold) {
  const u = '000000c5-0000-4000-a000-0000234' + String(++serial).padStart(5, '0'), db = w.db;
  await db.query('insert into auth.users (id) values ($1)', [u]);
  await db.query('insert into public.player_state (user_id, slot, bank_cap, level_xp) values ($1, 0, 100, 5000000), ($1, 1, 1, 5000000)', [u]);
  await db.query("insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, 'weapon', 'oak_staff'), ($1, 1, 'weapon', 'bronze_sword')", [u]);
  await db.query("insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, $3), ($1, 1, 'bronze_bar', 1)", [u, CACHE, HELD]);
  await db.query('insert into public.account_wallet (user_id, gold) values ($1, $2) on conflict (user_id) do update set gold = excluded.gold', [u, gold]);
  const set = await press(w.P1, u, "select public.hr_loot_rule_set(0, $1, 'open_gear', $2::uuid) r", [CACHE, idem()]);
  if (!set.ok) throw harness('the plan was refused: ' + js(set));
  return { u };
}
const has = async (w, a) => ({ caches: Number(await one(w.db, 'select coalesce(sum(qty), 0)::text from public.player_inventory where user_id = $1 and item_id = $2', [a.u, CACHE])),
  gold: Number(await one(w.db, 'select public.hr_purse_of($1)::text', [a.u])), over: Number(await one(w.db, 'select (public.hr_storage_room_used($1) - public.hr_storage_room_cap($1))::text', [a.u])) });
async function parked(w, c, promise, ms = 10000) {
  let done = false;
  promise.then(() => { done = true; });
  for (const until = Date.now() + ms; Date.now() < until; await sleep(20)) {
    if (done) return false;
    if ((await one(w.watch, 'select wait_event_type from pg_stat_activity where pid = $1', [c.pid])) === 'Lock') return true;
  }
  throw harness('a press neither parked nor answered');
}

const RACES = {
  CR1: async (w) => {
    const out = [], WAITS = { day: ['insert into public.cache_days (user_id, day, opened) values ($1, (now() at time zone \'utc\')::date, 0) on conflict (user_id) do update set opened = public.cache_days.opened'],
      storage: [`select pg_advisory_xact_lock(${KEY})`], purse: ['select public.hr_purse_lock($1)'] };
    /* several rounds: the finds are random */
    for (let i = 0; i < 3; i++) for (const [at, [lock]] of Object.entries(WAITS)) for (const [left, n] of [[2 * w.fee + 1, 2], [w.fee - 1, 0]]) {
      const a = await account(w, 20 * w.fee);
      await w.gate.exec('begin');
      await w.gate.query(lock, [a.u]);
      const p = many(w, w.P1, a), waited = await parked(w, w.P1, p);
      await w.gate.query('update public.account_wallet set gold = $2 where user_id = $1', [a.u, left]);
      await w.gate.exec('commit');
      const r = await p, got = await has(w, a), good = n ? r.ok && r.n === n && got.caches === HELD - n : r.error === 'insufficient_gold' && r.have === null && got.caches === HELD && got.gold === left;
      if (!waited || !good) out.push(`CR1 gold for ${n} left at the wait for ${at} (waited ${waited}): ${js(r)}, the account has ${js(got)}`);
    }
    return out;
  },
  CR2: async (w) => {
    const out = [];
    for (let i = 0; i < 4; i++) {
      const a = await account(w, 20 * w.fee);
      await w.db.query('update public.player_state set bank_cap = 1 where user_id = $1 and slot = 0', [a.u]);
      await w.gate.exec('begin');
      await w.gate.query(`select pg_advisory_xact_lock(${KEY})`, [a.u]);
      await w.gate.query(`insert into public.account_bank (user_id, item_id, qty) select $1, i.item_id, 1 from public.hr_items i where i.item_id !~ '^cache_' and not exists (select 1 from public.hr_cache_rows r where r.cache = $2 and r.item_id = i.item_id)
        order by i.item_id limit public.hr_storage_room_cap($1)`, [a.u, CACHE]);
      /* read at the wait itself: the locks the parked press holds say how far it is */
      const p = many(w, w.P1, a), waited = await parked(w, w.P1, p), drawn = waited ? Number(await one(w.watch, "select count(*)::text from pg_locks l where l.pid = $1 and l.relation = 'public.cache_steered'::regclass and l.mode = 'RowExclusiveLock'", [w.P1.pid])) : -1;
      await w.gate.exec('commit');
      const r = await p, got = await has(w, a);
      if (!waited || drawn !== 0 || r.error !== 'bag_and_storage_full' || got.caches !== HELD || got.gold !== 20 * w.fee || got.over > 0) out.push(`CR2 Storage filled at the wait (waited ${waited}, opened before it ${drawn}): ${js(r)}, the account has ${js(got)}`);
    }
    return out;
  },
  CR3: async (w) => {
    const out = [];
    for (let i = 0; i < 3; i++) {
      const a = await account(w, 40 * w.fee);
      /* the other hero as a press or a settle leaves it: its row held, then Storage asked for */
      await w.gate.exec('begin');
      await w.gate.query('select public.hr_purse_lock($1)', [a.u]);
      const p = many(w, w.P1, a), waited = await parked(w, w.P1, p);
      await w.P2.exec('begin');
      await w.P2.query('select 1 from public.player_state where user_id = $1 and slot = 1 for update', [a.u]);
      const other = w.P2.query(`select pg_advisory_xact_lock(${KEY})`, [a.u]).then(() => w.P2.exec('commit')).then(() => 'done', async (e) => { await w.P2.exec('rollback').catch(() => {}); return String(e.message).slice(0, 80); });
      const queued = await parked(w, w.P2, other);
      await w.gate.exec('rollback');
      const r = await p, o = await other;
      if (!waited || !queued || !r.ok || !(r.n > 1) || o !== 'done') out.push(`CR3 the press answered ${js(r)}, the other hero ${js(o)} (waited ${waited}, ${queued})`);
    }
    return out;
  },
};

async function main() {
  const cases = MUTATE ? Object.entries(MUTANTS) : [[null, null]];
  let bad = 0;
  for (const [id, m] of cases) {
    if (m && ONLY.length && !ONLY.includes(m.race) && !ONLY.includes(id)) continue;
    const w = await world(m);
    try {
      for (const race of m ? [m.race] : Object.keys(RACES).filter((r) => !ONLY.length || ONLY.includes(r))) {
        const red = await RACES[race](w);
        if (!m) { if (red.length) { bad++; red.forEach((x) => console.error('✗ ' + x)); } else console.log('✓ ' + race); }
        else {
          const miss = caseMiss(id + ': ' + m.why, race, answerVerdict(red, race));
          if (miss) { bad++; console.error('✗ ' + miss); } else console.log(`✓ ${race} goes red on ${id}: ${m.why}\n    ${red[0].slice(0, 240)}`);
        }
      }
    } finally { await w.close(); }
  }
  console.log(bad ? `cache-room-race: ${bad} red` : `cache-room-race: ${MUTATE ? 'every planted fault was caught' : 'all races green'}`);
  process.exit(bad ? 1 : 0);
}
main().catch((e) => { console.error((e && e.harness ? 'HARNESS: ' : '') + (e && e.stack || e)); process.exit(2); });
