// score.mjs <batchdir...> (0 gens): a first filter before the read. Per roll, frames 1-4 against frame 0: the silhouette change
// (xor / union) and the share of pixels whose colour is far from every colour of frame 0 (something new appearing). A flinch moves a
// little and adds nothing; a turn or a new object moves a lot. Prints the best roll a facing; the read at x3 decides.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodePNG } from '../../../../tools/world-art/png.mjs';
const on = (im, i) => im.data[i * 4 + 3] >= 128;
function measure(dir) {
  const fr = readdirSync(dir).filter((f) => /^\d+\.png$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b)).slice(0, 5).map((f) => decodePNG(readFileSync(join(dir, f))));
  const a = fr[0], n = a.width * a.height, pal = new Set();
  for (let i = 0; i < n; i++) if (on(a, i)) pal.add(((a.data[i * 4] >> 3) << 10) | ((a.data[i * 4 + 1] >> 3) << 5) | (a.data[i * 4 + 2] >> 3));
  const cols = [...pal].map((k) => [(k >> 10) << 3, ((k >> 5) & 31) << 3, (k & 31) << 3]);
  let mx = 0, nov = 0;
  for (const b of fr.slice(1)) {
    if (b.width !== a.width) return null;
    let x = 0, u = 0, nw = 0, ob = 0;
    for (let i = 0; i < n; i++) { const p = on(a, i), q = on(b, i); if (p || q) u++; if (p !== q) x++;
      if (q) { ob++; const r = b.data[i * 4], g = b.data[i * 4 + 1], bl = b.data[i * 4 + 2]; let best = 1e9; for (const c of cols) { const d = (c[0] - r) ** 2 + (c[1] - g) ** 2 + (c[2] - bl) ** 2; if (d < best) best = d; } if (best > 40 * 40) nw++; } }
    mx = Math.max(mx, x / u); nov = Math.max(nov, nw / ob);
  }
  return { change: +mx.toFixed(3), novel: +nov.toFixed(3) };
}
const out = {};
for (const b of process.argv.slice(2)) for (const id of readdirSync(b)) { if (!statSync(join(b, id)).isDirectory()) continue;
  for (const r of readdirSync(join(b, id))) { const m = measure(join(b, id, r)); if (!m) continue; const f = r.replace(/-r\d+$/, ''); ((out[id] ||= {})[f] ||= []).push({ src: `${b}/${id}/${r}`, ...m }); } }
for (const [id, fs] of Object.entries(out)) for (const [f, rs] of Object.entries(fs)) {
  rs.sort((p, q) => (p.novel - q.novel) || (Math.abs(p.change - 0.15) - Math.abs(q.change - 0.15)));
  console.log(id.padEnd(16), f.padEnd(11), rs.map((r) => `${r.src.split('-').pop()} c${r.change} n${r.novel}`).join('  '));
}
writeFileSync('scores.json', JSON.stringify(out, null, 1));
