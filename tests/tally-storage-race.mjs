#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/tally-storage-race.mjs — A TALLY PAID INTO STORAGE ON REAL BACKENDS (supabase/migrations/2340-tally-to-storage.sql,
//   docs/design/redesign/13-security-list.md S-341).
//
//   HR_PG_PORT=<free port> HR_PG_DATA=<scratch dir> node tests/tally-storage-race.mjs [--mutate] [--only=R1,R2]
//
// PostgreSQL 17, real connections, each press its own transaction as PostgREST sends it. tests/tally-daily.mjs TD-8 plays every rule on one
// backend, where a second press can only run after the first. Every hero here has a full bag and a finished task that owes a piece and a cache.
// A GATE connection holds the lock the presses meet until pg_stat_activity shows them parked, so the order is the one named, every run.
//   R1 TWICE   two presses under two keys (two tabs): one pay, one of each item in Storage, the gold once
//   R2 BUSY    a press while the account's own Storage move is in flight: it waits, then pays; never "nothing for you"
//   R3 SETTLE  the pay a hunt's end makes, while Storage is held: it does not wait (it holds other heroes' locks), moves nothing and leaves
//              the task finished; the next press pays it once. The same with only a Storage row held.
//   R5 CROSS   that same end, holding the account's purse, while another of its heroes' press holds Storage and waits for the purse: no deadlock, the
//              press is paid, and the first hero's pay waits for its next press
//   R4 ROOM    two heroes of one account pressed at once, room in Storage for one hero's pay: one is paid, one waits, Storage is never over its room
// mutant-anchors: supabase/migrations/2340-tally-to-storage.sql
// ci-step: pg17 | Tally pay into Storage - two presses, a busy Storage and two heroes at once (PostgreSQL 17)
// ci-run: node tests/tally-storage-race.mjs
// ci-run: node tools/mutant-gate.mjs node tests/tally-storage-race.mjs --mutate
// Never touches production: tools/pg-replay.mjs's scratch cluster. Exit: 0 green (--mutate: every mutant caught) · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { bootPg, attachPg } from '../tools/pg-replay.mjs';
import { answerVerdict, caseMiss } from './_mutant-verdict.mjs';

const MUTATE = process.argv.includes('--mutate');
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const CLAIM = 'public.hr_tally_claim(uuid,integer,uuid)', COLLECT = 'public.hr_tally_collect(integer,uuid)';
const KEY = "hashtextextended('hr:depot:' || $1::text, 0)";
const js = JSON.stringify, idem = () => crypto.randomUUID();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const harness = (m) => Object.assign(new Error(m), { harness: true });
let serial = 0;

const WAITS = "    perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0)); end if;\n";
const TRIES = "      if not pg_try_advisory_xact_lock(hashtextextended('hr:depot:' || p_user::text, 0)) then v_why := 'storage_busy'; continue; end if;\n";
const MUTANTS = {
  hero_unlocked: { race: 'R1', why: 'the press takes neither the hero nor Storage, and the task is read unlocked: both tabs pay',
    edits: [[COLLECT, '  v_s := public.hr_hunt_lock(v_uid, p_slot);\n', ''], [COLLECT, WAITS, '    null; end if;\n'], [COLLECT, "  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;\n", ''],
      [CLAIM, TRIES, ''], [CLAIM, 'order by t.done_at, t.place for update of t loop', 'order by t.done_at, t.place loop']] },
  press_never_waits: { race: 'R2', why: 'the press only tries Storage: a move in flight turns it away', edits: [[COLLECT, WAITS, '    null; end if;\n']] },
  settle_waits: { race: 'R3', why: 'the hunt\'s end waits for Storage under other heroes\' locks', edits: [[CLAIM, TRIES, TRIES.replace('if not pg_try_advisory_xact_lock', 'if pg_advisory_xact_lock').replace(', 0)) then', ', 0)) is null then')]] },
  row_waited_for: { race: 'R3', why: 'a held Storage row is waited for', edits: [[CLAIM, 'for update skip locked) h)', 'for update) h)']] },
  room_unkeyed: { race: 'R4', why: 'Storage\'s room is counted without its key: two heroes both take the last of it',
    edits: [[COLLECT, WAITS, '    null; end if;\n'], [CLAIM, TRIES, ''], [COLLECT, "  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;\n", '']] },
};

async function world(plant) {
  const { db, name } = await bootPg({ template: process.env.HR_PG_TEMPLATE || undefined, log: (s) => console.log(s) });
  await db.exec("update public.hr_feature_switches set scope = 'everyone', accounts = '{}' where switch_id = 'tally_daily'");
  for (const [fn, find, repl] of plant ? plant.edits : []) {
    const body = String((await db.query('select pg_get_functiondef($1::regprocedure) d', [fn])).rows[0].d).replace(/\r/g, '');
    if (body.split(find).length !== 2) throw harness('mutant anchor not found once in ' + fn + ': ' + find.slice(0, 80));
    await db.exec(body.replace(find, () => repl));
  }
  const conns = [];
  const open = async () => { const c = await attachPg(name); c.pid = (await c.query('select pg_backend_pid() as p')).rows[0].p; conns.push(c); return c; };
  const w = { db, gate: await open(), watch: await open(), P1: await open(), P2: await open() };
  w.close = async () => { for (const c of conns) await c.close().catch(() => {}); await db.close().catch(() => {}); };
  return w;
}

const one = async (c, sql, p) => Object.values((await c.query(sql, p)).rows[0] || {})[0];
/* the press as PostgREST sends it, cut to its decision */
async function press(c, uid, slot) {
  await c.exec('begin');
  try {
    await c.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [uid, js({ sub: uid, role: 'authenticated' })]);
    await c.exec('set local role authenticated');
    const r = await one(c, 'select public.hr_tally_collect($1, $2::uuid) r', [slot, idem()]);
    await c.exec('commit');
    return { ok: r.ok, paid: (r.paid || []).length, wait: r.wait || null, error: r.error || null };
  } catch (e) { await c.exec('rollback').catch(() => {}); return { threw: String(e.message).slice(0, 160) }; }
}
/* the pay a hunt's end makes: hr_hunt_apply_instance calls this very function, under its members' locks */
async function endPays(c, uid) {
  await c.exec('begin');
  try { const r = await one(c, 'select public.hr_tally_claim($1, 0, null) r', [uid]); await c.exec('commit'); return { paid: r.paid.length, wait: r.wait }; }
  catch (e) { await c.exec('rollback').catch(() => {}); return { threw: String(e.message).slice(0, 160) }; }
}
/* an account of `n` heroes, each with a full bag and a finished task owing a piece and a cache, no two the same kinds; { u, owed: [{ items, gold }] } */
async function account(w, n = 1) {
  const u = '000000c1-0000-4000-a000-0000234' + String(++serial).padStart(5, '0'), db = w.db, owed = [];
  await db.query('insert into auth.users (id) values ($1)', [u]);
  const tasks = (await db.query("select t.task_id, t.cache_item from public.hr_tally_tasks t join public.hr_items i on i.item_id = t.cache_item where not t.party order by t.ord")).rows
    .filter((t, i, all) => all.findIndex((x) => x.cache_item === t.cache_item) === i);
  for (let slot = 0; slot < n; slot++) {
    await db.query('insert into public.player_state (user_id, slot, bank_cap) values ($1, $2, 1)', [u, slot]);
    await db.query("insert into public.hero_tally (user_id, slot, weight) values ($1, $2, $3)", [u, slot, ['light', 'heavy'][slot]]);
    await db.query("insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, $2, 'bronze_bar', 1)", [u, slot]);
    const t = tasks[slot];
    await db.query('insert into public.hero_tally_tasks (user_id, slot, place, task_id, target) values ($1, $2, 1, $3, 1)', [u, slot, t.task_id]);
    /* its cache, whatever today's board says: the take's terms are held by a trigger */
    await db.exec('alter table public.hero_tally_tasks disable trigger user');
    await db.query('update public.hero_tally_tasks set kills = 1, done_at = now(), cache_item = $3 where user_id = $1 and slot = $2', [u, slot, t.cache_item]);
    await db.exec('alter table public.hero_tally_tasks enable trigger user');
    const p = await one(db, 'select public.hr_tally_held_pick($1, $2, $3)', [u, slot, t.task_id]);
    owed.push({ items: { [p.item]: p.qty, [t.cache_item]: 1 }, gold: Number(await one(db, 'select gold from public.hero_tally_tasks where user_id = $1 and slot = $2', [u, slot])) });
  }
  const g0 = Number(await one(db, 'select public.hr_purse_of($1)::text', [u]));
  return { u, owed, g0 };
}
/* what the account has of it: Storage, the bags' other goods, the gold gained and the claims */
const has = async (w, a) => ({ storage: await one(w.db, "select coalesce(jsonb_object_agg(item_id, qty), '{}') from public.account_bank where user_id = $1 and item_id <> all (array(select jsonb_object_keys($2::jsonb)))", [a.u, js(a.fill || {})]),
  bag: await one(w.db, "select coalesce(jsonb_object_agg(item_id, qty), '{}') from public.player_inventory where user_id = $1 and item_id <> 'bronze_bar'", [a.u]),
  gold: Number(await one(w.db, 'select public.hr_purse_of($1)::text', [a.u])) - a.g0, claims: Number(await one(w.db, 'select count(*)::text from public.hero_tally_claims where user_id = $1', [a.u])) });
const canon = (o) => js(Object.entries(o).sort());
function paidOnce(got, owed, what) {
  return got.claims === 1 && got.gold === owed.gold && canon(got.storage) === canon(owed.items) && canon(got.bag) === '[]' ? [] : [`${what}: the account got ${js(got)}, owed once ${js(owed)}`];
}
/* until this press is parked on a lock (true), or it answered first (false) */
async function parked(w, c, promise, ms = 10000) {
  let done = false;
  promise.then(() => { done = true; });
  for (const until = Date.now() + ms; Date.now() < until; await sleep(20)) {
    if (done) return false;
    if ((await one(w.watch, 'select wait_event_type from pg_stat_activity where pid = $1', [c.pid])) === 'Lock') return true;
  }
  throw harness('a press neither parked nor answered');
}
const open = (w) => w.gate.exec('rollback');

const RACES = {
  R1: async (w) => {
    const a = await account(w);
    /* both presses must be past every read before either writes: the gate holds the purse the pay ends on, or the hero they queue for */
    await w.gate.exec('begin');
    await w.gate.query('select public.hr_purse_lock($1)', [a.u]);
    const p1 = press(w.P1, a.u, 0); await parked(w, w.P1, p1);
    const p2 = press(w.P2, a.u, 0); await parked(w, w.P2, p2);
    await open(w);
    const r = await Promise.all([p1, p2]);
    const out = paidOnce(await has(w, a), a.owed[0], 'R1 two presses at once');
    if (r.map((x) => x.paid).sort().join() !== '0,1') out.push('R1 the two presses answered ' + js(r));
    return out;
  },
  R2: async (w) => {
    const a = await account(w);
    await w.gate.exec('begin');
    await w.gate.query(`select pg_advisory_xact_lock(${KEY})`, [a.u]);
    const p = press(w.P1, a.u, 0), waited = await parked(w, w.P1, p);
    await open(w);
    const r = await p;
    return (waited && r.paid === 1 ? [] : ['R2 a press beside a Storage move ' + (waited ? 'waited, then ' : 'did not wait and ') + 'answered ' + js(r)]).concat(paidOnce(await has(w, a), a.owed[0], 'R2 after the Storage move'));
  },
  R3: async (w) => {
    const out = [];
    for (const held of ['key', 'row']) {
      const a = await account(w), item = Object.keys(a.owed[0].items)[0];
      if (held === 'row') { await w.db.query('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, 5)', [a.u, item]); a.owed[0].items[item] += 5; }
      await w.gate.exec('begin');
      if (held === 'key') await w.gate.query(`select pg_advisory_xact_lock(${KEY})`, [a.u]);
      else await w.gate.query('select 1 from public.account_bank where user_id = $1 for update', [a.u]);
      const p = endPays(w.P1, a.u), waited = await parked(w, w.P1, p);
      const mid = await has(w, a);
      await open(w);
      const r = await p;
      if (waited || r.paid !== 0 || r.wait !== 'storage_busy' || mid.claims || mid.gold) out.push(`R3 the hunt's end beside a held Storage ${held} ${waited ? 'waited' : 'did not wait'}, answered ${js(r)}, moved ${js(mid)}`);
      const again = await press(w.P2, a.u, 0);
      out.push(...paidOnce(await has(w, a), a.owed[0], `R3 (${held}) the next press, which answered ${js(again)}`));
    }
    return out;
  },
  R5: async (w) => {
    const a = await account(w, 2);
    await w.gate.exec('begin');
    await w.gate.query('select public.hr_purse_lock($1)', [a.u]);
    const p = press(w.P1, a.u, 1), waited = await parked(w, w.P1, p);
    await w.gate.exec("set local lock_timeout = '3s'");
    const end = await one(w.gate, 'select public.hr_tally_claim($1, 0, null) r', [a.u]).catch((e) => ({ threw: e.message }));
    await w.gate.exec(end.threw ? 'rollback' : 'commit');
    const r = await p, out = waited && end.paid && !end.paid.length && end.wait === 'storage_busy' && r.paid === 1 ? [] : [`R5 the hunt's end answered ${js(end)} and the other hero's press ${js(r)}`];
    out.push(...paidOnce(await has(w, a), a.owed[1], 'R5'));
    const next = await press(w.P1, a.u, 0);
    return next.paid === 1 ? out : out.concat('R5 the first hero\'s next press answered ' + js(next));
  },
  R4: async (w) => {
    const a = await account(w, 2), kinds = a.owed.flatMap((o) => Object.keys(o.items));
    if (new Set(kinds).size !== 4) throw harness('the two heroes are owed the same kinds: ' + kinds);
    const cap = await one(w.db, 'select public.hr_storage_room_cap($1)', [a.u]);
    a.fill = await one(w.db, `with f as (insert into public.account_bank (user_id, item_id, qty) select $1, i.item_id, 1 from public.hr_items i where i.item_id <> all ($2) order by i.item_id limit $3 returning item_id) select jsonb_object_agg(item_id, 1) from f`, [a.u, kinds, cap - 2]);
    await w.gate.exec('begin');
    await w.gate.query('select public.hr_purse_lock($1)', [a.u]);
    const p1 = press(w.P1, a.u, 0); await parked(w, w.P1, p1);
    const p2 = press(w.P2, a.u, 1); await parked(w, w.P2, p2);
    await open(w);
    const r = await Promise.all([p1, p2]), used = await one(w.db, 'select public.hr_storage_room_used($1)', [a.u]);
    const out = r.map((x) => `${x.paid}${x.wait || ''}`).sort().join() === '0bag_full,1' ? [] : ['R4 the two heroes answered ' + js(r)];
    if (used > cap) out.push(`R4 Storage holds ${used} kinds of ${cap}`);
    return out.concat(paidOnce(await has(w, a), a.owed[r[0].paid ? 0 : 1], 'R4'));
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
          if (miss) { bad++; console.error('✗ ' + miss); } else console.log(`✓ ${race} goes red on ${id}: ${m.why}\n    ${red[0].slice(0, 200)}`);
        }
      }
    } finally { await w.close(); }
  }
  console.log(bad ? `tally-storage-race: ${bad} red` : `tally-storage-race: ${MUTATE ? 'every planted fault was caught' : 'all races green'}`);
  process.exit(bad ? 1 : 0);
}
main().catch((e) => { console.error((e && e.harness ? 'HARNESS: ' : '') + (e && e.stack || e)); process.exit(2); });
