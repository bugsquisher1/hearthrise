// Everybody comes back at once: every hero's page asks for its hunt in the same instant. burst.mjs <template> <conns> <today|state>
//   today: the shipped viewed settle (read, engine, save if due, whole answer).  state: only the character read an always-on worker's answer would add.
import postgres from 'postgres'; import { performance } from 'node:perf_hooks'; import { gzipSync } from 'node:zlib'; import { appendFileSync } from 'node:fs';
const HS = await import('../../../supabase/functions/hr-accrue/hunt-settle.js');
const [tpl, conns, mode] = process.argv.slice(2); const name = 'burst_' + process.pid; const O = { host: '127.0.0.1', port: 55417, user: 'postgres', onnotice() {} };
const types = { json: { to: 114, from: [114, 3802], serialize: (x) => (typeof x === 'string' ? x : JSON.stringify(x)), parse: JSON.parse }, int8: { to: 20, from: [20], serialize: String, parse: Number } };
const a = postgres({ ...O, database: 'postgres', max: 1 }); await a.unsafe(`create database ${name} template ${tpl}`);
const b = postgres({ ...O, database: name, max: 1 }); // hunts one flush old, as after a short outage
await b.unsafe(`update public.hunt_instances set settled_to=date_trunc('second',now())-interval '90 seconds', next_swing_at=date_trunc('second',now())-interval '90 seconds'`);
await b.unsafe(`update public.hunt_sessions h set entered_at=i.settled_to-interval '1 minute',hunt_from=i.settled_to,settled_to=i.settled_to,next_swing_at=i.settled_to from public.hunt_instances i where i.id=h.instance_id and h.ended_at is null`);
const heroes = await b.unsafe('select user_id u, slot s from public.hunt_sessions where ended_at is null');
const sql = postgres({ ...O, database: name, max: +conns, types, prepare: false, connection: { TimeZone: 'UTC', role: 'hr_engine' } });
await Promise.all(Array.from({ length: +conns }, () => sql.unsafe('select pg_sleep(0.05)')));
await Promise.all(heroes.slice(0, +conns).map((h) => sql.unsafe('select public.hr_state_of($1::uuid,$2::int)', [h.u, h.s])));
const exec = async (t, p) => Array.from(await sql.unsafe(t, p || [])); const lat = [], raw = [], gz = []; const out = {};
const t0 = performance.now(), c0 = process.cpuUsage();
await Promise.all(heroes.map(async (h) => { let r; const run = async () => (mode === 'state' ? { outcome: 'state', body: (await exec('select public.hr_state_of($1::uuid,$2::int) as s', [h.u, h.s]))[0].s }
    : HS.settleHunt({ exec, user: h.u, slot: h.s, mode: 'settle', live: true, project: true, bucket: null })); r = await run(); lat.push(performance.now() - t0);
  const k = r.outcome + (r.reason ? ':' + r.reason : ''); out[k] = (out[k] || 0) + 1; const j = JSON.stringify(r.body); raw.push(j.length); gz.push(gzipSync(j).length); }));
const wall = performance.now() - t0, c = process.cpuUsage(c0); const q = (x, p) => Math.round(x.slice().sort((m, n) => m - n)[Math.floor(p * (x.length - 1))]); const av = (x) => +(x.reduce((m, n) => m + n, 0) / x.length / 1024).toFixed(1);
const row = { heroes: heroes.length, conns: +conns, mode, wallMs: Math.round(wall), p50: q(lat, .5), p95: q(lat, .95), max: q(lat, 1), jsCpuMs: Math.round((c.user + c.system) / 1000), rawKB: av(raw), gzKB: av(gz), out };
console.log(JSON.stringify(row)); appendFileSync('/tmp/burst.jsonl', JSON.stringify(row) + '\n'); await sql.end(); await b.end(); await a.unsafe(`drop database ${name}`); process.exit(0);
