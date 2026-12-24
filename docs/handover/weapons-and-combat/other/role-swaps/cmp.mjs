// Paired comparison of cells against a base cell within a group. node cmp.mjs <file.jsonl> <groupParts> <baseTag> [metrics]
// key = a|b|c ; groupParts = how many leading parts form the group (e.g. 2 -> ground|set), the rest is the tag.
import fs from 'node:fs';
const [file, gp = '2', baseTag = 'base'] = process.argv.slice(2);
const rows = fs.readFileSync(file, 'utf8').trim().split('\n').map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((r) => r && !r.err);
const errs = fs.readFileSync(file, 'utf8').trim().split('\n').filter((l) => l.includes('"err"')).length; if (errs) console.log('ERRORS:', errs);
const G = {}; for (const r of rows) { const ps = r.key.split('|'); const g = ps.slice(0, +gp).join('|'), t = ps.slice(+gp).join('|'); ((G[g] = G[g] || {})[t] = G[g][t] || {})[r.seed] = r; }
const gross = (r) => r.coin + r.commons;
const M = { xp: (r) => r.xp, gross, sup: (r) => r.store, net: (r) => gross(r) - r.store };
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const f = (x) => (x >= 0 ? '+' : '') + x.toFixed(1);
for (const [g, arms] of Object.entries(G)) {
  const base = arms[baseTag]; if (!base) { console.log(g, 'no base', Object.keys(arms).join(',')); continue; }
  const seeds = Object.keys(base);
  const b = (m) => mean(seeds.map((s) => M[m](base[s])));
  console.log(`${g}  [${baseTag}] n${seeds.length} xp ${Math.round(b('xp'))} gross ${Math.round(b('gross'))} sup ${Math.round(b('sup'))} net ${Math.round(b('net'))} depth ${mean(seeds.map((s) => base[s].depthMed)).toFixed(0)} falls ${mean(seeds.map((s) => base[s].falls)).toFixed(1)} fb ${mean(seeds.map((s) => base[s].fallbacks)).toFixed(1)} lowP10 ${mean(seeds.map((s) => base[s].lowP10)).toFixed(0)}`);
  for (const [t, a] of Object.entries(arms)) {
    if (t === baseTag) continue; const ss = seeds.filter((s) => a[s]); if (!ss.length) continue;
    const d = (m) => ss.map((s) => 100 * (M[m](a[s]) / M[m](base[s]) - 1));
    const dx = d('xp');
    console.log(`   ${t.padEnd(22)} n${ss.length} xp ${f(mean(dx))}% [${f(Math.min(...dx))},${f(Math.max(...dx))}]  gross ${f(mean(d('gross')))}%  sup ${f(mean(d('sup')))}% (${f(mean(ss.map((s) => a[s].store - base[s].store)))} g)  net ${f(mean(d('net')))}%  depth ${mean(ss.map((s) => a[s].depthMed)).toFixed(0)} falls ${mean(ss.map((s) => a[s].falls)).toFixed(1)} fb ${mean(ss.map((s) => a[s].fallbacks)).toFixed(1)} lowP10 ${mean(ss.map((s) => a[s].lowP10)).toFixed(0)}`);
  }
}
