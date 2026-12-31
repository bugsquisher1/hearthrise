#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// services/one-machine/backup.mjs — THE BACKUP LEAVES THE MACHINE, LOCKED, AND COMES BACK.
//
//   backup.mjs send                      runs always: locks what backup-take.sh leaves in /backup and sends it to a bucket of another company
//   backup.mjs watch                     runs always, apart from it: reads the bucket itself and tells ALARM_URL when a backup is late, holed, unlocked or out of room
//   backup.mjs list                      what the bucket holds
//   backup.mjs base <dir> ["time"]       the full copy to start from: the newest, or the newest that had ended by that time
//   backup.mjs feed <dir>                runs during a restore: hands the database each change file as it asks (restore-get.sh), a few at a time
//
// Settings: BACKUP_ENDPOINT, BACKUP_BUCKET, BACKUP_REGION, BACKUP_KEY, BACKUP_SECRET (an S3-style store: Cloudflare R2),
// BACKUP_PASSPHRASE (AES-256-GCM: a file changed by one bit, or opened with another passphrase, refuses to open),
// ALARM_URL (a Discord webhook), HEARTBEAT_URL (called each minute while all is well: the company behind it tells when the calls stop, so a dead machine is told too).
//
// THIS MACHINE NEVER DELETES A BACKUP. The bucket carries two rules, set by hand once, that its key ("Object Read & Write") can't change:
//   a LOCK of 14 days on everything (nothing can be deleted or written over), and an expiry after 21 days. Once a day `send` tries to delete a small
//   file it just sent; if the store lets it, the watch says so.
// Every full copy carries the machine's own .env, locked like the rest: with the recovery file (machine.mjs recovery) alone, an empty machine becomes this one.
// ═══════════════════════════════════════════════════════════════════════════
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, scryptSync } from 'node:crypto';
import { chmodSync, createReadStream, createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statfsSync, statSync, writeFileSync, openSync, readSync, closeSync } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { createGzip, createGunzip } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const E = process.env, B = E.BACKUP_AT || '/backup', WAL = /^([0-9A-F]{24}|[0-9A-F]{8}\.history)(\.gz)?$/, COPY = /^\d{8}-\d{6}$/, HEAD = 33, TAG = 16, MIN = 60000;
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), stamp = (t = Date.now()) => new Date(t).toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const timeOf = (c) => Date.parse(c.replace(/^(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)(\d\d)$/, '$1-$2-$3T$4:$5:$6Z')), read = (f) => { try { return readFileSync(f, 'utf8').trim(); } catch { return ''; } };
const say = (event, more = {}) => console.log(JSON.stringify({ at: new Date().toISOString(), event, ...more }));
const sha = (x) => createHash('sha256').update(x).digest('hex'), mac = (k, x) => createHmac('sha256', k).update(x).digest();
const enc = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());

/** One signed request to the bucket (AWS Signature V4, the one every S3-style store takes). */
export async function store(method, key, { query = {}, body = null, size = 0 } = {}) {
  const base = new URL(E.BACKUP_ENDPOINT), region = E.BACKUP_REGION || 'auto', now = new Date().toISOString().replace(/[-:]|\.\d{3}/g, ''), day = now.slice(0, 8);
  const path = '/' + [E.BACKUP_BUCKET, ...key.split('/')].filter(Boolean).map(enc).join('/'), hash = 'UNSIGNED-PAYLOAD';
  const q = Object.keys(query).sort().map((k) => `${enc(k)}=${enc(query[k])}`).join('&'), signed = 'host;x-amz-content-sha256;x-amz-date';
  const text = `AWS4-HMAC-SHA256\n${now}\n${day}/${region}/s3/aws4_request\n${sha(`${method}\n${path}\n${q}\nhost:${base.host}\nx-amz-content-sha256:${hash}\nx-amz-date:${now}\n\n${signed}\n${hash}`)}`;
  const sig = createHmac('sha256', mac(mac(mac(mac('AWS4' + E.BACKUP_SECRET, day), region), 's3'), 'aws4_request')).update(text).digest('hex');
  const r = await fetch(`${base.origin}${path}${q ? '?' + q : ''}`, { method, body, ...(body ? { duplex: 'half' } : {}), signal: AbortSignal.timeout(30000 + Math.ceil(size / 500) + (method === 'GET' && key ? 15 * MIN : 0)),
    headers: { 'x-amz-date': now, 'x-amz-content-sha256': hash, ...(body ? { 'content-length': String(size) } : {}),
      Authorization: `AWS4-HMAC-SHA256 Credential=${E.BACKUP_KEY}/${day}/${region}/s3/aws4_request, SignedHeaders=${signed}, Signature=${sig}` } });
  if (!r.ok) throw Object.assign(new Error(`${method} ${key || 'list'}: ${r.status} ${(await r.text()).slice(0, 200)}`), { status: r.status });
  return r;
}
export async function list(prefix, after = '') {
  const out = []; let more = null;
  do {
    const x = await (await store('GET', '', { query: { 'list-type': '2', prefix, ...(after ? { 'start-after': after } : {}), ...(more ? { 'continuation-token': more } : {}) } })).text();
    for (const [, one] of x.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) { const tag = (n) => new RegExp(`<${n}>([^<]+)</${n}>`).exec(one)?.[1]; out.push({ key: tag('Key'), size: Number(tag('Size')), at: Date.parse(tag('LastModified')) }); }
    more = /<IsTruncated>true/.test(x) ? /<NextContinuationToken>([^<]+)</.exec(x)[1] : null;
  } while (more);
  return out;
}

/* HRB1 · 16 bytes of salt · 12 of nonce · the locked gzip · 16 of tag; the file's own name is part of what is signed, so none can stand in for another */
let master = null; const keyFor = (salt) => createHmac('sha256', master ||= scryptSync(E.BACKUP_PASSPHRASE, 'hearthrise-backup', 32, { N: 1 << 15, maxmem: 1 << 27 })).update(salt).digest();
export async function lock(from, to, name) {
  const salt = randomBytes(16), nonce = randomBytes(12), c = createCipheriv('aes-256-gcm', keyFor(salt), nonce); c.setAAD(Buffer.from(name));
  writeFileSync(to, Buffer.concat([Buffer.from('HRB1\n'), salt, nonce]));
  /* a change file arrives packed (pg_receivewal) and leaves as it is; its name in the bucket is the plain one, and it opens to the plain file */
  const packed = /\.gz$/.test(from) && !/\.gz$/.test(name);
  await pipeline(createReadStream(from), ...(packed ? [] : [createGzip({ level: /\.gz$/.test(from) ? 0 : 6 })]), c, createWriteStream(to, { flags: 'a' }));
  writeFileSync(to, c.getAuthTag(), { flag: 'a' });
}
export async function unlock(from, to, name) {
  const size = statSync(from).size, head = Buffer.alloc(HEAD), tag = Buffer.alloc(TAG), f = openSync(from, 'r');
  readSync(f, head, 0, HEAD, 0); readSync(f, tag, 0, TAG, size - TAG); closeSync(f);
  if (head.toString('latin1', 0, 5) !== 'HRB1\n') throw new Error(`${name} is not a backup file`);
  const d = createDecipheriv('aes-256-gcm', keyFor(head.subarray(5, 21)), head.subarray(21)); d.setAAD(Buffer.from(name)); d.setAuthTag(tag);
  try { await pipeline(createReadStream(from, { start: HEAD, end: size - TAG - 1 }), d, createGunzip(), createWriteStream(to + '.part')); }
  catch (e) { rmSync(to + '.part', { force: true }); throw new Error(`${name} does not open: ${e.message}`); }
  renameSync(to + '.part', to);
}
async function put(file, key, sent = null) {
  const tmp = join(B, 'sending'); await lock(file, tmp, key); const size = statSync(tmp).size;
  try { await store('PUT', key, { body: Readable.toWeb(createReadStream(tmp)), size }); }
  catch (e) { if (e.status !== 409 || !(await list(key)).some((o) => o.key === key)) throw e; }   // there already, and locked: a stop between sending and noting it
  rmSync(tmp, { force: true }); sent?.add(key); return size;
}

/** What is not sent yet, in order: what a lost place left behind first. */
export const waiting = (dir = B) => ['left', 'wal'].flatMap((d) => (existsSync(join(dir, d)) ? readdirSync(join(dir, d)).filter((n) => WAL.test(n)).sort().map((n) => ({ file: join(dir, d, n), key: `wal/${n.replace(/\.gz$/, '')}` })) : []));

export async function send({ rounds = Infinity, rest = 5000 } = {}) {
  const state = join(B, 'state'), sent = new Set(); for (const d of ['state', 'ask', 'base']) mkdirSync(join(B, d), { recursive: true });
  let known = false, bad = 0, count = 0, bytes = 0, lastSaid = 0;
  const envHash = () => (E.MACHINE_ENV && existsSync(E.MACHINE_ENV) ? createHmac('sha256', E.BACKUP_PASSPHRASE).update(readFileSync(E.MACHINE_ENV)).digest('hex') : '');
  const pass = async () => {
    if (!known) { for (const o of await list('wal/')) sent.add(o.key); known = true; }
    for (const { file, key } of waiting()) { if (!sent.has(key)) { bytes += await put(file, key, sent); count += 1; } rmSync(file, { force: true }); }
    for (const b of readdirSync(join(B, 'base')).filter((n) => COPY.test(n)).sort()) {
      const dir = join(B, 'base', b), hash = envHash(); let size = 0;
      if (hash) writeFileSync(join(dir, 'machine.env'), readFileSync(E.MACHINE_ENV), { mode: 0o600 });
      const files = readdirSync(dir).filter((f) => f !== 'whole').sort(); for (const f of files) size += await put(join(dir, f), `base/${b}/${f}`);
      writeFileSync(join(dir, 'whole'), JSON.stringify({ files, ended: read(join(dir, 'ended')) })); size += await put(join(dir, 'whole'), `base/${b}/whole`);   // written last: a copy without it is not finished
      rmSync(dir, { recursive: true }); writeFileSync(join(state, 'env'), hash); say('full_copy_sent', { copy: b, mb: +(size / 1e6).toFixed(1) });
    }
    const was = read(join(state, 'env')); if (was && was !== envHash()) { writeFileSync(join(B, 'ask', 'now'), ''); writeFileSync(join(state, 'env'), envHash()); say('keys_changed'); }
    if (Date.now() - Number(read(join(state, 'lock')).split(' ')[1] || 0) > 24 * 60 * MIN) {   // can this machine delete a backup? it must not
      const key = `probe/${stamp()}`, tmp = join(B, 'probe'); writeFileSync(tmp, 'may this be deleted?'); await put(tmp, key); rmSync(tmp);
      const on = await store('DELETE', key).then(() => false, (e) => { if (e.status === 409 || e.status === 403) return true; throw e; });
      writeFileSync(join(state, 'lock'), `${on ? 'on' : 'off'} ${Date.now()}`); say(on ? 'backups_are_locked' : 'BACKUPS_CAN_BE_DELETED');
    }
  };
  for (let n = 0; n < rounds; n += 1) {
    try { await pass(); bad = 0; } catch (e) { bad += 1; say('send_failed', { times: bad, why: String(e.cause?.code || e.message).slice(0, 200) }); }
    if (Date.now() - lastSaid > 10 * MIN) { lastSaid = Date.now(); say('sent', { changes: count, mb: +(bytes / 1e6).toFixed(2) }); count = 0; bytes = 0; }
    if (n + 1 < rounds) await wait(bad ? Math.min(15000, rest * bad) : rest);
  }
}

/** What is wrong, from what the bucket holds and what the machine knows. Times in ms; a thing never seen counts from when the watch began. */
export function judge({ now, began, store: answered, change, copy, gap = '', lock: locked = '', full = false, disk = 0 }) {
  const out = [], mins = (t) => Math.floor((now - t) / MIN), age = (t) => (mins(t) < 120 ? `${mins(t)} minutes` : `${Math.floor(mins(t) / 60)} hours`);
  if (now - (answered || began) > 10 * MIN) out.push(['store', `The backup store has not answered for ${age(answered || began)}.`]);
  else {
    if (now - (change || began) > 10 * MIN) out.push(['change', `No change has reached the backup store for ${age(change || began)}. Play since then would be lost with the machine.`]);
    if (now - (copy || began) > (copy ? 26 * 60 : 60) * MIN) out.push(['copy', copy ? `The last full backup is ${age(copy)} old.` : 'No full backup has reached the store yet.']);
  }
  if (gap && !(copy >= timeOf(gap))) out.push(['gap', 'The backup missed some changes. Until the next full backup arrives, only the time before that can be restored.']);
  const [on, at] = locked.split(' '); if (on === 'off') out.push(['lock', 'The backups can be deleted from the server. The lock on the bucket is off.']);
  else if (now - Number(at || began) > 26 * 60 * MIN) out.push(['lock', 'Nothing has checked the lock on the backups for a day.']);
  if (full) out.push(['room', 'The server has no room for more backup files and stopped collecting them.']);
  if (disk >= 70) out.push(['disk', `The server's disk is ${Math.round(disk)}% full.`]);
  return out;
}
export async function watch({ rounds = Infinity, rest = MIN, clock = Date.now } = {}) {
  if (!E.ALARM_URL) throw new Error('ALARM_URL is not set: a watch that can tell nobody does not run');
  const began = clock(), told = new Map(), seen = { store: 0, change: 0, copy: 0 }; let newest = '', holeTold = '';
  const tell = async (text) => {
    const r = await fetch(E.ALARM_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ content: text }), signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error(`alarm ${r.status}`);
  };
  for (let n = 0; n < rounds; n += 1) {
    try {
      for (const o of await list('wal/', newest)) { seen.change = Math.max(seen.change, o.at); newest = o.key; }
      const last = (await copies()).at(-1); if (last) seen.copy = timeOf(last); seen.store = clock();
    } catch (e) { say('watch_no_store', { why: String(e.cause?.code || e.message).slice(0, 120) }); }
    const d = statfsSync(B), state = (f) => read(join(B, 'state', f));
    const bad = judge({ now: clock(), began, ...seen, gap: state('gap'), lock: state('lock'), full: existsSync(join(B, 'state', 'full')), disk: 100 * (d.blocks - d.bfree) / (d.blocks - d.bfree + d.bavail || 1) });
    try {
      for (const [id, text] of bad) if (clock() - (told.get(id) ?? -Infinity) >= 60 * MIN) { await tell(`Backup problem: ${text}`); told.set(id, clock()); }
      const hole = state('gap'); if (hole && hole !== holeTold && seen.copy >= timeOf(hole)) { if (clock() - timeOf(hole) < 24 * 60 * MIN) await tell(`The backup missed some changes just before ${new Date(timeOf(hole)).toISOString().slice(0, 16).replace('T', ' ')} UTC. A new full backup has arrived since, so everything after it is safe; that stretch itself can't be restored to.`); holeTold = hole; }
      for (const id of [...told.keys()]) if (!bad.some(([b]) => b === id)) { await tell(`Fixed: the backup problem "${id}" is over.`); told.delete(id); }
    } catch (e) { say('ALARM_NOT_SENT', { why: e.message, problems: bad.map(([id]) => id) }); }
    if (!bad.length && E.HEARTBEAT_URL) await fetch(E.HEARTBEAT_URL, { signal: AbortSignal.timeout(15000) }).catch((e) => say('heartbeat_failed', { why: e.message }));
    if (n + 1 < rounds) await wait(rest);
  }
}

const copies = async () => (await list('base/')).filter((o) => o.key.endsWith('/whole')).map((o) => o.key.split('/')[1]).sort();
async function get(key, to) { const tmp = `${to}.locked`, r = await store('GET', key); await pipeline(Readable.fromWeb(r.body), createWriteStream(tmp)); await unlock(tmp, to, key); rmSync(tmp); }
/** The full copy to start from: it must have ENDED by the asked time, or the database can't stop there. */
export async function pick(time, dir) {
  const at = time ? Date.parse(time.trim().replace(/([+-]\d\d)$/, '$1:00')) : Infinity;
  if (Number.isNaN(at) || (time && !/(Z|[+-]\d\d(:?\d\d)?)$/.test(time.trim()))) throw new Error(`"${time}" is not a time with its zone; write it like 2026-12-31 07:00:00+00`);
  if (time && at > Date.now()) throw new Error(`${time} has not happened yet`);
  const all = await copies();
  for (const c of [...all].reverse()) {
    if (timeOf(c) > at) continue;
    const f = join(dir, `whole-${c}`); await get(`base/${c}/whole`, f); const { ended } = JSON.parse(readFileSync(f, 'utf8'));
    if (!time || (ended && timeOf(ended) <= at)) return c;
  }
  throw new Error(`no full copy had ended by ${time || 'now'}; the bucket has ${all.join(', ') || 'none'}`);
}
async function base(dir, time) {
  mkdirSync(join(dir, 'wal'), { recursive: true }); mkdirSync(join(dir, 'ask'), { recursive: true }); chmodSync(join(dir, 'ask'), 0o777);
  const copy = await pick(time, dir), { files } = JSON.parse(readFileSync(join(dir, `whole-${copy}`), 'utf8'));
  for (const f of files) await get(`base/${copy}/${f}`, join(dir, f));
  say('full_copy_here', { copy });
}
/** Answers the database being restored, file by file, and keeps only a few on the disk: a day of changes never has to fit there. */
export async function feed(dir, { ahead = 8, keep = 16, until = () => false } = {}) {
  const wal = join(dir, 'wal'), ask = join(dir, 'ask'), here = (n) => existsSync(join(wal, n)), coming = new Map(), SEG = /^[0-9A-F]{24}$/; let have = null, bad = 0;
  const look = async () => { have = (await list('wal/')).map((o) => o.key.slice(4)).sort(); };
  const bring = (n) => coming.get(n) || coming.set(n, get(`wal/${n}`, join(wal, n)).finally(() => coming.delete(n))).get(n);
  while (!until()) {
    try {
      for (const n of readdirSync(ask).filter((x) => /^([0-9A-F]{24}|[0-9A-F]{8}\.history)$/.test(x))) {
        rmSync(join(ask, `${n}.none`), { force: true });
        if (!here(n)) {
          if (!have?.includes(n)) await look();
          if (!have.includes(n)) {   // the store itself says so
            if (SEG.test(n) && have.some((x) => SEG.test(x) && x.slice(0, 8) === n.slice(0, 8) && x > n)) writeFileSync(join(dir, 'hole'), n);
            rmSync(join(ask, n)); writeFileSync(join(ask, `${n}.none`), ''); continue;
          }
          await bring(n);
        }
        rmSync(join(ask, n), { force: true });
        if (SEG.test(n)) {
          const i = have ? have.indexOf(n) : -1; if (i >= 0) for (const x of have.slice(i + 1, i + 1 + ahead)) if (SEG.test(x) && !here(x)) bring(x).catch(() => {});
          for (const x of readdirSync(wal).filter((f) => SEG.test(f) && f < n).sort().slice(0, -keep)) rmSync(join(wal, x), { force: true });
        }
      }
      bad = 0;
    } catch (e) { bad += 1; have = null; say('feed_waits', { why: String(e.cause?.code || e.message).slice(0, 200) }); await wait(Math.min(5000, 500 * bad)); }
    await wait(20);
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [what, a, b] = process.argv.slice(2);
  try {
    if (what === 'send') await send();
    else if (what === 'watch') await watch();
    else if (what === 'list') { const w = await list('wal/'), all = await list(''); console.log(JSON.stringify({ copies: await copies(), changes: w.length, newest: w.at(-1)?.key, mb: +(all.reduce((n, o) => n + o.size, 0) / 1e6).toFixed(1) })); }
    else if (what === 'base' && a) await base(a, b);
    else if (what === 'feed' && a) await feed(a);
    else { console.error('backup.mjs send | watch | list | base <dir> ["time"] | feed <dir>'); process.exit(2); }
  } catch (e) { say('stopped', { why: e.message }); process.exit(1); }
}
