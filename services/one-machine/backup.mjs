#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// services/one-machine/backup.mjs — THE BACKUP LEAVES THE MACHINE, LOCKED, AND COMES BACK.
//
//   backup.mjs send                      runs always: locks what backup-take.sh leaves in /backup and sends it to a bucket of another company
//   backup.mjs list                      what the bucket holds
//   backup.mjs fetch <dir> [copy]        a full copy (the newest) and every change after it, unlocked, ready for restore.sh
//
// Settings: BACKUP_ENDPOINT, BACKUP_BUCKET, BACKUP_REGION, BACKUP_KEY, BACKUP_SECRET (any S3-style store: Cloudflare R2, Backblaze B2),
// BACKUP_PASSPHRASE (AES-256-GCM: a file changed by one bit, or opened with another passphrase, refuses to open). Lose the passphrase and
// the backups are gone, so it is kept off the machine too.
// Kept: every full copy of the last BACKUP_DAYS days (14) and every change since the oldest of them: any second of that time can be restored.
// ═══════════════════════════════════════════════════════════════════════════
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, scryptSync } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync, openSync, readSync, closeSync } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { createGzip, createGunzip } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const E = process.env, WAL = /^[0-9A-F]{24}$|^[0-9A-F]{8}\.history$/, HEAD = 33, TAG = 16;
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
  const r = await fetch(`${base.origin}${path}${q ? '?' + q : ''}`, { method, body, ...(body ? { duplex: 'half' } : {}), signal: AbortSignal.timeout(15 * 60000),
    headers: { 'x-amz-date': now, 'x-amz-content-sha256': hash, ...(body ? { 'content-length': String(size) } : {}),
      Authorization: `AWS4-HMAC-SHA256 Credential=${E.BACKUP_KEY}/${day}/${region}/s3/aws4_request, SignedHeaders=${signed}, Signature=${sig}` } });
  if (!r.ok) throw new Error(`${method} ${key || 'list'}: ${r.status} ${(await r.text()).slice(0, 200)}`);
  return r;
}
export async function list(prefix) {
  const out = []; let more = null;
  do {
    const x = await (await store('GET', '', { query: { 'list-type': '2', prefix, ...(more ? { 'continuation-token': more } : {}) } })).text();
    for (const m of x.matchAll(/<Contents>[\s\S]*?<Key>([^<]+)<\/Key>[\s\S]*?<Size>(\d+)<\/Size>[\s\S]*?<\/Contents>/g)) out.push({ key: m[1], size: Number(m[2]) });
    more = /<IsTruncated>true/.test(x) ? /<NextContinuationToken>([^<]+)</.exec(x)[1] : null;
  } while (more);
  return out;
}

/* HRB1 · 16 bytes of salt · 12 of nonce · the locked gzip · 16 of tag; the file's own name is part of what is signed, so none can stand in for another */
let master = null; const keyFor = (salt) => createHmac('sha256', master ||= scryptSync(E.BACKUP_PASSPHRASE, 'hearthrise-backup', 32, { N: 1 << 15, maxmem: 1 << 27 })).update(salt).digest();
export async function lock(from, to, name) {
  const salt = randomBytes(16), nonce = randomBytes(12), c = createCipheriv('aes-256-gcm', keyFor(salt), nonce); c.setAAD(Buffer.from(name));
  writeFileSync(to, Buffer.concat([Buffer.from('HRB1\n'), salt, nonce]));
  await pipeline(createReadStream(from), createGzip({ level: /\.gz$/.test(from) ? 0 : 6 }), c, createWriteStream(to, { flags: 'a' }));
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
async function put(file, key) {
  const tmp = join('/backup', 'sending'); await lock(file, tmp, key);
  const size = statSync(tmp).size; await store('PUT', key, { body: Readable.toWeb(createReadStream(tmp)), size }); rmSync(tmp); return size;
}

async function send() {
  const days = Number(E.BACKUP_DAYS || 14), sent = new Set(); let known = false, bad = 0, count = 0, bytes = 0, lastSaid = 0;
  const pass = async () => {
    if (!known) { for (const o of await list('wal/')) sent.add(o.key); known = true; }
    for (const f of readdirSync('/backup/wal').filter((n) => WAL.test(n)).sort()) {
      const key = `wal/${f}`;
      if (!sent.has(key)) { bytes += await put(join('/backup/wal', f), key); sent.add(key); count += 1; }
      if (Date.now() - statSync(join('/backup/wal', f)).mtimeMs > 6 * 3600000) rmSync(join('/backup/wal', f));   // sent, and six hours are kept at hand
    }
    for (const b of readdirSync('/backup/base').filter((n) => /^\d{8}-\d{6}$/.test(n)).sort()) {
      const dir = join('/backup/base', b), files = readdirSync(dir); let size = 0;
      for (const f of files) size += await put(join(dir, f), `base/${b}/${f}`);
      writeFileSync('/backup/whole', JSON.stringify({ files })); size += await put('/backup/whole', `base/${b}/whole`);   // written last: a copy without it is not finished
      rmSync(dir, { recursive: true }); say('full_copy_sent', { copy: b, mb: +(size / 1e6).toFixed(1) });
      await prune(days, sent);
    }
    writeFileSync('/backup/last', new Date().toISOString());
  };
  for (;;) {
    try { await pass(); bad = 0; } catch (e) { bad += 1; say('send_failed', { times: bad, why: String(e.message).slice(0, 200) }); }
    if (Date.now() - lastSaid > 600000) { lastSaid = Date.now(); say('sent', { changes: count, mb: +(bytes / 1e6).toFixed(2) }); count = 0; bytes = 0; }
    await new Promise((r) => setTimeout(r, bad ? Math.min(60000, 5000 * bad) : 5000));
  }
}
const wholeCopies = async () => (await list('base/')).filter((o) => o.key.endsWith('/whole')).map((o) => o.key.split('/')[1]).sort();
async function prune(days, sent) {
  const copies = await wholeCopies(), from = new Date(Date.now() - days * 86400000).toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
  const old = copies.filter((c) => c < from).slice(0, Math.max(0, copies.length - 2));   // never the last two, whatever the clock says
  if (!old.length) return;
  for (const o of await list('base/')) if (old.includes(o.key.split('/')[1])) await store('DELETE', o.key);
  const first = await startOf(copies.find((c) => !old.includes(c)));
  for (const o of await list('wal/')) if (WAL.test(o.key.slice(4)) && o.key.slice(12) < first.slice(8)) { await store('DELETE', o.key); sent.delete(o.key); }
}
async function get(key, to) { const r = await store('GET', key); await pipeline(Readable.fromWeb(r.body), createWriteStream(to + '.locked')); await unlock(to + '.locked', to, key); rmSync(to + '.locked'); }
/* the first change file a copy needs, from its own manifest */
async function startOf(copy, dir = '/tmp') {
  const f = join(dir, 'manifest-' + copy); if (!existsSync(f)) await get(`base/${copy}/backup_manifest`, f);
  const w = JSON.parse(readFileSync(f, 'utf8'))['WAL-Ranges'][0], [hi, lo] = w['Start-LSN'].split('/').map((x) => parseInt(x, 16)), h = (n) => n.toString(16).toUpperCase().padStart(8, '0');
  return h(w.Timeline) + h(hi) + h(lo >>> 24);
}
async function fetchCopy(dir, copy) {
  mkdirSync(join(dir, 'wal'), { recursive: true }); const copies = await wholeCopies(); copy ||= copies.at(-1);
  if (!copies.includes(copy)) throw new Error(`no finished copy ${copy || ''}; the bucket has ${copies.join(', ') || 'none'}`);
  for (const o of await list(`base/${copy}/`)) await get(o.key, join(dir, o.key.split('/')[2]));
  const first = await startOf(copy, dir), wal = (await list('wal/')).filter((o) => o.key.endsWith('.history') || o.key.slice(4) >= first);
  for (let i = 0; i < wal.length; i += 8) await Promise.all(wal.slice(i, i + 8).map((o) => get(o.key, join(dir, o.key))));
  say('fetched', { copy, changes: wal.length });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [what, a, b] = process.argv.slice(2);
  try {
    if (what === 'send') await send();
    else if (what === 'list') { const w = await list('wal/'), all = await list(''); console.log(JSON.stringify({ copies: await wholeCopies(), changes: w.length, newest: w.at(-1)?.key, mb: +(all.reduce((n, o) => n + o.size, 0) / 1e6).toFixed(1) })); }
    else if (what === 'fetch' && a) await fetchCopy(a, b);
    else { console.error('backup.mjs send | list | fetch <dir> [copy]'); process.exit(2); }
  } catch (e) { say('stopped', { why: e.message }); process.exit(1); }
}
