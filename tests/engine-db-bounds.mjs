#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/engine-db-bounds.mjs — THE ENGINE'S DATABASE LOGIN IS BOUNDED, A TIMEOUT IS A CLEAN RETRY, AND AN UNEXPECTED ERROR
// LEAVES ONE SCRUBBED LOG LINE (lane/hunt-recovery, 2026-12-17; engine audit 2026-12-17 findings 5 and 8;
// supabase/migrations/1320-engine-login-timeouts.sql, hr-accrue index.ts `db_busy`, hr-accrue edge-log.js unexpectedLine).
//
//   node tests/engine-db-bounds.mjs            the guard
//   node tests/engine-db-bounds.mjs --mutate   every planted defect must go RED
//
// mutant-anchors: supabase/migrations/1320-engine-login-timeouts.sql supabase/functions/hr-accrue/edge-log.js supabase/functions/hr-accrue/index.ts
//
// ci-step: db-replay-14 | Engine DB bounds - the login role's timeouts are a clean retry; an unexpected error logs one scrubbed line
// ci-run: node tests/engine-db-bounds.mjs
// ci-run: node tools/mutant-gate.mjs node tests/engine-db-bounds.mjs --mutate
//
// On the real replayed chain (PGlite, the edge as hr_engine), with the shipped edge copied to a temp dir so a mutant edits the copy:
//
//   BOUNDS  ★ the engine's LOGIN role (hr_engine_login, made here as production has it: the chain never creates it) carries
//             statement 15 s, lock 5 s and idle in transaction 15 s after 1320 runs, each above the worst settle (1.6 s) and below
//             the 30 s lease; `set local role hr_engine`, as every engine transaction opens, keeps the session's bound
//   RETRY   ★ each timeout's SQLSTATE (57014, 55P03, 25P03), thrown by a party's commit on the tick, is a clean retry: answered
//             `db_retry:<code>`, the other member skipped, never counted against the hunt (no hunt_instance_faults row); the
//             player door answers 503 `db_busy` with NO code, which the client reads as lost and asks again with the same key
//   LOG     ★ index.ts's two unexpected-error catches each write edge-log.js unexpectedLine: path, verb, name, code and a message
//             of at most 160 characters, with no connection string, password, token, id, email or address; nothing else logs `e`
//
// PGlite cannot log in as a second role, so a login's settings cannot be read from a new backend here: BOUNDS reads them where
// PostgreSQL keeps them (pg_db_role_setting) and probes SET ROLE on this session. Through the pooler they apply at each new
// server connection (1320's header); that half is the Coordinator's to see after the apply.
// ════════════════════════════════════════════════════════════════════════
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { HARNESS } from './hunt-sessions-settle.mjs';
import { isMain } from './_is-main.mjs';

const { ROOT, STRONG, loadEdge, pinDice, hunter, one, q, inTx, makeExec, groundsOf } = HARNESS;
const MUTATE = process.argv.includes('--mutate');
const FN = join('supabase', 'functions', 'hr-accrue');
const MIG = join('supabase', 'migrations', '1320-engine-login-timeouts.sql');
const WANT = ['idle_in_transaction_session_timeout=15s', 'lock_timeout=5s', 'statement_timeout=15s'];

const fakeClock = (per) => { let t = 0; return () => (t += per); };
async function tick(db, M, sids, exec) {
  await db.query('update public.hr_tick_config set enabled = true where id');
  const hunts = await q(db, `select user_id::text as user_id, slot, id::text as session_id from public.hunt_sessions
    where id = any ($1::uuid[]) and ended_at is null order by user_id`, [sids]);
  const r = await M.TK.runTick({ exec, grounds: groundsOf(M), body: { op: 'tick', roster: [], cadence_ms: 10000, flush_ms: 90000, hunts },
    engineBudgetMs: 1e9, engineClock: fakeClock(100) });
  return r.body.hunts || {};
}
const faultRows = (db, inst) => q(db, 'select n from public.hunt_instance_faults where instance_id = $1', [inst]);

const ARMS = {
  BOUNDS: async (db, M) => inTx(db, async () => {
    const problems = [];
    await db.exec(`do $r$ begin
        if not exists (select 1 from pg_roles where rolname = 'hr_engine_login') then create role hr_engine_login login noinherit connection limit 20; end if;
      end $r$; grant hr_engine to hr_engine_login;`);
    await db.query('savepoint bounds');
    try { await db.exec(readFileSync(join(M.root, MIG), 'utf8').replace(/\r\n/g, '\n')); } catch (e) {
      problems.push(`1320 with the login role present: ${String(e.message).split('\n')[0]}`);
      await db.query('rollback to savepoint bounds');
    }
    const have = (await q(db, `select x from pg_db_role_setting s join pg_roles r on r.oid = s.setrole, unnest(s.setconfig) x
      where r.rolname = 'hr_engine_login' and s.setdatabase = 0 order by x`)).map((r) => r.x);
    if (JSON.stringify(have) !== JSON.stringify(WANT)) problems.push(`hr_engine_login carries ${JSON.stringify(have)}; want ${JSON.stringify(WANT)}`);
    for (const kv of have) {
      const m = /=(\d+)(ms|s|min)$/.exec(kv);
      const ms = m ? Number(m[1]) * ({ ms: 1, s: 1000, min: 60000 })[m[2]] : NaN;
      if (!(ms > 1600 && ms < 30000)) problems.push(`${kv} is not above the worst settle (1.6 s) and below the 30 s lease`);
    }
    const capability = await q(db, `select x from pg_db_role_setting s join pg_roles r on r.oid = s.setrole, unnest(s.setconfig) x
      where r.rolname = 'hr_engine' and x ~ 'timeout='`);
    if (capability.length) problems.push(`hr_engine (the capability role, never logged in as) carries ${JSON.stringify(capability)}`);
    /* SET ROLE changes privileges, never the session's settings: the login role's bound holds under every engine transaction */
    await db.query('savepoint probe');
    await db.query(`select set_config('statement_timeout', '15s', true)`);
    await db.query('set local role hr_engine');
    const seen = await one(db, `select current_setting('statement_timeout') || '|' || current_user`);
    await db.query('rollback to savepoint probe');
    if (seen !== '15s|hr_engine') problems.push(`under set local role hr_engine the session reads ${seen}; want 15s|hr_engine`);
    return problems;
  }),

  RETRY: async (db, M) => inTx(db, async () => {
    const problems = [];
    const h = await hunter(db, M, { party: [{ ...STRONG }, { ...STRONG }] });
    const base = makeExec(db);
    for (const code of ['57014', '55P03', '25P03']) {
      await db.query('savepoint timeout');
      const busy = async (text, params) => {
        if (String(text).includes('hr_hunt_apply_instance(')) throw Object.assign(new Error('canceling statement due to timeout'), { code });
        return base(text, params);
      };
      const r = await tick(db, M, h.sids, busy);
      const why = r.reasons || {};
      if (why['db_retry:' + code] !== 1 || why.instance_faulted !== 1) problems.push(`a ${code} timeout answered ${JSON.stringify(why)}; want db_retry:${code} and the other member skipped`);
      if ((await faultRows(db, h.inst)).length) problems.push(`a ${code} timeout was counted against the hunt`);
      await db.query('rollback to savepoint timeout');
    }
    const idx = readFileSync(join(M.root, FN, 'index.ts'), 'utf8').replace(/\r\n/g, '\n');
    const busyAt = idx.lastIndexOf("if (dbRetryCode(e)) return json({ ok: false, error: 'db_busy' }, 503);");
    const errAt = idx.lastIndexOf("return json({ ok: false, error: 'server_error' }, 500);");
    if (!(busyAt > 0 && busyAt < errAt && errAt - busyAt < 200) || !/import \{[^}]*\bdbRetryCode\b[^}]*\} from '\.\/edge-faults\.js';/.test(idx)) {
      problems.push('index.ts no longer answers a transient database error 503 db_busy just before its 500 server_error');
    }
    const { lostAnswer } = await import(pathToFileURL(join(ROOT, 'src', 'session', 'server.js')).href);
    if (lostAnswer({ status: 503, body: { ok: false, error: 'db_busy' } }) !== true
        || lostAnswer({ status: 503, body: { ok: false, error: 'db_busy', code: '57014' } }) !== false) {
      problems.push('the client no longer reads a code-less 503 as lost (a retry) and a SQLSTATE 5xx as final');
    }
    return problems;
  }),

  LOG: async (db, M) => {
    const problems = [];
    const e = Object.assign(new Error('connect to postgres://hr_engine_login.x:s3cret@aws-0.pooler.supabase.com:6543/postgres failed password=hunter2 for '
      + '7b2c1f3e-1111-4222-8333-444455556666 a.player@example.com 10.1.2.3:5432 Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2ln '
      + 'key 0123456789abcdef0123456789abcdef01 '.repeat(4) + 'while the pool was busy '.repeat(10)), { code: '08006' });
    const line = M.LOG.unexpectedLine('player', 'hunt_settle', e);
    if (!line.startsWith(M.LOG.UNEXPECTED_TAG + ' ')) return [`the line is not tagged: ${line.slice(0, 80)}`];
    const o = JSON.parse(line.slice(M.LOG.UNEXPECTED_TAG.length + 1));
    if (o.path !== 'player' || o.verb !== 'hunt_settle' || o.name !== 'Error' || o.code !== '08006') problems.push(`the line's fields are ${JSON.stringify(o)}`);
    if (!(o.msg.length > 0 && o.msg.length <= 160)) problems.push(`the message is ${o.msg.length} chars; want 1-160`);
    for (const bad of ['s3cret', 'hunter2', 'postgres://', '7b2c1f3e', 'a.player@', '10.1.2.3', 'eyJhbGci', '0123456789abcdef0123']) {
      if (line.includes(bad)) problems.push(`the log line carries "${bad}"`);
    }
    if (Object.keys(o).sort().join() !== 'code,msg,name,path,verb') problems.push(`the line carries ${Object.keys(o).join()}`);
    const odd = JSON.parse(M.LOG.unexpectedLine('tick', 'Not A Verb!', 'plain string').slice(M.LOG.UNEXPECTED_TAG.length + 1));
    if (odd.path !== 'tick' || odd.verb !== null || odd.name !== 'string' || odd.code !== null) problems.push(`an odd error logs as ${JSON.stringify(odd)}`);
    const idx = readFileSync(join(M.root, FN, 'index.ts'), 'utf8');
    if ((idx.match(/console\.error\(unexpectedLine\(/g) || []).length !== 2) problems.push('index.ts no longer logs both of its unexpected-error catches through unexpectedLine');
    if (/console\.(log|error|warn)\((?!unexpectedLine\()[^)]*\be\b/.test(idx)) problems.push('index.ts logs a raw error beside the scrubbed line');
    return problems;
  },
};

/* the shipped edge, src/core and src/data copied with 1320, and the mutant's own text */
function copiedRoot(mutant) {
  const dir = mkdtempSync(join(tmpdir(), 'hr-edb-'));
  for (const d of ['src/core', 'src/data', FN]) cpSync(join(ROOT, d), join(dir, d), { recursive: true });
  cpSync(join(ROOT, 'src/build-info.js'), join(dir, 'src/build-info.js'));
  mkdirSync(join(dir, 'supabase', 'migrations'), { recursive: true });
  cpSync(join(ROOT, MIG), join(dir, MIG));
  if (mutant) {
    const p = join(dir, mutant.file);
    const src = readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
    if (src.split(mutant.from).length !== 2) throw new Error(`anchor not found exactly once in ${mutant.file}: ${mutant.from.slice(0, 80)}`);
    writeFileSync(p, src.replace(mutant.from, () => mutant.to));
  }
  return dir;
}

async function runArms(root, db, only) {
  const M = await loadEdge(root);
  M.LOG = await import(pathToFileURL(join(root, FN, 'edge-log.js')).href);
  M.root = root;
  const out = {};
  for (const [name, arm] of Object.entries(ARMS)) {
    if (only && !only.includes(name)) continue;
    try { out[name] = await arm(db, M); } catch (e) { out[name] = [`threw: ${String(e && e.stack || e).slice(0, 600)}`]; }
  }
  return out;
}

const MUTANTS = [
  { arm: 'BOUNDS', name: 'the login role gets no lock timeout (finding 5)', file: MIG,
    from: "    execute format('alter role hr_engine_login set lock_timeout = %L', c_lock);\n", to: '' },
  { arm: 'BOUNDS', name: 'the bound goes on the capability role, which SET ROLE never applies', file: MIG,
    from: "    execute format('alter role hr_engine_login set statement_timeout = %L', c_statement);\n",
    to: "    execute format('alter role hr_engine set statement_timeout = %L', c_statement);\n" },
  { arm: 'RETRY', name: 'a lock timeout is counted against the hunt, not retried', file: join(FN, 'edge-faults.js'), from: " || c === '55P03'", to: '' },
  { arm: 'RETRY', name: 'the player door answers a timeout 500 server_error (no db_busy)', file: join(FN, 'index.ts'),
    from: "    if (dbRetryCode(e)) return json({ ok: false, error: 'db_busy' }, 503);\n", to: '' },
  { arm: 'LOG', name: 'the log line keeps a password', file: join(FN, 'edge-faults.js'),
    from: "    .replace(/\\b(password|passwd|pwd|secret|token|apikey|api_key|authorization)\\b\\s*[=:]\\s*[^\\s,;'\"]+/gi, '$1=<redacted>')\n", to: '' },
  { arm: 'LOG', name: 'the log line keeps an address', file: join(FN, 'edge-faults.js'),
    from: "    .replace(/\\b\\d{1,3}(\\.\\d{1,3}){3}(:\\d+)?\\b/g, '<ip>')\n", to: '' },
  { arm: 'LOG', name: 'the log line carries the whole message', file: join(FN, 'edge-log.js'), from: '.slice(0, 160),', to: ',' },
  { arm: 'LOG', name: 'the tick path logs nothing (finding 8)', file: join(FN, 'index.ts'),
    from: "      console.error(unexpectedLine('tick', 'tick', e));\n", to: '' },
];

async function main() {
  const { bootReplay } = await import('./schema-replay.mjs');
  let db;
  try { ({ db } = await bootReplay()); } catch (e) {
    console.error(`✗ the chain would not replay: ${String(e.message).slice(0, 600)}`);
    process.exit(1);
  }
  await pinDice(db);
  if (MUTATE) {
    const dir0 = copiedRoot(null);
    let clean;
    try { clean = await runArms(dir0, db, null); } finally { rmSync(dir0, { recursive: true, force: true }); }
    const red0 = Object.entries(clean).filter(([, p]) => p.length);
    if (red0.length) { console.error(`✗ HARNESS: the unmutated run is red (${red0.map(([n, p]) => n + ': ' + p[0]).join('; ')})`); process.exit(2); }
    let bad = 0;
    for (const m of MUTANTS) {
      let dir = null;
      try {
        dir = copiedRoot(m);
        const res = await runArms(dir, db, [m.arm]);
        if (res[m.arm] && res[m.arm].length) console.log(`✓ ${m.arm} goes red on: ${m.name}`);
        else { console.error(`✗ ${m.arm} stayed GREEN on: ${m.name}`); bad++; }
      } catch (e) { console.error(`✗ mutant "${m.name}": ${e.message}`); bad++; } finally { if (dir) rmSync(dir, { recursive: true, force: true }); }
    }
    console.log(bad ? `engine-db-bounds --mutate: ${bad} of ${MUTANTS.length} mutant(s) survived` : `engine-db-bounds --mutate: all ${MUTANTS.length} mutants caught`);
    process.exit(bad ? 1 : 0);
  }
  const dir = copiedRoot(null);
  let res;
  try { res = await runArms(dir, db, null); } finally { rmSync(dir, { recursive: true, force: true }); }
  let bad = 0;
  for (const [name, problems] of Object.entries(res)) {
    if (problems.length) { bad++; for (const p of problems) console.error(`✗ ${name}: ${p}`); } else console.log(`✓ ${name}`);
  }
  console.log(bad ? `engine-db-bounds: ${bad} arm(s) red` : `engine-db-bounds: all ${Object.keys(res).length} arms green`);
  process.exit(bad ? 1 : 0);
}

if (isMain(import.meta.url)) await main();
