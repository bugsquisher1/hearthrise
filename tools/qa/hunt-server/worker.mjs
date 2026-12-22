// A BENCH-ONLY always-on worker: one long-lived process that settles many hunts with the shipped three pieces of a settle
// (readHuntSettle, proposeHuntSettle, commitHuntSettle: same SQL, same engine, same bounds, same intent ids as the live edge function).
//   node worker.mjs <db> window=90000 minutes=15 conc=8 trips=direct|today [seed=] [tag=] [die=<saves>] [json=out]
// It drains hunts that are `minutes` behind in saves of `window` ms of hunt, oldest first, and reports cost per save.
import postgres from 'postgres'; import { appendFileSync } from 'node:fs'; import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url'; import { join, dirname } from 'node:path';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const HS = await import('file://' + join(ROOT, 'supabase/functions/hr-accrue/hunt-settle.js'));
const db = process.argv[2]; const a = Object.fromEntries(process.argv.slice(3).map((x) => x.split('=')));
const WIN = +(a.window || 90000), MIN = +(a.minutes || 15), CONC = +(a.conc || 8), today = a.trips === 'today', DIE = +(a.die || 0);
const types = { json: { to: 114, from: [114, 3802], serialize: (x) => (typeof x === 'string' ? x : JSON.stringify(x)), parse: (x) => JSON.parse(x) },
  int8: { to: 20, from: [20], serialize: String, parse: Number } };
const mk = () => postgres({ host: '127.0.0.1', port: 55417, user: 'postgres', database: db, max: CONC, prepare: !today, types, onnotice() {}, idle_timeout: 0,
  connection: { application_name: 'worker', TimeZone: 'UTC', ...(today ? {} : { role: 'hr_engine' }) } });
let sql = mk(); const FRESH = +(a.fresh || 0); /* fresh=1: a new database connection for every statement, what a cold edge worker brings */
const lat = { read: [], commit: [], engine: [] }; const n = { saves: 0, stmts: 0, inB: 0, outB: 0, races: 0, replayed: 0, refused: {} };
const exec = async (text, params) => { n.stmts++; const k = /apply_instance/.test(text) ? 'commit' : 'read';
  const sq = FRESH ? mk() : sql; const t = performance.now(); for (const p of params || []) if (typeof p === 'string') n.outB += p.length;
  const rows = today ? await sq.begin(async (tx) => { await tx.unsafe('set local role hr_engine'); return tx.unsafe(text, params || []); }) : await sq.unsafe(text, params || [], { prepare: true });
  lat[k].push(performance.now() - t); if (FRESH) await sq.end({ timeout: 5 }); return Array.from(rows); };
const adm = postgres({ host: '127.0.0.1', port: 55417, user: 'postgres', database: db, max: 1, onnotice() {} });
const hunts = await adm.unsafe(`select distinct on (h.instance_id) h.instance_id, h.user_id, h.slot, extract(epoch from h.hunt_from)*1000 as f from public.hunt_sessions h where ended_at is null order by h.instance_id, h.slot`);
if (a.shuffle) hunts.sort(() => Math.random() - 0.5);
const c0 = process.cpuUsage(), t0 = performance.now(); const el0 = performance.eventLoopUtilization();
let idx = 0; const one = async (h) => { const end = Number(h.f) + MIN * 60000; let miss = 0;
  for (;;) {
    const o = { exec, user: h.user_id, slot: h.slot, mode: 'tick', minWindowMs: 0, project: false };
    const p0 = await adm_from(h, o, end); if (p0 === null) return;
    const p = await HS.proposeHuntSettle(p0, p0.toMs, 0); lat.engine.push(p.engineMs);
    if (!p.commit) return;
    const r = await HS.commitHuntSettle(exec, p.commit);
    if (r && r.ok) { if (r.stage === 'replayed') n.replayed++; else { n.saves++; if (DIE && n.saves >= DIE) process.kill(process.pid, 'SIGKILL'); } miss = 0; }
    else { const e = (r && r.error) || 'none'; if (e === 'session_moved' || e === 'version_conflict') n.races++; else n.refused[e] = (n.refused[e] || 0) + 1; if (++miss > 20) return; }
  } };
/* the window's end sits on the hunt's own grid (its start + k x window), so every worker cuts the same windows */
async function adm_from(h, o, end) {
  const plan = await HS.readHuntSettle({ ...o, atMs: end }, 'tick'); if (plan.answer) { const k = plan.answer.reason; if (k !== 'not_due' && k !== 'no_hunt') n.refused['r:' + k] = (n.refused['r:' + k] || 0) + 1; return null; }
  const k = Math.floor((plan.fromMs - Number(h.f)) / WIN) + 1; const cap = plan.toMs === plan.fromMs + HS.HUNT_SETTLE_SPAN_MS ? Infinity : plan.toMs; const to = Math.min(end, cap, Number(h.f) + k * WIN); if (to <= plan.fromMs) return null; plan.toMs = to; return plan; }
await Promise.all(Array.from({ length: CONC }, async () => { for (let i = idx++; i < hunts.length; i = idx++) await one(hunts[i]); }));
const c1 = process.cpuUsage(c0), wall = performance.now() - t0; const q = (x, p) => { const s = x.slice().sort((m, k) => m - k); return +(s[Math.floor(p * (s.length - 1))] || 0).toFixed(1); };
const sum = (x) => x.reduce((m, k) => m + k, 0); const S = Math.max(1, n.saves);
const row = { tag: a.tag || '', db, window: WIN, minutes: MIN, conc: CONC, trips: today ? 'today' : 'direct', hunts: hunts.length, ...n, wallS: +(wall / 1000).toFixed(1), savesPerS: +(n.saves / wall * 1000).toFixed(1),
  workerCpuPerSave: +((c1.user + c1.system) / 1000 / S).toFixed(1), enginePerSave: +(sum(lat.engine) / S).toFixed(1), read: [q(lat.read, .5), q(lat.read, .95)], commit: [q(lat.commit, .5), q(lat.commit, .95), q(lat.commit, 1)],
  loop: +performance.eventLoopUtilization(el0).utilization.toFixed(2), rssMB: Math.round(process.memoryUsage().rss / 1048576), outKBPerSave: +(n.outB / S / 1024).toFixed(1) };
console.log(JSON.stringify(row)); if (a.json) appendFileSync(a.json, JSON.stringify(row) + '\n'); process.exit(0);
