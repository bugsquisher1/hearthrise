// Many parties in ONE process, interleaved: does the per-party cost hold when 500 different hunts share caches and heap?
//   node [--max-old-space-size=N] many.mjs <parties> <batch|live> <windows> <out.jsonl>
// Every party is its own secret; party k plays scenario k mod MIX; each window is 90 s of hunt. 'live' keeps the world object.
import { party, accrueHunt, liveWindow, cpuMs, q } from './kit.mjs';
import { appendFileSync } from 'node:fs';
import { PerformanceObserver } from 'node:perf_hooks';
const N = +process.argv[2], mode = process.argv[3], W = +process.argv[4], out = process.argv[5];
const MIX = ['four_L12_thicket', 'four_L24_glade', 'four_L40_warrens', 'four_L50_ford', 'four_L90_krell', 'four_L110_kilns', 'aoe_L95_muster_full', 'four_L168_gallowgate'];
let gc = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) gc += e.duration; }).observe({ entryTypes: ['gc'] });
const mem = () => { global.gc && global.gc(); const m = process.memoryUsage(); return { heap: m.heapUsed / 1048576, rss: m.rss / 1048576 }; };
const run = mode === 'live' ? (i, s) => liveWindow(i, s, 2000) : accrueHunt;
{ const st = {}; for (const m of MIX) { const p = party(m, { spanMs: 270000, secret: '5' }); while (p.inp) p.give(run(p.inp, st[m] = st[m] || { world: null })); } }
const m0 = mem();
const ps = Array.from({ length: N }, (_, k) => ({ p: party(MIX[k % MIX.length], { spanMs: 90000 * (W + 1), secret: String(1000003n * BigInt(k + 1)) }), s: { world: null } }));
// first window (walk in, build) is not counted
for (const x of ps) if (x.p.inp) x.p.give(run(x.p.inp, x.s));
const m1 = mem(); const ms = []; let sim = 0, saveBytes = 0, saves = 0; gc = 0;
const c0 = cpuMs(), t0 = performance.now();
for (let w = 0; w < W; w++) for (const x of ps) {
  if (!x.p.inp) continue; const a = performance.now(), from = x.p.inp.window.fromMs; const o = run(x.p.inp, x.s); ms.push(performance.now() - a);
  if (o.accrued) { sim += o.settledTo - from; saves++; saveBytes += JSON.stringify({ w: o.world, m: o.members }).length; } x.p.give(o);
}
await new Promise((r) => setTimeout(r, 50));
const cpu = cpuMs() - c0, wall = performance.now() - t0, m2 = mem();
const row = { parties: N, mode, windows: ms.length, engineMsPerPartyHour: Math.round(ms.reduce((a, b) => a + b, 0) / (sim / 3.6e6)), cpuMsPerPartyHour: Math.round(cpu / (sim / 3.6e6)), wallMsPerPartyHour: Math.round(wall / (sim / 3.6e6)),
  p50: +q(ms, .5).toFixed(1), p95: +q(ms, .95).toFixed(1), p99: +q(ms, .99).toFixed(1), max: +Math.max(...ms).toFixed(1), gcMsPerPartyHour: Math.round(gc / (sim / 3.6e6)),
  heapPerPartyKB: Math.round((m2.heap - m0.heap) / N * 1024), heapMB: Math.round(m2.heap), rssMB: Math.round(m2.rss), saveKB: +(saveBytes / saves / 1024).toFixed(1), partiesPerCoreAt100: Math.round(3.6e6 / (cpu / (sim / 3.6e6))) };
appendFileSync(out, JSON.stringify(row) + '\n'); console.log(JSON.stringify(row));
