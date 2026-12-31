#!/usr/bin/env node
// ============================================================================
// tests/one-machine-play.mjs — THE SIX FAULTS OF THE DEC 31 REVIEW, PLAYED ON REAL PARTS (Docker; not in CI: it takes a machine of its own, a few minutes).
//   node tests/one-machine-play.mjs <a file that makes the game in an empty Supabase database> [RESTORE] [PLACE] [AWAY] [LOCK] [UPDATE] [BACK]
//   RESTORE  two full copies: back to a second before the newer one, and to one after it; a second with no copy is refused at once
//   PLACE    the database lets go of the backup's place: it takes a new one by itself, a full copy follows, the alarm says so and then that it is over
//   AWAY     the store is away: the disk stops filling at its limit, the alarm comes, nothing already read is lost, and it goes on by itself
//   LOCK     the machine's key can't delete a backup (a store that would let it is told); from the recovery file alone the machine comes back with its keys
//   UPDATE   17.6 to today's version in place, timed; a version that does not answer goes back
//   BACK     today's machine to an older Supabase that holds an older game: the wrong login, an open source and a break halfway each leave that game whole; then it arrives whole
// The store (tools/lib/locked-store.mjs) behaves as Cloudflare R2 documents its bucket locks: 409 on a delete or an overwrite. Everything is made here and removed after.
// ============================================================================
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { lockedStore } from '../tools/lib/locked-store.mjs';
import { makeKeys, recovery } from '../services/one-machine/machine.mjs';

const HERE = fileURLToPath(new URL('../services/one-machine/', import.meta.url)), [game, ...only] = process.argv.slice(2);
if (!game || !existsSync(game)) { console.error('one-machine-play.mjs <game.sql> [RESTORE PLACE AWAY LOCK UPDATE BACK]'); process.exit(2); }
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), t0 = Date.now(); let bad = 0;
const ok = (name, yes, why = '') => { console.log(`${((Date.now() - t0) / 1000).toFixed(0).padStart(4)} s ${yes ? '✓' : '✗'} ${name}${why !== '' ? `: ${why}` : ''}`); if (!yes) bad += 1; };
const HOST = execFileSync('docker', ['network', 'inspect', 'bridge', '-f', '{{(index .IPAM.Config 0).Gateway}}']).toString().trim();

const S = await lockedStore(HOST), STORE = S.url;

const envs = [], stacks = new Set(), clean = { PATH: process.env.PATH, HOME: process.env.HOME };
const env = (name, more = {}) => { const o = { ENV_FILE: name, ...makeKeys('http://gate:8080', 'http://127.0.0.1:1'), STACK: name.slice(5), ...more }; writeFileSync(HERE + name, Object.entries(o).map(([k, v]) => `${k}='${v}'`).join('\n') + '\n', { mode: 0o600 }); envs.push(name); stacks.add(o.STACK); return o; };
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
    create table public.play_marks (id serial primary key, at timestamptz default clock_timestamp(), pad text); alter table public.play_marks owner to postgres;`);
};
const mark = (name, pad = 0) => sql(name, `insert into public.play_marks (pad) select string_agg(md5(random()::text), '') from generate_series(1, ${Math.max(1, Math.round(pad * 32768))}); select pg_walfile_name(pg_current_wal_insert_lsn()); select pg_switch_wal();`).then((r) => r.split('\n')[0]);
const marks = async (name) => Number(await sql(name, 'select count(*) from public.play_marks'));
const copiesIn = () => [...S.files.keys()].filter((k) => k.endsWith('/whole')).length, changesIn = () => [...S.files.keys()].filter((k) => k.startsWith('wal/')).length;
/* never "a few seconds later": the store holds the very file this mark is in */
const sent = async (name, s = 120) => { const f = await mark(name); await until(`${f} in the store`, () => S.files.has(`wal/${f}`), s); };
const alarm = (re, from = 0) => S.alarms.slice(from).some((a) => re.test(a)), log = (name, who) => dc(name, ['logs', '--no-log-prefix', who]).then((r) => r.out);
const store = { BACKUP_ENDPOINT: STORE, BACKUP_BUCKET: 'game', BACKUP_KEY: 'writer', BACKUP_SECRET: 'w', RESTORE_KEY: 'reader', RESTORE_SECRET: 'r', ALARM_URL: `${STORE}/alarm`, HEARTBEAT_URL: `${STORE}/beat`, BACKUP_REST: '1', PG_SHARED: '128MB' };
const down = async (stack) => { const e = envs.find((n) => n.slice(5) === stack); if (e && existsSync(HERE + e)) await dc(e, ['down', '-v', '-t', '2']); };

const parts = {
  async RESTORE() {
    const a = env('.env.playa', store); await up('.env.playa'); await make('.env.playa', a.POSTGRES_PASSWORD, 40); await must(dc('.env.playa', ['up', '-d', 'backup-take', 'backup-send', 'backup-watch']));
    await until('first full copy', () => copiesIn() === 1); await mark('.env.playa'); await mark('.env.playa'); await wait(1500); const between = await sql('.env.playa', 'select now()'); await wait(1500); await mark('.env.playa');
    await wait(1000); await must(dc('.env.playa', ['exec', '-T', 'backup-take', 'touch', '/backup/ask/now'])); await until('second full copy', () => copiesIn() === 2);
    await mark('.env.playa'); await wait(1500); const after = await sql('.env.playa', 'select now()'); await wait(1500); await sent('.env.playa');
    const back = async (stack, when) => { env(`.env.${stack}`, { ...store, BACKUP_PASSPHRASE: a.BACKUP_PASSPHRASE }); const r = await run('sh', ['restore.sh', `.env.${stack}`, ...(when ? [when] : [])]); const m = r.code ? r.out.slice(-600) : await marks(`.env.${stack}`); await down(stack); return [m, r.out.trim().split('\n').at(-1)]; };
    let [m, line] = await back('playb', between); ok('RESTORE to before the newer full copy', m === 2, `${m} of 2 marks; ${line}`);
    [m, line] = await back('playc', after); ok('RESTORE to after it', m === 4, `${m} of 4 marks; ${line}`);
    [m, line] = await back('playd'); ok('RESTORE to the last change', m === 5, `${m} of 5 marks; ${line}`);
    env('.env.playe', { ...store, BACKUP_PASSPHRASE: a.BACKUP_PASSPHRASE }); const r = await run('sh', ['restore.sh', '.env.playe', '2026-01-01 00:00:00+00']); ok('RESTORE refuses a second with no copy', r.code === 1 && /no full copy had ended/.test(r.out) && (await run('docker', ['volume', 'inspect', 'playe_data'])).code !== 0, r.out.trim().split('\n').at(-1));
  },
  async PLACE() {
    const n = '.env.playf'; S.files.clear(); const e = env(n, { ...store, BACKUP_PLACE: '64MB' }); await up(n); await make(n, e.POSTGRES_PASSWORD, 5); await must(dc(n, ['up', '-d', 'backup-take', 'backup-send', 'backup-watch']));
    await until('first full copy', () => copiesIn() === 1); await mark(n); await wait(3000); await must(dc(n, ['stop', '-t', '2', 'backup-take']));
    for (let i = 0; i < 9; i += 1) await mark(n, 8); await sql(n, 'checkpoint;'); await until('the place is lost', async () => await sql(n, `select wal_status from pg_replication_slots where slot_name = 'backup'`) === 'lost' || (await sql(n, 'checkpoint;'), false), 60);
    const from = S.alarms.length, c = copiesIn(); await must(dc(n, ['start', 'backup-take'])); await until('a full copy after the hole', () => copiesIn() > c, 90); await sent(n);
    ok('PLACE lost, taken again by itself', await sql(n, `select wal_status from pg_replication_slots where slot_name = 'backup'`) === 'reserved'); await wait(65000);
    ok('PLACE the hole is told, even when it closed at once', alarm(/missed some changes/, from), S.alarms.slice(from).join(' | '));
    env('.env.playg', { ...store, BACKUP_PASSPHRASE: e.BACKUP_PASSPHRASE }); const want = await marks(n); const r = await run('sh', ['restore.sh', '.env.playg']); ok('PLACE a restore afterward has everything', !r.code && await marks('.env.playg') === want, r.out.trim().split('\n').at(-1)); await down('playg');
  },
  async AWAY() {
    const n = '.env.playh'; let n2 = 0; S.files.clear(); const e = env(n, { ...store, BACKUP_PLACE: '128MB', BACKUP_DISK_MB: '60' }); await up(n); await make(n, e.POSTGRES_PASSWORD, 5); await must(dc(n, ['up', '-d', 'backup-take', 'backup-send']));
    await until('first full copy', () => copiesIn() === 1); await mark(n); await wait(3000);
    S.down = true; const size = async () => Number((await must(dc(n, ['exec', '-T', 'backup-take', 'du', '-sm', '/backup']))).split('\t')[0]); let top = 0;
    for (let i = 0; i < 24; i += 1) { await mark(n, 8); top = Math.max(top, await size()); } await wait(3000); top = Math.max(top, await size());
    ok('AWAY the disk stops filling', top < 60 + 20 && /NO ROOM/.test(await log(n, 'backup-take')), `${top} MB at most with a limit of 60, after 24 changes of 16 MB`);
    const held = await marks(n); S.down = false; const c = copiesIn(), t = Date.now(); const k = changesIn(); await until('sending again', () => changesIn() > k, 60); ok('AWAY it sends again by itself', true, `${((Date.now() - t) / 1000).toFixed(0)} s after the store was back`);
    await until('a new full copy if the place was lost', async () => copiesIn() > c || !/hole here/.test(await log(n, 'backup-take')), 120); await sent(n, 180);
    env('.env.playi', { ...store, BACKUP_PASSPHRASE: e.BACKUP_PASSPHRASE }); const r = await run('sh', ['restore.sh', '.env.playi']); ok('AWAY a restore afterward has everything', !r.code && (n2 = await marks('.env.playi')) === held + 1, `${n2} of ${held + 1} marks; ${r.out.trim().split('\n').slice(-2).join(' | ')}`); await down('playi');
  },
  async LOCK() {
    const n = '.env.playj'; S.files.clear(); S.locked = true; const e = env(n, store); await up(n); await make(n, e.POSTGRES_PASSWORD, 5); await must(dc(n, ['up', '-d', 'backup-take', 'backup-send'])); await until('first full copy', () => copiesIn() === 1); await sent(n);
    await until('the lock is asked', async () => /backups_are_locked/.test(await log(n, 'backup-send')), 60); const before = S.files.size;
    const thief = await must(dc(n, ['exec', '-T', 'backup-send', 'node', '--input-type=module', '-e', `const b = await import('/backup.mjs'); let gone = 0; for (const o of await b.list('')) { await b.store('DELETE', o.key).then(() => { gone += 1; }, () => {}); await b.store('PUT', o.key, { body: 'x', size: 1 }).then(() => { gone += 1; }, () => {}); } console.log(gone);`]));
    ok('LOCK the machine\'s own key deletes and writes over nothing', thief.trim() === '0' && S.files.size >= before, `${S.files.size} files, ${thief.trim()} harmed`);
    writeFileSync(HERE + '.env.playk', recovery(readFileSync(HERE + n, 'utf8')).replace(/^STACK=.*$/m, "STACK='playl'") + "GATE_PORT='8019'\n", { mode: 0o600 }); envs.push('.env.playk'); stacks.add('playl');
    const r = await run('sh', ['restore.sh', '.env.playk']); envs.push('.env.playl'); const got = existsSync(HERE + '.env.playl') ? readFileSync(HERE + '.env.playl', 'utf8') : '';
    ok('LOCK the machine comes back from the recovery file alone, with its keys', !r.code && ['PUBLISHABLE_KEY', 'JWT_KEYS', 'JWT_SECRET', 'BACKUP_PASSPHRASE'].every((k) => got.includes(`${k}='${e[k]}'`)) && got.includes("STACK='playl'") && await marks('.env.playl') === 1, r.out.trim().split('\n').at(-1));
    await down('playl'); S.locked = false; await must(dc(n, ['exec', '-T', 'backup-send', 'rm', '-f', '/backup/state/lock'])); await until('an open bucket is told', async () => /CAN_BE_DELETED/.test(await log(n, 'backup-send')), 60); const from = S.alarms.length; await must(dc(n, ['up', '-d', 'backup-watch'])); await until('the alarm', () => alarm(/can be deleted/, from), 60); ok('LOCK a bucket without a lock raises the alarm', true, S.alarms.at(-1)); S.locked = true;
  },
  async UPDATE() {
    const n = '.env.playm', old = '.play-old.yml'; S.files.clear(); const e = env(n, { ...store, GATE_PORT: '8018' }); writeFileSync(HERE + old, OLD); await up(n, ['compose.yml', old]); await make(n, e.POSTGRES_PASSWORD, 40);
    await must(dc(n, ['up', '-d', 'db', 'auth', 'realtime', 'rest', 'gate', 'backup-take', 'backup-send'], { files: ['compose.yml', old] })); await until('first full copy', () => copiesIn() === 1); await mark(n); const was = await sql(n, 'show server_version');
    const real = readFileSync(HERE + 'compose.yml', 'utf8'); let r0 = await run('sh', ['update.sh', n, 'apply']); ok('UPDATE refuses without a setup to go back to', r0.code === 1 && /no setup to go back to/.test(r0.out), r0.out.trim());
    try {   /* the machine as it stood on the older versions */
      writeFileSync(HERE + 'compose.yml', real.replaceAll(/supabase\/postgres:\S+/g, 'supabase/postgres:17.6.1.111').replace(/supabase\/gotrue:\S+/, 'supabase/gotrue:v2.200.0')); r0 = await run('sh', ['update.sh', n, 'good']); ok('UPDATE notes the old setup', r0.code === 0, r0.out.trim());
      writeFileSync(HERE + 'compose.yml', real.replace(/command: \[postgres, -c,/, 'command: [postgres, -c, no_such_setting=1, -c,'));
      let r = await run('sh', ['update.sh', n, 'apply']); ok('UPDATE a version that does not start goes back', r.code === 1 && /back on the old versions/.test(r.out) && await marks(n) === 1, r.out.trim().split('\n').slice(-2).join(' | '));
    } finally { writeFileSync(HERE + 'compose.yml', real); }
    const r = await run('sh', ['update.sh', n, 'apply']); ok('UPDATE in place', r.code === 0 && await marks(n) === 1 && /^17\.12/.test(await sql(n, 'show server_version')), `${was} to ${await sql(n, 'show server_version')}; ${r.out.trim().split('\n').slice(1).join(' | ')}`);
const torn = await run('docker', ['exec', '-i', 'playm-db-1', 'psql', '-U', 'supabase_admin', '-d', 'postgres', '-qXAt', '-v', 'ON_ERROR_STOP=1'], { input: `create extension if not exists amcheck; with b as materialized (select i.indexrelid as x from pg_index i join pg_class c on c.oid = i.indexrelid join pg_am a on a.oid = c.relam where a.amname = 'btree' and c.relkind = 'i' and c.relpersistence <> 't' and i.indisvalid) select count(bt_index_check(x, true)::text) || ' of ' || count(*) from b;` });
    ok('UPDATE no broken index', torn.code === 0, torn.out.trim());
  },
  async BACK() {
    const n = '.env.playn', o = '.env.playo', old = '.play-old.yml'; writeFileSync(HERE + old, OLD); const a = env(n, store), b = env(o, store); await Promise.all([up(n), up(o, ['compose.yml', old])]);
    await make(n, a.POSTGRES_PASSWORD, 35); await make(o, b.POSTGRES_PASSWORD, 7); await mark(n); await mark(n); await mark(n); await mark(o);
    /* the target is as a hosted project is: its own size of lock table, and postgres is no superuser */
    await must(dc(o, ['exec', '-T', 'db', 'sh', '-c', 'true'], { files: ['compose.yml', old] })); const M = await import('../services/one-machine/move.mjs').catch(() => null); if (!M) throw new Error('move.mjs');
    const from = url(n, 'postgres', a.POSTGRES_PASSWORD), to = url(o, 'postgres', b.POSTGRES_PASSWORD), boss = url(n, 'supabase_admin', a.POSTGRES_PASSWORD), noProxy = { NO_PROXY: '*' };
    const move = (what, e = {}) => run('node', ['move.mjs', what], { env: { ...noProxy, MOVE_FROM: from, MOVE_TO: to, MOVE_REPLACE: 'yes', ...e } }), face = async () => JSON.stringify(await M.reading(to)), whole = await face(), same = async () => { const now = await face(); if (now !== whole) { const a = JSON.parse(whole), b = JSON.parse(now); console.log('       changed there:', Object.keys({ ...a, ...b }).filter((k) => a[k] !== b[k]).slice(0, 6).join(' | ').slice(0, 600)); } return now === whole; };
    let r = await move('copy'); ok('BACK an open source is refused, nothing touched', r.code === 1 && /still open/.test(r.out) && await same(), r.out.trim().split('\n').at(-1).trim());
    r = await move('copy', { MOVE_FROM: boss, MOVE_REHEARSE: 'yes' }); ok('BACK the wrong login is refused, nothing touched', r.code === 1 && /supabase_admin/.test(r.out) && await same(), r.out.trim().split('\n').at(-1).trim());
    r = await move('close'); let saved = true; try { await sql(n, `set role postgres; insert into public.play_marks default values`); } catch { saved = false; } ok('BACK a closed source takes no save', r.code === 0 && !saved, r.out.trim());
    await sql(n, `begin; set transaction read write; update cron.job set command = command || ' ' where jobid = (select max(jobid) from cron.job); create function public.play_break() returns int language sql as 'select 1'; alter function public.play_break() owner to supabase_admin; commit;`);
    r = await move('copy'); ok('BACK a break halfway leaves the older game whole', r.code === 1 && await same(), r.out.trim().replace(/\s+/g, ' ').slice(-300)); await sql(n, 'begin; set transaction read write; drop function public.play_break(); commit;');
    r = await move('copy'); ok('BACK the game arrives', r.code === 0, r.out.trim().split('\n').slice(-2).join(' | ').slice(0, 700)); r = await move('check'); ok('BACK every row is the same on both sides', r.code === 0, r.out.trim().split('\n').slice(-6).join(' | ').slice(0, 700));
    r = await move('arrive', { HUNTS_AT: 'https://made-up.example.test/functions/v1/hr-accrue', HUNT_PROGRAM: 'no', SAVE_POOLS: '8', ENGINE_PASSWORD: b.ENGINE_PASSWORD, TICK_SECRET: b.TICK_SECRET }); let open = true; try { await sql(o, 'insert into public.play_marks default values'); } catch { open = false; }
    ok('BACK the older Supabase is the game again: open, its jobs on, nothing left aside', r.code === 0 && open && await sql(o, `select (select count(*) from cron.job where active) || ' ' || (select count(*) from pg_namespace where nspname like 'hraside%') || ' ' || (select save_pools from hr_tick_config)`) === '52 0 8', r.out.trim());
    r = await move('open'); let again = true; try { await sql(n, `insert into public.play_marks default values`); } catch { again = false; } ok('BACK the source opens again', r.code === 0 && again, r.out.trim());
  },
};
const OLD = 'services:\n' + [['db', 'supabase/postgres:17.6.1.111'], ['backup-take', 'supabase/postgres:17.6.1.111'], ['auth', 'supabase/gotrue:v2.200.0']].map(([s, i]) => `  ${s}:\n    image: ${i}\n`).join('');
try { for (const [name, f] of Object.entries(parts)) if (!only.length || only.includes(name)) { try { await f(); } catch (e) { ok(`${name} played to its end`, false, e.message.slice(0, 1200)); } if (!process.env.KEEP) for (const s of stacks) await down(s); } }
finally {
  if (!process.env.KEEP) { for (const s of stacks) await down(s); for (const f of [...envs, '.play-old.yml', '.good.playm.yml']) rmSync(HERE + f, { force: true }); }
  S.close();
}
console.log(bad ? `${bad} wrong` : 'all as it should be'); process.exit(bad ? 1 : 0);
