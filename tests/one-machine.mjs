#!/usr/bin/env node
// ============================================================================
// tests/one-machine.mjs — THE WHOLE-SERVER COPY'S OWN PROMISES THAT NEED NO DOCKER (services/one-machine).
//   LOCK     a backup file opens to the same bytes; one changed bit, a cut end, another passphrase or another file's name refuses it, and leaves nothing behind
//   AWAY     the move tool refuses a database that is not on this machine, whichever side names it, before it connects to anything
//   KEYS     the visitor's pass opens with the public keys alone, the private key is in no public setting, and two machines share no secret
//   SIGNUP   the game's own check on a new account is switched on, and it is told the caller's true address, never one the caller wrote
//   SEND     nothing is deleted from the store; a file already there and locked counts as sent; the .env goes with each full copy; a store that lets a delete through is noted
//   PICK     a restore starts from a full copy that had ENDED by the asked second, never simply the newest; a second before them all, in the future or without a zone is refused
//   FEED     a restore hears "there is none" only from the store itself: while the store is away it waits, and a hole with newer changes after it is noted
//   WATCH    each way a backup can stop is told: store away, no change, no full copy, a hole, no lock, no room, a full disk; never without somebody to tell
//   LINES    two machines never mix: one that finds another's backups sends nothing until it takes over; the older one then stands aside; a restore reads one line
//   KEEP     what the keeper does with each answer (the same on real parts: one-machine-play.mjs KEEP and WORSE)
//   RECOVERY the recovery file holds the reading key, never the writing one
// The move, the restore and the page itself are played on the private copy (tests/one-machine-play.mjs).
// ============================================================================
import { spawnSync } from 'node:child_process';
import { createPublicKey, verify } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lockedStore } from '../tools/lib/locked-store.mjs';
import { makeKeys, recovery } from '../services/one-machine/machine.mjs';
import { PASSWORD_MIN_LENGTH } from '../src/data/account-rules.js';

process.env.BACKUP_PASSPHRASE = 'made up for this test';
const here = (p) => fileURLToPath(new URL(p, import.meta.url)), backup = '../services/one-machine/backup.mjs';
const { lock, unlock } = await import(backup);
let bad = 0; const ok = (name, yes, why = '') => { console.log(`${yes ? '✓' : '✗'} ${name}${yes ? '' : `: ${why}`}`); if (!yes) bad += 1; };
const refuses = async (f) => { try { await f(); return false; } catch { return true; } };
const dir = mkdtempSync(join(tmpdir(), 'one-machine-')), at = (n) => join(dir, n);
try {
  const data = Buffer.from(Array.from({ length: 300000 }, (_, i) => (i * 7919) % 251));
  writeFileSync(at('a'), data); await lock(at('a'), at('a.locked'), 'wal/A'); await unlock(at('a.locked'), at('b'), 'wal/A');
  ok('LOCK a backup file opens to the same bytes', readFileSync(at('b')).equals(data));
  const locked = readFileSync(at('a.locked')), broken = async (bytes, name = 'wal/A', m = { unlock }) => { writeFileSync(at('x'), bytes); return (await refuses(() => m.unlock(at('x'), at('y'), name))) && !existsSync(at('y')) && !existsSync(at('y.part')); };
  const flip = Buffer.from(locked); flip[locked.length >> 1] ^= 1;
  ok('LOCK one changed bit refuses', await broken(flip));
  ok('LOCK a cut end refuses', await broken(locked.subarray(0, locked.length - 40)));
  ok('LOCK another file\'s name refuses', await broken(locked, 'wal/B'));
  process.env.BACKUP_PASSPHRASE = 'another'; ok('LOCK another passphrase refuses', await broken(locked, 'wal/A', await import(backup + '?other')));

  const near = 'postgres://postgres:x@127.0.0.1:1/postgres', far = 'postgres://postgres:x@db.example.com:5432/postgres';
  for (const [side, env] of [['from', { MOVE_FROM: far, MOVE_TO: near }], ['to', { MOVE_FROM: near, MOVE_TO: far }]]) for (const what of ['copy', 'check', 'arrive']) {
    const r = spawnSync(process.execPath, [here('../services/one-machine/move.mjs'), what], { env: { PATH: process.env.PATH, ...env }, encoding: 'utf8', timeout: 20000 });
    ok(`AWAY ${what} refuses a far database (${side})`, r.status === 2 && /not cleared/.test(r.stderr), `exit ${r.status} ${r.stderr}`);
  }
  const name = 'a'.repeat(20), live = /https:\/\/([a-z0-9]+)\.supabase\.co/.exec(readFileSync(here('../src/net/supabase-bootstrap.js'), 'utf8'))[1], to = (host, user = 'postgres', tail = '?sslmode=verify-full', port = 5432) => `postgres://${user}:x@${host}:${port}/postgres${tail}`;
  const allowed = (url, practice = name, ca = true) => { const r = spawnSync(process.execPath, [here('../services/one-machine/move.mjs'), 'nothing'], { env: { PATH: process.env.PATH, MOVE_TO: url, MOVE_PRACTICE: practice, ...(ca && { DB_CA: '/x', NODE_EXTRA_CA_CERTS: '/dev/null' }) }, encoding: 'utf8', timeout: 20000 }); return r.status === 0; };
  ok('PRACTICE the project named on purpose is let in, over a proven link', allowed(to(`db.${name}.supabase.co`)) && allowed(to('aws-0-us-east-1.pooler.supabase.com', `postgres.${name}`)));
  const shut = [[to(`db.${live}.supabase.co`), live], [to(`db.${live}.supabase.co`)], [to('aws-0-us-east-1.pooler.supabase.com', `postgres.${live}`), live], [to('aws-0-us-east-1.pooler.supabase.com', `postgres.${live}`)], [to(`db.${'b'.repeat(20)}.supabase.co`)], [to(`db.${name}.supabase.co`), ''],
    [to(`db.${name}.supabase.co`, 'postgres', '')], [to(`db.${name}.supabase.co`, 'postgres', '?sslmode=require')], [to(`db.${name}.supabase.co`), name, false], [to(`db.${name}.supabase.co.example.com`)]].filter((a) => allowed(...a));
  ok('PRACTICE live never is, nor another, nor an unproven link', shut.length === 0, shut.map((a) => a[0]).join(' '));
  const engine = (v) => { const r = spawnSync(process.execPath, [here('../services/one-machine/move.mjs'), 'engine'], { env: { PATH: process.env.PATH, ...(v && { ENGINE_HASH: v }) }, encoding: 'utf8', timeout: 60000 }); return [r.status, r.stdout + r.stderr]; };
  const mine = /\b[0-9a-f]{64}\b/.exec(spawnSync(process.execPath, [here('../tools/pack-edge.mjs'), 'hr-accrue', '--hash'], { encoding: 'utf8', timeout: 60000 }).stdout)?.[0], same = engine(mine), other1 = engine('a'.repeat(64)), unsaid = engine('');
  ok('ENGINE the move goes on with the very engine the game runs, and with no other', same[0] === 0 && other1[0] === 1 && /the game runs aaaaaaaaaaaa/.test(other1[1]) && unsaid[0] === 1 && /ENGINE_HASH is needed/.test(unsaid[1]), [same, other1, unsaid].map((x) => x.join(' ').trim()).join(' | '));

  const k = makeKeys('http://gate:8080', 'http://127.0.0.1:1'), other = makeKeys('http://gate:8080', 'http://127.0.0.1:1');
  const pub = JSON.parse(k.JWT_JWKS).keys.find((x) => x.kty === 'EC'), priv = JSON.parse(k.JWT_KEYS).find((x) => x.kty === 'EC'), [h, p, s] = k.ANON_JWT.split('.');
  ok('KEYS the visitor\'s pass opens with the public key', verify('SHA256', Buffer.from(`${h}.${p}`), { key: createPublicKey({ key: pub, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url')) && JSON.parse(Buffer.from(p, 'base64url')).role === 'anon');
  ok('KEYS the private key is in one setting alone', Object.entries(k).filter(([, v]) => v.includes(priv.d)).map(([n]) => n).join() === 'JWT_KEYS');
  ok('KEYS two machines share no secret', Object.keys(k).filter((n) => k[n] === other[n]).join() === 'PUBLIC_URL,SITE_URL');

  const compose = readFileSync(here('../services/one-machine/compose.yml'), 'utf8'), gate = readFileSync(here('../services/one-machine/gate.conf.template'), 'utf8');
  ok('SIGNUP the game checks every new account', /^ +GOTRUE_HOOK_BEFORE_USER_CREATED_ENABLED: "true"$/m.test(compose) && /^ +GOTRUE_HOOK_BEFORE_USER_CREATED_URI: pg-functions:\/\/postgres\/public\/hr_signup_gate$/m.test(compose));
  for (const f of ['compose.yml', 'hunts.yml']) {
    const part = readFileSync(here('../services/one-machine/' + f), 'utf8').split('\n  hunts:')[1].split('\n\n')[0], sees = [...part.matchAll(/^ +- "?(\S+?):\/\S*:ro/gm)].map((m) => m[1]);
    ok(`SHUT ${f}: the hunt program sees the engine's files alone, as nobody special`, sees.length >= 5 && sees.every((v) => /^\.\.\/\.\.\/(package\.json|node_modules\/postgres|services\/hunt-host|src|supabase\/functions\/hr-accrue)$|^\$\{DB_CA/.test(v)) && !/volumes: \[/.test(part) && /user: node/.test(part) && /read_only: true/.test(part) && /cap_drop: \[ALL\]/.test(part) && /mem_limit/.test(part), sees.join(' '));
  }
  ok('SIGNUP passwords are held to the rule the page says', compose.includes(`GOTRUE_PASSWORD_MIN_LENGTH: ${PASSWORD_MIN_LENGTH}\n`) && compose.includes('GOTRUE_PASSWORD_HIBP_ENABLED: "true"\n'));
  const told = [...gate.matchAll(/X-Forwarded-For ([^;]+);/g)].map((m) => m[1]);
  ok('SIGNUP the address is the true one', told.length > 0 && told.every((v) => v === '$remote_addr'), told.join());
  const blocks = gate.split('\n').reduce((all, l) => (/^ *location /.test(l) ? all.push(l) : (all[all.length - 1] += `\n${l}`), all), ['']), own = blocks.filter((b) => /proxy_set_header/.test(b)), bare = own.filter((b) => !/CF-Connecting-IP "";/.test(b));
  ok('SIGNUP the address the game believes first never comes from a visitor', own.length >= 3 && bare.length === 0, bare.map((b) => b.trim().split('\n')[0]).join() || `${own.length} places`);

  const S = await lockedStore(), B = at('machine'); Object.assign(process.env, { BACKUP_AT: B, BACKUP_ENDPOINT: S.url, BACKUP_BUCKET: 'game', BACKUP_KEY: 'writer', BACKUP_SECRET: 'w', ALARM_URL: `${S.url}/alarm`, HEARTBEAT_URL: `${S.url}/beat`, MACHINE_ENV: at('env') });
  const m = await import(backup + '?here'), print = console.log, hush = async (f) => { console.log = () => {}; try { return await f(); } finally { console.log = print; } }, soon = (ms) => new Promise((r) => setTimeout(r, ms));
  try {
    writeFileSync(at('env'), "JWT_SECRET='x'\n"); for (const d of ['wal', 'left', 'base/20261230-090000', 'base/20261231-090000', 'state']) mkdirSync(join(B, d), { recursive: true });
    for (const [c, ended] of [['20261230-090000', '20261230-090500'], ['20261231-090000', '20261231-090500']]) { writeFileSync(join(B, 'base', c, 'base.tar.gz'), 'game'); writeFileSync(join(B, 'base', c, 'ended'), ended); }
    const seg = (n) => `0000000100000000000000${n}`, file = (n) => writeFileSync(join(B, 'wal', seg(n)), `changes ${n}`), line = () => readFileSync(join(B, 'state', 'line'), 'utf8'), key = (n) => `line/${line()}/wal/${seg(n)}`, copy = (c) => `line/${line()}/base/${c}`; file('01'); file('02'); file('04');
    await hush(() => m.send({ rounds: 1 }));
    ok('SEND changes and full copies leave, and nothing stays behind', ['01', '02', '04'].every((n) => S.files.has(key(n))) && S.files.has(`${copy('20261231-090000')}/whole`) && m.waiting(B).length === 0);
    ok('SEND the .env goes with each full copy, locked', S.files.has(`${copy('20261231-090000')}/machine.env`) && !S.files.get(`${copy('20261231-090000')}/machine.env`).body.includes('JWT_SECRET'));
    ok('SEND a locked store is noted', /^on /.test(readFileSync(join(B, 'state', 'lock'), 'utf8')));
    /* a stop between sending and noting it: the store's list is read before the file is there, so the store itself answers 409 */
    const was = S.files.get(key('02')).body, there = S.files.get(key('02')), at2 = key('02'); S.files.delete(at2); S.late = () => { S.files.set(at2, there); }; file('02'); await hush(() => m.send({ rounds: 1 })); ok('SEND a file already there counts as sent, though the store refuses it', S.refused > 0 && m.waiting(B).length === 0 && S.files.get(at2).body === was, `${S.refused} refused, ${m.waiting(B).length} waiting`);
    const held = [...S.files.keys()]; writeFileSync(join(B, 'state', 'lock'), 'on 0'); S.locked = false; await hush(() => m.send({ rounds: 1 })); S.locked = true;
    ok('SEND a store that lets a delete through is noted, and no backup is ever deleted', /^off /.test(readFileSync(join(B, 'state', 'lock'), 'utf8')) && held.filter((k) => !/\/probe\//.test(k)).every((k) => S.files.has(k)));

    const pick = async (t) => m.pick(t, dir).then((r) => r.copy, (e) => e.message);
    ok('PICK the newest without a time', await pick() === '20261231-090000'); ok('PICK an earlier second takes the earlier copy', await pick('2026-12-31 08:00:00+00') === '20261230-090000');
    /* the clock of these copies is fixed in the past of any run after Dec 31, 2026, 09:06 UTC */
    ok('PICK a second while the newer copy was being taken too', await pick('2026-12-31 09:03:00+00') === '20261230-090000'); ok('PICK the very second a copy ended is too early for it', await pick('2026-12-31 09:05:00+00') === '20261230-090000' && await pick('2026-12-31 09:05:01+00') === '20261231-090000'); ok('PICK the asked zone counts', await pick('2026-12-31 03:06:00-06') === '20261231-090000');
    for (const [t, why] of [['2026-12-01 00:00:00+00', /no full copy had ended/], ['2099-01-01 00:00:00+00', /not happened/], ['2026-12-31 08:00:00', /zone/], ['yesterday', /not a time/]]) ok(`PICK refuses ${t}`, why.test(await pick(t)), await pick(t));

    const R = at('restore'); mkdirSync(join(R, 'ask'), { recursive: true }); mkdirSync(join(R, 'wal')); writeFileSync(join(R, 'line'), line()); let stop = false;
    const ask = (x) => writeFileSync(join(R, 'ask', x), ''), none = (x) => existsSync(join(R, 'ask', `${x}.none`)), here = (x) => existsSync(join(R, 'wal', x)), when = async (f) => { for (let i = 0; i < 100 && !f(); i += 1) await soon(100); return f(); };
    S.down = true; const feeding = hush(() => m.feed(R, { until: () => stop })); ask(seg('01')); await soon(1500); const early = none(seg('01')) || here(seg('01')); S.down = false;
    const came = await when(() => here(seg('01'))) && readFileSync(join(R, 'wal', seg('01')), 'utf8') === 'changes 01'; ask(seg('03')); const holed = await when(() => none(seg('03'))) && existsSync(join(R, 'hole')) && readFileSync(join(R, 'hole'), 'utf8') === seg('03'); stop = true; await feeding;
    ok('FEED waits while the store is away, then brings the file', !early && came); ok('FEED "there is none" with newer ones after it is a hole', holed);

    /* two machines, one bucket */
    const L1 = line(), B2 = at('machine2'), other2 = async (f) => { process.env.BACKUP_AT = B2; try { return await f(await import(backup + '?second')); } finally { process.env.BACKUP_AT = B; } }; for (const d of ['wal', 'base', 'state']) mkdirSync(join(B2, d), { recursive: true });
    const second = await other2(async (x) => x), count = () => S.files.size, held2 = count(); writeFileSync(join(B2, 'wal', seg('09')), 'changes of the second'); await hush(() => second.send({ rounds: 1 }));
    ok('LINES a machine that finds another\'s backups sends nothing', count() === held2 && readFileSync(join(B2, 'state', 'aside'), 'utf8') === 'other');
    const L2 = await hush(() => second.takeOver()); await hush(() => second.send({ rounds: 1 })); ok('LINES told to take over, it sends under its own name', L2 > L1 && S.files.has(`line/${L2}/wal/${seg('09')}`) && !existsSync(join(B2, 'state', 'aside')));
    file('0A'); const before2 = count(); await hush(() => m.send({ rounds: 1 })); ok('LINES the older machine stands aside', count() === before2 && readFileSync(join(B, 'state', 'aside'), 'utf8') === 'newer' && m.waiting(B).length === 1);
    const passed = await m.pick('', dir); ok('LINES a newer line without a full copy yet is passed over, and named', passed.line === L1 && passed.newer === L2); for (const c of ['20261231-100000']) { mkdirSync(join(B2, 'base', c)); writeFileSync(join(B2, 'base', c, 'base.tar.gz'), 'game'); writeFileSync(join(B2, 'base', c, 'ended'), '20261231-100100'); } await hush(() => second.send({ rounds: 1 }));
    const [new1, old1] = [await m.pick('', dir), await m.pick('2026-12-31 09:30:00+00', dir)]; ok('LINES the newest restore is the newer line\'s; a second before it began is the older one\'s', new1.line === L2 && old1.line === L1 && !new1.newer && !old1.newer);
    process.env.BACKUP_AT = B;

    const H = 3600000, now = Date.parse('2026-12-31T12:00:00Z'), fine = { now, began: now - 48 * H, store: now, change: now - 60000, copy: now - 3 * H, lock: `on ${now - H}`, disk: 40 }, ids = (x) => m.judge({ ...fine, ...x }).map(([id]) => id).join();
    ok('WATCH all well says nothing', ids({}) === '');
    for (const [name, x, want] of [['the store away', { store: now - 11 * 60000 }, 'store'], ['no change for 11 minutes', { change: now - 11 * 60000 }, 'change'], ['never a change', { change: 0 }, 'change'], ['no full copy for 27 hours', { copy: now - 27 * H }, 'copy'], ['a hole', { gap: `20261231-110000 ${seg('05')}` }, 'gap'], ['out of date', { aside: 'newer', change: 0 }, 'aside'],
      ['no lock', { lock: `off ${now}` }, 'lock'], ['a lock nobody asked about', { lock: '' }, 'lock'], ['no room', { full: true }, 'room'], ['a full disk', { disk: 71 }, 'disk']]) ok(`WATCH ${name}`, ids(x) === want, ids(x));
    const since = { gap: `20261231-080000 ${seg('05')}`, whole: now - 2 * H }; ok('WATCH a hole is not over with the full copy alone', ids({ ...since, change: now - 2 * H - 1000, name: seg('07'), began: now - H }) !== '' && m.judge({ ...fine, ...since, change: now - 60000, name: seg('04') }).some(([id]) => id === 'gap'));
    ok('WATCH a hole is over once a full copy and a change after it are in', ids({ ...since, name: seg('07') }) === '');
    rmSync(join(B, 'state', 'aside'), { force: true }); let t = Date.now(); S.down = true; S.alarms.length = 0; S.beats = 0; await hush(() => m.watch({ rounds: 80, rest: 0, clock: () => (t += 20000) })); S.down = false;
    const away = S.alarms.filter((a) => /not answered/.test(a)).length; ok('WATCH the store away is told, and again once an hour', away >= 1 && away <= 3, `${away} times`); ok('WATCH no heartbeat while something is wrong', S.beats === 0, `${S.beats}`);
    delete process.env.ALARM_URL; ok('WATCH does not run with nobody to tell', await refuses(() => m.watch({ rounds: 1 })));
  } finally { S.close(); }

  const fake = at('bin'), did = at('did'), keepEnv = here('../services/one-machine/.env.keeptest'); mkdirSync(fake); writeFileSync(keepEnv, "STACK='keeptest'\nALARM_URL='http://127.0.0.1:1'\n");
  writeFileSync(join(fake, 'docker'), `#!/bin/sh\ncase "$*" in *pg_isready*) echo "$SAYS"; exit 1;; *'-qXAtc select 1') exit $READS;; inspect*) if [ -n "$FALLS" ]; then printf 'x\\nx\\n' >> '${did}.n'; wc -l < '${did}.n'; else echo 0; fi;;  ps*) echo box;; restart*) echo restart >> '${did}';; exec*) exit 1;; esac\n`, { mode: 0o755 }); writeFileSync(join(fake, 'curl'), `#!/bin/sh\necho "$*" >> '${did}'\n`, { mode: 0o755 });
  try {
    for (const [name, x, want, words] of [['a silent database is started again', {}, true, /stopped answering/], ['one still reading its changes back is left to it', { SAYS: '127.0.0.1:6543 - rejecting connections' }, false, /changes back/], ['one that answers a read is never started again', { READS: '0' }, false, /takes no save/], ['one that falls over each time is told as that', { FALLS: 'yes' }, false, /falls over/]]) {
      writeFileSync(did, ''); spawnSync('timeout', ['4', 'sh', here('../services/one-machine/keep.sh'), '.env.keeptest'], { env: { PATH: `${fake}:${process.env.PATH}`, SAYS: 'no response', READS: '1', FALLS: '', KEEP_REST: '0.2', KEEP_AGAIN: '1', ...x } });
      const said = readFileSync(did, 'utf8'); ok(`KEEP ${name}`, /^restart/m.test(said) === want && words.test(said), said.slice(0, 300));
    }
  } finally { rmSync(keepEnv, { force: true }); }

  {
    const now = Date.parse('2027-01-10T12:00:00Z'), L = '20270101-000000-aaaaaa', o = (k, d) => ({ key: `line/${L}/${k}`, at: now - d * 864e5 }), day = (d) => new Date(now - d * 864e5).toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
    const all = [5, 4, 2, 1].flatMap((d) => [o(`base/${day(d)}/base.tar.gz`, d), o(`base/${day(d)}/whole`, d), o(`wal/W${d}`, d - 0.5)]), gone = (...a) => m.nearOld(all, now, ...a).map((k) => k.split('/').slice(2).join('/')).join(' ');
    ok('NEAR what is past three days goes, and its changes with it', gone() === `base/${day(5)}/base.tar.gz base/${day(5)}/whole wal/W5 base/${day(4)}/base.tar.gz base/${day(4)}/whole wal/W4`, gone());
    ok('NEAR the newest two stay whatever their age, one when the disk is filling', m.nearOld(all.slice(0, 6), now).length === 0 && gone(3, true).includes(`base/${day(2)}`) && !gone(3, true).includes(`base/${day(1)}`) && m.nearOld(all.filter((x) => !x.key.endsWith('whole')), now).length === 0);

    ok('NEAR a list whose game is gone is no copy: the whole one before it stays', !m.nearOld(all.filter((x) => ![1, 2].some((d) => x.key.endsWith(`${day(d)}/base.tar.gz`))), now, 3, true).some((k) => k.includes(day(4))));
    /* the sending program, alone with a store of its own: what can't be kept here must cost neither the good copy here nor the one that leaves */
    const T = await lockedStore(), B = at('near-b'), N = at('near-n'), seg = '00000001000000000000002', base = (c) => { mkdirSync(join(B, 'base', c), { recursive: true }); writeFileSync(join(B, 'base', c, 'base.tar.gz'), 'game'); writeFileSync(join(B, 'base', c, 'ended'), c); }, was = { ...process.env };
    try {
      for (const d of ['wal', 'state', 'base']) mkdirSync(join(B, d), { recursive: true }); mkdirSync(N); Object.assign(process.env, { BACKUP_AT: B, BACKUP_NEAR_AT: N, BACKUP_ENDPOINT: T.url }); const x = await import(backup + '?near'), go = () => hush(() => x.send({ rounds: 1 }));
      base('20270101-090000'); await go(); const line = readFileSync(join(B, 'state', 'line'), 'utf8'), L2 = join(N, 'line', line), names = (c) => (existsSync(join(L2, 'base', c)) ? readdirSync(join(L2, 'base', c)).sort().join(' ') : ''); const good = names('20270101-090000');
      symlinkSync('/nowhere', join(L2, 'broken')); mkdirSync(join(L2, 'wal'), { recursive: true }); writeFileSync(join(L2, 'wal', `${seg}0.part`), 'half'); mkdirSync(join(L2, 'base', '20270102-090000', 'base.tar.gz'), { recursive: true });   // a name that leads nowhere, half a file, and a place that can't be written
      writeFileSync(join(B, 'wal', `${seg}1`), 'changes'); base('20270102-090000'); await go();
      ok('NEAR a name that can\'t be read stops nothing', T.files.has(`line/${line}/wal/${seg}1`) && existsSync(join(L2, 'wal', `${seg}1`))); ok('NEAR half a file is gone at the next start, and a failed one leaves none', !readdirSync(N, { recursive: true }).some((f) => String(f).endsWith('.part')));
      ok('NEAR a copy that is not all here gets no list, so the good one stays', good.includes('whole') && names('20270101-090000') === good && !names('20270102-090000').includes('whole') && T.files.has(`line/${line}/base/20270102-090000/whole`), names('20270102-090000'));
    } finally { T.close(); Object.assign(process.env, was); delete process.env.BACKUP_NEAR_AT; }
  }

  const text = "BACKUP_ENDPOINT='e'\nBACKUP_BUCKET='b'\nBACKUP_KEY='writes'\nBACKUP_SECRET='s1'\nBACKUP_PASSPHRASE='p'\nPOSTGRES_PASSWORD='pw'\n", made = recovery(`${text}RESTORE_KEY='reads'\nRESTORE_SECRET='s2'\n`);
  ok('RECOVERY holds the key that reads, and no other secret', made.includes("BACKUP_KEY='reads'") && !/writes|s1|pw/.test(made));
  ok('RECOVERY refuses the key that writes, or none', await refuses(async () => recovery(text)) && await refuses(async () => recovery(`${text}RESTORE_KEY='writes'\nRESTORE_SECRET='s1'\n`)));
} finally { rmSync(dir, { recursive: true, force: true }); }
process.exit(bad ? 1 : 0);
