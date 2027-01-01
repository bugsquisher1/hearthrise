#!/usr/bin/env node
// tests/request-size.mjs — A REQUEST HAS A SIZE (3791, 3792), AND SO DOES WHAT AN ACCOUNT KEEPS ABOUT ITSELF (3793)
//
//   node tests/request-size.mjs            the guard
//   node tests/request-size.mjs --mutate   the proof: each planted defect turns its case red
//
//   RS-VISITOR  a visitor's request passes at 16,384 bytes and is 413 one byte past it, on any path
//   RS-PLAYER   a player's passes at 131,072 and is 413 past it; the page's own save alone passes at 300,000 and is 413 past it
//   RS-LENGTH   no length, an odd one, or a body sent in pieces is 411
//   RS-OWN      the service role is never measured
//   RS-OPEN     no function a visitor may call takes json or a list: those are unpacked before the function's first line
//   RS-ACCOUNT  the account's own data passes small and is refused past 8,192 bytes, at once or added up
//
// mutant-anchors: supabase/migrations/3791-request-size.sql supabase/migrations/3792-request-length.sql supabase/migrations/3793-account-data-size.sql
// ci-step: db-replay-6 | Request size - a body past its size or without a length is refused before it is unpacked (3791 to 3793)
// ci-run: node tests/request-size.mjs
// ci-run: node tools/mutant-gate.mjs node tests/request-size.mjs --mutate
import { readFileSync } from 'node:fs';
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';

const U = '000000c2-0000-4000-8000-000000003791';
const SAVE = '/rpc/hr_put_client_states';

async function ask(db, { role = 'anon', path = '/rpc/hr_bot_ask', head }) {
  await db.query('begin');
  try {
    await db.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.method', 'POST', true), set_config('request.path', $2, true), set_config('request.headers', $3, true)`,
      [role === 'authenticated' ? U : '', path, JSON.stringify(head)]);
    await db.exec(`set local role ${role}`);
    await db.query('select public.hr_access_check()');
    return 200;
  } catch (e) {
    if (e.code !== 'PGRST') throw e;
    return JSON.parse(e.detail).status;
  } finally { await db.query('rollback'); }
}

async function cases(db) {
  const red = [];
  const is = async (id, o, want) => { const got = await ask(db, o); if (got !== want) red.push(`${id}: ${o.role || 'anon'} ${o.path || ''} ${JSON.stringify(o.head)} read ${got}, not ${want}`); };
  const n = (x) => ({ 'content-length': String(x) });
  await db.query('insert into auth.users (id, email) values ($1, $2) on conflict (id) do nothing', [U, 'size@example.test']);
  for (const path of ['/rpc/hr_bot_roles_take', '/rpc/beta_invite_check', SAVE]) { await is('RS-VISITOR', { path, head: n(16384) }, 200); await is('RS-VISITOR', { path, head: n(16385) }, 413); }
  for (const [path, most] of [['/rpc/hr_bank_move_many', 131072], [SAVE, 300000], ['/rpc/hr_put_client_states_x', 131072]]) {
    await is('RS-PLAYER', { role: 'authenticated', path, head: n(most) }, 200); await is('RS-PLAYER', { role: 'authenticated', path, head: n(most + 1) }, 413); }
  for (const role of ['anon', 'authenticated']) for (const head of [{}, n(-1), n('9e1'), n(''), n('99999999999'), { ...n(9), 'transfer-encoding': 'chunked' }]) await is('RS-LENGTH', { role, head }, 411);
  await is('RS-OWN', { role: 'service_role', head: n(9000000) }, 200);

  const open = (await db.query(`select p.oid::regprocedure::text as f from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')
    and exists (select 1 from unnest(p.proargtypes::oid[]) a join pg_type t on t.oid = a where t.typcategory = 'A' or t.typname in ('json', 'jsonb'))
    and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')`)).rows.map((r) => r.f);
  if (open.length) red.push('RS-OPEN: a visitor may call ' + open.join(', '));

  /* the replay's auth.users has no such column: it is added, and 3793 runs again */
  await db.query('begin');
  try {
    await db.exec('alter table auth.users add column if not exists raw_user_meta_data jsonb');
    if (!(await db.query("select 1 from pg_trigger where tgrelid = 'auth.users'::regclass and tgname = 'hr_account_data_size'")).rows.length) await db.exec(readFileSync(new URL('../supabase/migrations/3793-account-data-size.sql', import.meta.url), 'utf8').match(/do \$mig\$[\s\S]*?end \$mig\$;/)[0]);
    const add = async (key, bytes) => { await db.exec('savepoint a'); try { await db.query("update auth.users set raw_user_meta_data = coalesce(raw_user_meta_data, '{}') || jsonb_build_object($1::text, repeat('a', $2::int)) where id = $3", [key, bytes, U]); return 'kept'; } catch (e) { await db.exec('rollback to savepoint a'); return e.code; } };
    const got = [await add('language', 5), await add('one', 9000), await add('two', 5000), await add('three', 5000)].join(' ');
    if (got !== 'kept 54000 kept 54000') red.push('RS-ACCOUNT: the four writes read ' + got);
  } finally { await db.query('rollback'); }
  return red;
}

const MUTANTS = [
  { name: 'visitor_as_player', find: 'when v_uid is null then 16384', repl: 'when v_uid is null then 131072', want: 'RS-VISITOR' },
  { name: 'no_refusal', find: 'elsif v_len::int > v_most then', repl: 'elsif v_len::int > v_most and false then', want: 'RS-PLAYER' },
  { name: 'any_save_name', find: "'/rpc/hr_put_client_states$'", repl: "'/rpc/hr_put_client_states'", want: 'RS-PLAYER' },
  { name: 'pieces_pass', find: "or v_head->>'transfer-encoding' is not null", repl: '', want: 'RS-LENGTH' },
  { name: 'no_length_passes', find: "if v_len is null or v_len !~", repl: 'if v_len !~', want: 'RS-LENGTH' },
  { name: 'service_measured', find: "if current_user in ('anon', 'authenticated') then", repl: 'if true then', want: 'RS-OWN' },
  { name: 'open_list', sql: "create function public.zz_open(p jsonb) returns void language sql as 'select'; grant execute on function public.zz_open(jsonb) to anon", undo: 'drop function public.zz_open(jsonb)', want: 'RS-OPEN' },
  { name: 'account_unlimited', fn: 'public.hr_account_data_size()', find: '> 8192', repl: '> 819200', want: 'RS-ACCOUNT' },
];

async function main() {
  const { db } = await bootReplay();
  const red = await cases(db);
  for (const r of red) console.log('  ✗ ' + r);
  if (red.length) return 1;
  console.log('  ✓ request size: every case');
  if (!process.argv.includes('--mutate')) return 0;
  let bad = 0;
  for (const m of MUTANTS) {
    const fn = m.fn || 'public.hr_access_check()';
    const was = (await db.query('select pg_get_functiondef($1::regprocedure) d', [fn])).rows[0].d;
    if (m.find && was.split(m.find).length !== 2) { console.log(`  ✗ ${m.name}: its line is not there once`); bad++; continue; }
    await db.exec(m.sql || was.replace(m.find, () => m.repl));
    const got = await cases(db);
    await db.exec(m.undo || was);
    const ok = got.some((r) => r.startsWith(m.want));
    console.log(`  ${ok ? '✓' : '✗'} ${m.name}: ${ok ? m.want + ' went red' : 'NOT CAUGHT'}`); if (!ok) bad++;
  }
  return bad ? 1 : 0;
}
if (isMain(import.meta.url)) main().then(async (c) => { await closeReplays(); process.exit(c); }, async (e) => { console.error(e); await closeReplays(); process.exit(1); });
