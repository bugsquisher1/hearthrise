#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/perf/hunt-host-load.mjs — HOW MUCH MACHINE THE ALWAYS-ON HUNT PROGRAM NEEDS (services/hunt-host).
//
//   node tools/perf/hunt-host-load.mjs [--parties 40] [--open 0.4] [--seconds 60] [--procs 2]      PostgreSQL 17 (tools/pg-replay.mjs), a quiet machine
//
// A bench, never a guard: it knows only 127.0.0.1. Parties of four (the Level 80 and the Level 50 four in turn) hunt in one scratch database under
// the program on live's own dials (3 minute saves for a closed hunt, 90 s for an open one); the first --open share have a page that asks every
// 16 s under its player's token. After a minute to settle it reads each process's CPU over --seconds, and says it by the hunting hero.
// ════════════════════════════════════════════════════════════════════════
import { spawn } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { createConnection, createServer } from 'node:net';
import { createServer as httpServer } from 'node:http';
import { join } from 'node:path';
import { randomUUID, webcrypto } from 'node:crypto';
import { bootPg } from '../pg-replay.mjs';
import { HARNESS } from '../../tests/hunt-sessions-settle.mjs';
import { HEAVY_FOUR, OWN_FOUR, oneAccountFour } from '../../tests/per-player-cost.mjs';

const { ROOT, loadEdge, one, q } = HARNESS;
const argv = process.argv.slice(2); const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : Number(argv[i + 1]); };
const PARTIES = opt('parties', 40), OPEN = opt('open', 0.4), SECONDS = opt('seconds', 60), PROCS = opt('procs', 2);
const PG_PORT = Number(process.env.HR_PG_PORT || 55417), AUTH = 'http://127.0.0.1:8790', AT = 'http://127.0.0.1:8791/functions/v1/hr-accrue';
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms)); const b64u = (x) => Buffer.from(x).toString('base64url');
const pair = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const jwk = { ...await webcrypto.subtle.exportKey('jwk', pair.publicKey), kid: 'bench', alg: 'ES256', use: 'sig' };
const tokenOf = async (uid) => { const now = Math.floor(Date.now() / 1000);
  const b = b64u(JSON.stringify({ alg: 'ES256', typ: 'JWT', kid: 'bench' })) + '.' + b64u(JSON.stringify({ iss: AUTH + '/auth/v1', sub: uid, aud: 'authenticated', role: 'authenticated', iat: now, exp: now + 3600, session_id: randomUUID() }));
  return b + '.' + b64u(await webcrypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, pair.privateKey, Buffer.from(b))); };
/* CPU ticks (10 ms) of a process, and of every server process of this database */
const ticks = (pid) => { try { const f = readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ')[1].split(' '); return Number(f[11]) + Number(f[12]); } catch { return 0; } };
const rss = (pid) => { try { return Number(/VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${pid}/status`, 'utf8'))[1]) / 1024; } catch { return 0; } };
const pids = (re) => readdirSync('/proc').filter((d) => /^\d+$/.test(d) && (() => { try { return re.test(readFileSync(`/proc/${d}/cmdline`, 'utf8').replace(/\0/g, ' ')); } catch { return false; } })()).map(Number);
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? Math.round(s[Math.min(s.length - 1, Math.floor(s.length * p))]) : 0; };

const pipe = createServer((c) => { const u = createConnection(PG_PORT, '127.0.0.1'); c.pipe(u); u.pipe(c); c.on('error', () => u.destroy()); u.on('error', () => c.destroy()); });
const auth = httpServer((_, res) => res.end(JSON.stringify({ keys: [jwk] })));
await new Promise((ok) => pipe.listen(6543, '127.0.0.1', ok)); await new Promise((ok) => auth.listen(8790, '127.0.0.1', ok));
const { db, name } = await bootPg({ log: console.log }); let child = null; let live = true;
try {
  const M = await loadEdge(ROOT); const t0 = Date.now(); const parties = [];
  for (let i = 0; i < PARTIES; i++) { await db.query('begin'); parties.push(await oneAccountFour(db, M, i % 2 ? OWN_FOUR : HEAVY_FOUR, 1000 + i * 8)); await db.query('commit'); }
  /* dealt over the save window, as hunts begun at different times are */
  for (let i = 0; i < PARTIES; i++) { const t = `date_trunc('second', now() - interval '${Math.round((180 * i) / PARTIES)} seconds')`;
    await db.query(`update public.hunt_sessions set entered_at = ${t} - interval '1 minute', hunt_from = ${t}, settled_to = ${t}, next_swing_at = ${t} where id = any ($1::uuid[])`, [parties[i].sids]);
    await db.query(`update public.hunt_instances i set settled_to = ${t}, next_swing_at = ${t} from public.hunt_sessions h where h.instance_id = i.id and h.id = any ($1::uuid[])`, [parties[i].sids]); }
  await db.query('update public.hr_tick_config set enabled = true, flush_seconds = 90, fold_windows = 2, catchup_windows = 2 where id');
  await db.query('update public.hr_hero_slots set starter = false where false'); await db.query('select public.hr_hunt_host_set(true)'); await db.query('delete from public.character_presence'); await db.exec('analyze');
  console.log(`${PARTIES} parties of four built in ${Math.round((Date.now() - t0) / 1000)} s`);
  child = spawn(process.execPath, [join(ROOT, 'services', 'hunt-host', 'main.mjs'), '--port', '8791', '--procs', String(PROCS)], { stdio: ['ignore', 'pipe', 'inherit'], env: { PATH: process.env.PATH, HR_ENGINE_DB_URL: `postgres://postgres@127.0.0.1:6543/${name}`, SUPABASE_URL: AUTH } });
  let ready = 0; const said = []; child.stdout.on('data', (b) => { for (const l of String(b).split('\n')) { if (l.includes('"ready"')) ready += 1; if (l) said.push(l); } });
  while (ready < PROCS) await wait(100);
  const asks = []; let failed = 0; const outcomes = {}; let counting = false;
  const page = async (p, i) => { const [uid, slot] = p.heroes[0]; const jwt = 'Bearer ' + await tokenOf(uid); let have; await wait((16000 * i) / Math.max(1, Math.round(PARTIES * OPEN)));
    while (live) { const t = performance.now();
      try { await db.query(`insert into public.character_presence (user_id, slot, seen_at) values ($1, $2, now()) on conflict (user_id, slot) do update set seen_at = now()`, [uid, slot]);
        const r = await fetch(AT, { method: 'POST', headers: { Authorization: jwt, 'Content-Type': 'application/json' }, body: JSON.stringify({ slot, ...(Number.isSafeInteger(have) ? { have } : {}), confirm: true }) });
        const b = await r.json(); if (r.status !== 200) throw new Error('http ' + r.status + ' ' + b.error);
        if (b.state && Number.isSafeInteger(b.version)) have = b.version;
        if (counting) { asks.push(performance.now() - t); const k = b.settled || b.accrued ? 'saved' : String(b.reason || 'checked'); outcomes[k] = (outcomes[k] || 0) + 1; }
      } catch (e) { if (counting) { failed += 1; const k = String(e.message).slice(0, 60); outcomes[k] = (outcomes[k] || 0) + 1; } }
      await wait(Math.max(0, 16000 - (performance.now() - t))); } };
  parties.slice(0, Math.round(PARTIES * OPEN)).forEach((p, i) => { page(p, i); });
  await wait(60000);
  const kids = () => [child.pid, ...readFileSync(`/proc/${child.pid}/task/${child.pid}/children`, 'utf8').trim().split(' ').map(Number)];
  const servers = () => pids(new RegExp('^postgres: .*' + name));
  const read = () => ({ at: performance.now(), host: Object.fromEntries(kids().map((p) => [p, ticks(p)])), db: Object.fromEntries(servers().map((p) => [p, ticks(p)])) });
  const saves = () => one(db, `select count(*)::int from public.player_ledger where kind = 'hunt' and intent = 'accrue'`).catch(() => 0);
  counting = true; const a = read(); const lags = []; let most = 0; const s0 = await saves();
  while (performance.now() - a.at < SECONDS * 1000) { await wait(2000); lags.push(...(await q(db, 'select extract(epoch from now() - settled_to)::float8 as s from public.hunt_sessions where ended_at is null')).map((r) => r.s)); most = Math.max(most, servers().length); }
  const z = read(); const secs = (z.at - a.at) / 1000; const used = (k) => Object.entries(z[k]).reduce((n, [p, v]) => n + v - (a[k][p] || 0), 0) / 100 / secs;
  const heroes = await one(db, 'select count(*)::int from public.hunt_sessions where ended_at is null');
  console.log(JSON.stringify({ heroes, open: Math.round(PARTIES * OPEN), hostCores: +used('host').toFixed(3), dbCores: +used('db').toFixed(3), heroesAHostCore: Math.round(heroes / used('host')), hostMb: Math.round(kids().reduce((n, p) => n + rss(p), 0)), dbConnections: most,
    lag: { p50: pct(lags, 0.5), p95: pct(lags, 0.95), max: pct(lags, 1) }, pages: { asks: asks.length, failed, p50: pct(asks, 0.5), p95: pct(asks, 0.95), max: pct(asks, 1), outcomes }, rows: (await saves()) - s0 }));
  console.log(said.slice(-3).join('\n'));
} catch (e) { console.error(e && e.stack || e); process.exitCode = 1; } finally { live = false; if (child) { child.kill('SIGTERM'); await new Promise((ok) => child.on('exit', ok)); } await wait(300); await db.close().catch(() => {}); pipe.close(); auth.close(); process.exit(); }
