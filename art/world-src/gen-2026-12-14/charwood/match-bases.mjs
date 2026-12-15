// match-bases.mjs (0 gens): the Charwood's three sets share one base, char earth. The sets came back with a mid-brown base (the brief: black-
// brown and very dim), so the base is re-ranked by luminance onto a near-black char ramp; the ash path onto dim neutral greys (never white);
// the leaf litter onto dull browns; the burned turf is snapped to the palette, its cracks to the palette's oranges. In every set each base pixel (found by colour projection
// between the two pure tiles, blurred 5x5, split at 0.5) takes the recolored base tile's pixel at the same spot, so the base runs on
// seamlessly. The first leaf set (7da32f24) read as dirt speckle and was re-rolled once. Responses as returned are kept in tiles/raw/.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'; import { decodePNG, encodePNG } from '../plx.mjs';
import { nearest } from '../../../../tools/world-art/lock.mjs'; import { PALETTE } from '../../../../tools/world-art/palette.mjs';
const D = 'charwood/tiles', n = JSON.parse(readFileSync('charwood/note.json', 'utf8')).calls, id = (k) => n['tiles-' + k].tileset, KEYS = ['a', 'turf-char', 'leaves-char'];
mkdirSync(`${D}/raw`, { recursive: true }); for (const k of KEYS) if (!existsSync(`${D}/raw/${id(k)}.json.orig`)) writeFileSync(`${D}/raw/${id(k)}.json.orig`, readFileSync(`${D}/${id(k)}.json`));
const load = (k) => JSON.parse(readFileSync(`${D}/raw/${id(k)}.json.orig`, 'utf8'));
const key = (t) => ['NW', 'NE', 'SW', 'SE'].map((c) => (t.corners[c] === 'upper' ? '1' : '0')).join(''), img = (t) => decodePNG(Buffer.from(t.image.base64, 'base64')), tileOf = (j, k) => img(j.tileset.tiles.find((t) => key(t) === k));
const lum = (p) => 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2], hx = (x) => [1, 3, 5].map((k) => parseInt(x.slice(k, k + 2), 16)), snap = (p) => hx(PALETTE[nearest(p[0], p[1], p[2])]);
const ramp = (L) => L.map(([q, x]) => [q, snap(hx(x))]);
const CHAR = ramp([[0.1, '#0b0a0c'], [0.35, '#17141a'], [0.65, '#231d1f'], [0.9, '#2f2723'], [1.01, '#3a3a3e']]);
// darkened one step (2026-12-15 value pass) so the lifted bodies read on the path too
const ASH = ramp([[0.15, '#231d1f'], [0.45, '#2f2723'], [0.85, '#3a3a3e'], [1.01, '#4f4e52']]);
const LEAF = ramp([[0.25, '#2a1c14'], [0.5, '#3d2a1d'], [0.75, '#553a26'], [0.93, '#6e4c30'], [1.01, '#7a4f26']]);
// the turf's glowing cracks: hot pixels (red well over green) go to the palette's two oranges by brightness, not the nearest red
const hot = (p) => (p[0] > 90 && p[0] > p[1] * 1.6 ? (p[0] > 170 ? hx('#f2a03a') : hx('#a8743a')) : snap(p));
// rank map: the colours of a pure tile, by luminance and pixel share, onto a ramp's quantile bands
const rankMap = (im, R) => { const C = {}; for (let i = 0; i < im.data.length; i += 4) if (im.data[i + 3]) { const k = im.data.subarray(i, i + 3).join(','); C[k] = (C[k] || 0) + 1; }
  const L2 = Object.entries(C).sort((a, b) => lum(a[0].split(',').map(Number)) - lum(b[0].split(',').map(Number))), N = L2.reduce((a, x) => a + x[1], 0), M = {}; let acc = 0; for (const [k, c] of L2) { const q = (acc + c / 2) / N; acc += c; M[k] = R.find((r) => q < r[0])[1]; } return M; };
const recolor = (im, M, fb) => { for (let i = 0; i < im.data.length; i += 4) { if (!im.data[i + 3]) continue; const m = M[im.data.subarray(i, i + 3).join(',')]; im.data.set(m || (fb ? fb(im.data.subarray(i, i + 3)) : snap(im.data.subarray(i, i + 3))), i); } return im; };
const mean = (im) => { const m = [0, 0, 0]; let c = 0; for (let i = 0; i < im.data.length; i += 4) { if (!im.data[i + 3]) continue; for (let q = 0; q < 3; q++) m[q] += im.data[i + q]; c++; } return m.map((v) => v / c); };
const baseMask = (im, mb, mo) => { const W = im.width, H = im.height, d = mo.map((v, c) => v - mb[c]), dd = d.reduce((a, v) => a + v * v, 0), f = new Float32Array(W * H), out = new Uint8Array(W * H);
  for (let p = 0; p < W * H; p++) f[p] = [0, 1, 2].reduce((a, c) => a + (im.data[p * 4 + c] - mb[c]) * d[c], 0) / dd;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0, c = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const yy = y + dy, xx = x + dx; if (yy >= 0 && xx >= 0 && yy < H && xx < W) { v += f[yy * W + xx]; c++; } } out[y * W + x] = v / c < 0.5 ? 1 : 0; } return out; };
const A = load('a'), TU = load('turf-char'), LV = load('leaves-char');
const rawBase = tileOf(A, '0000'), floor = recolor(tileOf(A, '0000'), rankMap(rawBase, CHAR));
// per set: which corner is the base, and how the other terrain is recolored (by rank onto a ramp, or a plain palette snap)
function fix(j, baseIsLower, otherRamp, fb0) { const lo = tileOf(j, '0000'), up = tileOf(j, '1111'), [b, o] = baseIsLower ? [lo, up] : [up, lo], mb = mean(b), mo = mean(o), OM = otherRamp ? rankMap(o, otherRamp) : {};
  const near = fb0 || (otherRamp ? (p) => { let best = null, bd = 1e9; for (const k of Object.keys(OM)) { const q = k.split(',').map(Number), dd = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2; if (dd < bd) { bd = dd; best = OM[k]; } } return best; } : null);
  for (const t of j.tileset.tiles) { const k = key(t); let im = img(t); const allBase = k === (baseIsLower ? '0000' : '1111'), allOther = k === (baseIsLower ? '1111' : '0000');
    if (allBase) im = floor; else { const gm = allOther ? new Uint8Array(im.width * im.height) : baseMask(im, mb, mo); const o2 = recolor({ width: im.width, height: im.height, data: new Uint8Array(im.data) }, OM, near);
      for (let p = 0; p < gm.length; p++) if (im.data[p * 4 + 3]) im.data.set(gm[p] ? floor.data.subarray(p * 4, p * 4 + 4) : o2.data.subarray(p * 4, p * 4 + 4), p * 4); }
    t.image.base64 = Buffer.from(encodePNG(im)).toString('base64'); } }
fix(A, true, ASH); fix(TU, false, null, hot); fix(LV, false, LEAF);
for (const [k, j] of [['a', A], ['turf-char', TU], ['leaves-char', LV]]) { writeFileSync(`${D}/${id(k)}.json`, JSON.stringify(j)); mkdirSync(`${D}/${id(k)}`, { recursive: true }); for (const t of j.tileset.tiles) writeFileSync(`${D}/${id(k)}/wang_${key(t)}.png`, Buffer.from(t.image.base64, 'base64')); }
let L0 = 0, c0 = 0; for (let i = 0; i < floor.data.length; i += 4) { const s = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; L0 += 0.2126 * s(floor.data[i]) + 0.7152 * s(floor.data[i + 1]) + 0.0722 * s(floor.data[i + 2]); c0++; }
console.log('matched; floor luminance', (L0 / c0).toFixed(4));
