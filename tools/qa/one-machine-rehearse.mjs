#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/qa/one-machine-rehearse.mjs — THE BACKUP, THE RESTORE AND THE MOVE, PRACTICED ON A REHEARSAL SERVER (services/one-machine), run on it as root.
//
//   node tools/qa/one-machine-rehearse.mjs backup  [.env]     backups on, into a stand-in store on this machine until the real one is there; waits for the first full copy, then starts the keeper
//   node tools/qa/one-machine-rehearse.mjs restore [.env]     the game closes, its last change is sent, and a second copy comes back beside it: from the store, then from the near copy alone.
//                                                             Each is compared with the closed game, every row of every table. The game opens again at once after the last change is out
//   node tools/qa/one-machine-rehearse.mjs move    [.env]     the game moves to an older Supabase of its own (17.6, as live) beside it, and back again, compared both ways; timed
// It needs REHEARSAL='yes' in the .env, which no game with players has. Prints no key. The stand-in (tools/lib/locked-store.mjs) keeps everything in memory: it is for practice.
// mutant-anchors: none — a rehearsal of tools that have their own tests (tests/one-machine-play.mjs), no guard
// ════════════════════════════════════════════════════════════════════════
import { spawn } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeKeys } from '../../services/one-machine/machine.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), DIR = `${ROOT}services/one-machine/`, [what, file = '.env'] = process.argv.slice(2);
if (!['backup', 'restore', 'move'].includes(what) || !existsSync(DIR + file)) { console.error('one-machine-rehearse.mjs backup | restore | move [.env]'); process.exit(2); }
const read = (f) => Object.fromEntries([...readFileSync(DIR + f, 'utf8').matchAll(/^([A-Z_]+)='(.*)'$/gm)].map((m) => [m[1], m[2]])), E = read(file), STACK = E.STACK || 'hearthrise';
if (E.REHEARSAL !== 'yes') { console.error("this .env has no REHEARSAL='yes'"); process.exit(2); }
const t0 = Date.now(), secs = (t) => `${((Date.now() - t) / 1000).toFixed(1)} s`, wait = (ms) => new Promise((r) => setTimeout(r, ms)); let bad = 0;
const ok = (n, yes, why = '') => { console.log(`${((Date.now() - t0) / 1000).toFixed(0).padStart(4)} s ${yes ? '✓' : '✗'} ${n}${why !== '' ? `: ${why}` : ''}`); if (!yes) bad += 1; return yes; };
const run = (cmd, args, more = {}) => new Promise((done) => { const p = spawn(cmd, args, { cwd: DIR, env: { PATH: process.env.PATH, HOME: process.env.HOME, NO_PROXY: '*', ...more.env } }); let out = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; }); p.on('close', (code) => done({ code, out: out.trim() })); p.stdin.on('error', () => {}); p.stdin.end(more.input || ''); });
const must = async (p) => { const r = await p; if (r.code) throw new Error(r.out.slice(-900)); return r.out; };
const dc = (f, args, more = {}) => run('docker', ['compose', '-f', 'compose.yml', ...(more.files || []).flatMap((x) => ['-f', x]), '--env-file', f, '--profile', 'backup', ...(read(f).COMPOSE_PROFILES === 'front' ? ['--profile', 'front'] : []), ...args], { ...more, env: { ENV_FILE: f } });
const sql = (f, text) => must(dc(f, ['exec', '-T', 'db', 'psql', '-U', 'supabase_admin', '-d', 'postgres', '-qXAt', '-v', 'ON_ERROR_STOP=1'], { input: text }));
const until = async (n, f, s = 120) => { const end = Date.now() + s * 1000; for (;;) { const v = await f(); if (v) return v; if (Date.now() > end) throw new Error(`never: ${n}`); await wait(1000); } };
const url = async (f) => { const e = read(f), ip = await must(run('docker', ['inspect', `${e.STACK || 'hearthrise'}-db-1`, '-f', '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}'])); return `postgres://postgres:${e.POSTGRES_PASSWORD}@${ip}:6543/postgres`; };
const move = async (w, from, to, more = {}) => run('node', ['move.mjs', w], { env: { ...(from && { MOVE_FROM: await url(from) }), ...(to && { MOVE_TO: await url(to) }), ...more } });
const words = (r) => r.out.split('\n').slice(-3).join(' | ').slice(0, 400);
const STANDIN = `${STACK}-standin`, log = () => run('docker', ['logs', STANDIN]).then((r) => r.out), fresh = (f, more) => { writeFileSync(DIR + f, Object.entries({ ENV_FILE: f, ...makeKeys('http://gate:8080', 'http://127.0.0.1:1'), PG_SHARED: '256MB', ...more }).map(([k, v]) => `${k}='${v}'`).join('\n') + '\n', { mode: 0o600 }); };
const gone = async (f, files) => { if (!existsSync(DIR + f)) return; await run('docker', ['network', 'disconnect', '-f', `${read(f).STACK}_default`, STANDIN]); await dc(f, ['down', '-v', '-t', '2'], { files }); rmSync(DIR + f, { force: true }); };
const arriveAt = (f, more = {}) => { const e = read(f); return move('arrive', '', f, { HUNTS_AT: 'http://hunts:8787/functions/v1/hr-accrue', ENGINE_HASH: 'none', ENGINE_PASSWORD: e.ENGINE_PASSWORD, TICK_SECRET: e.TICK_SECRET, PUBLISHABLE_KEY: e.PUBLISHABLE_KEY, ...more }); };
const clock = async () => Number(await sql(file, 'select coalesce(max(extract(epoch from now() - settled_to)), 0)::int from public.hunt_sessions where ended_at is null'));

/* a restore reads the changes back as after a crash. So a table kept out of the changes on purpose (unlogged: rate counters, who looks at which hunt) comes back empty, and a counter may stand up to 32 further; nothing else may differ */
const same = async (b) => {
  const c = await move('check', file, b), off = c.out.split('\n').filter((l) => /DIFFERENT|ONLY|MISSING/.test(l)).map((l) => l.trim()), light = new Set((await sql(file, "select n.nspname || '.' || c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relpersistence = 'u' and c.relkind = 'r'")).split('\n')), wrong = [];
  for (const l of off) { const [, kind, name] = /^DIFFERENT (rows|counter) (\S+)$/.exec(l) || []; if (kind === 'rows' && light.has(name)) continue;
    if (kind === 'counter') { const [x, y] = await Promise.all([file, b].map((f) => sql(f, `select last_value from ${name}`).then(Number))); if (y >= x && y - x <= 33) continue; } wrong.push(l); }
  ok('every row that is kept is the same', (c.code === 0 || off.length > 0) && !wrong.length, wrong.length ? wrong.slice(0, 5).join(' | ') : off.length ? `as after any crash: ${off.map((l) => l.replace('DIFFERENT ', '')).join(', ')}` : words(c));
};

const parts = {
  async backup() {
    if (!E.BACKUP_ENDPOINT) {
      await run('docker', ['rm', '-f', STANDIN]);
      await must(run('docker', ['run', '-d', '--name', STANDIN, '--restart', 'unless-stopped', '--network', `${STACK}_default`, '--network-alias', 'standin', '-p', '127.0.0.1:9000:9000', '-v', `${ROOT}:/game:ro`, 'node:24-bookworm-slim', 'node', '--input-type=module', '-e',
        "const { lockedStore } = await import('/game/tools/lib/locked-store.mjs'); const S = await lockedStore('standin', 9000); let n = 0; setInterval(() => { for (; n < S.alarms.length; n += 1) console.log('ALARM', S.alarms[n]); }, 500); setInterval(() => console.log('files', S.files.size, 'whole', [...S.files.keys()].filter((k) => k.endsWith('/whole')).length, 'mb', Math.round([...S.files.values()].reduce((a, f) => a + f.body.length, 0) / 1e6), 'beats', S.beats), 5000);"]));
      if (!/\bstandin$/m.test(readFileSync('/etc/hosts', 'utf8'))) appendFileSync('/etc/hosts', '127.0.0.1 standin\n');   // the keeper runs beside Docker and tells the same address
      appendFileSync(DIR + file, Object.entries({ BACKUP_ENDPOINT: 'http://standin:9000', BACKUP_BUCKET: 'game', BACKUP_KEY: 'writer', BACKUP_SECRET: 'w', RESTORE_KEY: 'reader', RESTORE_SECRET: 'r', ALARM_URL: 'http://standin:9000/alarm', HEARTBEAT_URL: 'http://standin:9000/beat', KEEP_HEARTBEAT_URL: 'http://standin:9000/beat' }).map(([k, v]) => `${k}='${v}'`).join('\n') + '\n');
    }
    const t = Date.now(); await must(dc(file, ['up', '-d', 'backup-take', 'backup-send', 'backup-watch'])); await until('the first full copy in the store', async () => /full_copy_sent/.test((await dc(file, ['logs', '--no-log-prefix', 'backup-send'])).out), 300); ok('the first full copy is in the store', true, secs(t));
    const near = await must(dc(file, ['exec', '-T', 'backup-send', 'sh', '-c', 'find /near -name whole | wc -l; du -sm /near | cut -f1'])); ok('and a second one on the machine', Number(near.split('\n')[0]) >= 1, `${near.split('\n')[1]} MB`);
    if (process.platform === 'linux' && existsSync('/run/systemd/system')) { const r = await run('sh', ['setup.sh', 'keeper', file]); ok('the keeper runs as a service', r.code === 0, words(r)); }
  },
  async restore() {
    const b = '.env.again'; await gone(b);
    await sql(file, 'select pg_switch_wal()'); const t = Date.now(); let r = await move('close', file); ok('the game closes', r.code === 0, `${secs(t)}; ${words(r)}`);
    const last = (await sql(file, 'begin; set transaction read write; select pg_walfile_name(pg_current_wal_insert_lsn()); select pg_switch_wal(); commit;')).split('\n')[0];
    try {
      const t1 = Date.now(); await until(`${last} on both sides`, async () => (await dc(file, ['exec', '-T', 'backup-send', 'sh', '-c', `find /near -name '${last}' | grep -q . && [ ! -e /backup/wal/${last}.gz ] && [ ! -e /backup/wal/${last} ]`])).code === 0, 180); ok('its last change is out', true, secs(t1));
      for (const [name, more] of [['the store', {}], ['the copy on this machine alone', { BACKUP_ENDPOINT: 'file:///near' }]]) {
        const keep = Object.fromEntries(['BACKUP_ENDPOINT', 'BACKUP_BUCKET', 'BACKUP_PASSPHRASE', 'BACKUP_NEAR'].filter((k) => E[k]).map((k) => [k, E[k]])); fresh(b, { ...keep, BACKUP_KEY: E.RESTORE_KEY || '', BACKUP_SECRET: E.RESTORE_SECRET || '', STACK: `${STACK}again`, GATE_PORT: '8055', ...more });
        if (/standin/.test(E.BACKUP_ENDPOINT || '')) { const net = `${STACK}again_default`; await run('docker', ['network', 'create', '--label', `com.docker.compose.project=${STACK}again`, '--label', 'com.docker.compose.network=default', net]); await run('docker', ['network', 'connect', '--alias', 'standin', net, STANDIN]); }   // the real store is reached from anywhere
        const t2 = Date.now(); r = await run('sh', ['restore.sh', b]); if (ok(`a restore from ${name}`, r.code === 0, `${secs(t2)}; ${words(r)}`)) { await same(b); } await gone(b);
      }
    } finally { await gone(b); r = await move('open', file); ok('the game opens again', r.code === 0, `closed for ${secs(t)}`); }
    await wait(60000); ok('and the hunts catch up', await clock() < 300, `${await clock()} s behind at most`);
  },
  async move() {
    const o = '.env.older', old = '.play-old.yml'; await gone(o); writeFileSync(DIR + old, 'services:\n' + [['db', 'supabase/postgres:17.6.1.111'], ['auth', 'supabase/gotrue:v2.200.0']].map(([s, i]) => `  ${s}:\n    image: ${i}\n`).join(''));
    try {
      fresh(o, { STACK: `${STACK}older`, GATE_PORT: '8056' }); await must(dc(o, ['up', '-d', 'db', 'auth', 'realtime'], { files: [old] })); await until('its sign-in tables', async () => /^1/m.test((await dc(o, ['exec', '-T', 'db', 'psql', '-U', 'supabase_admin', '-d', 'postgres', '-qXAtc', "select 1 where to_regclass('auth.mfa_factors') is not null and to_regclass('realtime.messages') is not null"])).out));
      const home = async (from, to, name, more) => { const t = Date.now(); let r = await move('close', from); if (!ok(`${name}: the game closes`, r.code === 0, words(r))) throw new Error('it did not close'); r = await move('copy', from, to, { MOVE_REPLACE: 'yes' }); if (!ok(`${name}: the game is copied`, r.code === 0, words(r))) throw new Error('it was not copied'); r = await move('check', from, to); ok(`${name}: every row is the same`, r.code === 0, words(r)); r = await arriveAt(to, more); ok(`${name}: it opens there`, r.code === 0, `closed for ${secs(t)}; ${words(r)}`); };
      await home(file, o, 'to the older Supabase', { HUNTS_AT: 'http://nobody:1/functions/v1/hr-accrue', HUNT_PROGRAM: 'no', SAVE_POOLS: '8' });
      await sql(o, "set role postgres; create table public.rehearsal_note (id int); insert into public.rehearsal_note values (1);"); await home(o, file, 'and back');
      ok('what was written there came along', (await sql(file, 'select count(*) from public.rehearsal_note')) === '1'); await sql(file, 'drop table public.rehearsal_note');
    } finally { if (bad) console.log(`opened again after the break: ${words(await move('open', file))}`); await gone(o, [old]); rmSync(DIR + old, { force: true }); }
    await wait(60000); ok('the hunts go on and catch up', await clock() < 300, `${await clock()} s behind at most`);
  },
};
try { await parts[what](); } catch (e) { ok('played to its end', false, String(e.message).slice(0, 900)); }
const told = (await log()).split('\n').filter((l) => /^ALARM/.test(l)); if (told.length) console.log(`what the alarm said so far (${told.length}):\n${told.slice(-8).join('\n')}`);
console.log(bad ? `${bad} wrong` : 'all good'); process.exit(bad ? 1 : 0);
