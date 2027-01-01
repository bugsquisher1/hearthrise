#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hunt-host.mjs — THE ALWAYS-ON HUNT PROGRAM, STARTED FOR REAL, KILLED, AND TAKEN OVER FROM (services/hunt-host, 4100-hunt-host-lease.sql).
//
//   node tests/hunt-host.mjs --link  the link alone, a second
//   node tests/hunt-host.mjs        PostgreSQL 17 (tools/pg-replay.mjs); the program's own processes, on this machine only
//
//   DEAL    who gets which hunt: one process at a time, the least busy first, a failed one rested, a lost one free at once
//   OFF     switched off, the program holds nothing and saves nothing; the scheduler is asked as before
//   HOLD    switched on: every due hunt is saved, the scheduler's next fire owes none, a second program stands by
//   WORKER  one of its processes killed: another takes its place and the hunts go on
//   KILL    the whole program killed outright: nothing is owed until the lease runs out, then the scheduler has every hunt again
//   STOP    told to stop: the lease goes at once and the program standing by takes over
//   LATE    it asks but one hunt has fallen late_s behind: the scheduler is owed that one whatever the lease says
//   STUCK   one party that can never be saved: the scheduler's fires take that party alone, every other hunt stays fresh
//   HELD    the scheduler has every hunt out and lands none: the program plays them all the same once they are late
//   HEALTH  /health answers no while the database can't be asked, and yes again after
//   PAGE    a page's own ask, under its player's signed token, is answered; with no token, or with the scheduler's header, it is refused
//   SAME    every row a player could own equals the live scheduler's own saves, landed at the same instants on a copy of the same database
//   LINK    off its own machine the link is locked and the other side proven, or not a word is sent: a stranger's certificate, another's name or no lock at all gets no login
//   ENDS    a Leave pressed under it closes at its own instant, one hero's of a party alone; a hero out of stamina ends by itself
// ════════════════════════════════════════════════════════════════════════
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { TLSSocket } from 'node:tls';
import { createConnection, createServer } from 'node:net';
import { createServer as httpServer } from 'node:http';
import { randomUUID, webcrypto } from 'node:crypto';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import postgres from 'postgres';
import { linkFault } from '../services/hunt-host/link.mjs';
import { createRoster, FAULT_MS } from '../services/hunt-host/roster.mjs';
import { bootPg } from '../tools/pg-replay.mjs';
import { HARNESS } from './hunt-sessions-settle.mjs';
import { FIXTURES } from './per-player-cost.mjs';

const { ROOT, loadEdge, pinDice, groundsOf, one, q, makeExec } = HARNESS;
const PG_PORT = Number(process.env.HR_PG_PORT || 55417);
const PARTIES = ['lone_L10_meadowbrook_thicket', 'party4_L20_millrace_sewer', 'krell4_L80_deadly_closed', 'supply4_L50_hasks_ford_deadly'];
const BEHIND_S = 400;
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
let bad = 0;
const check = (name, ok, more = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : '  ' + more}`); if (!ok) bad += 1; };
async function until(what, ms, test) { const end = Date.now() + ms; let v; while (Date.now() < end) { v = await test(); if (v) return v; await wait(100); } throw new Error('waited ' + ms + ' ms for: ' + what); }

/* the engine refuses any port but the pooler's (index.ts POOLER_OK) */
const piped = new Set(); let cut = false;
const pipe = createServer((c) => { if (cut) { c.destroy(); return; } piped.add(c); c.on('close', () => piped.delete(c)); const u = createConnection(PG_PORT, '127.0.0.1'); c.pipe(u); u.pipe(c); c.on('error', () => u.destroy()); u.on('error', () => c.destroy()); });
/* the login server's part: one key pair, its public half served where jwt.js looks for it */
const AUTH = 'http://127.0.0.1:8790';
const b64u = (x) => Buffer.from(x).toString('base64url');
const EC = { name: 'ECDSA', namedCurve: 'P-256' };
const pair = await webcrypto.subtle.generateKey(EC, true, ['sign', 'verify']);
const jwk = { ...await webcrypto.subtle.exportKey('jwk', pair.publicKey), kid: 'bench', alg: 'ES256', use: 'sig' };
const auth = httpServer((_, res) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ keys: [jwk] })); });
async function tokenOf(uid) {
  const now = Math.floor(Date.now() / 1000);
  const body = b64u(JSON.stringify({ alg: 'ES256', typ: 'JWT', kid: 'bench' })) + '.' + b64u(JSON.stringify({ iss: AUTH + '/auth/v1', sub: uid, aud: 'authenticated', role: 'authenticated', iat: now, exp: now + 3600, session_id: randomUUID() }));
  return body + '.' + b64u(await webcrypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, pair.privateKey, Buffer.from(body)));
}
/* a database's front door that locks: it answers the lock's ask and notes whether a login was ever sent to it, locked or not */
async function lockedLink() {
  const dir = mkdtempSync(join(tmpdir(), 'hunt-link-')), f = (n) => join(dir, n), ssl = (...a) => execFileSync('openssl', a, { stdio: 'ignore' });
  try {
    for (const ca of ['ours', 'stranger']) {
      ssl('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', `/CN=${ca}`, '-keyout', f(`${ca}.key`), '-out', f(`${ca}.crt`));
      ssl('req', '-newkey', 'rsa:2048', '-nodes', '-subj', '/CN=db', '-keyout', f(`${ca}-db.key`), '-out', f(`${ca}-db.csr`)); writeFileSync(f('ext'), 'subjectAltName=DNS:db.localhost.test');
      ssl('x509', '-req', '-in', f(`${ca}-db.csr`), '-CA', f(`${ca}.crt`), '-CAkey', f(`${ca}.key`), '-CAcreateserial', '-days', '2', '-extfile', f('ext'), '-out', f(`${ca}-db.crt`));
    }
    const ask = async (signed, host, locks = true) => {
      let login = false; const door = createServer((c) => { c.on('error', () => {}); c.once('data', (d) => {
        if (d.length !== 8 || d.readInt32BE(4) !== 80877103) { login = true; return c.destroy(); }
        if (!locks) { c.write('N'); c.on('data', (x) => { if (x.includes('hr_engine_login')) login = true; }); return; }
        c.write('S'); const t = new TLSSocket(c, { isServer: true, key: readFileSync(f(`${signed}-db.key`)), cert: readFileSync(f(`${signed}-db.crt`)) }); t.on('error', () => {}); t.on('data', (x) => { if (x.includes('hr_engine_login')) login = true; t.destroy(); }); }); });
      await new Promise((ok) => door.listen(0, '127.0.0.1', ok));
      /* both pools' own settings, and a name that leads here; the port rule is the engine's and not asked here */
      const code = `import dns from 'node:dns'; const was = dns.lookup; dns.lookup = (h, o, cb) => was('127.0.0.1', o, cb); const { engineSql } = await import(${JSON.stringify(new URL('../services/hunt-host/engine.mjs', import.meta.url).href)}); const { default: pg } = await import(${JSON.stringify(import.meta.resolve('postgres'))});
        const sql = engineSql(pg, 'postgres://hr_engine_login:made-up@${host}:${door.address().port}/postgres?sslmode=verify-full', 1); await sql\`select 1\`.catch(() => {}); process.exit(0);`;
      const kid = spawn(process.execPath, ['--input-type=module', '-e', code], { env: { PATH: process.env.PATH, NODE_EXTRA_CA_CERTS: f('ours.crt') }, stdio: 'ignore' }); const t = setTimeout(() => kid.kill('SIGKILL'), 15000);
      await new Promise((ok) => kid.on('exit', ok)); clearTimeout(t); door.close(); return login;
    };
    const got = { right: await ask('ours', 'db.localhost.test'), stranger: await ask('stranger', 'db.localhost.test'), name: await ask('ours', 'other.localhost.test'), open: await ask('ours', 'db.localhost.test', false) };
    check('LINK    a login is sent to the proven database alone', got.right && !got.stranger && !got.name && !got.open, JSON.stringify(got));
    const far = 'postgres://x:y@db.example.com:6543/postgres', no = ['', far, `${far}?sslmode=require`, `${far}?sslmode=verify-full&sslmode=require`, 'postgres://x:y@8.8.8.8:6543/postgres'], yes = [`${far}?sslmode=verify-full`, 'postgres://x:y@db:6543/postgres', 'postgres://x:y@127.0.0.1:6543/postgres'];
    check('LINK    an address off this machine must ask for it', no.every(linkFault) && !yes.some(linkFault), no.concat(yes).map(linkFault).join(' | '));
    const kid = spawn(process.execPath, [join(ROOT, 'services', 'hunt-host', 'main.mjs')], { env: { PATH: process.env.PATH, HR_ENGINE_DB_URL: far, SUPABASE_URL: AUTH }, stdio: ['ignore', 'pipe', 'ignore'] }); let said = ''; kid.stdout.on('data', (d) => { said += d; });
    const code = await new Promise((ok) => kid.on('exit', ok)); check('LINK    the program does not start without it', code === 2 && /not_started/.test(said), `${code} ${said}`);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
const running = new Set();
function program(name, port) {
  const child = spawn(process.execPath, [join(ROOT, 'services', 'hunt-host', 'main.mjs'), '--port', String(port), '--procs', '2'], { stdio: ['ignore', 'pipe', 'inherit'],
    env: { PATH: process.env.PATH, HR_ENGINE_DB_URL: `postgres://postgres@127.0.0.1:6543/${name}`, SUPABASE_URL: AUTH } });
  running.add(child);
  const p = { child, lines: [], ended: false, said: (e, f = () => true) => p.lines.find((l) => l.event === e && f(l)) };
  let rest = '';
  child.stdout.on('data', (b) => { rest += b; const parts = rest.split('\n'); rest = parts.pop(); for (const l of parts) { try { p.lines.push(JSON.parse(l)); } catch { console.log('  program:', l); } } });
  child.on('exit', () => { p.ended = true; running.delete(child); });
  return p;
}
const childrenOf = (pid) => readFileSync(`/proc/${pid}/task/${pid}/children`, 'utf8').trim().split(' ').filter(Boolean).map(Number);

async function holdings(db) {
  const drop = (rows, keys) => rows.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !keys.includes(k))));
  return {
    state: drop(await q(db, 'select * from public.player_state order by user_id, slot'), ['updated_at', 'created_at', 'last_seen_at']),
    skills: await q(db, 'select user_id, slot, skill_id, xp from public.player_skills order by 1, 2, 3'),
    bag: await q(db, 'select user_id, slot, item_id, qty from public.player_inventory order by 1, 2, 3'),
    ledger: await q(db, `select user_id, slot, kind, intent, sum(gold)::text as gold, sum(qty)::text as qty, count(*)::int as n from public.player_ledger group by 1, 2, 3, 4 order by 1, 2, 3, 4`),
    gold: await q(db, 'select user_id, gold from public.account_wallet order by 1'),
    pieces: await q(db, 'select user_id, found_slot, base, slot, item_level, rarity, traits, signature, at_ms from public.trait_pieces order by user_id, at_ms, found_slot, base'),
    hunt_bag: await q(db, 'select session_id, item_id, qty_loaded, qty_left from public.hunt_bag order by 1, 2'),
    tally: drop(await q(db, 'select * from public.hunt_session_tally order by session_id'), ['ledger_hwm', 'updated_at']),
    world: await q(db, 'select id, world, world_swing, settled_to from public.hunt_instances order by id'),
  };
}

function deal() {
  let t = 0; const r = createRoster({ perWorker: 2, now: () => t }); const h = (i) => ({ instance: 'i' + i }); const due = (...n) => r.due({ held: true, due: n.map(h) });
  r.join('a'); r.join('b'); due(1, 2, 3, 4, 5);
  const went = []; for (let n; (n = r.next());) went.push(n.worker + n.hunt.instance);
  check('DEAL    four hunts go to two processes in turn and the fifth waits', went.join() === 'ai1,bi2,ai3,bi4' && r.waiting === 1, went.join());
  due(1, 2, 3, 4, 5); check('DEAL    a hunt already out is not sent again', r.waiting === 1);
  r.done('a', 'i1', { outcome: 'refused', reason: 'error:x' }); due(1, 5); const a = r.next();
  check('DEAL    one that failed rests while the next one goes', a.hunt.instance === 'i5' && r.waiting === 0);
  t = FAULT_MS; due(1); check('DEAL    and is tried again after it', r.waiting === 1);
  r.gone('b'); due(2, 4); check('DEAL    a lost process gives its hunts back', r.waiting === 2 && r.counts.lost === 2);
  t += 61000; check('DEAL    a hunt out too long names its process', r.stuck(60000).join() === 'a');
  r.join('c'); r.retire('c'); due(1, 2, 3); let to = ''; for (let n; (n = r.next());) to += n.worker;
  check('DEAL    a process told to rest gets none, and is done when it has none out', !to.includes('c') && r.idle().join() === 'c', to);
  r.due({ held: false }); check('DEAL    without the lease nothing goes out', r.next() === null && r.waiting === 0);
}

async function main() {
  deal();
  await new Promise((ok, no) => { pipe.once('error', no); pipe.listen(6543, '127.0.0.1', ok); });
  await new Promise((ok, no) => { auth.once('error', no); auth.listen(8790, '127.0.0.1', ok); });
  const { db, name } = await bootPg({ log: console.log });
  if (!(await one(db, `select to_regclass('public.hunt_host')::text`))) await db.exec('begin;' + readFileSync(join(ROOT, 'supabase', 'migrations', '4100-hunt-host-lease.sql'), 'utf8') + ';commit;');
  const M = await loadEdge(ROOT);
  await db.query('begin'); await pinDice(db);
  const sids = [];
  for (const f of PARTIES) sids.push(...(await FIXTURES[f].build(db, M)).sids);
  const t = `date_trunc('second', now() - interval '${BEHIND_S} seconds')`;
  await db.query(`update public.hunt_sessions set entered_at = ${t} - interval '1 minute', hunt_from = ${t}, settled_to = ${t}, next_swing_at = ${t} where id = any ($1::uuid[])`, [sids]);
  await db.query(`update public.hunt_instances i set settled_to = ${t}, next_swing_at = ${t} from public.hunt_sessions h where h.instance_id = i.id and h.id = any ($1::uuid[])`, [sids]);
  await db.query('delete from public.character_presence');
  await db.query(`update public.hr_tick_config set enabled = true, flush_seconds = 10, fold_windows = 1 where id`);
  await db.query('update public.hunt_host set lease_s = 6 where id');
  await db.exec(`create table public.hr_test_saves (n bigserial primary key, inst uuid, at timestamptz);
    create function public.hr_test_save() returns trigger language plpgsql security definer as $f$ begin if new.settled_to > old.settled_to then insert into public.hr_test_saves (inst, at) values (new.id, new.settled_to); end if; return new; end $f$;
    create trigger hr_test_save after update on public.hunt_instances for each row execute function public.hr_test_save();`);
  await db.query('commit');
  /* a copy of this very database, for SAME: made with nobody connected but the maker */
  const copy = name + '_b';
  const admin = postgres(`postgres://postgres@127.0.0.1:${PG_PORT}/postgres`, { max: 1, onnotice: () => {} });
  await db.exec('checkpoint');
  const dbUser = await one(db, 'select pg_backend_pid()');
  void dbUser;
  let db2 = null;
  try {
    await db.query('select 1');
    /* PostgreSQL copies a database only when no session is in it: this one steps out and back in */
    const { db: b } = await bootAgain(admin, name, copy);
    db2 = b.copy; const live = b.live;
    await play(live, name, sids);
    await same(live, db2, M);
    await pageAndEnds(live, name, sids);
    await live.close(); await db2.close();
  } finally {
    for (const c of running) c.kill('SIGKILL');
    await admin.unsafe(`drop database if exists ${copy} with (force)`); await admin.unsafe(`drop database if exists ${name} with (force)`); await admin.end({ timeout: 5 }); pipe.close(); auth.close();
  }
}
/* this file's own connections, PGlite's shape */
function link(name) {
  const sql = postgres(`postgres://postgres@127.0.0.1:${PG_PORT}/${name}`, { max: 1, prepare: false, onnotice: () => {} });
  return { query: async (t, p) => ({ rows: Array.from(await sql.unsafe(t, p || [])) }), exec: (t) => sql.unsafe(t), close: () => sql.end({ timeout: 5 }) };
}
async function bootAgain(admin, name, copy) {
  await admin.unsafe(`select pg_terminate_backend(pid) from pg_stat_activity where datname = '${name}'`);
  await until('the database to be free', 5000, async () => (await admin.unsafe(`select count(*)::int as n from pg_stat_activity where datname = '${name}'`))[0].n === 0);
  await admin.unsafe(`create database ${copy} template ${name}`);
  const live = link(name), two = link(copy);
  for (const d of [live, two]) await d.exec(`set time zone 'UTC'`);
  return { db: { live, copy: two } };
}
const FIRE = `select hunts from public.hr_tick_owed((select channels from public.hr_tick_config where id), (select flush_seconds from public.hr_tick_config where id))`;

async function play(db, name, sids) {
  const owed = () => one(db, FIRE);
  const saves = () => one(db, 'select count(*)::int from public.hr_test_saves');
  const lag = () => one(db, `select max(extract(epoch from now() - settled_to))::int from public.hunt_sessions where ended_at is null and id = any ('{${sids.join(',')}}'::uuid[])`);
  const lease = () => one(db, 'select extract(epoch from lease_until - clock_timestamp())::float8 from public.hunt_host');

  const a = program(name, 8791);
  await until('both processes', 30000, () => a.lines.filter((l) => l.event === 'ready').length === 2);
  await until('its answer while off', 10000, () => a.said('not_holding', (l) => l.why === 'off'));
  check('OFF     it holds nothing and saves nothing, and the scheduler is owed the hunts', await saves() === 0 && await owed() === true);

  await db.query('select public.hr_hunt_host_set(true)');
  await until('every hunt caught up', 60000, async () => await lag() < 20);
  const owedWhile = []; for (let i = 0; i < 20; i++) { owedWhile.push(await owed()); await wait(300); }
  check('HOLD    every hunt is saved and kept fresh, and 20 fires in a row owe the scheduler none', owedWhile.every((x) => x === false) && await lag() < 25, `owed ${owedWhile.filter(Boolean).length}, lag ${await lag()} s`);
  const b = program(name, 8792);
  await until('the second program', 30000, () => b.said('not_holding', (l) => l.why === 'standby'));
  check('HOLD    a second program stands by', !b.said('holding'));

  const n0 = await saves(); const [kid] = childrenOf(a.child.pid);
  process.kill(kid, 'SIGKILL');
  await until('a new process', 30000, () => a.lines.filter((l) => l.event === 'ready').length === 3);
  await until('saves after it', 30000, async () => await saves() > n0 + 4 && await lag() < 20);
  check('WORKER  a killed process is replaced and the hunts go on', !!a.said('worker_ended') && !b.said('holding'));

  b.child.kill('SIGKILL'); await until('the second program gone', 5000, () => b.ended);
  a.child.kill('SIGKILL'); await until('the program gone', 5000, () => a.ended);
  await wait(300); const left = await lease(); const atKill = await owed();
  await until('the lease to run out', 9000, async () => await lease() < 0);
  const back = await until('a hunt due', 15000, owed);
  check('KILL    the scheduler has the hunts again once the lease runs out, and not before', left > 0 && atKill === false && back === true, `lease ${left}, owed ${atKill} then ${back}`);

  const c = program(name, 8791); await until('the program again', 30000, () => c.said('holding'));
  const d = program(name, 8792); await until('its stand-by', 30000, () => d.said('not_holding'));
  await until('caught up', 60000, async () => await lag() < 20);
  c.child.kill('SIGTERM');
  await until('the stop', 12000, () => c.said('stopped') && c.ended); const t0 = Date.now();
  await until('the stand-by to hold', 5000, () => d.said('holding')); const took = Date.now() - t0;
  check('STOP    a stop lets the lease go and the other program holds within one ask', took < 3500, `${took} ms`);

  await db.query('begin');
  const late = await one(db, `update public.hunt_sessions set settled_to = now() - interval '301 seconds' where id = $1 returning id`, [sids[0]]);
  const owedLate = await owed(); await db.query('rollback');
  check('LATE    a hunt it lets fall 5 minutes behind is the scheduler\'s again', !!late && owedLate === true);
  /* one party's rows take no save; the scheduler fires beside the program, leasing what it is given and posting none of it */
  await db.exec(`alter table public.hunt_host drop constraint hunt_host_late_s_check; update public.hunt_host set late_s = 20;
    create function public.hr_test_stuck() returns trigger language plpgsql as $f$ begin raise exception 'this party takes no save'; end $f$;
    create trigger hr_test_stuck before update on public.hunt_instances for each row when (old.id = '${await one(db, 'select instance_id::text from public.hunt_sessions where id = $1', [sids[0]])}') execute function public.hr_test_stuck();`);
  const others = () => one(db, `select max(extract(epoch from now() - settled_to))::int from public.hunt_sessions where ended_at is null and id = any ('{${sids.join(',')}}'::uuid[]) and instance_id <> (select instance_id from public.hunt_sessions where id = '${sids[0]}')`);
  let fires = 0, worst = 0; const taken = new Set();
  for (const end = Date.now() + 75000; fires < 12 && Date.now() < end; await wait(2000)) {
    if (await owed()) { fires += 1; for (const r of await q(db, `select h.instance_id::text as i from public.hr_hunt_roster_sharded('cron:test', 12, 5000) r join public.hunt_sessions h on h.id = r.session_id`)) taken.add(r.i); }
    worst = Math.max(worst, await others());
  }
  check('STUCK   one party that takes no save costs no other hunt its turn', fires === 12 && taken.size === 1 && worst < 20, `${fires} fires took ${taken.size} parties, the others up to ${worst} s behind`);
  await db.exec('drop trigger hr_test_stuck on public.hunt_instances');
  await db.query(`insert into public.hunt_tick_lease as t (session_id, holder, lease_until, settled_to) select h.id, 'cron:test:h0', now() + interval '90 seconds', h.settled_to from public.hunt_sessions h where h.id = any ($1::uuid[])
    on conflict (session_id) do update set holder = excluded.holder, lease_until = excluded.lease_until, settled_to = excluded.settled_to`, [sids]);
  worst = 0; for (let i = 0; i < 20; i++) { worst = Math.max(worst, await others()); await wait(2000); }
  check('HELD    hunts the scheduler has out and never lands are played by the program', worst >= 20 && worst < 32, `up to ${worst} s behind`);
  await db.exec('update public.hunt_host set late_s = 300; alter table public.hunt_host add constraint hunt_host_late_s_check check (late_s between 120 and 3600); delete from public.hunt_tick_lease');
  const health = () => fetch('http://127.0.0.1:8792/health', { signal: AbortSignal.timeout(3000) }).then((r) => r.status, () => 0);
  const well = await health(); cut = true; for (const c of piped) c.destroy(); const t1 = Date.now();
  const said = await until('the health to say so', 60000, async () => await health() === 503).catch(() => false), after = Date.now() - t1; cut = false;
  const healed = await until('the health to be well again', 60000, async () => await health() === 200).catch(() => false);
  check('HEALTH  up but with no database is not well, and says so to whoever asks', well === 200 && !!said && !!healed, `${well}, ${said} after ${after} ms, ${healed}`);
  d.child.kill('SIGTERM'); await until('the end', 12000, () => d.ended);
}

async function pageAndEnds(db, name, sids) {
  const p = program(name, 8791); await until('the program', 30000, () => p.said('holding') && p.lines.filter((l) => l.event === 'ready').length === 2);
  const ask = async (headers) => { const r = await fetch('http://127.0.0.1:8791/functions/v1/hr-accrue', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://hearthrise.net', ...headers }, body: JSON.stringify({ slot: 0, confirm: true }) });
    return { status: r.status, cors: r.headers.get('access-control-allow-origin'), body: await r.json().catch(() => null) }; };
  await until('the hunts fresh', 60000, async () => await one(db, `select max(now() - settled_to) < interval '20 seconds' from public.hunt_sessions where ended_at is null`));
  const [lone] = await q(db, 'select user_id from public.hunt_sessions where id = $1', [sids[0]]);
  const jwt = 'Bearer ' + await tokenOf(lone.user_id);
  const good = await ask({ Authorization: jwt }); const none = await ask({}); const bad = await ask({ Authorization: jwt.slice(0, -6) + 'AAAAAA' });
  const tick = await ask({ 'X-HR-Tick-Auth': 'v1 t=1 b=' + '0'.repeat(64) + ' m=' + '0'.repeat(64) });
  check('PAGE    a signed ask is answered with the hunt, and no other is', good.status === 200 && good.body.ok === true && good.cors === 'https://hearthrise.net' && [none, bad, tick].every((r) => r.status === 401),
    JSON.stringify([good.status, good.cors, good.body && Object.keys(good.body), none.status, bad.status, tick.status]));

  /* one hero of the shared party leaves by its own press; the lone hero runs out of stamina */
  const [mate] = await q(db, 'select user_id, slot, instance_id from public.hunt_sessions where id = $1', [sids[2]]);
  await db.query('begin'); await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [mate.user_id]); const left = await one(db, 'select public.hr_hunt_leave($1, $2::uuid)', [mate.slot, randomUUID()]); await db.query('commit');
  const [press] = await q(db, 'select leave_at, extract(epoch from leave_at - now())::int as in_s from public.hunt_sessions where id = $1', [sids[2]]);
  await until('the leave to land', 60000, async () => await one(db, 'select ended_at is not null from public.hunt_sessions where id = $1', [sids[2]]));
  const [end] = await q(db, `select h.end_reason, extract(epoch from h.settled_to - $2::timestamptz)::float8 as off, (select count(*)::int from public.hunt_sessions m where m.instance_id = $3 and m.ended_at is null) as mates from public.hunt_sessions h where h.id = $1`, [sids[2], press.leave_at, mate.instance_id]);
  check('ENDS    a Leave closes at the instant it was given, and the other three hunt on', !!left && left.ok === true && end.end_reason === 'left' && Math.abs(end.off) <= 2 && end.mates === 3, JSON.stringify([left && left.error, press, end]));
  /* put down again if a save already under way wrote its own number over it */
  let reason = null;
  for (let i = 0; i < 10 && !reason; i++) {
    await db.query('update public.player_state p set stamina_ms = least(p.stamina_ms, 6000), stamina_at = h.settled_to from public.hunt_sessions h where h.id = $1 and h.ended_at is null and p.user_id = h.user_id and p.slot = h.slot', [sids[0]]);
    reason = await until('', 3500, () => one(db, 'select end_reason from public.hunt_sessions where id = $1 and ended_at is not null', [sids[0]])).catch(() => null);
  }
  check('ENDS    a hero out of stamina ends by itself', reason === 'stamina', String(reason));
  p.child.kill('SIGTERM'); await until('the end', 12000, () => p.ended);
}

/* the same saves, landed one after another by the live scheduler's own path on the copy */
async function same(live, two, M) {
  const cuts = await q(live, 'select inst, (extract(epoch from at) * 1000)::bigint::text as at from public.hr_test_saves order by n');
  const exec = makeExec(two);
  for (const c of cuts) {
    const [h] = await q(two, 'select user_id, slot, id from public.hunt_sessions where instance_id = $1 and ended_at is null order by settled_to, id limit 1', [c.inst]);
    if (!h) throw new Error('SAME: the hunt ended on the copy before it did under the program');
    const v = await M.HS.settleHunt({ exec, user: h.user_id, slot: h.slot, session: h.id, mode: 'tick', grounds: groundsOf(M), atMs: Number(c.at), budget: M.HS.engineBudget(1e9, null, () => 0) });
    if (v.outcome !== 'paid') throw new Error(`SAME: the scheduler's own save at ${c.at} answered ${v.outcome}/${v.reason}`);
  }
  const x = await holdings(live), y = await holdings(two);
  /* a save ends at a swing up to 2 s ahead of the clock and stamps the hero with the clock then; on the copy that moment is long past */
  x.state.forEach((r, i) => { const o = y.state[i]; if (o && Math.abs(new Date(r.accrued_to) - new Date(o.accrued_to)) <= 2000) o.accrued_to = r.accrued_to; });
  const off = Object.keys(x).filter((k) => !isDeepStrictEqual(x[k], y[k]));
  const kills = await one(live, 'select sum(kills)::int from public.hunt_session_tally');
  check(`SAME    ${cuts.length} saves of ${PARTIES.length} parties (${kills} kills): every row equals the scheduler's own`, !off.length && kills > 0, off.map((k) => { const i = x[k].findIndex((r, n) => !isDeepStrictEqual(r, y[k][n])); const p = x[k][i] || {}, r = y[k][i] || {};
    return k + ' ' + Object.keys({ ...p, ...r }).filter((f) => !isDeepStrictEqual(p[f], r[f])).map((f) => `${f}: ${String(JSON.stringify(p[f])).slice(0, 90)} / ${String(JSON.stringify(r[f])).slice(0, 90)}`).join(', '); }).join(' | '));
}
try { await lockedLink(); if (!process.argv.includes('--link')) await main(); } catch (e) { console.error('✗ ' + (e && e.stack || e)); bad += 1; for (const c of running) c.kill('SIGKILL'); }
process.exit(bad ? 1 : 0);
