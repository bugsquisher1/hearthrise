// Engine CPU per party for each execution model. One scenario a process; modes warmed, then measured in two passes (second reversed).
import { SCENARIOS, party, accrueHunt, liveWindow, q, cpuMs } from './kit.mjs';
import { appendFileSync } from 'node:fs';
const name = process.argv[2], out = process.argv[3];
const M = {
  'stored_2s': [2000, accrueHunt], 'stored_10s': [10000, accrueHunt], 'stored_30s': [30000, accrueHunt], 'stored_90s': [90000, accrueHunt],
  'stored_300s': [300000, accrueHunt], 'stored_900s': [900000, accrueHunt],
  'live_2s_save90': [90000, (i, s) => liveWindow(i, s, 2000)], 'live_10s_save90': [90000, (i, s) => liveWindow(i, s, 10000)], 'live_90s_save90': [90000, (i, s) => liveWindow(i, s, 90000)],
};
const play = (mode, spanMs, secret) => {
  const [windowMs, f] = M[mode]; const st = { world: null }; const p = party(name, { spanMs, windowMs, secret });
  let sim = 0; const ms = []; let bytes = 0, kills = 0; let c = 0;
  while (p.inp) {
    const c0 = process.threadCpuUsage ? process.threadCpuUsage() : process.cpuUsage(); const o = f(p.inp, st);
    const c1 = process.threadCpuUsage ? process.threadCpuUsage() : process.cpuUsage();
    const d = (c1.user + c1.system - c0.user - c0.system) / 1000;
    if (o.accrued) { ms.push(d); c += d; sim += o.settledTo - p.inp.window.fromMs; bytes = Math.max(bytes, o.world ? o.world.length : 0); kills += o.events.filter((e) => e.type === 'kill').length; }
    p.give(o);
  }
  return { sim, c, ms, bytes, kills };
};
const t0 = performance.now(); const first = (() => { const st = {}; const p = party(name, { spanMs: 90000 }); const a = performance.now(); accrueHunt(p.inp); return performance.now() - a; })();
const WARM = 900000, SPAN = 1800000;
for (const m of ['stored_90s', 'live_2s_save90', 'stored_2s']) play(m, m === 'stored_2s' ? 300000 : WARM, '77');
const r = {};
for (const order of [Object.keys(M), Object.keys(M).reverse()]) for (const m of order) {
  const x0 = cpuMs(), k = play(m, SPAN, String(-4611686018427387904n + BigInt(order[0].length))), x1 = cpuMs();
  const e = r[m] = r[m] || { sim: 0, c: 0, all: 0, ms: [], bytes: 0, kills: 0 };
  e.sim += k.sim; e.c += k.c; e.all += x1 - x0; e.ms.push(...k.ms); e.bytes = Math.max(e.bytes, k.bytes); e.kills += k.kills;
}
const row = { name, node: process.version, coldFirst90: +first.toFixed(1), modes: {} };
for (const [m, e] of Object.entries(r)) row.modes[m] = { perHour: +(e.c / (e.sim / 3600000)).toFixed(0), perHourAllThreads: +(e.all / (e.sim / 3600000)).toFixed(0), p50: +q(e.ms, .5).toFixed(1), p95: +q(e.ms, .95).toFixed(1), max: +Math.max(...e.ms).toFixed(1), worldBytes: e.bytes, killsPerHour: Math.round(e.kills / (e.sim / 3600000)) };
appendFileSync(out, JSON.stringify(row) + '\n');
console.log(name.padEnd(21), 'cold', row.coldFirst90, Object.entries(row.modes).map(([m, e]) => m + ' ' + e.perHour).join(' | '), 'secs', ((performance.now() - t0) / 1000).toFixed(0));
