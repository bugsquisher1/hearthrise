// rank.mjs <cleandir...> (0 gens): a first filter before the read. Per cleaned roll: `grow`, the largest frame's opaque area over the
// still's (a swoosh or a new object left attached grows it), and `move`, the largest silhouette change (xor / union). Per facing the
// rolls that move (>= 0.06) are ranked by grow; writes best.json (facing -> roll dirs, best first) and prints it. The read decides.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodePNG } from '../../../../tools/world-art/png.mjs';
function measure(dir) {
  const fr = readdirSync(dir).filter((f) => /^\d+\.png$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b)).map((f) => decodePNG(readFileSync(join(dir, f))));
  const n = fr[0].width * fr[0].height, on = (im, i) => im.data[i * 4 + 3] >= 128;
  let a0 = 0; for (let i = 0; i < n; i++) a0 += on(fr[0], i);
  let grow = 1, move = 0;
  for (const b of fr.slice(1)) { let a = 0, x = 0, u = 0; for (let i = 0; i < n; i++) { const p = on(fr[0], i), q = on(b, i); a += q; if (p || q) u++; if (p !== q) x++; } grow = Math.max(grow, a / a0); move = Math.max(move, x / u); }
  return { grow: +grow.toFixed(2), move: +move.toFixed(2) };
}
const by = {};
for (const b of process.argv.slice(2)) (function walk(d) {
  const fs = readdirSync(d);
  if (fs.some((f) => /^\d+\.png$/.test(f))) { const k = d.split(/[\\/]/).slice(-3).join('/').replace(/-r\d+$/, ''); (by[k] ||= []).push({ dir: d.replace(/\\/g, '/'), ...measure(d) }); return; }
  for (const f of fs) if (statSync(join(d, f)).isDirectory()) walk(join(d, f));
})(b);
const best = {};
for (const [k, rs] of Object.entries(by).sort()) {
  rs.sort((p, q) => (q.move >= 0.06) - (p.move >= 0.06) || p.grow - q.grow);
  best[k] = rs; console.log(k.padEnd(32), rs.map((r) => `${r.dir.split('-').pop()} g${r.grow} m${r.move}`).join('  '));
}
writeFileSync('best.json', JSON.stringify(best, null, 1));
