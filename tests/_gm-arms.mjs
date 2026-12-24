// ════════════════════════════════════════════════════════════════════════
// tests/_gm-arms.mjs — THE FRAME OF A GAME MASTER SERVER GUARD: the replayed chain, a call as PostgREST makes it, arms in a rolled-back transaction, and
// mutants of the shipped functions. Not a guard: tests/gm-record.mjs, tests/gm-return.mjs, tests/gm-switches.mjs and tests/gm-find.mjs are.
// ════════════════════════════════════════════════════════════════════════
import { gmClaims, gmPass } from './_gm-lock.mjs';

export const GM = '000000c9-0000-4000-8000-0000000e2071', P = '000000c9-0000-4000-8000-0000000e2072', Q = '000000c9-0000-4000-8000-0000000e2073';
export const js = (v) => JSON.stringify(v === undefined ? null : v), key = () => crypto.randomUUID();
export const one = async (db, sql, p) => { const r = (await db.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : undefined; };

/** One call of public.<fn> as the API makes it. o.uid: who (the Game Master, unlocked, with a code not yet spent); o.same: its code already spent. */
export async function call(db, fn, args = [], o = {}) {
  const uid = o.uid === undefined ? GM : o.uid;
  if (o.same) { await gmPass(db, uid); await db.query('update public.hr_gm_unlocks set spent_at = floor(extract(epoch from clock_timestamp())) where user_id = $1', [uid]); }
  await db.query('savepoint ga_call');
  try {
    const claims = !uid ? '' : js({ ...(o.claims || (uid === GM ? (o.same ? gmClaims(uid) : await gmPass(db, uid)) : { sub: uid, role: 'authenticated' })), ...(o.more || {}) });
    await db.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true), set_config('request.path', $3, true)`, [uid || '', claims, '/rpc/' + fn]);
    await db.query('set local role ' + (o.role || 'authenticated'));
    const v = await one(db, 'select public.' + fn + '(' + args.map((a, i) => '$' + (i + 1) + '::' + a[0]).join(', ') + ')', args.map((a) => a[1]));
    await db.query('reset role'); await db.query('release savepoint ga_call');
    return v;
  } catch (e) { await db.query('rollback to savepoint ga_call'); return { raised: String(e.message).split('\n')[0], code: e.code }; }
  finally { await db.query(`select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true), set_config('request.path', '', true)`); }
}

/** Everyone who is not the unlocked Game Master, and what each hears. `asks`: [name, (o) => call]. `reads`: what must not have moved. */
export async function strangers(db, asks, reads) {
  const bad = [], was = js(await reads());
  await db.query('delete from public.hr_gm_unlocks');
  for (const [name, o, want] of [['an ordinary player', { uid: P }, 'refused'], ['a player who says they are staff', { uid: P, more: { app_metadata: { role: 'admin' }, is_admin: true, aal: 'aal2' } }, 'refused'],
    ['a Game Master still locked', { claims: gmClaims(GM) }, 'gm_locked'], ['a Game Master with a password alone', { claims: gmClaims(GM, { aal: 'aal1' }) }, 'gm_locked'], ['no account', { uid: null }, 'refused'], ['anon', { uid: null, role: 'anon' }, null]]) {
    for (const [verb, go] of asks) {
      const r = await go(o);
      if (want ? !(r && r.ok === false && r.error === want && Object.keys(r).length === 2) : !(r && r.code === '42501')) bad.push(name + ' was answered ' + js(r) + ' by ' + verb);
    }
  }
  if (js(await reads()) !== was) bad.push('a refused ask moved something');
  return bad;
}
/** The functions and tables named by `fns` / `tables` (regular expressions) that a request role reaches beyond `open`. */
export async function reach(db, fns, tables, open) {
  const bad = [];
  for (const role of ['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick']) {
    if (!(await one(db, 'select exists (select 1 from pg_roles where rolname = $1)', [role]))) continue;
    const f = (await db.query("select p.proname as f from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'hr_ops') and p.proname ~ $2 and has_function_privilege($1, p.oid, 'execute')", [role, fns])).rows
      .map((r) => r.f).filter((x) => !(role === 'authenticated' && open.includes(x)));
    const t = (await db.query(`select c.relname from pg_class c where c.relname ~ $2 and c.relkind in ('r', 'S') and case c.relkind when 'S' then has_sequence_privilege($1, c.oid, 'usage,select,update')
      else has_table_privilege($1, c.oid, 'select,insert,update,delete,truncate') end`, [role, tables])).rows.map((r) => r.relname);
    if (f.length || t.length) bad.push(role + ' reaches ' + js(f.concat(t)));
  }
  return bad;
}

/** Runs the arms, or with --mutate each [arm, name, function, find, put] of `mutants`: every planted defect must turn its arm red. */
export async function play(name, arms, mutants, setup) {
  const { bootReplay } = await import('./schema-replay.mjs');
  let db;
  try { ({ db } = await bootReplay()); } catch (e) { console.error('✗ the chain would not replay: ' + String(e.message).slice(0, 900)); process.exit(2); }
  const pick = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
  const run = async (arm) => {
    await db.query('begin');
    try {
      await db.query('insert into auth.users (id) values ($1), ($2), ($3) on conflict (id) do nothing', [GM, P, Q]);
      await db.query("insert into public.hr_access_allowlist (user_id, note) select u, 'gm guard' from unnest($1::uuid[]) u on conflict (user_id) do nothing", [[GM, P, Q]]);
      await db.query("insert into public.hr_gm_accounts (user_id, note) values ($1, 'gm guard') on conflict do nothing", [GM]);
      await setup(db);
      return await arms[arm](db);
    } catch (e) { return ['threw: ' + String(e && e.message).slice(0, 400)]; } finally { await db.query('rollback'); }
  };
  let red = 0;
  if (process.argv.includes('--mutate')) {
    for (const [arm, what, fn, find, put] of mutants.filter((m) => !pick.length || pick.includes(m[0]))) {
      const def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [fn])).replace(/\r/g, '');
      if (!def.includes(find)) { console.error('✗ mutant "' + what + '": anchor not found in ' + fn); red++; continue; }
      await db.exec(def.split(find).join(put));
      let p;
      try { p = (await run(arm))[0]; } finally { await db.exec(def); }
      if (!p || /^threw|HARNESS|CONTROL/.test(p)) { console.error('✗ ' + arm + (p ? ' broke on: ' + what + ' (' + p + ')' : ' stayed GREEN on: ' + what)); red++; } else console.log('✓ ' + arm + ' bites: ' + what);
    }
    console.log(red ? name + ' --mutate: ' + red + ' mutant(s) survived' : name + ' --mutate: every mutant killed');
    process.exit(red ? 1 : 0);
  }
  for (const arm of Object.keys(arms).filter((a) => !pick.length || pick.includes(a))) {
    const bad = await run(arm);
    if (bad.length) { red++; for (const p of bad) console.error('✗ ' + arm + ': ' + p); } else console.log('✓ ' + arm);
  }
  console.log(red ? name + ': ' + red + ' arm(s) red' : name + ': all arms green');
  process.exit(red ? 1 : 0);
}
