#!/usr/bin/env node
// ============================================================================
// tests/one-machine-play.mjs — THE FAULTS OF THE TWO DEC 31 REVIEWS, PLAYED ON REAL PARTS (Docker; not in CI: it takes a machine of its own, a few minutes).
//   node tests/one-machine-play.mjs <a file that makes the game in an empty Supabase database> [RESTORE] [PLACE] [AWAY] [LOCK] [LINES] [UPDATE] [KEEP] [WORSE] [RUSH] [NEAR] [FRONT] [SETUP] [ALONE] [TABS] [BACK]
//   RESTORE  two full copies: back to a second before the newer one, and to one after it; a second with no copy is refused at once; one after the last change goes to the end; a failed one leaves nothing
//   PLACE    the database lets go of the backup's place: it takes a new one by itself, a full copy follows, the alarm says so and then that it is over; the same when the reader hangs
//   AWAY     the store is away: the disk stops filling at its limit, the alarm comes, nothing already read is lost, and it goes on by itself
//   LOCK     the machine's key can't delete a backup (a store that would let it is told); from the recovery file alone the machine comes back with its keys
//   LINES    a restored machine sends nothing until it takes over; the old one, back from the dead, stands aside; the newest restore is the new one's
//   UPDATE   17.6 to today's version in place, timed; a version, a hunt program or a sign-in that does not answer goes back; one killed halfway is put right by the next
//   KEEP     a frozen database, and a frozen hunt program, are told within two minutes and started again; the outside stops hearing "all is well" meanwhile
//   WORSE    a database paused, stopped, reading its changes back, falling over each time, and on a full disk (a data place of a set size): the first two are started again, the
//            others told as what they are and never started again; with the disk full the game can still be read, and everything saved before is there after
//   RUSH     100 pages asking at once for a minute, every page connection taken: the page's door is busy, never started again; frozen, it still is
//   NEAR     the copy that stays on the machine: with the store away for good, a restore from it alone has everything, also what was saved meanwhile
//   FRONT    the locked door: a certificate asked for and given the real way (PEBBLE=<the test certificate maker of Let's Encrypt, go install github.com/letsencrypt/pebble/v2/cmd/pebble@latest>), renewable, port 80
//            sent on to it; each visitor is known by their own address and by no claim of theirs, so one who floods is stopped and the next one isn't
//   SETUP    a fresh Ubuntu 24.04 with its own init: no key, nothing is touched; with one, sign-in by key alone although the host's file says otherwise, every port shut but three, and the keeper a service;
//            a key that never opened the door, another port, passwords for one user or a user who can't become root stop it before anything changes; unconfirmed, it undoes itself, also over a restart
//   ALONE    the hunt program without its database here (hunts.yml), over a locked link to a database whose certificate it checks: gone, it is told and left alone; frozen, started again
//   TABS     the real page, left open in town through a whole move (Chromium): it saves nothing more in the old place, and is in the new one by itself, still signed in; with a window open, after one press
//   BACK     today's machine to an older Supabase that holds an older game: the wrong login, an open source and a break halfway each leave that game whole; then it arrives whole
// The store (tools/lib/locked-store.mjs) behaves as Cloudflare R2 documents its bucket locks: 409 on a delete or an overwrite. Everything is made here and removed after.
// ============================================================================
import { execFileSync, spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { connect } from 'node:net';
import { chmodSync, copyFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, rmdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lockedStore } from '../tools/lib/locked-store.mjs';
import { makeKeys, recovery } from '../services/one-machine/machine.mjs';

const HERE = fileURLToPath(new URL('../services/one-machine/', import.meta.url)), [game, ...only] = process.argv.slice(2);
if (!game || !existsSync(game)) { console.error('one-machine-play.mjs <game.sql> [RESTORE PLACE AWAY LOCK LINES UPDATE KEEP WORSE RUSH NEAR FRONT SETUP ALONE TABS BACK]'); process.exit(2); }
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), t0 = Date.now(); let bad = 0;
const ok = (name, yes, why = '') => { console.log(`${((Date.now() - t0) / 1000).toFixed(0).padStart(4)} s ${yes ? '✓' : '✗'} ${name}${why !== '' ? `: ${why}` : ''}`); if (!yes) bad += 1; };
const HOST = execFileSync('docker', ['network', 'inspect', 'bridge', '-f', '{{(index .IPAM.Config 0).Gateway}}']).toString().trim();

const S = await lockedStore(HOST), STORE = S.url;

const NEARS = mkdtempSync(join(tmpdir(), 'hearthrise-near-'));
const envs = [], stacks = new Set(), clean = { PATH: process.env.PATH, HOME: process.env.HOME };
const env = (name, more = {}) => { const o = { ENV_FILE: name, BACKUP_NEAR: join(NEARS, name.slice(5)), ...makeKeys('http://gate:8080', 'http://127.0.0.1:1'), STACK: name.slice(5), ...more }; writeFileSync(HERE + name, Object.entries(o).map(([k, v]) => `${k}='${v}'`).join('\n') + '\n', { mode: 0o600 }); envs.push(name); stacks.add(o.STACK); return o; };
/* never the waiting kind: the store above answers from this same process */
const run = (cmd, args, more = {}) => new Promise((done) => {
  const p = spawn(cmd, args, { cwd: HERE, env: { ...clean, ...more.env }, timeout: 900000 }); let out = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
  p.on('close', (code) => done({ code, out })); p.stdin.on('error', () => {}); p.stdin.end(more.input || '');
});
const dc = (name, args, more = {}) => run('docker', ['compose', ...(more.files || []).flatMap((f) => ['-f', f]), '--env-file', name, '--profile', 'backup', ...args], more);
const must = async (p) => { const r = await p; if (r.code) throw new Error(r.out.slice(-1500)); return r.out; };
const sql = async (name, text) => (await must(dc(name, ['exec', '-T', 'db', 'psql', '-U', 'supabase_admin', '-d', 'postgres', '-qXAt', '-v', 'ON_ERROR_STOP=1'], { input: text }))).trim();
const until = async (what, f, s = 120) => { const end = Date.now() + s * 1000; for (;;) { const v = await f(); if (v) return v; if (Date.now() > end) throw new Error(`never: ${what}`); await wait(500); } };
const url = (name, user, pw) => { const ip = execFileSync('docker', ['inspect', `${name.slice(5)}-db-1`, '-f', '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}']).toString().trim(); return `postgres://${user}:${pw}@${ip}:6543/postgres`; };
const up = async (name, files) => {
  await must(dc(name, ['up', '-d', 'db', 'auth', 'realtime'], { files })); await until('sign-in tables', async () => /^1/.test((await dc(name, ['exec', '-T', 'db', 'psql', '-U', 'supabase_admin', '-d', 'postgres', '-qXAt', '-c', `select 1 where to_regclass('auth.mfa_factors') is not null and to_regclass('realtime.messages') is not null`])).out));
};
const make = async (name, pw, people) => {
  await must(dc(name, ['exec', '-T', '-e', `PGPASSWORD=${pw}`, 'db', 'psql', '-h', '127.0.0.1', '-U', 'postgres', '-d', 'postgres', '-qX', '-1', '-v', 'ON_ERROR_STOP=1', '-o', '/dev/null'], { input: readFileSync(game) }));
  await sql(name, `insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
    select '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', 'made-up-' || i || '@example.test', '', now(), now(), now(), '{}', '{}' from generate_series(1, ${people}) i;
    create table public.play_marks (id serial primary key, at timestamptz default clock_timestamp(), pad text); alter table public.play_marks owner to postgres; revoke all on public.play_marks from anon, authenticated;`);
};
const LEASE = readFileSync(new URL('../supabase/migrations/3693-hunt-host-lease.sql', import.meta.url));   // the hunt program's own server file, which the game file may not hold
const arrive = async (name, e) => { await must(dc(name, ['exec', '-T', '-e', `PGPASSWORD=${e.POSTGRES_PASSWORD}`, 'db', 'psql', '-h', '127.0.0.1', '-U', 'postgres', '-d', 'postgres', '-qX', '-v', 'ON_ERROR_STOP=1', '-o', '/dev/null'], { input: LEASE })); await must(run('node', ['move.mjs', 'arrive'], { env: { NO_PROXY: '*', MOVE_TO: url(name, 'postgres', e.POSTGRES_PASSWORD), HUNTS_AT: 'http://hunts:8787/functions/v1/hr-accrue', ENGINE_PASSWORD: e.ENGINE_PASSWORD, TICK_SECRET: e.TICK_SECRET } })); };
const mark = (name, pad = 0) => sql(name, `insert into public.play_marks (pad) select string_agg(md5(random()::text), '') from generate_series(1, ${Math.max(1, Math.round(pad * 32768))}); select pg_walfile_name(pg_current_wal_insert_lsn()); select pg_switch_wal();`).then((r) => r.split('\n')[0]);
const marks = async (name) => Number(await sql(name, 'select count(*) from public.play_marks'));
const copiesIn = () => [...S.files.keys()].filter((k) => k.endsWith('/whole')).length, changesIn = () => [...S.files.keys()].filter((k) => /(^|\/)wal\//.test(k)).length;
/* never "a few seconds later": the store holds the very file this mark is in */
const sent = async (name, s = 120) => { const f = await mark(name); await until(`${f} in the store`, () => [...S.files.keys()].some((k) => k.endsWith(`wal/${f}`)), s); };
const page = (port, key, rpc) => fetch(`http://127.0.0.1:${port}/rest/v1/rpc/${rpc}`, { method: 'POST', headers: { apikey: key, 'content-type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(10000) }).then(async (r) => ({ code: r.status, text: await r.text() }), (e) => ({ code: 0, text: String(e) }));
/* the last line of a restore that says what came of it, past the one about sending backups */
const end = (r) => r.out.trim().split('\n').filter((l) => !/^It sends no backups/.test(l)).slice(-2).join(' | '), gone = async (stack) => (await run('docker', ['volume', 'ls', '-q'])).out.split('\n').every((v) => !v.startsWith(`${stack}_`)) && !(await run('docker', ['ps', '-aq', '--filter', `label=com.docker.compose.project=${stack}`])).out.trim();
const alarm = (re, from = 0) => S.alarms.slice(from).some((a) => re.test(a)), log = (name, who) => dc(name, ['logs', '--no-log-prefix', who]).then((r) => r.out);
const store = { BACKUP_ENDPOINT: STORE, BACKUP_BUCKET: 'game', BACKUP_KEY: 'writer', BACKUP_SECRET: 'w', RESTORE_KEY: 'reader', RESTORE_SECRET: 'r', ALARM_URL: `${STORE}/alarm`, HEARTBEAT_URL: `${STORE}/beat`, BACKUP_REST: '1', PG_SHARED: '128MB' };
const down = async (stack) => { const e = envs.find((n) => n.slice(5) === stack); if (e && existsSync(HERE + e)) await dc(e, ['down', '-v', '-t', '2']); };

const parts = {
  async RESTORE() {
    const a = env('.env.playa', store); await up('.env.playa'); await make('.env.playa', a.POSTGRES_PASSWORD, 40); await must(dc('.env.playa', ['up', '-d', 'backup-take', 'backup-send', 'backup-watch']));
    await until('first full copy', () => copiesIn() === 1); await mark('.env.playa'); await mark('.env.playa'); await wait(1500); const between = await sql('.env.playa', 'select now()'); await wait(1500); await mark('.env.playa');
    await wait(1000); await must(dc('.env.playa', ['exec', '-T', 'backup-take', 'touch', '/backup/ask/now'])); await until('second full copy', () => copiesIn() === 2);
    await mark('.env.playa'); await wait(1500); const after = await sql('.env.playa', 'select now()'); await wait(1500); await sent('.env.playa');
    const back = async (stack, when) => { env(`.env.${stack}`, { ...store, BACKUP_PASSPHRASE: a.BACKUP_PASSPHRASE }); const r = await run('sh', ['restore.sh', `.env.${stack}`, ...(when ? [when] : [])]); const m = r.code ? r.out.slice(-600) : await marks(`.env.${stack}`); await down(stack); return [m, end(r)]; };
    let [m, line] = await back('playb', between); ok('RESTORE to before the newer full copy', m === 2, `${m} of 2 marks; ${line}`);
    [m, line] = await back('playc', after); ok('RESTORE to after it', m === 4, `${m} of 4 marks; ${line}`);
    [m, line] = await back('playd'); ok('RESTORE to the last change', m === 5, `${m} of 5 marks; ${line}`);
    [m, line] = await back('playq', new Date(Date.now() - 1000).toISOString().replace('T', ' ').replace(/\..*/, '+00')); ok('RESTORE to a second after the last change goes to the end, and says so', m === 5 && /NOTE: no change/.test(line), `${m} of 5 marks; ${line}`);
    env('.env.playr', { ...store, BACKUP_PASSPHRASE: a.BACKUP_PASSPHRASE }); const cut = await run('sh', ['restore.sh', '.env.playr'], { env: { RESTORE_WAIT: '0' } }); ok('RESTORE that fails leaves nothing behind', cut.code === 1 && /DID NOT COME UP/.test(cut.out) && await gone('playr'), end(cut));
    env('.env.playe', { ...store, BACKUP_PASSPHRASE: a.BACKUP_PASSPHRASE }); const r = await run('sh', ['restore.sh', '.env.playe', '2026-01-01 00:00:00+00']); ok('RESTORE refuses a second with no copy', r.code === 1 && /no full copy had ended/.test(r.out) && (await run('docker', ['volume', 'inspect', 'playe_data'])).code !== 0, end(r));
  },
  async PLACE() {
    const n = '.env.playf'; S.files.clear(); const e = env(n, { ...store, BACKUP_PLACE: '64MB' }); await up(n); await make(n, e.POSTGRES_PASSWORD, 5); await must(dc(n, ['up', '-d', 'backup-take', 'backup-send', 'backup-watch']));
    await until('first full copy', () => copiesIn() === 1); await mark(n); await wait(3000); await must(dc(n, ['stop', '-t', '2', 'backup-take']));
    for (let i = 0; i < 9; i += 1) await mark(n, 8); await sql(n, 'checkpoint;'); await until('the place is lost', async () => await sql(n, `select wal_status from pg_replication_slots where slot_name = 'backup'`) === 'lost' || (await sql(n, 'checkpoint;'), false), 60);
    const from = S.alarms.length, c = copiesIn(); await must(dc(n, ['start', 'backup-take'])); await until('a full copy after the hole', () => copiesIn() > c, 90); await sent(n);
    ok('PLACE lost, taken again by itself', await sql(n, `select wal_status from pg_replication_slots where slot_name = 'backup'`) === 'reserved'); await wait(65000);
    ok('PLACE the hole is told, even when it closed at once', alarm(/missed some changes/, from), S.alarms.slice(from).join(' | '));
    env('.env.playg', { ...store, BACKUP_PASSPHRASE: e.BACKUP_PASSPHRASE }); const want = await marks(n); const r = await run('sh', ['restore.sh', '.env.playg']); ok('PLACE a restore afterward has everything', !r.code && await marks('.env.playg') === want, end(r)); await down('playg');
    /* the reader hangs instead of stopping: it keeps its connection and never hears that its place is gone */
    await until('the first hole is over', () => alarm(/safe/, from), 90).catch(() => {}); const from2 = S.alarms.length, c2 = copiesIn(); await must(run('docker', ['pause', 'playf-backup-take-1'])); for (let i = 0; i < 9; i += 1) await mark(n, 8);
    const t = Date.now(), cleaned = []; for (let i = 0; i < 3 && !cleaned.at(-1); i += 1) cleaned.push((await run('docker', ['exec', 'playf-db-1', 'timeout', '40', 'psql', '-U', 'supabase_admin', '-d', 'postgres', '-qXAtc', 'checkpoint'])).code);
    ok('PLACE a hung reader does not hold up the database\'s own clean-up', cleaned.length === 3 && !cleaned.at(-1), `${((Date.now() - t) / 1000).toFixed(0)} s`); if (cleaned.at(-1)) return;
    await until('the place is lost', async () => await sql(n, `select wal_status from pg_replication_slots where slot_name = 'backup'`) === 'lost' || (await sql(n, 'checkpoint;'), false), 60); await must(run('docker', ['unpause', 'playf-backup-take-1'])); const t2 = Date.now();
    const again = await until('a new place', async () => await sql(n, `select wal_status from pg_replication_slots where slot_name = 'backup'`) === 'reserved', 90).catch(() => false); ok('PLACE lost under a hung reader, taken again by itself', !!again, `${((Date.now() - t2) / 1000).toFixed(0)} s after it moved again`);
    await until('its full copy', () => copiesIn() > c2, 90); const soFar = [...S.files.keys()].filter((k) => k.endsWith('/whole')).at(-1), changed = () => [...S.files.entries()].some(([k, f]) => /(^|\/)wal\//.test(k) && f.at > S.files.get(soFar).at);
    let early = false; const word = () => alarm(/safe|Fixed.*gap/, from2); await until('all clear', async () => { const w = word(); if (w && !changed()) early = true; return w || (await mark(n), await wait(2000), false); }, 150); ok('PLACE "safe" is said only after newer changes came', !early, S.alarms.slice(from2).join(' | '));
  },
  async AWAY() {
    const n = '.env.playh'; let n2 = 0; S.files.clear(); const e = env(n, { ...store, BACKUP_PLACE: '128MB', BACKUP_DISK_MB: '60' }); await up(n); await make(n, e.POSTGRES_PASSWORD, 5); await must(dc(n, ['up', '-d', 'backup-take', 'backup-send']));
    await until('first full copy', () => copiesIn() === 1); await mark(n); await wait(3000);
    S.down = true; const size = async () => Number((await must(dc(n, ['exec', '-T', 'backup-take', 'du', '-sm', '/backup']))).split('\t')[0]); let top = 0;
    for (let i = 0; i < 24; i += 1) { await mark(n, 8); top = Math.max(top, await size()); } await wait(3000); top = Math.max(top, await size());
    ok('AWAY the disk stops filling', top < 60 + 20 && /NO ROOM/.test(await log(n, 'backup-take')), `${top} MB at most with a limit of 60, after 24 changes of 16 MB`);
    const held = await marks(n); S.down = false; const c = copiesIn(), t = Date.now(); const k = changesIn(); await until('sending again', () => changesIn() > k, 60); ok('AWAY it sends again by itself', true, `${((Date.now() - t) / 1000).toFixed(0)} s after the store was back`);
    await until('a new full copy if the place was lost', async () => copiesIn() > c || !/hole here/.test(await log(n, 'backup-take')), 120); await sent(n, 180);
    env('.env.playi', { ...store, BACKUP_PASSPHRASE: e.BACKUP_PASSPHRASE }); const r = await run('sh', ['restore.sh', '.env.playi']); ok('AWAY a restore afterward has everything', !r.code && (n2 = await marks('.env.playi')) === held + 1, `${n2} of ${held + 1} marks; ${end(r)}`); await down('playi');
  },
  async LOCK() {
    const n = '.env.playj'; S.files.clear(); S.locked = true; const e = env(n, store); await up(n); await make(n, e.POSTGRES_PASSWORD, 5); await must(dc(n, ['up', '-d', 'backup-take', 'backup-send'])); await until('first full copy', () => copiesIn() === 1); await sent(n);
    await until('the lock is asked', async () => /backups_are_locked/.test(await log(n, 'backup-send')), 60); const before = S.files.size;
    const thief = await must(dc(n, ['exec', '-T', 'backup-send', 'node', '--input-type=module', '-e', `const b = await import('/backup.mjs'); let gone = 0; for (const o of await b.list('')) { await b.store('DELETE', o.key).then(() => { gone += 1; }, () => {}); await b.store('PUT', o.key, { body: 'x', size: 1 }).then(() => { gone += 1; }, () => {}); } console.log(gone);`]));
    ok('LOCK the machine\'s own key deletes and writes over nothing', thief.trim() === '0' && S.files.size >= before, `${S.files.size} files, ${thief.trim()} harmed`);
    writeFileSync(HERE + '.env.playk', recovery(readFileSync(HERE + n, 'utf8')).replace(/^STACK=.*$/m, "STACK='playl'") + "GATE_PORT='8019'\n", { mode: 0o600 }); envs.push('.env.playk'); stacks.add('playl');
    const r = await run('sh', ['restore.sh', '.env.playk']); envs.push('.env.playl'); const got = existsSync(HERE + '.env.playl') ? readFileSync(HERE + '.env.playl', 'utf8') : '';
    ok('LOCK the machine comes back from the recovery file alone, with its keys', !r.code && ['PUBLISHABLE_KEY', 'JWT_KEYS', 'JWT_SECRET', 'BACKUP_PASSPHRASE'].every((k) => got.includes(`${k}='${e[k]}'`)) && got.includes("STACK='playl'") && await marks('.env.playl') === 1, end(r));
    await down('playl'); S.locked = false; await must(dc(n, ['exec', '-T', 'backup-send', 'rm', '-f', '/backup/state/lock'])); await until('an open bucket is told', async () => /CAN_BE_DELETED/.test(await log(n, 'backup-send')), 60); const from = S.alarms.length; await must(dc(n, ['up', '-d', 'backup-watch'])); await until('the alarm', () => alarm(/can be deleted/, from), 60); ok('LOCK a bucket without a lock raises the alarm', true, S.alarms.at(-1)); S.locked = true;
  },
  async LINES() {
    const n = '.env.plays', b = '.env.playt', b2 = '.env.playu'; S.files.clear(); const e = env(n, store); await up(n); await make(n, e.POSTGRES_PASSWORD, 5); await must(dc(n, ['up', '-d', 'backup-take', 'backup-send', 'backup-watch'])); await until('first full copy', () => copiesIn() === 1); await sent(n); await must(run('docker', ['stop', '-t', '1', 'plays-backup-send-1', 'plays-backup-take-1', 'plays-db-1', 'plays-backup-watch-1']));
    env(b, { ...store, BACKUP_PASSPHRASE: e.BACKUP_PASSPHRASE }); await must(run('sh', ['restore.sh', b])); const held = S.files.size, from = S.alarms.length; await must(dc(b, ['up', '-d', 'backup-take', 'backup-send', 'backup-watch'])); await wait(20000); await until('the alarm', () => alarm(/another server's/, from), 90).catch(() => {});
    ok('LINES a restored machine sends nothing over another\'s, and says so', S.files.size === held && alarm(/another server's/, from), S.alarms.slice(from).join(' | '));
    await dc(b, ['run', '--rm', 'backup-send', 'node', '/backup.mjs', 'take-over']); await until('its own full copy', () => copiesIn() === 2, 90); await sent(b); const from2 = S.alarms.length;
    await must(run('docker', ['start', 'plays-db-1', 'plays-backup-take-1', 'plays-backup-send-1', 'plays-backup-watch-1'])); await until('the old machine answers', async () => (await marks(n)) >= 0, 60); const files = () => [...S.files.keys()].filter((k) => !k.startsWith([...S.files.keys()].filter((x) => x.startsWith('line/')).map((x) => x.split('/').slice(0, 2).join('/')).sort().at(-1))).length, old = files(); await mark(n); await wait(20000); await until('the alarm', () => alarm(/took over/, from2), 90).catch(() => {});
    ok('LINES the old machine, back again, sends nothing and says it is out of date', files() === old && alarm(/took over/, from2), S.alarms.slice(from2).join(' | ')); await sent(b); const want = await marks(b);
    env(b2, { ...store, BACKUP_PASSPHRASE: e.BACKUP_PASSPHRASE }); const r = await run('sh', ['restore.sh', b2]); const m = r.code ? r.out.slice(-500) : await marks(b2); ok('LINES the newest restore is the new machine\'s', m === want, `${m} of ${want} marks; ${end(r)}`);
    const b3 = '.env.playz'; await dc(b2, ['run', '--rm', '--no-deps', 'backup-send', 'node', '/backup.mjs', 'take-over']); env(b3, { ...store, BACKUP_PASSPHRASE: e.BACKUP_PASSPHRASE }); const r3 = await run('sh', ['restore.sh', b3]);
    ok('LINES a newer machine with no full copy of its own yet is named in a restore', r3.code === 0 && /WARNING: a newer server took over/.test(r3.out) && !/WARNING/.test(r.out), end(r3));
  },
  async KEEP() {
    const n = '.env.playv'; const e = env(n, { ...store, GATE_PORT: '8017', KEEP_HEARTBEAT_URL: `${STORE}/beat` }); await up(n); await make(n, e.POSTGRES_PASSWORD, 5); await arrive(n, e); await must(dc(n, ['up', '-d', 'rest', 'gate', 'hunts', 'mail'])); await mark(n);
    const keeper = spawn('sh', ['keep.sh', n], { cwd: HERE, env: { ...clean } }); let told = ''; keeper.stdout.on('data', (d) => { told += d; }); keeper.stderr.on('data', (d) => { told += d; }); const from = S.alarms.length;
    const pages = () => page(8017, e.PUBLISHABLE_KEY, 'hr_no_such_thing').then((r) => r.code === 404);
    try {
      S.beats = 0; await until('all is well', () => S.beats > 0, 90); ok('KEEP all well: the outside hears it, nothing is started again', alarm(/./, from) === false); await until('the page is answered', pages, 60);
      await must(run('sh', ['-c', 'kill -STOP $(docker top playv-db-1 -eo pid | tail -n +2)'])); let t = Date.now(); S.beats = 0;   // every process of it stands still: it neither ends nor answers
      await until('the alarm', () => alarm(/"db" stopped answering/, from), 150); const heard = (Date.now() - t) / 1000; await until('it is back', () => alarm(/"db" answers again/, from), 180); const back = (Date.now() - t) / 1000;
      ok('KEEP a frozen database is told and started again', heard < 120 && await marks(n) === 1, `told after ${heard.toFixed(0)} s, answers after ${back.toFixed(0)} s; ${told.trim().split('\n').length} lines`); await until('the page is answered', pages, 60); ok('KEEP the page is answered again', true, `${((Date.now() - t) / 1000).toFixed(0)} s`);
      const from2 = S.alarms.length; await must(run('docker', ['pause', 'playv-hunts-1'])); await until('hunts told', () => alarm(/"hunts" stopped answering/, from2), 150); await until('hunts back', () => alarm(/"hunts" answers again/, from2), 120); ok('KEEP a frozen hunt program too', true, S.alarms.slice(from2).join(' | ')); await wait(12000); ok('KEEP the outside hears it is well again', S.beats > 0);
    } catch (e) { throw new Error(`${e.message}; the keeper said: ${told.slice(-600)}`); } finally { keeper.kill('SIGTERM'); }
  },
  async WORSE() {
    const n = '.env.playw', box = 'playw-db-1', small = mkdtempSync(join(tmpdir(), 'hearthrise-small-')), files = ['compose.yml', '.play-small.yml'];
    execFileSync('mount', ['-t', 'tmpfs', '-o', 'size=900m', 'tmpfs', small]); let keeper, told = '';
    try {
      writeFileSync(HERE + files[1], `volumes: { data: { driver: local, driver_opts: { type: none, o: bind, device: '${small}' } } }\n`); env(n, { ...store, KEEP_PARTS: 'db' }); await must(dc(n, ['up', '-d', 'db'], { files }));
      await until('the database', async () => (await dc(n, ['exec', '-T', 'db', 'pg_isready', '-h', '127.0.0.1'])).code === 0); await wait(3000); await sql(n, 'create table public.play_marks (id serial primary key, at timestamptz default now(), pad text)'); await mark(n);
      keeper = spawn('sh', ['keep.sh', n], { cwd: HERE, env: { ...clean, KEEP_REST: '3', KEEP_AGAIN: '20', KEEP_TELL: '25' } }); keeper.stdout.on('data', (d) => { told += d; }); keeper.stderr.on('data', (d) => { told += d; });
      const pid = async (who) => (await run('docker', ['top', box, '-eo', 'pid,args'])).out.split('\n').filter((l) => who.test(l)).map((l) => Number(l.trim().split(/\s+/)[0]))[0], since = async () => (await run('docker', ['inspect', box, '-f', '{{.State.StartedAt}}'])).out.trim();
      const again = async (from, s = 120) => until('it answers again', () => alarm(/"db" answers again/, from), s), said = (from) => S.alarms.slice(from).map((a) => a.replace(/^.*?the part /, '')).join(' | ');
      for (const [what, how] of [['paused', ['pause', box]], ['stopped', ['stop', '-t', '20', box]]]) { const from = S.alarms.length, t = Date.now(); await must(run('docker', how)); const back = await again(from).catch(() => false); ok(`WORSE a ${what} database is started again`, back && await marks(n) === 1, `${((Date.now() - t) / 1000).toFixed(0)} s; ${said(from)}`); if (!back) { await run('docker', ['unpause', box]); await run('docker', ['start', box]); await again(from); } }

      /* its own reading back, held still in the middle: it goes on saying that it is starting up */
      let from = S.alarms.length; await sql(n, `insert into public.play_marks (pad) select repeat(md5(i::text), 60) from generate_series(1, 60000) i`); await must(run('docker', ['kill', box])); await must(run('docker', ['update', '--cpus', '0.1', box])); const begun = run('docker', ['start', box]);
      const reader = await until('it reads its changes back', async () => { for (let i = 0; i < 20; i += 1) { const v = await pid(/postgres: .*startup/); if (v) return v; await wait(20); } return 0; }, 60); process.kill(reader, 'SIGSTOP'); await begun; let start = await since();
      await until('told', () => alarm(/reading its changes back/, from), 90).catch(() => false); await wait(40000); const twice = S.alarms.slice(from).filter((a) => /reading its changes back/.test(a)).length;
      ok('WORSE one that reads its changes back is told, told again, and never cut off', twice > 1 && await since() === start, `${twice} times; ${said(from)}`);
      process.kill(reader, 'SIGCONT'); await must(run('docker', ['update', '--cpus', '4', box])); await again(from); ok('WORSE and it comes back by itself, whole', await marks(n) === 60001 && await since() === start);

      from = S.alarms.length; const conf = join(small, 'postgresql.auto.conf'), was = readFileSync(conf, 'utf8'); writeFileSync(conf, `${was}no_such_setting = 1\n`); process.kill(await pid(/config_file/), 'SIGKILL');
      const fell = await until('told', () => alarm(/falls over each time/, from), 100).catch(() => false); await wait(30000); ok('WORSE one that falls over each time is told as that', fell && !alarm(/changes back/, from), said(from)); writeFileSync(conf, was); await again(from, 150); ok('WORSE put right, it comes back by itself', await marks(n) === 60001);

      from = S.alarms.length; start = await since(); const filler = join(small, 'filler'); await run('dd', ['if=/dev/zero', `of=${filler}`, 'bs=64k']);
      const heard = await until('told', () => alarm(/"db"/, from), 90).catch(() => false); await wait(40000); const reads = (await dc(n, ['exec', '-T', 'db', 'psql', '-U', 'supabase_admin', '-d', 'postgres', '-qXAtc', 'select count(*) from public.play_marks'])).out.trim();
      ok('WORSE on a full disk it is told, and never started again: the game can still be read', heard && alarm(/takes no save.*disk is 100% full/, from) && reads === '60001' && await since() === start, `${said(from)}; read: ${reads.slice(0, 200)}`);
      rmSync(filler); await again(from); ok('WORSE with room again it saves again', await marks(n) === 60001 && await mark(n) !== '');
    } catch (e) { throw new Error(`${e.message}; the keeper said: ${told.slice(-900)}`); }
    finally { if (keeper) keeper.kill('SIGTERM'); if (!process.env.KEEP) await down('playw'); await run('umount', [small]); rmdirSync(small); rmSync(HERE + files[1], { force: true }); }
  },
  async RUSH() {
    const n = '.env.playr', box = 'playr-rest-1'; const e = env(n, { ...store, GATE_PORT: '8019', KEEP_PARTS: 'db rest' }); await up(n); await make(n, e.POSTGRES_PASSWORD, 5); await arrive(n, e); await must(dc(n, ['up', '-d', 'rest', 'gate', 'hunts', 'mail']));
    await sql(n, `create function public.play_heavy() returns int language sql volatile as 'select 1 from pg_sleep(2)'; alter function public.play_heavy() owner to postgres; grant execute on function public.play_heavy() to anon; alter role authenticator set pgrst.db_pre_request = ''; notify pgrst, 'reload config'; notify pgrst, 'reload schema'`);
    const ip = (await must(run('docker', ['inspect', box, '-f', '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}']))).trim(), ask = () => fetch(`http://${ip}:3000/rpc/play_heavy`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(20000) }).then(async (r) => { await r.text(); return r.status; }, () => 'cut off');
    let last; await until('the door', async () => (last = await ask()) === 200, 60).catch((x) => { throw new Error(`${x.message}, ${last}`); }); const since = async () => (await run('docker', ['inspect', box, '-f', '{{.State.StartedAt}}'])).out.trim(), start = await since(); let told = '', from = S.alarms.length;
    const keeper = spawn('sh', ['keep.sh', n], { cwd: HERE, env: { ...clean, KEEP_REST: '3', KEEP_AGAIN: '20' } }); keeper.stdout.on('data', (d) => { told += d; }); keeper.stderr.on('data', (d) => { told += d; });
    try {
      const stop = Date.now() + 75000, got = {}; await Promise.all(Array.from({ length: 100 }, async () => { while (Date.now() < stop) { const k = await ask(); got[k] = (got[k] || 0) + 1; if (k !== 200) await wait(1000); } }));
      ok('RUSH a door that is busy is never started again', got[504] > 0 && !got['cut off'] && await since() === start && S.alarms.length === from, `${JSON.stringify(got)}; ${S.alarms.slice(from).join(' | ') || 'no alarm'}`);
      await until('the door', async () => await ask() === 200, 60); from = S.alarms.length; const t = Date.now(); await must(run('docker', ['pause', box])); const back = await until('back', () => alarm(/"rest" answers again/, from), 150).catch(() => false);
      ok('RUSH a frozen one is', back && await since() !== start, `${((Date.now() - t) / 1000).toFixed(0)} s; ${S.alarms.slice(from).join(' | ')}`);
    } catch (x) { throw new Error(`${x.message}; the keeper said: ${told.slice(-900)}`); } finally { keeper.kill('SIGTERM'); }
  },
  async NEAR() {
    const n = '.env.playn', b = '.env.playo'; S.files.clear(); const e = env(n, store); await up(n); await make(n, e.POSTGRES_PASSWORD, 5); await must(dc(n, ['up', '-d', 'backup-take', 'backup-send'])); await until('first full copy', () => copiesIn() === 1); await sent(n); S.down = true;
    try {
      await mark(n); await wait(2000); const second = await sql(n, 'select now()'); await wait(1500); const last = await mark(n); const inside = () => readdirSync(join(NEARS, 'playn'), { recursive: true }).map(String); await until('kept here', () => inside().some((k) => k.endsWith(last)), 60);
      const open = inside().filter((k) => /\/(base\.tar\.gz|machine\.env|[0-9A-F]{24})$/.test(k)).filter((k) => readFileSync(join(NEARS, 'playn', k)).subarray(0, 4).toString() !== 'HRB1'); ok('NEAR nothing in it is open', open.length === 0, `${inside().length} names`);
      const key = { BACKUP_ENDPOINT: 'file:///near', BACKUP_NEAR: join(NEARS, 'playn'), BACKUP_PASSPHRASE: e.BACKUP_PASSPHRASE }; let want = await marks(n);
      for (const when of ['', second]) { env(b, { ...store, ...key }); const r = await run('sh', ['restore.sh', b, ...(when ? [when] : [])]); const m = r.code ? r.out.slice(-500) : await marks(b); ok(`NEAR with the store away ${when ? 'an earlier second' : 'everything'} comes back from it`, m === want, `${m} of ${want} marks; ${end(r)}`); await down('playo'); want -= 1; }
    } finally { S.down = false; }
  },
  async FRONT() {
    const pebble = process.env.PEBBLE; if (!pebble || !existsSync(pebble)) { ok('FRONT needs PEBBLE=<path>', false); return; }
    const n = '.env.playf', over = '.play-front.yml', dir = mkdtempSync(join(tmpdir(), 'hearthrise-front-')), f = (x) => join(dir, x), ssl = (...a) => execFileSync('openssl', a, { stdio: 'ignore' }), host = 'game.play.test';
    ssl('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=maker', '-keyout', f('ca.key'), '-out', f('ca.crt')); ssl('req', '-newkey', 'rsa:2048', '-nodes', '-subj', '/CN=pebble', '-keyout', f('p.key'), '-out', f('p.csr')); writeFileSync(f('ext'), 'subjectAltName=DNS:pebble');
    ssl('x509', '-req', '-in', f('p.csr'), '-CA', f('ca.crt'), '-CAkey', f('ca.key'), '-CAcreateserial', '-days', '2', '-extfile', f('ext'), '-out', f('p.crt'));
    writeFileSync(f('pebble.json'), JSON.stringify({ pebble: { listenAddress: '0.0.0.0:14000', managementListenAddress: '0.0.0.0:15000', certificate: '/p/p.crt', privateKey: '/p/p.key', httpPort: 80, tlsPort: 443, ocspResponderURL: '', externalAccountBindingRequired: false } })); copyFileSync(pebble, f('pebble')); chmodSync(f('pebble'), 0o755);
    writeFileSync(HERE + over, `services:\n  front:\n    volumes: [ "${f('ca.crt')}:/maker.crt:ro" ]\n    networks: { default: { aliases: [ ${host} ] } }\n`); const files = ['compose.yml', over];
    try {
      const e = env(n, { ...store, GATE_PORT: '8031', PUBLIC_HOST: host, COMPOSE_PROFILES: 'front', FRONT_HTTP: '8032', FRONT_HTTPS: '8033', FRONT_MORE: 'acme_ca https://pebble:14000/dir\n\tacme_ca_root /maker.crt' }); await up(n); await make(n, e.POSTGRES_PASSWORD, 5); await arrive(n, e);
      await sql(n, `create function public.play_who() returns text language sql volatile as $$ select current_setting('request.headers', true)::json ->> 'x-forwarded-for' $$; alter function public.play_who() owner to postgres; create function public.play_ip() returns text language sql volatile security definer as $$ select public.hr_request_ip() $$; alter function public.play_ip() owner to postgres; grant execute on function public.play_ip() to anon; grant execute on function public.play_who() to anon; notify pgrst, 'reload schema'`);
      await must(run('docker', ['run', '-d', '--name', 'playf-pebble', '--network', 'playf_default', '--network-alias', 'pebble', '-e', 'PEBBLE_VA_NOSLEEP=1', '-v', `${dir}:/p:ro`, 'node:24-bookworm-slim', '/p/pebble', '-config', '/p/pebble.json']));
      await must(dc(n, ['--profile', 'front', 'up', '-d', 'rest', 'gate', 'hunts', 'mail', 'front'], { files })); for (const v of ['a', 'b']) await must(run('docker', ['run', '-d', '--name', `playf-${v}`, '--network', 'playf_default', '--entrypoint', 'sleep', 'nginx:1.30-alpine', '900']));
      const root = await until('the maker answers', async () => { const r = await run('docker', ['exec', 'playf-a', 'curl', '-sk', 'https://pebble:15000/roots/0']); return /BEGIN CERT/.test(r.out) && r.out; }, 30); writeFileSync(f('root.crt'), root); for (const v of ['a', 'b']) await must(run('docker', ['cp', f('root.crt'), `playf-${v}:/root.crt`]));
      const ask = (v, ...a) => run('docker', ['exec', `playf-${v}`, 'curl', '-s', '--cacert', '/root.crt', '-m', '8', ...a]).then((r) => r.out), at = `https://${host}`, code = ['-o', '/dev/null', '-w', '%{http_code}'], key = ['-H', `apikey: ${e.PUBLISHABLE_KEY}`], who = [...key, '-X', 'POST', '-H', 'content-type: application/json', '-d', '{}', `${at}/rest/v1/rpc/play_who`];
      await until('the locked address', async () => await ask('a', ...code, `${at}/rest/v1/nothing_here`) === '401', 90); ok('FRONT it asked for a certificate, proved its name and has it', true, /issuer: (.*)/.exec(await ask('a', '-v', '--stderr', '-', '-o', '/dev/null', at))?.[1]);
      const plain = await ask('a', '-o', '/dev/null', '-w', '%{http_code} %{redirect_url}', `http://${host}/rest/v1/x`); ok('FRONT port 80 is sent on to it', plain === `308 ${at}/rest/v1/x`, plain);
      await until('the game behind it', async () => /^"/.test(await ask('a', ...who)), 60); const ip = async (v) => (await run('docker', ['inspect', `playf-${v}`, '-f', '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}'])).out.trim(), a = await ip('a'), b = await ip('b');
      const seen = [await ask('a', ...who), await ask('b', ...who), await ask('a', '-H', 'X-Forwarded-For: 203.0.113.9', '-H', 'X-Real-IP: 203.0.113.9', '-H', 'Forwarded: for=203.0.113.9', ...who)]; ok('FRONT the game sees each visitor\'s own address, whatever they claim', seen.join() === `"${a}","${b}","${a}"`, seen.join(' '));
      const lies = ['CF-Connecting-IP', 'cf-connecting-ip', 'CF_Connecting_IP', 'True-Client-IP'].flatMap((h) => ['-H', `${h}: 203.0.113.9`]), ip2 = await ask('a', ...lies, ...who.slice(0, -1), `${at}/rest/v1/rpc/play_ip`); ok('FRONT and the game\'s own question, "who is this?", can\'t be answered by the visitor', ip2 === `"${a}"`, `${ip2}, it is ${a}`);
      const ws = await ask('a', '--http1.1', '-m', '4', ...code, '-H', 'Connection: Upgrade', '-H', 'Upgrade: websocket', '-H', 'Sec-WebSocket-Version: 13', '-H', 'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==', `${at}/realtime/v1/websocket?apikey=${e.PUBLISHABLE_KEY}&vsn=1.0.0`); ok('FRONT live updates come through it', ws === '101', ws);
      const flood = run('docker', ['exec', 'playf-a', 'sh', '-c', `for i in $(seq 1 12); do curl -s --cacert /root.crt -m 20 -o /dev/null -w '%{http_code}\\n' -H 'X-Forwarded-For: 203.0.113.'$i ${key.map((x) => `'${x}'`).join(' ')} '${at}/rest/v1/nothing_here?n=[1-400]' & done; wait`]); const calm = []; for (let i = 0; i < 25; i += 1) { calm.push(await ask('b', ...code, ...who)); await wait(40); }
      const got = (await flood).out.trim().split('\n'), count = (x, c) => x.filter((y) => y === c).length; ok('FRONT one who floods is stopped, the next visitor isn\'t', count(got, '429') > got.length / 2 && count(calm, '200') === calm.length, `${count(got, '429')} of ${got.length} refused; the other: ${count(calm, '200')} of ${calm.length} answered`);
      const keeper = () => run('sh', ['-c', `env_file=${n}; . ./answers.sh; answers front && echo yes || echo no`], { env: { FRONT_CA: f('root.crt') } }).then((r) => r.out.trim()); const up1 = await keeper(); await run('docker', ['pause', 'playf-front-1']); const down1 = await keeper(); await run('docker', ['unpause', 'playf-front-1']); ok('FRONT the keeper asks it, certificate and all', up1 === 'yes' && down1 === 'no', `${up1}, ${down1}`);
    } catch (x) { throw new Error(`${x.message}; the front: ${(await run('docker', ['logs', '--tail', '12', 'playf-front-1'])).out.slice(-1200)}`); }
    finally { await run('docker', ['rm', '-f', 'playf-pebble', 'playf-a', 'playf-b']); await dc(n, ['--profile', 'front', 'down', '-v', '-t', '2'], { files }); rmSync(HERE + over, { force: true }); rmSync(dir, { recursive: true, force: true }); }
  },
  async SETUP() {
    const box = 'playg-box', dir = mkdtempSync(join(tmpdir(), 'hearthrise-setup-')), key = join(dir, 'k'), inside = (c, more) => run('docker', ['exec', box, 'sh', '-c', c], more), px = process.env.HTTPS_PROXY, ca = process.env.SSL_CERT_FILE || process.env.NODE_EXTRA_CA_CERTS;
    try {
      /* the packages come while the box still has the whole network; then it gets one of its own, and a stand-in that only writes down what was asked of apt */
      await must(run('docker', ['run', '-d', '--name', 'playg-make', '--network', 'host', '--entrypoint', 'sleep', 'ubuntu:24.04', '900'])); if (px) { await must(run('docker', ['cp', '-L', ca, 'playg-make:/ca.crt'])); await must(run('docker', ['exec', 'playg-make', 'sh', '-c', `sed -i 's#http://#https://#' /etc/apt/sources.list.d/ubuntu.sources; printf 'Acquire::https::Proxy "${px}";\nAcquire::https::CAInfo "/ca.crt";\n' > /etc/apt/apt.conf.d/99proxy`])); }
      await must(run('docker', ['exec', '-e', 'DEBIAN_FRONTEND=noninteractive', 'playg-make', 'sh', '-c', 'apt-get -qq update && apt-get -qqy install systemd systemd-sysv openssh-server sudo docker.io docker-compose-v2 ufw unattended-upgrades curl iproute2 python3 >/dev/null && mv /usr/bin/apt-get /usr/bin/apt-real && printf \'#!/bin/sh\\necho "$*" >> /asked\\n\' > /usr/bin/apt-get && chmod +x /usr/bin/apt-get'])); await must(run('docker', ['commit', 'playg-make', 'playg-image']));
      await must(run('docker', ['run', '-d', '--name', box, '--privileged', '--cgroupns=private', '--tmpfs', '/run', '--tmpfs', '/tmp', '-v', '/var/lib/docker', '--entrypoint', '/sbin/init', 'playg-image'])); await until('its init', async () => /running|degraded/.test((await inside('systemctl is-system-running')).out), 60);
      await must(inside(`mkdir -p /srv/game && useradd -m -s /bin/bash -G sudo ubuntu 2>/dev/null; echo 'ubuntu:made-up-word' | chpasswd; echo 'PasswordAuthentication yes' > /etc/ssh/sshd_config.d/50-cloud-init.conf; systemctl restart ssh.socket ssh 2>/dev/null; true`)); await must(run('docker', ['cp', `${HERE}.`, `${box}:/srv/game/`]));
      const lock = (after = '') => inside(`${after && `UNDO_AFTER=${after} `}sh /srv/game/setup.sh lock`), same = async () => (await inside('ls /asked /etc/ssh/sshd_config.d/00-hearthrise.conf /var/lib/hearthrise 2>/dev/null')).out.trim() === '' && /inactive/.test((await inside('ufw status')).out), untouched = async (name, why, x) => ok(`SETUP ${name}: nothing is touched`, x.code === 1 && why.test(x.out) && /Nothing was changed/.test(x.out) && await same(), x.out.trim());
      await untouched('without a key', /nobody who may become root/, await lock());
      execFileSync('ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-f', key]); const line = readFileSync(`${key}.pub`, 'utf8').trim(), put = async (text) => must(inside(`mkdir -p ~ubuntu/.ssh && echo '${text}' > ~ubuntu/.ssh/authorized_keys && chown -R ubuntu: ~ubuntu/.ssh && chmod 700 ~ubuntu/.ssh && chmod 600 ~ubuntu/.ssh/authorized_keys`));
      const ip = (await must(run('docker', ['inspect', box, '-f', '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}']))).trim(), enter = (...a) => run('ssh', ['-o', 'StrictHostKeyChecking=no', '-o', 'UserKnownHostsFile=/dev/null', '-o', 'ConnectTimeout=6', '-o', 'BatchMode=yes', '-o', 'IdentitiesOnly=yes', ...a]), mine = (c = 'echo in') => enter('-i', key, `ubuntu@${ip}`, c), words = async () => /password/.test((await enter('-o', 'PubkeyAuthentication=no', `ubuntu@${ip}`, 'true')).out);
      await put(line.slice(0, 50)); const cut = await mine(); await inside(`logger -t sshd 'Accepted publickey for ubuntu from 203.0.113.9 port 1 ssh2'`); await untouched('a key cut short, and somebody else\'s word for it', /nobody who may become root/, await lock()); await put(line); ok('SETUP the whole key opens it', cut.code !== 0 && (await mine()).code === 0);
      const sshd = (text) => inside(`${text ? `printf '${text}\\n' > /etc/ssh/sshd_config.d/90-host.conf` : 'rm -f /etc/ssh/sshd_config.d/90-host.conf'}; systemctl daemon-reload; systemctl restart ssh.socket ssh 2>/dev/null; true`);
      await sshd('Port 2222'); await untouched('sign-in on another port', /port 2222/, await lock()); await sshd('Match User ubuntu\\n  PasswordAuthentication yes'); await untouched('passwords let in for one user', /90-host\.conf: *PasswordAuthentication yes/, await lock()); await sshd('');
      await inside('passwd -l ubuntu'); await untouched('a user who can never become root', /nobody who may become root/, await lock()); await inside('passwd -u ubuntu');
      await inside('(python3 -m http.server 5432 >/dev/null 2>&1 &) ; (python3 -m http.server 443 >/dev/null 2>&1 &)'); await wait(1500); const open = (p) => new Promise((res) => { const c = connect({ host: ip, port: p, timeout: 2500 }); c.on('connect', () => { c.destroy(); res('open'); }); c.on('timeout', () => { c.destroy(); res('silent'); }); c.on('error', () => res('no one there')); }); const wide = await open(5432), before = await words();
      /* nobody confirms: everything is as it was, also when the machine starts again meanwhile */
      let r = await lock('12s'); const shut1 = !await words() && await open(5432) === 'silent'; await until('undone', async () => await words() && await open(5432) === 'open', 40).then(() => ok('SETUP a lock nobody confirms undoes itself', r.code === 0 && shut1, r.out), (x) => ok('SETUP a lock nobody confirms undoes itself', false, x.message)); r = await inside('sh /srv/game/setup.sh confirm'); ok('SETUP confirmed too late, it says so', r.code === 1 && /was undone/.test(r.out), r.out.trim());
      r = await lock('25s'); await must(run('docker', ['restart', '-t', '5', box])); await until('its init again', async () => /running|degraded/.test((await inside('systemctl is-system-running')).out), 60); const still = !await words(); await until('undone', words, 60).then(() => ok('SETUP and after a restart too', r.code === 0 && still, r.out), (x) => ok('SETUP and after a restart too', false, x.message));
      await inside('(python3 -m http.server 5432 >/dev/null 2>&1 &) ; (python3 -m http.server 443 >/dev/null 2>&1 &)'); await wait(1000);
      r = await lock('20s'); const early = await inside('sh /srv/game/setup.sh confirm'), sudo = 'echo made-up-word | sudo -S -p "" sh /srv/game/setup.sh', yes = await mine(`${sudo} confirm`); ok('SETUP an old window can\'t confirm, a new sign-in can', early.code === 1 && /proves nothing/.test(early.out) && yes.code === 0 && /The lock stays/.test(yes.out), `${early.out.trim()}; ${yes.out.trim()}`); await wait(22000); const again = await lock();
      ok('SETUP confirmed, it stays, and a second run finds nothing to do', r.code === 0 && again.code === 0 && /locked already/.test(again.out), again.out.trim()); const asked = (await inside('cat /asked')).out; ok('SETUP it asked for the updates and its parts', /upgrade/.test(asked) && /docker\.io docker-compose-v2 ufw unattended-upgrades/.test(asked));
      const after = await words(), me = await mine(); await inside('mkdir -p /root/.ssh && cp /home/ubuntu/.ssh/authorized_keys /root/.ssh/'); const asRoot = await enter('-i', key, `root@${ip}`, 'echo in');
      ok('SETUP passwords were taken before, and never after; the key opens it, and never as root', before && !after && me.code === 0 && /in/.test(me.out) && asRoot.code !== 0);
      const shut = [await open(22), await open(443), await open(5432)]; ok('SETUP only its own ports answer', wide === 'open' && shut.join() === 'open,open,silent', `22 ${shut[0]}, 443 ${shut[1]}, 5432 ${wide} before and ${shut[2]} after`);
      await must(inside(`printf "STACK='none'\\nALARM_URL='http://127.0.0.1:9'\\n" > /srv/game/.env.game`)); r = await inside('sh /srv/game/setup.sh keeper .env.game'); const pid = async () => (await inside('systemctl show -p MainPID --value hearthrise-keep')).out.trim(), one = await pid(); await inside(`kill -9 ${one}`); await wait(8000); const two = await pid(); ok('SETUP the keeper is a service, and comes back when it dies', r.code === 0 && Number(two) > 1 && two !== one, `${r.out.trim()}; ${one}, then ${two}`);
    } finally { await run('docker', ['rm', '-fv', box, 'playg-make']); await run('docker', ['rmi', '-f', 'playg-image']); rmSync(dir, { recursive: true, force: true }); }
  },
  async ALONE() {
    const n = '.env.playx', h = '.env.playh', box = 'playh-hunts-1', dir = mkdtempSync(join(tmpdir(), 'hearthrise-link-')), f = (x) => join(dir, x), ssl = (...a) => execFileSync('openssl', a, { stdio: 'ignore' }); let keeper, told = '';
    try {
      const e = env(n, store); await up(n); await make(n, e.POSTGRES_PASSWORD, 5); await arrive(n, e); await sql(n, 'update public.hr_tick_config set enabled = true where id');   // as live has it
      /* the database elsewhere: it answers under a full name, with a certificate of its own maker, as Supabase's does */
      ssl('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=maker', '-keyout', f('ca.key'), '-out', f('ca.crt')); ssl('req', '-newkey', 'rsa:2048', '-nodes', '-subj', '/CN=db', '-keyout', f('db.key'), '-out', f('db.csr')); writeFileSync(f('ext'), 'subjectAltName=DNS:db.far.test');
      ssl('x509', '-req', '-in', f('db.csr'), '-CA', f('ca.crt'), '-CAkey', f('ca.key'), '-CAcreateserial', '-days', '2', '-extfile', f('ext'), '-out', f('db.crt'));
      for (const x of ['db.crt', 'db.key']) { await must(run('docker', ['cp', f(x), `playx-db-1:/var/lib/postgresql/data/${x}`])); await must(run('docker', ['exec', '-u', '0', 'playx-db-1', 'sh', '-c', `chown postgres: /var/lib/postgresql/data/${x}; chmod 600 /var/lib/postgresql/data/${x}`])); }
      await sql(n, `alter system set ssl_cert_file = 'db.crt'`); await sql(n, `alter system set ssl_key_file = 'db.key'`); await sql(n, `alter system set ssl = on`); await sql(n, 'select pg_reload_conf()');
      env(h, { STACK: 'playh', KEEP_SETUP: 'hunts.yml', KEEP_PARTS: 'hunts', HR_ENGINE_DB_URL: `postgres://hr_engine_login:${e.ENGINE_PASSWORD}@db.far.test:6543/postgres?sslmode=verify-full`, SUPABASE_URL: 'https://made-up.example.test', DB_CA: f('ca.crt'), HUNT_PORT: '8027', ALARM_URL: `${STORE}/alarm`, KEEP_HEARTBEAT_URL: `${STORE}/beat` });
      await must(run('docker', ['network', 'create', 'playx_far'])); await must(run('docker', ['network', 'connect', '--alias', 'db.far.test', 'playx_far', 'playx-db-1'])); await must(dc(h, ['up', '-d'], { files: ['hunts.yml'] })); await must(run('docker', ['network', 'connect', 'playx_far', box]));
      keeper = spawn('sh', ['keep.sh', h], { cwd: HERE, env: { ...clean, KEEP_REST: '3', KEEP_AGAIN: '20' } }); keeper.stdout.on('data', (d) => { told += d; }); keeper.stderr.on('data', (d) => { told += d; });
      S.beats = 0; await until('all is well', () => S.beats > 1, 90); const [held, locked] = (await sql(n, `select (select count(*) from public.hunt_host where lease_until > now()) || ' ' || (select bool_and(s.ssl) from pg_stat_ssl s join pg_stat_activity a using (pid) where a.usename = 'hr_engine_login')`)).split(' ');
      ok('ALONE it has the hunts, over a locked link alone, and the outside hears that all is well', held === '1' && locked === 'true', `lease ${held}, locked ${locked}`);
      const since = async () => (await run('docker', ['inspect', box, '-f', '{{.State.StartedAt}}'])).out.trim(), start = await since(); let from = S.alarms.length; await must(run('docker', ['pause', 'playx-db-1']));
      const dark = await until('told', () => alarm(/can't reach its database/, from), 120).catch(() => false); S.beats = 0; await wait(12000); ok('ALONE its database gone: told as that, not started again, and no "all is well"', dark && await since() === start && S.beats === 0, S.alarms.slice(from).join(' | '));
      await must(run('docker', ['unpause', 'playx-db-1'])); await until('fixed', () => alarm(/"hunts" answers again/, from), 90); ok('ALONE and it goes on by itself', true);
      from = S.alarms.length; await must(run('docker', ['pause', box])); await until('fixed', () => alarm(/"hunts" answers again/, from), 120); ok('ALONE frozen, it is started again', await since() !== start, S.alarms.slice(from).join(' | '));
    } catch (e) { throw new Error(`${e.message}; the keeper said: ${told.slice(-900)}; the program: ${(await run('docker', ['logs', '--tail', '15', box])).out.slice(-900)}`); }
    finally { if (keeper) keeper.kill('SIGTERM'); if (existsSync(HERE + h)) await dc(h, ['down', '-v', '-t', '2'], { files: ['hunts.yml'] }); if (existsSync(HERE + n)) await run('docker', ['network', 'disconnect', '-f', 'playx_far', 'playx-db-1']); await run('docker', ['network', 'rm', 'playx_far']); rmSync(dir, { recursive: true, force: true }); }
  },
  async UPDATE() {
    const n = '.env.playm', old = '.play-old.yml'; S.files.clear(); const e = env(n, { ...store, GATE_PORT: '8018' }); writeFileSync(HERE + old, OLD); await up(n, ['compose.yml', old]); await make(n, e.POSTGRES_PASSWORD, 40);
    await arrive(n, e); await must(dc(n, ['up', '-d'], { files: ['compose.yml', old] })); await until('first full copy', () => copiesIn() === 1); await mark(n); const was = await sql(n, 'show server_version');
    const real = readFileSync(HERE + 'compose.yml', 'utf8'); let r0 = await run('sh', ['update.sh', n, 'apply']); ok('UPDATE refuses without a setup to go back to', r0.code === 1 && /no setup to go back to/.test(r0.out), r0.out.trim());
    try {   /* the machine as it stood on the older versions */
      writeFileSync(HERE + 'compose.yml', real.replaceAll(/supabase\/postgres:\S+/g, 'supabase/postgres:17.6.1.111').replace(/supabase\/gotrue:\S+/, 'supabase/gotrue:v2.200.0')); r0 = await run('sh', ['update.sh', n, 'good']); ok('UPDATE notes the old setup', r0.code === 0, r0.out.trim());
      writeFileSync(HERE + 'compose.yml', real.replace(/command: \[postgres, -c,/, 'command: [postgres, -c, no_such_setting=1, -c,'));
      let r = await run('sh', ['update.sh', n, 'apply']); ok('UPDATE a version that does not start goes back', r.code === 1 && /back on the old versions/.test(r.out) && await marks(n) === 1, end(r));
      const good = readFileSync(HERE + '.good.playm.yml', 'utf8'), kept = () => readFileSync(HERE + '.good.playm.yml', 'utf8') === good;
      writeFileSync(HERE + 'compose.yml', real.replace('services/hunt-host/main.mjs', 'services/hunt-host/no-such.mjs')); r = await run('sh', ['update.sh', n, 'apply']); ok('UPDATE a dead hunt program goes back, and is never noted as good', r.code === 1 && /back on the old versions/.test(r.out) && kept(), end(r));
      writeFileSync(HERE + 'compose.yml', real.replace(/( +)(image: supabase\/gotrue:\S+.*)/, '$1$2\n$1entrypoint: ["/bin/false"]')); r = await run('sh', ['update.sh', n, 'apply']); const s2 = Number(/after (\d+) s/.exec(r.out)?.[1]); ok('UPDATE a sign-in that never starts goes back soon', r.code === 1 && s2 < 90 && kept(), end(r));
      /* the update itself is killed while it replaces the parts, and the new database during its first start */
      writeFileSync(HERE + 'compose.yml', real); const half = spawn('setsid', ['sh', 'update.sh', n, 'apply'], { cwd: HERE, env: clean, stdio: 'ignore' }); await until('the database replaced', () => execFileSync('docker', ['ps', '-a', '--filter', 'name=^playm-db-1$', '--format', '{{.Image}}']).toString().includes('17.12'), 200); await run('pkill', ['-9', '-f', `update.sh ${n} apply`]); await run('pkill', ['-9', '-f', `env-file ${n} --profile backup up`]); half.kill('SIGKILL'); await until('it is dead', async () => (await run('docker', ['kill', '-s', 'KILL', 'playm-db-1'])).code === 0, 20).catch(() => {}); await wait(3000);
    } finally { writeFileSync(HERE + 'compose.yml', real); }
    const r = await run('sh', ['update.sh', n, 'apply']); ok('UPDATE in place, after one that was killed halfway', r.code === 0 && /good setup goes up first/.test(r.out) && await marks(n) === 1 && /^17\.12/.test(await sql(n, 'show server_version')), `${was} to ${await sql(n, 'show server_version')}; ${r.out.trim().split('\n').slice(0, 9).join(' | ')}`);
    const torn = await dc(n, ['exec', '-T', 'db', 'psql', '-U', 'supabase_admin', '-d', 'postgres', '-qXAt', '-v', 'ON_ERROR_STOP=1'], { input: `create extension if not exists amcheck; with b as materialized (select i.indexrelid as x from pg_index i join pg_class c on c.oid = i.indexrelid join pg_am a on a.oid = c.relam where a.amname = 'btree' and c.relkind = 'i' and c.relpersistence <> 't' and i.indisvalid) select count(bt_index_check(x, true)::text) || ' of ' || count(*) from b;` });
    ok('UPDATE no broken index', torn.code === 0, torn.out.trim());
  },
  async TABS() {
    const n = '.env.playw', o = '.env.playx', page0 = 8792, site = `http://127.0.0.1:${page0}`, R = fileURLToPath(new URL('../', import.meta.url)); const a = env(n, { ...store, GATE_PORT: '8014', SITE_URL: site, PUBLIC_URL: 'http://gate:8080' }), b = env(o, { ...store, GATE_PORT: '8015', SITE_URL: site, PUBLIC_URL: 'http://gate:8080' });
    await Promise.all([up(n), up(o)]); await make(n, a.POSTGRES_PASSWORD, 3); await arrive(n, a); await must(dc(n, ['up', '-d', 'rest', 'gate', 'hunts', 'mail', 'functions'])); await must(dc(o, ['up', '-d', 'rest', 'gate', 'mail', 'functions']));
    await sql(n, `update hr_flags set enabled = false where key = 'closed_mode'; insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, confirmation_token, recovery_token, email_change_token_new, email_change)
      values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', 'tab@example.test', extensions.crypt('made-up-pass-1', extensions.gen_salt('bf')), now(), now(), now(), '{"provider":"email","providers":["email"]}', '{}', '', '', '', '');
      insert into auth.identities (id, user_id, provider_id, provider, identity_data, created_at, updated_at) select gen_random_uuid(), id, id::text, 'email', jsonb_build_object('sub', id, 'email', email), now(), now() from auth.users where email = 'tab@example.test';
      insert into public.account_quests (user_id, quest_id, slot, paid) select u.id, q.quest_id, 0, '{0,1,2,3}' from auth.users u, public.hr_quests q where u.email = 'tab@example.test' on conflict do nothing;`);
    /* the site, as Pages serves it: every file of one version, with that version's address in it */
    let port = 8014, key = a.PUBLISHABLE_KEY, version = /version: *'([\d.]+)'/.exec(readFileSync(`${R}src/build-info.js`, 'utf8'))[1]; const old = version, T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', woff2: 'font/woff2' };
    const web = createServer((q, r) => { const p = decodeURIComponent(q.url.split('?')[0]), kind = p.split('.').at(-1); if (p.includes('..')) return r.end(); try { let f = readFileSync(R + p); if (kind === 'html' || kind === 'js') f = f.toString().replaceAll('wss://nezapsylztqbbwuwembx.supabase.co', `ws://127.0.0.1:${port}`).replaceAll('https://nezapsylztqbbwuwembx.supabase.co', `http://127.0.0.1:${port}`).replaceAll('sb_publishable_0nx0mXKTfnU01UM4ZESflQ_RjYBEUU9', key).replaceAll(`'${old}'`, `'${version}'`).replaceAll(`?v=${old}`, `?v=${version}`);
      r.writeHead(200, { 'content-type': T[kind] || 'application/octet-stream' }); r.end(f); } catch { r.writeHead(404); r.end(); } }).listen(page0, '127.0.0.1');
    const { chromium } = createRequire('/home/user/')('playwright'), browser = await chromium.launch({ args: ['--no-proxy-server'] }), g = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage(), seen = { 8014: 0, 8015: 0 }; let loads = 0;
    g.on('response', (r) => { const u = new URL(r.url()); if (r.status() < 300 && r.request().method() === 'POST' && u.pathname.startsWith('/rest/') && seen[u.port] !== undefined) seen[u.port] += 1; }); g.on('load', () => { loads += 1; }); g.setDefaultTimeout(60000);
    try {
      await g.goto(`${site}/play.html?ui=iron`); await g.fill('input[name=email]', 'tab@example.test'); await g.fill('input[name=password]', 'made-up-pass-1'); await g.keyboard.press('Enter'); const name = g.getByPlaceholder('3 to 20 characters'); await name.fill('Tabitha'); await wait(1500); await g.getByText('Enter Hearthrise').click(); await g.waitForSelector('#panel-world .world-stage canvas'); await wait(4000); for (let i = 0; i < 2; i += 1) { await g.keyboard.press('Escape'); await wait(500); }
      if (process.env.SHOTS) await g.screenshot({ path: `${process.env.SHOTS}/tab-1-before.png` });
      const env2 = { NO_PROXY: '*', MOVE_FROM: url(n, 'postgres', a.POSTGRES_PASSWORD), MOVE_TO: url(o, 'postgres', b.POSTGRES_PASSWORD), MOVE_REPLACE: 'yes' }, move = (what, e = {}) => must(run('node', ['move.mjs', what], { env: { ...env2, ...e } }));
      await sql(n, `insert into public.play_marks default values`); await move('close'); const t = Date.now(), at = seen[8014]; await move('copy'); await wait(10000);
      const words = await g.evaluate(() => document.body.innerText); if (process.env.SHOTS) await g.screenshot({ path: `${process.env.SHOTS}/tab-2-closed.png` });
      const same = await run('node', ['move.mjs', 'check'], { env: { ...env2 } }); ok('TABS an open page saves nothing in a closed game, and both sides are the same', same.code === 0 && seen[8014] === at, `${seen[8014] - at} answers since; ${end(same)}`); ok('TABS it says so', /Connection lost|Updating|unavailable/.test(words));
      await move('arrive', { HUNTS_AT: 'http://hunts:8787/functions/v1/hr-accrue', ENGINE_PASSWORD: b.ENGINE_PASSWORD, TICK_SECRET: b.TICK_SECRET }); await must(dc(o, ['up', '-d', 'hunts'])); await until('the new home answers', async () => (await page(8015, b.PUBLISHABLE_KEY, 'hr_no_such_thing')).code === 404, 90);
      port = 8015; key = b.PUBLISHABLE_KEY; version = '9.9.9'; const l = loads, t2 = Date.now(); await g.waitForSelector('.new-version-reload', { timeout: 240000 }); ok('TABS with a window left open it asks for one press', loads === l, `${((Date.now() - t2) / 1000).toFixed(0)} s after the new version was out`); await g.keyboard.press('Escape'); const t3 = Date.now(); await until('the page in its new home', () => seen[8015] > 2, 420); await wait(8000); if (process.env.SHOTS) await g.screenshot({ path: `${process.env.SHOTS}/tab-3-after.png` });
      const there = await g.evaluate(() => document.body.innerText); ok('TABS chat and the live line come back too', await until('chat', async () => !/Connection lost/.test(await g.evaluate(() => document.body.innerText)), 60).catch(() => false)); ok('TABS the page is in the new place by itself, still signed in', loads > l && /Tabitha/.test(there) && seen[8014] === at, `${((Date.now() - t3) / 1000 - 8).toFixed(0)} s after the last key, with nothing open`);
    } catch (e) { if (process.env.SHOTS) await g.screenshot({ path: `${process.env.SHOTS}/tab-x.png` }); throw e; } finally { await browser.close(); web.close(); web.closeAllConnections(); }
  },
  async BACK() {
    const n = '.env.playn', o = '.env.playo', old = '.play-old.yml'; writeFileSync(HERE + old, OLD); const a = env(n, { ...store, GATE_PORT: '8016' }), b = env(o, store); await Promise.all([up(n), up(o, ['compose.yml', old])]);
    await make(n, a.POSTGRES_PASSWORD, 35); await make(o, b.POSTGRES_PASSWORD, 7); await mark(n); await mark(n); await mark(n); await mark(o);
    /* the target is as a hosted project is: its own size of lock table, and postgres is no superuser */
    await must(dc(o, ['exec', '-T', 'db', 'sh', '-c', 'true'], { files: ['compose.yml', old] })); const M = await import('../services/one-machine/move.mjs').catch(() => null); if (!M) throw new Error('move.mjs');
    const from = url(n, 'postgres', a.POSTGRES_PASSWORD), to = url(o, 'postgres', b.POSTGRES_PASSWORD), boss = url(n, 'supabase_admin', a.POSTGRES_PASSWORD), noProxy = { NO_PROXY: '*' };
    const move = (what, e = {}) => run('node', ['move.mjs', what], { env: { ...noProxy, MOVE_FROM: from, MOVE_TO: to, MOVE_REPLACE: 'yes', ...e } }), face = async () => JSON.stringify(await M.reading(to)), whole = await face(), same = async () => { const now = await face(); if (now !== whole) { const a = JSON.parse(whole), b = JSON.parse(now); console.log('       changed there:', Object.keys({ ...a, ...b }).filter((k) => a[k] !== b[k]).slice(0, 6).join(' | ').slice(0, 600)); } return now === whole; };
    const door = await sql(o, `select datacl::text || coalesce(shobj_description(oid, 'pg_database'), '') from pg_database where datname = 'postgres'`);
    let r = await move('close', { MOVE_FROM: to }); ok('BACK the older Supabase closes first', r.code === 0, r.out.trim());
    r = await move('copy'); ok('BACK an open source is refused, nothing touched', r.code === 1 && /still open/.test(r.out) && await same(), end(r).trim());
    r = await move('copy', { MOVE_FROM: boss, MOVE_REHEARSE: 'yes' }); ok('BACK the wrong login is refused, nothing touched', r.code === 1 && /supabase_admin/.test(r.out) && await same(), end(r).trim());
    await sql(n, `update cron.job set active = true where jobid = (select min(jobid) from cron.job); set role postgres; create function public.play_save() returns int language sql volatile security definer set search_path = public as 'insert into public.play_marks default values returning id'; grant execute on function public.play_save() to anon;`);
    await must(dc(n, ['up', '-d', 'rest', 'gate', 'hunts'])); const save = () => page(8016, a.PUBLISHABLE_KEY, 'play_save'); await until('the page saves', async () => (await save()).code === 200);
    r = await move('close'); const kept = await marks(n), tries = []; for (let i = 0; i < 24; i += 1) { tries.push((await save()).code); await wait(500); }
    ok('BACK a closed source takes no save from an open page', r.code === 0 && !tries.includes(200) && await marks(n) === kept, `${r.out.trim()}; answers ${[...new Set(tries)].join(', ')}; ${await marks(n) - kept} saves got in`);
    let saved = true; try { await sql(n, `set role postgres; insert into public.play_marks default values`); } catch { saved = false; } ok('BACK a closed source takes no save', r.code === 0 && !saved, r.out.trim());
    await sql(n, `begin; set transaction read write; update cron.job set command = command || ' ' where jobid = (select max(jobid) from cron.job); create function public.play_break() returns int language sql as 'select 1'; alter function public.play_break() owner to supabase_admin; commit;`);
    r = await move('copy'); ok('BACK a break halfway leaves the older game whole', r.code === 1 && await same(), r.out.trim().replace(/\s+/g, ' ').slice(-300)); await sql(n, 'begin; set transaction read write; drop function public.play_break(); commit;');
    r = await move('copy'); ok('BACK the game arrives', r.code === 0, end(r).slice(0, 700)); r = await move('check'); ok('BACK every row is the same on both sides', r.code === 0, r.out.trim().split('\n').slice(-6).join(' | ').slice(0, 700));
    await sql(n, 'begin; set transaction read write; create table public.play_gone (id int); drop table public.play_gone; insert into public.play_marks (pad) values (null); delete from public.play_marks where pad is null; commit;'); r = await move('check'); ok('BACK a source written to after it closed is told', r.code === 1 && /after it was closed/.test(r.out), end(r)); r = await move('copy'); ok('BACK and is not copied', r.code === 1 && /after it was closed/.test(r.out), end(r).trim());
    r = await move('arrive', { HUNTS_AT: 'https://made-up.example.test/functions/v1/hr-accrue', HUNT_PROGRAM: 'no', SAVE_POOLS: '8', ENGINE_PASSWORD: b.ENGINE_PASSWORD, TICK_SECRET: b.TICK_SECRET }); let open = true; try { await sql(o, 'insert into public.play_marks default values'); } catch { open = false; }
    ok('BACK the older Supabase is the game again: open, its jobs on, nothing left aside', r.code === 0 && open && await sql(o, `select (select count(*) from cron.job where active) || ' ' || (select count(*) from pg_namespace where nspname like 'hraside%') || ' ' || (select save_pools from hr_tick_config)`) === '52 0 8', r.out.trim());
    ok('BACK its door is as it was', await sql(o, `select datacl::text || coalesce(shobj_description(oid, 'pg_database'), '') from pg_database where datname = 'postgres'`) === door, door);
    r = await move('open'); let again = true; try { await sql(n, `insert into public.play_marks default values`); } catch { again = false; } ok('BACK the source opens again', r.code === 0 && again, r.out.trim());
    const back = await until('the page saves again', async () => (await save()).code === 200, 90).catch(() => false); ok('BACK and the page saves in it again', !!back, await sql(n, `select datacl::text || ' ' || coalesce(shobj_description(oid, 'pg_database'), 'no note') || ' ' || (select count(*) from cron.job where active) from pg_database where datname = 'postgres'`));
  },
};
const OLD = 'services:\n' + [['db', 'supabase/postgres:17.6.1.111'], ['backup-take', 'supabase/postgres:17.6.1.111'], ['auth', 'supabase/gotrue:v2.200.0']].map(([s, i]) => `  ${s}:\n    image: ${i}\n`).join('');
try { for (const [name, f] of Object.entries(parts)) if (!only.length || only.includes(name)) { try { await f(); } catch (e) { ok(`${name} played to its end`, false, e.message.slice(0, 1200)); } if (!process.env.KEEP) for (const s of stacks) await down(s); } }
finally {
  if (!process.env.KEEP) { for (const s of stacks) await down(s); for (const f of [...envs, '.play-old.yml', '.good.playm.yml']) rmSync(HERE + f, { force: true }); }
  S.close(); rmSync(NEARS, { recursive: true, force: true });
}
console.log(bad ? `${bad} wrong` : 'all as it should be'); process.exit(bad ? 1 : 0);
