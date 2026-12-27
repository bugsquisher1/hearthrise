#!/usr/bin/env node
// tests/request-budget.mjs — ONE BUDGET FOR AN ACCOUNT'S REQUESTS (3111-request-budget.sql)
//
//   node tests/request-budget.mjs            the guard
//   node tests/request-budget.mjs --mutate   the proof: each planted defect turns its case red
//
// Every call here goes the way PostgREST makes it: the request's settings, the request's role, the pre-request hook, then the function, one transaction.
//   RB-DIAL    the shipped dial is 240 a minute (read from the raw chain end: the harness turns it up for every other guard), and stands when its row is lost.
//   RB-COUNT   an account's requests are let through up to the dial and the next is 429 hr_too_fast, whichever functions they name; a refused one runs
//              nothing. Another account is untouched.
//   RB-ONCE    a request whose function reads hr_rpc_gate spends one, not two.
//   RB-MINUTE  a minute later the account is let through again.
//   RB-SPREAD  the budget is the sum of the account's rows.
//   RB-POST    GET and HEAD are 405 hr_post_only for a player and a visitor, on a table and on a function; the service role's are not.
//   RB-VISITOR a visitor's POST and the service role's spend no account's budget.
//
// mutant-anchors: supabase/migrations/3111-request-budget.sql
// ci-step: db-replay-6 | Request budget - one count an account, refused past the dial, POST alone (3111)
// ci-run: node tests/request-budget.mjs
// ci-run: node tools/mutant-gate.mjs node tests/request-budget.mjs --mutate
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';

const DIAL = 60;   // the lowest the column takes: the cases play it, RB-DIAL reads the shipped one
const U = ['000000c2-0000-4000-8000-000000003111', '000000c2-0000-4000-8000-000000003112', '000000c2-0000-4000-8000-000000003113'];
const one = async (db, sql, params) => { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; };

/** One request as PostgREST makes it: { status, code } — 200 when the function ran. */
async function request(db, { uid = null, role = uid ? 'authenticated' : 'anon', method = 'POST', path = '/rpc/hr_load', sql = 'select public.hr_load(0)' } = {}) {
  await db.query('begin');
  try {
    await db.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true), set_config('request.method', $3, true),
      set_config('request.path', $4, true)`, [uid || '', JSON.stringify(uid ? { sub: uid, role } : { role }), method, path]);
    await db.exec(`set local role ${role}`);
    await db.query('select public.hr_access_check()');
    if (sql) await db.query(sql);
    await db.query('commit');
    return { status: 200, code: null };
  } catch (e) {
    await db.query('rollback');
    if (e.code !== 'PGRST') throw e;
    return { status: JSON.parse(e.detail).status, code: JSON.parse(e.message).code };
  }
}
const spent = async (db, uid) => Number(await one(db, "select coalesce(sum(n), 0) from public.hr_rate_counters where user_id = $1 and bucket like 'calls:%'", [uid]));
const said = (r) => `${r.status} ${r.code}`;

async function cases(db) {
  const problems = [];
  const ok = (cond, text) => { if (!cond) problems.push(text); };
  await db.exec('begin');
  await db.query('update public.hr_call_config set calls_per_minute = $1', [DIAL]);
  for (const u of U) await db.query("insert into auth.users (id, email) values ($1, $2) on conflict (id) do nothing", [u, `${u}@example.test`]);
  await db.query('delete from public.hr_rate_counters where user_id = any ($1::uuid[])', [U]);
  await db.exec('commit');

  /* RB-COUNT: three functions in turn, and one request that only passes the hook */
  const verbs = ['select public.hr_load(0)', 'select public.hr_tally_view(0)', 'select public.hr_offer_view(0)', null];
  let through = 0, last = null;
  for (let i = 0; i < DIAL; i++) { last = await request(db, { uid: U[0], sql: verbs[i % verbs.length] }); if (last.status === 200) through++; }
  ok(through === DIAL, `RB-COUNT: ${through} of the first ${DIAL} requests were let through (the last read ${said(last)})`);
  for (const sql of verbs) { const r = await request(db, { uid: U[0], sql }); ok(r.status === 429 && r.code === 'hr_too_fast', `RB-COUNT: a request past the dial read ${said(r)}`); }
  ok(await spent(db, U[0]) === DIAL, `RB-COUNT: the count stands at ${await spent(db, U[0])}`);
  ok((await request(db, { uid: U[1] })).status === 200, 'RB-COUNT: another account was refused');

  /* RB-DIAL: no row, the shipped size */
  await db.query("update public.hr_rate_counters set n = 239 where user_id = $1 and bucket like 'calls:%'", [U[0]]);
  await db.exec('delete from public.hr_call_config');
  const lost = [await request(db, { uid: U[0], sql: null }), await request(db, { uid: U[0], sql: null })].map(said).join(', ');
  ok(lost === '200 null, 429 hr_too_fast', `RB-DIAL: with no dial, calls 240 and 241 read ${lost}`);
  await db.query('insert into public.hr_call_config (id, calls_per_minute) values (true, $1)', [DIAL]);

  /* RB-ONCE */
  await db.query('delete from public.hr_rate_counters where user_id = $1', [U[1]]);
  await request(db, { uid: U[1], sql: 'select public.hr_tally_view(0)' });
  ok(await spent(db, U[1]) === 1, `RB-ONCE: one request spent ${await spent(db, U[1])}`);

  /* RB-MINUTE */
  await db.query("update public.hr_rate_counters set window_start = window_start - interval '61 seconds' where user_id = $1", [U[0]]);
  const later = await request(db, { uid: U[0] });
  ok(later.status === 200, `RB-MINUTE: a minute later the account read ${said(later)}`);

  /* RB-SPREAD: requests in flight together stand on rows of their own */
  await db.query("delete from public.hr_rate_counters where user_id = $1", [U[2]]);
  await db.query("insert into public.hr_rate_counters (user_id, bucket, window_start, n) select $1, 'calls:' || k, now(), $2 from generate_series(0, 5) k", [U[2], DIAL / 6]);
  const spread = await request(db, { uid: U[2] });
  ok(spread.status === 429, `RB-SPREAD: a budget spent over six rows read ${said(spread)}`);

  /* RB-POST */
  for (const method of ['GET', 'HEAD', 'PATCH', 'DELETE']) for (const uid of [U[1], null]) for (const [path, sql] of [['/player_ledger', null], ['/rpc/hr_chat_history_floor', null]]) {
    const r = await request(db, { uid, method, path, sql });
    ok(r.status === 405 && r.code === 'hr_post_only', `RB-POST: ${method} ${path} by a ${uid ? 'player' : 'visitor'} read ${said(r)}`);
  }
  ok((await request(db, { role: 'service_role', method: 'GET', path: '/player_ledger', sql: null })).status === 200, 'RB-POST: the service role was refused a read');

  /* RB-VISITOR */
  const rows = async () => Number(await one(db, "select count(*) from public.hr_rate_counters where bucket like 'calls:%'"));
  const before = await rows();
  for (let i = 0; i < DIAL + 5; i++) { const r = await request(db, { role: i % 2 ? 'anon' : 'service_role', sql: null }); if (r.status !== 200) { ok(false, `RB-VISITOR: read ${said(r)}`); break; } }
  ok(await rows() === before, 'RB-VISITOR: a visitor or the service role was counted');
  return problems;
}

/* one defect each; `want` is the case it must turn red */
const MUTANTS = [
  { name: 'no_refusal', fn: 'hr_access_check()', find: 'if not public.hr_call_spend() then', replace: 'if not public.hr_call_spend() and false then', want: 'RB-COUNT' },
  { name: 'count_never_read', fn: 'hr_call_spend()', find: '>= v_limit then', replace: '>= v_limit * 1000 then', want: 'RB-SPREAD' },
  { name: 'one_count_for_all', fn: 'hr_call_spend()', find: 'where rc.user_id = v_uid and rc.bucket = any (c_rows) and rc.window_start', replace: 'where rc.bucket = any (c_rows) and rc.window_start', want: 'RB-COUNT' },
  { name: 'gate_counts_again', fn: 'hr_access_check()', find: "if current_user in ('anon', 'authenticated') then", replace: 'if true then', want: 'RB-ONCE' },
  { name: 'never_turns_over', fn: 'hr_call_spend()', find: 'and rc.window_start + c_window > now()', replace: '', want: 'RB-MINUTE' },
  { name: 'any_method', fn: 'hr_access_check()', find: "'POST') <> 'POST' then", replace: "'POST') = 'NONE' then", want: 'RB-POST' },
];

async function main() {
  const mutate = process.argv.includes('--mutate') || process.argv.includes('--selftest');
  if (!mutate) {
    const raw = (await bootReplay({ raw: true })).db;
    const dial = Number(await one(raw, 'select calls_per_minute from public.hr_call_config where id'));
    const problems = await cases(raw);
    if (dial !== 240) problems.unshift(`RB-DIAL: the shipped dial is ${dial}`);
    for (const p of problems) console.error('  ✗ ' + p);
    console.log(problems.length ? `request-budget: RED (${problems.length})` : 'request-budget: green — 240 a minute an account, counted once a request, 429 past it, POST alone at the door');
    return problems.length ? 1 : 0;
  }
  const { db } = await bootReplay();
  let missed = 0;
  const clean = await cases(db);
  if (clean.length) { for (const p of clean) console.error('  ✗ control: ' + p); return 1; }
  for (const { name, fn, find, replace, want } of MUTANTS) {
    const def = await one(db, 'select pg_get_functiondef($1::regprocedure)', ['public.' + fn]);
    if (def.split(find).length !== 2) { console.error(`  ✗ ${name}: its line is not in ${fn} exactly once`); missed++; continue; }
    if (!process.env.HR_MUTANT_CONTROL) await db.exec(def.replace(find, () => replace));
    const reds = await cases(db);
    await db.exec(def);
    const caught = reds.some((p) => p.startsWith(want));
    if (!caught) missed++;
    console.log(`  ${caught ? '✓' : '✗'} ${name}: ${caught ? reds.find((p) => p.startsWith(want)) : 'nobody noticed'}`);
  }
  console.log(missed ? `request-budget --mutate: RED (${missed} missed)` : `request-budget --mutate: green (${MUTANTS.length} caught)`);
  return missed ? 1 : 0;
}

if (isMain(import.meta.url)) { let code = 2; try { code = await main(); } catch (e) { console.error('request-budget: HARNESS ' + (e.stack || e).toString().slice(-1500)); } await closeReplays(); process.exit(code); }
