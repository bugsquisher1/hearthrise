// ward3-fx-warden.mjs (0 gens): finds the flame warden's staff basket in every frame of every clip and facing and writes
// ward3-fx/warden-anchors.json ({clip:{facing:[[x,y],...]}} in the 64 px frame: x = basket centre, y = basket top). The basket is the
// dense cluster of grey iron pixels (not the hood-framed iron of the helm face: pixels with red or gold within 2 are skipped) farthest
// from the body's red-and-gold centroid. Also writes _t/wanchor-<clip>.png sheets with the anchor marked for reading.
import { writeFileSync, mkdirSync } from 'node:fs'; import { clip, lift, px, op, FAC } from './ward3-fx-lib.mjs'; import { encodePNG } from './plx.mjs';
const iron = (p) => op(p) && Math.abs(p[0] - p[1]) < 12 && Math.abs(p[1] - p[2]) < 14 && p[0] > 44 && p[0] < 140;
const warm = (p) => op(p) && p[0] > 120 && p[0] - p[2] > 60;
export function basket(im, gate) {
  let cx = 0, cy = 0, n = 0; for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (warm(px(im, x, y))) { cx += x; cy += y; n++; } cx /= n; cy /= n;
  const I = []; for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { if (!iron(px(im, x, y))) continue; let w = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (warm(px(im, x + dx, y + dy))) w++; if (w < 2) I.push([x, y]); }
  let best = null, bs = -1; for (const need of [4, 2]) { if (best) break; for (const [x, y] of I) { const d = I.filter(([a, b]) => Math.abs(a - x) <= 2 && Math.abs(b - y) <= 2).length; if (d < need) continue; const s = Math.hypot(x - cx, y - cy); if (s > bs) { bs = s; best = [x, y]; } } }
  if (!best) return null; if (gate && best[1] > cy + 6) return null; const cl = I.filter(([a, b]) => Math.abs(a - best[0]) <= 3 && Math.abs(b - best[1]) <= 3); const ax = Math.round(cl.reduce((s, p) => s + p[0], 0) / cl.length); const ay = Math.min(...cl.map((p) => p[1]));
  return [ax, ay];
}
const out = {}; mkdirSync('_t', { recursive: true });
for (const c of ['idle', 'walk', 'attack', 'hit', 'death']) { out[c] = {}; const rows = [];
  for (const f in FAC) { const fr = clip('hearth_flamewarden', c, f); if (!fr) continue; const L = fr.map(lift); out[c][f] = L.map((im, i) => basket(im, c !== "attack")); rows.push(L.map((im, i) => { const a = out[c][f][i]; const m = { width: 64, height: 64, data: new Uint8Array(im.data) }; if (a) for (const [dx, dy] of [[0, -1], [-1, -1], [1, -1], [0, -2]]) { const X = a[0] + dx, Y = a[1] + dy; if (X >= 0 && Y >= 0 && X < 64 && Y < 64) m.data.set([0, 255, 255, 255], (Y * 64 + X) * 4); } return m; })); }
  const W = 64 * Math.max(...rows.map((r) => r.length)), H = 64 * rows.length, S = 2, sh = { width: W * S, height: H * S, data: new Uint8Array(W * S * H * S * 4) };
  for (let i = 0; i < sh.data.length; i += 4) sh.data.set([40, 38, 44, 255], i);
  rows.forEach((r, ri) => r.forEach((im, fi) => { for (let y = 0; y < 64 * S; y++) for (let x = 0; x < 64 * S; x++) { const s = (((y / S) | 0) * 64 + ((x / S) | 0)) * 4; if (im.data[s + 3] < 128) continue; sh.data.set(im.data.subarray(s, s + 4), ((ri * 64 * S + y) * W * S + fi * 64 * S + x) * 4); } }));
  writeFileSync('_t/wanchor-' + c + '.png', encodePNG(sh)); }
writeFileSync('ward3-fx/warden-anchors.json', JSON.stringify(out)); console.log(Object.fromEntries(Object.entries(out).map(([c, v]) => [c, Object.values(v).flat().filter((a) => !a).length + ' missing of ' + Object.values(v).flat().length])));
