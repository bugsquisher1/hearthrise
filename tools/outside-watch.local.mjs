#!/usr/bin/env node
// tools/outside-watch.local.mjs — RUN THE OUTSIDE WATCH (services/outside-watch): on this PC, or on Cloudflare's free plan. Coordinator only.
//
//   node tools/outside-watch.local.mjs --here            on this PC until Ctrl+C. It stops whenever the PC does
//   node tools/outside-watch.local.mjs --here --quiet    the same, writing what it would post to the screen and posting nothing
//   node tools/outside-watch.local.mjs --setup           say what a set-up on Cloudflare would do
//   node tools/outside-watch.local.mjs --setup --go      deploy it, give it its secrets. First: npx wrangler login (one press in the browser)
//   node tools/outside-watch.local.mjs --key --go        once 3780-outside-watch.sql is applied: a new key, its sha256 to the database, the key to Cloudflare
//   node tools/outside-watch.local.mjs --off --go        take it off Cloudflare, evidence included, and its key out of the database
//
// SECRETS, in ~/.hearthrise, read as file bytes, never printed and never in argv: watch-webhook (the Discord channel's webhook) and watch-read-token (a
// Supabase access token for this project alone with Logs: read, nothing else). ~/.supabase-token can do everything, so it never leaves this PC: --here may
// use it, --setup refuses it. --here keeps its minutes and evidence in ~/.hearthrise/outside-watch.
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Watch } from '../services/outside-watch/watch.js';
import { SUPABASE_CONFIG } from '../src/net/supabase-bootstrap.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), DIR = join(ROOT, 'services', 'outside-watch');
const REF = 'nezapsylztqbbwuwembx', API = `https://api.supabase.com/v1/projects/${REF}`, WRANGLER = 'wrangler@4.177.0';
const HOME = join(homedir(), '.hearthrise'), has = (a) => process.argv.includes(a), GO = has('--go');
const secret = (path) => { if (!existsSync(path)) return ''; const s = readFileSync(path, 'utf8').trim(); if (!/^[\x21-\x7e]+$/.test(s)) throw new Error(`${path} is empty or holds more than one line`); return s; };
/* watch-disk: the reads and writes a second the machine's disk keeps up for good, from Supabase's table. Change it with the machine. */
const disk = () => Number(secret(join(HOME, 'watch-disk'))) || null;
const settings = () => ({ url: SUPABASE_CONFIG.url, key: SUPABASE_CONFIG.publishableKey, site: 'https://hearthrise.net/play.html', elsewhere: 'https://www.cloudflare.com/cdn-cgi/trace', ping: secret(join(HOME, 'watch-ping')), machine: { iops: disk() },
  metrics: { url: `${API}/analytics/metrics`, logs: `${API}/analytics/endpoints/logs` } });

const hookOf = () => { const h = secret(join(HOME, 'watch-webhook')); if (!/^https:\/\/discord\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(h)) throw new Error('~/.hearthrise/watch-webhook is missing or is not a Discord webhook'); return h; };
function wrangler(args, input) {
  const r = spawnSync('npx', ['--yes', WRANGLER, ...args], { cwd: DIR, input, encoding: 'utf8', shell: process.platform === 'win32', stdio: [input === undefined ? 'inherit' : 'pipe', 'inherit', 'inherit'] });
  if (r.status !== 0) throw new Error(`wrangler ${args[0]} ended with ${r.status}`);
}

async function here() {
  const dir = join(HOME, 'outside-watch'); mkdirSync(join(dir, 'minutes'), { recursive: true }); mkdirSync(join(dir, 'kept'), { recursive: true });
  const f = (k) => join(dir, `${k.replace(/[^\w-]/g, '_')}.json`), day = (at) => join(dir, 'minutes', `${new Date(at).toISOString().slice(0, 10)}.jsonl`);
  const quiet = has('--quiet'), log = (m) => console.log(`${new Date().toISOString()} ${m}`);
  const host = {
    now: () => Date.now(), sleep: (ms) => new Promise((r) => { setTimeout(r, ms); }), log,
    fetch: async (u, i) => { if (quiet && u.startsWith('quiet:')) { log(typeof i.body === 'string' ? JSON.parse(i.body).content : `${JSON.parse(i.body.get('payload_json')).content} [file]`); return new Response('{"id":"1"}'); } return fetch(u, i); },
    get: async (k) => (existsSync(f(k)) ? JSON.parse(readFileSync(f(k), 'utf8')) : null), put: async (k, v) => writeFileSync(f(k), JSON.stringify(v)), drop: async (k) => rmSync(f(k), { force: true }),
    addRow: async (at, o) => appendFileSync(day(at), JSON.stringify(o) + '\n'),
    rows: async (a, b) => [...new Set([day(a), day(b)])].filter(existsSync).flatMap((p) => readFileSync(p, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))).filter((r) => r.at >= a && r.at <= b),
    dropBefore: async (at) => { for (const n of readdirSync(join(dir, 'minutes'))) if (n < `${new Date(at).toISOString().slice(0, 10)}`) rmSync(join(dir, 'minutes', n)); },
    keep: async (id, text) => writeFileSync(join(dir, 'kept', `${id}.json`), text),
  };
  const s = settings(), token = secret(join(HOME, 'watch-read-token')) || secret(join(homedir(), '.supabase-token'));
  const w = new Watch(host, { ...s, metrics: token ? { ...s.metrics, token } : null, watchKey: secret(join(HOME, 'watch-key')), discord: quiet ? 'quiet:' : hookOf() });
  log(`watching from this PC${quiet ? ', posting nothing' : ''}${s.machine.iops ? '' : ', without the disk\'s share (no watch-disk file)'}; minutes and evidence in ${dir}`);
  for (;;) { let wait = 5000; try { wait = await w.turn(); } catch (e) { log(`a turn failed: ${e.message}`); } await host.sleep(wait); }
}

async function setup() {
  const hook = hookOf(), token = secret(join(HOME, 'watch-read-token'));
  if (!token) throw new Error('~/.hearthrise/watch-read-token is missing: a Supabase access token for this project with Logs: read and nothing else');
  if (!disk()) throw new Error('~/.hearthrise/watch-disk is missing: the reads and writes a second this machine\'s disk keeps up');
  if (token === secret(join(homedir(), '.supabase-token'))) throw new Error('watch-read-token is the full access token: it never leaves this PC. Make one with Logs: read only');
  const m = await fetch(`${API}/analytics/metrics`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20000) });
  const over = await fetch(`${API}/api-keys`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20000) });
  console.log(`the read token reads the machine's numbers: ${m.status === 200 ? 'yes' : `NO (${m.status})`}; it can read the project's keys: ${over.ok ? 'YES, it is too strong' : 'no'}`);
  if (m.status !== 200 || over.ok) throw new Error('the read token is not the right one');
  if (!GO) { console.log('would deploy services/outside-watch to Cloudflare and give it four secrets. Add --go'); return; }
  wrangler(['deploy']);
  const key = secret(join(HOME, 'watch-key'));
  wrangler(['secret', 'bulk'], JSON.stringify({ SETTINGS: JSON.stringify(settings()), DISCORD_WEBHOOK: hook, SUPABASE_READ_TOKEN: token, ...(key ? { WATCH_KEY: key } : {}) }));
  console.log('on. Within a minute the channel says "The outside watch is on".');
}

const database = (query) => fetch(`${API}/database/query`, { method: 'POST', headers: { authorization: `Bearer ${secret(join(homedir(), '.supabase-token'))}`, 'content-type': 'application/json' },
  body: JSON.stringify({ query }), signal: AbortSignal.timeout(20000) });

/** Off Cloudflare first, then the database forgets the key: with one set and nobody asking, it would report the watch as gone quiet. */
async function off() {
  if (!GO) { console.log('would take the watch and its evidence off Cloudflare, and its key out of the database. Add --go'); return; }
  wrangler(['delete', '--force']);
  if (!existsSync(join(HOME, 'watch-key'))) { console.log('off'); return; }
  const r = await database('update hr_ops.outside_watch set sha256 = null, seen_at = null where id returning id');
  if (!r.ok || (await r.json()).length !== 1) throw new Error(`the watch is off, but the database still has its key (${r.status}) and will report it as gone quiet`);
  rmSync(join(HOME, 'watch-key')); console.log('off, and the database has forgotten its key');
}

async function newKey() {
  if (!GO) { console.log('would make a new key, give the database its sha256 and Cloudflare the key. Add --go'); return; }
  const key = randomBytes(32).toString('base64url'), sha = createHash('sha256').update(key).digest('hex');
  const r = await database(`update hr_ops.outside_watch set sha256 = '${sha}', seen_at = now() where id returning id`);
  if (!r.ok || (await r.json()).length !== 1) throw new Error(`the database did not take the key (${r.status}): is 3780-outside-watch.sql applied?`);
  writeFileSync(join(HOME, 'watch-key'), key, { mode: 0o600 });
  wrangler(['secret', 'bulk'], JSON.stringify({ WATCH_KEY: key }));
  console.log('the database and the watch share a new key');
}

try {
  if (has('--here')) await here();
  else if (has('--setup')) await setup();
  else if (has('--key')) await newKey();
  else if (has('--off')) await off();
  else console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(3, 11).join('\n'));
} catch (e) { console.error(e.message); process.exitCode = 1; }
