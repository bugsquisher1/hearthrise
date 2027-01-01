#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// services/one-machine/backup.mjs — THE BACKUP LEAVES THE MACHINE, LOCKED, AND COMES BACK.
//
//   backup.mjs send                      runs always: locks what backup-take.sh leaves in /backup and sends it to a bucket of another company
//   backup.mjs watch                     runs always, apart from it: reads the bucket itself and tells ALARM_URL when a backup is late, holed, unlocked or out of room
//   backup.mjs take-over                 this machine's backups are the ones to keep from now on (after a restore that is to become the game; never for a test restore)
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
// ONE LINE A MACHINE. Each machine writes under line/<its own>/ and says once a day that it exists (lines/<its own>/); a line's name starts with the second it began, so the
//   newest is plain to see. A machine that finds another's line sends nothing until `take-over`; one that finds a NEWER line than its own (it died, was restored elsewhere and
//   came back) stops sending and says so. A restore reads one line and never mixes two.
// A SECOND COPY STAYS ON THE MACHINE (BACKUP_NEAR, /near), written first, locked the same and under the same names: the last three days, for undoing a mistake, and for a day the
//   store can't be reached. It is never the only one: whoever breaks the machine breaks it too. To restore from it: BACKUP_ENDPOINT='file:///near' in the file restore.sh reads.
// Every full copy carries the machine's own .env, locked like the rest: with the recovery file (machine.mjs recovery) alone, an empty machine becomes this one.
// ═══════════════════════════════════════════════════════════════════════════
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, scryptSync } from 'node:crypto';
import { chmodSync, createReadStream, createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statfsSync, statSync, writeFileSync, openSync, readSync, closeSync } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { createGzip, createGunzip } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const E = process.env, B = E.BACKUP_AT || '/backup', WAL = /^([0-9A-F]{24}|[0-9A-F]{8}\.history)(\.gz)?$/, COPY = /^\d{8}-\d{6}$/, HEAD = 33, TAG = 16, MIN = 60000;
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), stamp = (t = Date.now()) => new Date(t).toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const timeOf = (c) => Date.parse(c.replace(/^(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)(\d\d)$/, '$1-$2-$3T$4:$5:$6Z')), read = (f) => { try { return readFileSync(f, 'utf8').trim(); } catch { return ''; } };
const say = (event, more = {}) => console.log(JSON.stringify({ at: new Date().toISOString(), event, ...more }));
const sha = (x) => createHash('sha256').update(x).digest('hex'), mac = (k, x) => createHmac('sha256', k).update(x).digest();
const enc = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());

/* the store when it is a folder (file:///near): the same questions, the same answers */
const FOLDER = (E.BACKUP_ENDPOINT || '').startsWith('file://') ? fileURLToPath(E.BACKUP_ENDPOINT) : '', NEAR = E.BACKUP_NEAR_AT || '/near';
/* `odd` takes the names that can't be read, so one of them stops nothing; without it (a restore) the first one does */
const walk = (dir, at = '', odd = null) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  if (e.name.endsWith('.part')) return [];
  try { if (e.isDirectory()) return walk(join(dir, e.name), `${at}${e.name}/`, odd); const s = statSync(join(dir, e.name)); return [{ key: at + e.name, size: s.size, at: s.mtimeMs }]; } catch (x) { if (!odd) throw x; odd.push(at + e.name); return []; }
}) : []);
/** What of the near copy may go: full copies past `days`, but never the newest two (one when the disk is filling; a list whose game is gone is no copy), and the changes from before the oldest that stays. */
export function nearOld(all, now, days = 3, tight = false) {
  const has = new Set(all.map((o) => o.key)), copies = all.filter((o) => o.key.endsWith('/whole') && has.has(o.key.replace(/whole$/, 'base.tar.gz'))).map((o) => ({ line: o.key.split('/')[1], copy: o.key.split('/')[3] })).sort((a, b) => (a.copy < b.copy ? -1 : 1));
  const stay = copies.slice(tight ? -1 : -2).concat(tight ? [] : copies.slice(0, -2).filter((c) => now - timeOf(c.copy) < days * 24 * 60 * MIN)), first = Math.min(...stay.map((c) => timeOf(c.copy)));
  if (!stay.length) return [];
  return all.filter((o) => { const [top, line, what, copy] = o.key.split('/'); return top === 'line' && (what === 'base' ? timeOf(copy) < first && !stay.some((c) => c.line === line && c.copy === copy) : what === 'wal' && o.at < first - 10 * MIN); }).map((o) => o.key);
}

/** One signed request to the bucket (AWS Signature V4, the one every S3-style store takes). */
export async function store(method, key, { query = {}, body = null, size = 0 } = {}) {
  if (FOLDER) { if (method !== 'GET' || !key) throw new Error('the copy on the machine is only read here'); return new Response(Readable.toWeb(createReadStream(join(FOLDER, key)))); }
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
  if (FOLDER) return walk(FOLDER).filter((o) => o.key.startsWith(prefix) && o.key > after).sort((a, b) => (a.key < b.key ? -1 : 1));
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
const filled = (dir, more = 0) => { const d = statfsSync(dir); return 100 * (d.blocks - d.bfree + more / d.bsize) / (d.blocks - d.bfree + d.bavail || 1); };
async function put(file, key, sent = null) {
  const tmp = join(B, 'sending'); await lock(file, tmp, key); const size = statSync(tmp).size;
  try { await store('PUT', key, { body: Readable.toWeb(createReadStream(tmp)), size }); }
  catch (e) { if (e.status !== 409 || !(await list(key)).some((o) => o.key === key)) throw e; }   // there already, and locked: a stop between sending and noting it
  rmSync(tmp, { force: true }); sent?.add(key); return size;
}

/* the lines there are, oldest first */
export const lines = async () => [...new Set((await list('lines/')).map((o) => o.key.split('/')[1]))].sort();
const LINE = /^\d{8}-\d{6}-[0-9a-f]{6}$/, mine = (dir = B) => { const l = read(join(dir, 'state', 'line')); return LINE.test(l) ? l : ''; };
const announce = async (line) => { const tmp = join(B, 'line'); writeFileSync(tmp, line); await put(tmp, `lines/${line}/${stamp()}`); rmSync(tmp); };
/** A new line, newer than every other whatever this machine's clock says. */
export async function takeOver() {
  mkdirSync(join(B, 'state'), { recursive: true }); const last = (await lines()).at(-1), line = `${stamp(Math.max(Date.now(), last ? timeOf(last.slice(0, 15)) + 1000 : 0))}-${randomBytes(3).toString('hex')}`;
  writeFileSync(join(B, 'state', 'line'), line); await announce(line); rmSync(join(B, 'state', 'aside'), { force: true }); say('line_begun', { line, ...(last ? { after: last } : {}) }); return line;
}

/** What is not sent yet, in order: what a lost place left behind first. */
export const waiting = (dir = B) => ['left', 'wal'].flatMap((d) => (existsSync(join(dir, d)) ? readdirSync(join(dir, d)).filter((n) => WAL.test(n)).sort().map((n) => ({ file: join(dir, d, n), key: `${n.replace(/\.gz$/, '')}` })) : []));

export async function send({ rounds = Infinity, rest = 5000 } = {}) {
  const state = join(B, 'state'), sent = new Set(); for (const d of ['state', 'ask', 'base']) mkdirSync(join(B, d), { recursive: true });
  let known = '', asked = 0, line = '', bad = 0, count = 0, bytes = 0, lastSaid = 0, swept = 0;
  const envHash = () => (E.MACHINE_ENV && existsSync(E.MACHINE_ENV) ? createHmac('sha256', E.BACKUP_PASSPHRASE).update(readFileSync(E.MACHINE_ENV)).digest('hex') : '');
  /* the copy that stays, before and apart from the one that leaves: a store that is away stops only the other */
  const here = new Set(), odd = [];
  try {
    for (const o of walk(NEAR, '', odd)) here.add(o.key); if (odd.length) say('NOT_READ_HERE', { names: odd.slice(0, 5), all: odd.length });
    if (existsSync(NEAR)) for (const f of readdirSync(NEAR, { recursive: true })) if (String(f).endsWith('.part')) rmSync(join(NEAR, String(f)), { recursive: true, force: true });   // half a file, from a stop while it was written
  } catch (e) { say('NOT_KEPT_HERE', { why: e.message }); }
  const nearOne = async (file, key) => {
    const to = join(NEAR, key);
    try {
      if (!existsSync(NEAR) || here.has(key) || filled(NEAR, statSync(file).size) >= 80) return;
      if (key.endsWith('/whole') && !JSON.parse(readFileSync(file, 'utf8')).files.every((f) => here.has(`${dirname(key)}/${f}`))) return;   // the list says "this copy is good": an older one goes because of it
      mkdirSync(dirname(to), { recursive: true, mode: 0o700 }); await lock(file, to + '.part', key); renameSync(to + '.part', to); here.add(key);
    } catch (e) { say('NOT_KEPT_HERE', { why: e.message }); try { rmSync(to + '.part', { recursive: true, force: true }); } catch { /* the next start tries again */ } }
  };
  const ready = () => readdirSync(join(B, 'base')).filter((n) => COPY.test(n)).sort().map((b) => {   // its list is written last, and sent last: a copy without it is not finished
    const dir = join(B, 'base', b), hash = envHash(); if (hash) writeFileSync(join(dir, 'machine.env'), readFileSync(E.MACHINE_ENV), { mode: 0o600 });
    const files = readdirSync(dir).filter((f) => f !== 'whole').sort(); writeFileSync(join(dir, 'whole'), JSON.stringify({ files, ended: read(join(dir, 'ended')) })); return { b, dir, hash, files: [...files, 'whole'] };
  });
  const near = async () => {
    const at = mine(); if (!at || read(join(state, 'aside'))) return;
    for (const { file, key } of waiting()) await nearOne(file, `line/${at}/wal/${key}`); for (const { b, dir, files } of ready()) for (const f of files) await nearOne(join(dir, f), `line/${at}/base/${b}/${f}`);
    await nearOne(join(state, 'line'), `lines/${at}/${at.slice(0, 15)}`);
  };
  const pass = async () => {
    await near();
    if (Date.now() - asked > MIN || mine() !== line) {   // whose turn is it?
      const all = await lines(); line = mine(); asked = 0;
      if (!line && !all.length) line = await takeOver();
      const why = !line ? 'other' : all.at(-1) > line ? 'newer' : ''; if (why !== read(join(state, 'aside'))) say(why ? 'STANDS_ASIDE' : 'sends', { why, newest: all.at(-1) });
      if (why) { writeFileSync(join(state, 'aside'), why); return; } rmSync(join(state, 'aside'), { force: true }); asked = Date.now();
    }
    const at = `line/${line}/`; if (known !== line) { sent.clear(); for (const o of await list(`${at}wal/`)) sent.add(o.key); known = line; }
    for (const { file, key: name } of waiting()) { const key = `${at}wal/${name}`; if (!sent.has(key)) { await nearOne(file, key); bytes += await put(file, key, sent); count += 1; } rmSync(file, { force: true }); }
    for (const { b, dir, hash, files } of ready()) {
      let size = 0; for (const f of files) { await nearOne(join(dir, f), `${at}base/${b}/${f}`); size += await put(join(dir, f), `${at}base/${b}/${f}`); }
      rmSync(dir, { recursive: true }); writeFileSync(join(state, 'env'), hash); say('full_copy_sent', { copy: b, mb: +(size / 1e6).toFixed(1) });
    }
    const was = read(join(state, 'env')); if (was && was !== envHash()) { writeFileSync(join(B, 'ask', 'now'), ''); writeFileSync(join(state, 'env'), envHash()); say('keys_changed'); }
    if (Date.now() - Number(read(join(state, 'lock')).split(' ')[1] || 0) > 24 * 60 * MIN) {   // can this machine delete a backup? it must not
      await announce(line); const key = `${at}probe/${stamp()}`, tmp = join(B, 'probe'); writeFileSync(tmp, 'may this be deleted?'); await put(tmp, key); rmSync(tmp);
      const on = await store('DELETE', key).then(() => false, (e) => { if (e.status === 409 || e.status === 403) return true; throw e; });
      writeFileSync(join(state, 'lock'), `${on ? 'on' : 'off'} ${Date.now()}`); say(on ? 'backups_are_locked' : 'BACKUPS_CAN_BE_DELETED');
    }
  };
  const sweep = () => { if (Date.now() - swept < 10 * MIN || !existsSync(NEAR)) return; swept = Date.now(); const old = nearOld(walk(NEAR, '', []), Date.now(), Number(E.BACKUP_NEAR_DAYS || 3), filled(NEAR) >= 75); for (const k of old) { rmSync(join(NEAR, k), { force: true }); here.delete(k); } if (old.length) say('old_ones_here_removed', { files: old.length }); };
  for (let n = 0; n < rounds; n += 1) {
    try { sweep(); } catch (e) { say('NOT_KEPT_HERE', { why: e.message }); }
    try { await pass(); bad = 0; } catch (e) { bad += 1; say('send_failed', { times: bad, why: String(e.cause?.code || e.message).slice(0, 200) }); }
    if (Date.now() - lastSaid > 10 * MIN) { lastSaid = Date.now(); say('sent', { changes: count, mb: +(bytes / 1e6).toFixed(2) }); count = 0; bytes = 0; }
    if (n + 1 < rounds) await wait(bad ? Math.min(15000, rest * bad) : rest);
  }
}

/* a hole is over when a full copy began after it AND a change written after it has arrived since: a copy alone says nothing about whether changes are read again */
const holeOver = ({ gap, copy, whole, change, name }) => { const [when, from = ''] = gap.split(' '); return copy >= timeOf(when) && change > whole && name >= from; };
/** What is wrong, from what the bucket holds and what the machine knows. Times in ms; a thing never seen counts from when the watch began. */
export function judge({ now, began, store: answered, change, name = '', copy, whole = 0, aside = '', gap = '', lock: locked = '', full = false, disk = 0 }) {
  if (aside) return [['aside', aside === 'newer' ? 'Another server took over the backups. This one is out of date and sends nothing: it should be switched off.' : 'This server sends no backups: the store holds another server\'s. If this one is the game now, run take-over (backup.mjs).']];
  const out = [], mins = (t) => Math.floor((now - t) / MIN), age = (t) => (mins(t) < 120 ? `${mins(t)} minutes` : `${Math.floor(mins(t) / 60)} hours`);
  if (now - (answered || began) > 10 * MIN) out.push(['store', `The backup store has not answered for ${age(answered || began)}.`]);
  else {
    if (now - (change || began) > 10 * MIN) out.push(['change', `No change has reached the backup store for ${age(change || began)}. Play since then would be lost with the machine.`]);
    if (now - (copy || began) > (copy ? 26 * 60 : 60) * MIN) out.push(['copy', copy ? `The last full backup is ${age(copy)} old.` : 'No full backup has reached the store yet.']);
  }
  if (gap && !holeOver({ gap, copy, whole, change, name })) out.push(['gap', 'The backup missed some changes. Until the next full backup arrives, only the time before that can be restored.']);
  const [on, at] = locked.split(' '); if (on === 'off') out.push(['lock', 'The backups can be deleted from the server. The lock on the bucket is off.']);
  else if (now - Number(at || began) > 26 * 60 * MIN) out.push(['lock', 'Nothing has checked the lock on the backups for a day.']);
  if (full) out.push(['room', 'The server has no room for more backup files and stopped collecting them.']);
  if (disk >= 70) out.push(['disk', `The server's disk is ${Math.round(disk)}% full.`]);
  return out;
}
export async function watch({ rounds = Infinity, rest = MIN, clock = Date.now } = {}) {
  if (!E.ALARM_URL) throw new Error('ALARM_URL is not set: a watch that can tell nobody does not run');
  const began = clock(), told = new Map(), seen = { store: 0, change: 0, name: '', copy: 0, whole: 0 }; let holeTold = '', of = '';
  const tell = async (text) => {
    const r = await fetch(E.ALARM_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ content: text }), signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error(`alarm ${r.status}`);
  };
  for (let n = 0; n < rounds; n += 1) {
    try {
      const line = mine(); if (line !== of) { of = line; Object.assign(seen, { change: 0, name: '', copy: 0, whole: 0 }); }
      if (line) {
        for (const o of await list(`line/${line}/wal/`, seen.name && `line/${line}/wal/${seen.name}`)) { seen.change = Math.max(seen.change, o.at); seen.name = o.key.split('/').at(-1); }
        const last = (await wholes(line)).at(-1); if (last) { seen.copy = timeOf(last.copy); seen.whole = last.at; }
      } else await lines();
      seen.store = clock();
    } catch (e) { say('watch_no_store', { why: String(e.cause?.code || e.message).slice(0, 120) }); }
    const d = statfsSync(B), state = (f) => read(join(B, 'state', f));
    const bad = judge({ now: clock(), began, ...seen, aside: state('aside'), gap: state('gap'), lock: state('lock'), full: existsSync(join(B, 'state', 'full')), disk: 100 * (d.blocks - d.bfree) / (d.blocks - d.bfree + d.bavail || 1) });
    try {
      for (const [id, text] of bad) if (clock() - (told.get(id) ?? -Infinity) >= 60 * MIN) { await tell(`Backup problem: ${text}`); told.set(id, clock()); }
      const hole = state('gap'); if (hole && hole !== holeTold && holeOver({ gap: hole, ...seen })) { const at = timeOf(hole.split(' ')[0]); if (clock() - at < 24 * 60 * MIN) await tell(`The backup missed some changes just before ${new Date(at).toISOString().slice(0, 16).replace('T', ' ')} UTC. A new full backup and newer changes have arrived since, so everything after it is safe; that stretch itself can't be restored to.`); holeTold = hole; }
      for (const id of [...told.keys()]) if (!bad.some(([b]) => b === id)) { await tell(`Fixed: the backup problem "${id}" is over.`); told.delete(id); }
    } catch (e) { say('ALARM_NOT_SENT', { why: e.message, problems: bad.map(([id]) => id) }); }
    if (!bad.length && E.HEARTBEAT_URL) await fetch(E.HEARTBEAT_URL, { signal: AbortSignal.timeout(15000) }).catch((e) => say('heartbeat_failed', { why: e.message }));
    if (n + 1 < rounds) await wait(rest);
  }
}

const wholes = async (line) => (await list(`line/${line}/base/`)).filter((o) => o.key.endsWith('/whole')).map((o) => ({ line, copy: o.key.split('/')[3], at: o.at }));
const copies = async () => { const out = []; for (const l of await lines()) out.push(...await wholes(l)); return out; };   // the newest line's newest last
async function get(key, to) { const tmp = `${to}.locked`, r = await store('GET', key); await pipeline(Readable.fromWeb(r.body), createWriteStream(tmp)); await unlock(tmp, to, key); rmSync(tmp); }
/** The full copy to start from, of the newest line that has one: it must have ENDED before the asked second, or the database can't stop there. `ended` is cut to whole seconds. */
export async function pick(time, dir) {
  const at = time ? Date.parse(time.trim().replace(/([+-]\d\d)$/, '$1:00')) : Infinity;
  if (Number.isNaN(at) || (time && !/(Z|[+-]\d\d(:?\d\d)?)$/.test(time.trim()))) throw new Error(`"${time}" is not a time with its zone; write it like 2026-12-31 07:00:00+00`);
  if (time && at > Date.now()) throw new Error(`${time} has not happened yet`);
  const all = await copies();
  for (const { line, copy } of [...all].reverse()) {
    if (timeOf(copy) > at) continue;
    await get(`line/${line}/base/${copy}/whole`, join(dir, 'whole')); const { ended, files } = JSON.parse(readFileSync(join(dir, 'whole'), 'utf8'));
    if (!time || (ended && timeOf(ended) + 1000 <= at)) { const last = (await lines()).at(-1); return { line, copy, files, newer: last > line && timeOf(last.slice(0, 15)) <= at ? last : '' }; }
  }
  throw new Error(`no full copy had ended by ${time || 'now'}; the bucket has ${all.map((c) => c.copy).join(', ') || 'none'}`);
}
async function base(dir, time) {
  mkdirSync(join(dir, 'wal'), { recursive: true }); mkdirSync(join(dir, 'ask'), { recursive: true }); chmodSync(join(dir, 'ask'), 0o777);
  const { line, copy, files, newer } = await pick(time, dir); writeFileSync(join(dir, 'line'), line); if (newer) writeFileSync(join(dir, 'newer'), newer);
  for (const f of files) await get(`line/${line}/base/${copy}/${f}`, join(dir, f));
  say('full_copy_here', { copy, line });
}
/** Answers the database being restored, file by file, and keeps only a few on the disk: a day of changes never has to fit there. */
export async function feed(dir, { ahead = 8, keep = 16, until = () => false } = {}) {
  const wal = join(dir, 'wal'), ask = join(dir, 'ask'), here = (n) => existsSync(join(wal, n)), coming = new Map(), SEG = /^[0-9A-F]{24}$/; let have = null, bad = 0; const from = `line/${read(join(dir, 'line'))}/wal/`;
  const look = async () => { have = (await list(from)).map((o) => o.key.slice(from.length)).sort(); };
  const bring = (n) => coming.get(n) || coming.set(n, get(`${from}${n}`, join(wal, n)).finally(() => coming.delete(n))).get(n);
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
    if (FOLDER && !['list', 'base', 'feed'].includes(what)) throw new Error('BACKUP_ENDPOINT is the copy on the machine: it is for restoring alone');
    if (what === 'send') await send();
    else if (what === 'watch') await watch();
    else if (what === 'take-over') await takeOver();
    else if (what === 'list') { const all = await list(''), w = all.filter((o) => o.key.split('/')[2] === 'wal'); console.log(JSON.stringify({ lines: await lines(), copies: (await copies()).map((c) => `${c.line} ${c.copy}`), changes: w.length, newest: w.at(-1)?.key, mb: +(all.reduce((n, o) => n + o.size, 0) / 1e6).toFixed(1) })); }
    else if (what === 'base' && a) await base(a, b);
    else if (what === 'feed' && a) await feed(a);
    else { console.error('backup.mjs send | watch | take-over | list | base <dir> ["time"] | feed <dir>'); process.exit(2); }
  } catch (e) { say('stopped', { why: e.message }); process.exit(1); }
}
