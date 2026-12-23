#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════════
// tools/perf/edge-host.mjs — THE ENGINE INSIDE THE HOST'S OWN PROGRAM, ON THIS MACHINE (2026-12-23, the hunt cost overhaul).
//
//   node tools/perf/edge-host.mjs --fetch [dir]                            get Supabase's edge-runtime (Docker Hub, pinned by digest), once
//   node tools/perf/edge-host.mjs --db <database> [--port 9200] [--copies N] [dir]   serve this checkout's hr-accrue (and hr-accrue-s1..sN) on it
//
// A bench, never a guard, and never pointed at production: it only knows 127.0.0.1. Linux x64.
//
// WHY. The host's CPU limit is a WORKER's (1 s soft: no new call; 2 s hard: stopped with every call in it), a function name has one live
// worker at a time, and that worker is given every call that arrives. Node shows none of it: on 2026-12-22 a load test's own arithmetic said
// 490 parties where one name saves about 33 (tools/beta-load.mjs --edge). This serves the packed function the way Supabase's main service
// does: one pool a name, a worker kept until it is retired. A worker's end is printed (EV Shutdown: its reason and CPU ms; `EarlyDrop` is a
// normal retirement, `CPUTime` a worker stopped at the hard limit).
//
// WHAT IT CANNOT SHOW. This is one machine. Live, two calls sent together met in one worker 62 times of 68, so the host has a little more
// room than this; and this CPU is not the host's (a party's 90 s save is ~540 ms live).
//
// WITH THE LOAD TEST. It prints its database first: start this on that name while it builds its world, then it sends every hunt body here:
//   node tools/beta-load.mjs --shape=krell4 --accounts=100 --online=0 --edge=http://127.0.0.1:9200/hr-accrue-s1,http://127.0.0.1:9200/hr-accrue-s2
// ════════════════════════════════════════════════════════════════════════════
import { createHash } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createConnection, createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { K_SECRET } from '../../tests/world-tick-token-shims.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const taken = new Set(['db', 'port', 'copies'].map((k) => argv.indexOf('--' + k) + 1).filter((i) => i > 0));
const DIR = argv.find((a, i) => !a.startsWith('--') && !taken.has(i)) || join(tmpdir(), 'hr-edge-host');
const PG_PORT = Number(process.env.HR_PG_PORT || 55417);

/* supabase/edge-runtime v1.83.0, linux/amd64: the two layers that hold the program and the one library it loads */
const REPO = 'supabase/edge-runtime';
const LAYERS = [
  { digest: 'sha256:bbbb54b72890720a580e41b8f36f9278804297c53607e1a9f3c3c37c7b9a2c6c', file: 'usr/local/bin/edge-runtime' },
  { digest: 'sha256:e0abc569db8aebd449a003fd40a4f3f189ab38d82465005a6426bd028bef1bdb', file: 'usr/lib' },
];
async function fetchHost() {
  const { token } = await (await fetch(`https://auth.docker.io/token?service=registry.docker.io&scope=repository:${REPO}:pull`)).json();
  mkdirSync(join(DIR, 'host'), { recursive: true });
  for (const l of LAYERS) {
    const r = await fetch(`https://registry-1.docker.io/v2/${REPO}/blobs/${l.digest}`, { headers: { Authorization: 'Bearer ' + token } });
    if (!r.ok) throw new Error(`Docker Hub answered ${r.status} for ${l.file}`);
    const bytes = Buffer.from(await r.arrayBuffer());
    const got = 'sha256:' + createHash('sha256').update(bytes).digest('hex');
    if (got !== l.digest) throw new Error(`${l.file}: the layer is ${got}, not the pinned ${l.digest}`);
    const tgz = join(DIR, 'layer.tgz'); writeFileSync(tgz, bytes);
    execFileSync('tar', ['-xzf', tgz, '-C', join(DIR, 'host'), l.file]); rmSync(tgz);
  }
  console.log(`edge-runtime is in ${join(DIR, 'host')}`);
}

/* The host's part. One pool a function name; a retired worker's call goes to the next one, as Supabase's main service does it. */
const MAIN = `const env = Object.entries(Deno.env.toObject()).filter(([k]) => /^(HR_|SUPABASE_|DENO)|_PROXY$/.test(k));
Deno.serve(async (req) => { const name = new URL(req.url).pathname.split('/').pop();
  const go = async () => { try {
      const w = await EdgeRuntime.userWorkers.create({ servicePath: Deno.env.get('FNS') + '/' + name, memoryLimitMb: 256, workerTimeoutMs: 400000, noModuleCache: false,
        envVars: env, forceCreate: false, cpuTimeSoftLimitMs: 1000, cpuTimeHardLimitMs: 2000 });
      return await w.fetch(req); }
    catch (e) { if (e instanceof Deno.errors.WorkerAlreadyRetired) return await go();
      return new Response(JSON.stringify({ code: 'WORKER_LIMIT', msg: String(e && e.message || e) }), { status: 546, headers: { 'Content-Type': 'application/json' } }); } };
  return await go(); });`;
const EVENTS = `for await (const d of new globalThis.EventManager()) { const k = d.event_type, m = d.event || {};
  if (k === 'Shutdown') console.error('EV Shutdown ' + String(d.metadata?.execution_id || '').slice(0, 8) + ' ' + m.reason + ' cpu ' + m.cpu_time_used + ' ms');
  else if (k === 'BootFailure') console.error('EV BootFailure ' + JSON.stringify(m)); }`;

async function serve() {
  const db = opt('db'); const port = Number(opt('port', 9200)); const copies = Number(opt('copies', 0));
  if (!/^[a-z0-9_]+$/i.test(String(db || ''))) throw new Error('--db <the scratch database>');
  const bin = join(DIR, 'host', 'usr', 'local', 'bin', 'edge-runtime');
  if (!existsSync(bin)) throw new Error(`no edge-runtime in ${DIR}: run with --fetch first`);
  const fns = join(DIR, 'fns-' + port); rmSync(fns, { recursive: true, force: true });
  execFileSync('node', [join(ROOT, 'tools', 'pack-edge.mjs'), 'hr-accrue', '--out', join(fns, 'hr-accrue')], { cwd: ROOT, stdio: 'ignore' });
  for (let k = 1; k <= copies; k++) cpSync(join(fns, 'hr-accrue'), join(fns, 'hr-accrue-s' + k), { recursive: true });
  for (const [n, src] of [['main', MAIN], ['events', EVENTS]]) { mkdirSync(join(DIR, n), { recursive: true }); writeFileSync(join(DIR, n, 'index.ts'), src); }
  /* the engine refuses any port but the pooler's (index.ts POOLER_OK) */
  const pipe = createServer((c) => { const u = createConnection(PG_PORT, '127.0.0.1'); c.pipe(u); u.pipe(c); c.on('error', () => u.destroy()); u.on('error', () => c.destroy()); });
  await new Promise((ok) => { pipe.once('error', (e) => { if (e.code !== 'EADDRINUSE') throw e; ok(); }); pipe.listen(6543, '127.0.0.1', ok); });
  /* a clean environment: nothing of this session's reaches the function */
  const pass = Object.fromEntries(['HTTPS_PROXY', 'SSL_CERT_FILE', 'DENO_CERT', 'NODE_EXTRA_CA_CERTS'].filter((k) => process.env[k]).map((k) => [k, process.env[k]]));
  const child = spawn(bin, ['start', '--main-service', join(DIR, 'main'), '-p', String(port), '--policy', 'per_worker', '--event-worker', join(DIR, 'events')], { stdio: ['ignore', 'inherit', 'inherit'],
    env: { PATH: '/usr/bin:/bin', HOME: DIR, DENO_DIR: join(DIR, 'deno'), LD_LIBRARY_PATH: join(DIR, 'host', 'usr', 'lib'), NO_PROXY: '127.0.0.1,localhost', ...(pass.NODE_EXTRA_CA_CERTS && !pass.DENO_CERT ? { DENO_CERT: pass.NODE_EXTRA_CA_CERTS } : {}), ...pass,
      FNS: fns, HR_ENGINE_DB_URL: `postgres://postgres@127.0.0.1:6543/${db}`, HR_TICK_SHARED_SECRET: K_SECRET, SUPABASE_URL: 'http://127.0.0.1:8790' } });
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => child.kill('SIGTERM'));
  child.on('exit', (code) => process.exit(code ?? 1));
}

try { await (argv.includes('--fetch') ? fetchHost() : serve()); } catch (e) { console.error('edge-host: ' + e.message); process.exitCode = 1; }
