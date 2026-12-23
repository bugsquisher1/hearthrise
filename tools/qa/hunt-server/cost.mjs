// The cost model. Every input is measured on the private copy (B), read from live (L) or assumed (A). DB cores are at live speed (bench x1.65, 18 live saves).
const LIVE = 1.65, WATCH = 0.2, BG = 1.3, UTIL = 0.6;
const db = { // cores per party
  today: { closed: 40 * .083 * LIVE / 3600, watched: .0056 * LIVE },
  /* MEASURED before/after by the cost thread (hunt-performance/raw, PG17, medians of three pairs): closed fours' DB CPU x0.63 (Sewer .62, Krell .63, Ford .61,
     Tower .65), a watched four's x0.76, applied to `today` so both rows keep one scale. Built, not live yet (1618, 1619, 1628). */
  measured: { closed: 40 * .083 * LIVE * .63 / 3600, watched: .0056 * LIVE * .76 },
  /* What v0.3.38 runs: the 3-minute closed saves are held back, so closed x0.91 and 40 saves an hour. Needs save_pools copies past ~33 parties (one worker a function name). */
  corrected: { closed: 40 * .083 * LIVE * .91 / 3600, watched: .0056 * LIVE * .76 },
  trimmed: { closed: 40 * .083 * LIVE * .8 / 3600, watched: 80 * .083 * LIVE * .8 / 3600 + .05 / 60 },
  worker: { closed: 12 * .102 * LIVE / 3600, watched: 24 * .102 * LIVE / 3600 + .05 / 60 } };
const W_CPU = .1325 / 90;                       // vCPU per party on a warm worker (B: 132 ms a 90 s save, engine + JSON + driver)
const tiers = [['Small', .3, 15], ['Medium', .5, 60], ['Large', 2 * UTIL, 110], ['XL', 4 * UTIL, 210], ['2XL', 8 * UTIL, 410], ['4XL', 16 * UTIL, 960], ['8XL', 32 * UTIL, 1870], ['12XL', 48 * UTIL, 2800], ['16XL', 64 * UTIL, 3730]];
const fly = [['1x', 1, 33], ['2x', 2, 66], ['4x', 4, 132.01], ['8x', 8, 264.01]];
const pop = [100, 500, 1000, 2000, 2500, 5000, 10000, 12500];
const min = 43800;
for (const m of ['today', 'measured', 'corrected', 'trimmed', 'worker']) { console.log('\n' + m); for (const n of pop) {
  const w = n * WATCH, c = n - w, cores = (c * db[m].closed + w * db[m].watched) * BG;
  const t = tiers.find((x) => x[1] >= cores) || ['none', 0, NaN];
  const inv = m === 'worker' ? w * min : c * (m === 'measured' ? 20 : 40) * 730 + (m === 'today' || m === 'measured' || m === 'corrected' ? w * 6.2 * min : w * (40 * 730 + 2 * min));
  const invC = Math.max(0, inv / 1e6 - 2) * 2;
  const frames = m === 'today' || m === 'measured' || m === 'corrected' ? w * 2.25 * 2 * min : w * .3 * 2 * min; const rt = Math.max(0, frames / 1e6 - 5) * 2.5 + Math.max(0, w - 500) / 1000 * 10;
  const eg = m === 'today' || m === 'measured' || m === 'corrected' ? w * (m === 'today' ? 123 : 108) * min / 1048576 : m === 'trimmed' ? w * 40 * min / 1048576 : w * 10 * min / 1048576; const egC = Math.max(0, eg - 250) * .09;
  const rows = m === 'worker' ? .57 * .35 * 30 : m === 'today' || m === 'corrected' ? .57 * 90 : m === 'measured' ? .57 * (.8 * .55 + .2) * 90 : .57 * 30; const disk = n * 4 * rows / 1024, dC = Math.max(0, disk - 8) * .125;
  let host = 0, hs = '-'; if (m === 'worker') { const need = n * W_CPU / UTIL; let best = null; for (const f of fly) { const k = Math.max(2, Math.ceil(need / f[1]) + 1); if (k > 12 && f[1] < 8) continue; const p = k * f[2]; if (!best || p < best[0] - 1) best = [p, k + ' x ' + f[0]]; } host = best[0] + w * 16 * min / 1048576 * .02; hs = best[1]; }
  const fixed = 25 + 100 - 10; const tot = fixed + t[2] + invC + rt + egC + dC + host;
  console.log([n, 'cores ' + cores.toFixed(2), t[0], t[2], 'fixed ' + fixed, 'inv ' + invC.toFixed(0), 'rt ' + rt.toFixed(0), 'egress ' + egC.toFixed(0), 'disk ' + disk.toFixed(0) + 'GB ' + dC.toFixed(0), 'host ' + hs + ' ' + host.toFixed(0), 'TOTAL ' + tot.toFixed(0)].join(' | ')); } }
