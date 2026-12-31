#!/usr/bin/env node
// ============================================================================
// tests/one-machine.mjs — THE WHOLE-SERVER COPY'S OWN PROMISES THAT NEED NO DOCKER (services/one-machine).
//   LOCK     a backup file opens to the same bytes; one changed bit, a cut end, another passphrase or another file's name refuses it, and leaves nothing behind
//   AWAY     the move tool refuses a database that is not on this machine, whichever side names it, before it connects to anything
//   KEYS     the visitor's pass opens with the public keys alone, the private key is in no public setting, and two machines share no secret
//   SIGNUP   the game's own check on a new account is switched on, and it is told the caller's true address, never one the caller wrote
// The move, the restore and the page itself are played on the private copy (services/one-machine/*.sh, move.mjs check).
// ============================================================================
import { spawnSync } from 'node:child_process';
import { createPublicKey, verify } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeKeys } from '../services/one-machine/machine.mjs';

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

  const k = makeKeys('http://gate:8080', 'http://127.0.0.1:1'), other = makeKeys('http://gate:8080', 'http://127.0.0.1:1');
  const pub = JSON.parse(k.JWT_JWKS).keys.find((x) => x.kty === 'EC'), priv = JSON.parse(k.JWT_KEYS).find((x) => x.kty === 'EC'), [h, p, s] = k.ANON_JWT.split('.');
  ok('KEYS the visitor\'s pass opens with the public key', verify('SHA256', Buffer.from(`${h}.${p}`), { key: createPublicKey({ key: pub, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url')) && JSON.parse(Buffer.from(p, 'base64url')).role === 'anon');
  ok('KEYS the private key is in one setting alone', Object.entries(k).filter(([, v]) => v.includes(priv.d)).map(([n]) => n).join() === 'JWT_KEYS');
  ok('KEYS two machines share no secret', Object.keys(k).filter((n) => k[n] === other[n]).join() === 'PUBLIC_URL,SITE_URL');

  const compose = readFileSync(here('../services/one-machine/compose.yml'), 'utf8'), gate = readFileSync(here('../services/one-machine/gate.conf.template'), 'utf8');
  ok('SIGNUP the game checks every new account', /^ +GOTRUE_HOOK_BEFORE_USER_CREATED_ENABLED: "true"$/m.test(compose) && /^ +GOTRUE_HOOK_BEFORE_USER_CREATED_URI: pg-functions:\/\/postgres\/public\/hr_signup_gate$/m.test(compose));
  const told = [...gate.matchAll(/X-Forwarded-For ([^;]+);/g)].map((m) => m[1]);
  ok('SIGNUP the address is the true one', told.length > 0 && told.every((v) => v === '$remote_addr'), told.join());
} finally { rmSync(dir, { recursive: true, force: true }); }
process.exit(bad ? 1 : 0);
