// match-bases.mjs (0 gens): the Ash Gardens' three sets share one base, the gravel walk. Each terrain is re-ranked by luminance onto a
// palette ramp: the gravel onto bright warm greys (the brief's ~0.24 floor, set so the grey bodies still read darker), the ash bed onto pale
// greys with its shoots kept as dull olive grey-greens, the growth onto near-black, dark green and teal-grey with its red hooks kept red,
// the wall footing (drawn brown brick) onto old grey stone. In every set each base pixel (colour projection between the two pure tiles,
// blurred 5x5, split at 0.5) takes the recolored base tile's pixel at the same spot. Responses as returned are kept in tiles/raw/.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'; import { decodePNG, encodePNG } from '../plx.mjs';
import { nearest } from '../../../../tools/world-art/lock.mjs'; import { PALETTE } from '../../../../tools/world-art/palette.mjs';
const D = 'ash_gardens/tiles', n = JSON.parse(readFileSync('ash_gardens/note.json', 'utf8')).calls, id = (k) => n['tiles-' + k].tileset, KEYS = ['a', 'growth-gravel', 'wall-gravel'];
mkdirSync(`${D}/raw`, { recursive: true }); for (const k of KEYS) if (!existsSync(`${D}/raw/${id(k)}.json.orig`)) writeFileSync(`${D}/raw/${id(k)}.json.orig`, readFileSync(`${D}/${id(k)}.json`));
const load = (k) => JSON.parse(readFileSync(`${D}/raw/${id(k)}.json.orig`, 'utf8'));
const key = (t) => ['NW', 'NE', 'SW', 'SE'].map((c) => (t.corners[c] === 'upper' ? '1' : '0')).join(''), img = (t) => decodePNG(Buffer.from(t.image.base64, 'base64')), tileOf = (j, k) => img(j.tileset.tiles.find((t) => key(t) === k));
const lum = (p) => 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2], hx = (x) => [1, 3, 5].map((k) => parseInt(x.slice(k, k + 2), 16)), snap = (p) => hx(PALETTE[nearest(p[0], p[1], p[2])]);
const ramp = (L) => L.map(([q, x]) => [q, snap(hx(x))]);

const GRAVEL = ramp([[0.12, '#4f4e52'], [0.4, '#6a6865'], [0.8, '#8a867d'], [1.01, '#aaa49a']]);
const ASH = ramp([[0.12, '#8a867d'], [0.4, '#aaa49a'], [1.01, '#c4ccd2']]);
const GROWTH = ramp([[0.3, '#0b0a0c'], [0.6, '#16241a'], [0.82, '#1f3322'], [0.95, '#2e4a52'], [1.01, '#4a5a2a']]);
const STONE = ramp([[0.3, '#0b0a0c'], [0.6, '#231d1f'], [0.85, '#2c2e33'], [0.96, '#3a3a3e'], [1.01, '#6a6865']]);
// kept accents: green shoots in the ash -> dull olives by brightness; red hooks in the growth -> the palette's nearest red
const shoots = (p) => (p[1] > p[0] + 8 && p[1] > p[2] + 8 ? hx(lum(p) > 110 ? '#6b7a38' : '#4a5a2a') : null);
const hooks = (p) => (p[0] > 70 && p[0] > p[1] * 1.5 && p[0] > p[2] * 1.3 ? snap(p) : null);

// rank map: the colours of a pure tile, by luminance and pixel share, onto a ramp's quantile bands
const rankMap = (im, R) => { const C = {}; for (let i = 0; i < im.data.length; i += 4) if (im.data[i + 3]) { const k = im.data.subarray(i, i + 3).join(','); C[k] = (C[k] || 0) + 1; }
  const L2 = Object.entries(C).sort((a, b) => lum(a[0].split(',').map(Number)) - lum(b[0].split(',').map(Number))), N = L2.reduce((a, x) => a + x[1], 0), M = {}; let acc = 0; for (const [k, c] of L2) { const q = (acc + c / 2) / N; acc += c; M[k] = R.find((r) => q < r[0])[1]; } return M; };
const recolor = (im, M, fb) => { for (let i = 0; i < im.data.length; i += 4) { if (!im.data[i + 3]) continue; const m = M[im.data.subarray(i, i + 3).join(',')]; im.data.set(m || (fb ? fb(im.data.subarray(i, i + 3)) : snap(im.data.subarray(i, i + 3))), i); } return im; };
const mean = (im) => { const m = [0, 0, 0]; let c = 0; for (let i = 0; i < im.data.length; i += 4) { if (!im.data[i + 3]) continue; for (let q = 0; q < 3; q++) m[q] += im.data[i + q]; c++; } return m.map((v) => v / c); };
const baseMask = (im, mb, mo) => { const W = im.width, H = im.height, d = mo.map((v, c) => v - mb[c]), dd = d.reduce((a, v) => a + v * v, 0), f = new Float32Array(W * H), out = new Uint8Array(W * H);
  for (let p = 0; p < W * H; p++) f[p] = [0, 1, 2].reduce((a, c) => a + (im.data[p * 4 + c] - mb[c]) * d[c], 0) / dd;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0, c = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const yy = y + dy, xx = x + dx; if (yy >= 0 && xx >= 0 && yy < H && xx < W) { v += f[yy * W + xx]; c++; } } out[y * W + x] = v / c < 0.5 ? 1 : 0; } return out; };
const A = load('a'), GR = load('growth-gravel'), WL = load('wall-gravel');
const rawBase = tileOf(A, '0000'), floor = recolor(tileOf(A, '0000'), rankMap(rawBase, GRAVEL));
// per set: which corner is the base, and how the other terrain is recolored (by rank onto a ramp, or a plain palette snap)
function fix(j, baseIsLower, otherRamp, fb0, keep) { const lo = tileOf(j, '0000'), up = tileOf(j, '1111'), [b, o] = baseIsLower ? [lo, up] : [up, lo], mb = mean(b), mo = mean(o), OM = otherRamp ? rankMap(o, otherRamp) : {}; if (keep) for (const k of Object.keys(OM)) { const r = keep(k.split(',').map(Number)); if (r) OM[k] = r; }
  const near = fb0 || (otherRamp ? (p) => { let best = null, bd = 1e9; for (const k of Object.keys(OM)) { const q = k.split(',').map(Number), dd = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2; if (dd < bd) { bd = dd; best = OM[k]; } } return best; } : null);
  for (const t of j.tileset.tiles) { const k = key(t); let im = img(t); const allBase = k === (baseIsLower ? '0000' : '1111'), allOther = k === (baseIsLower ? '1111' : '0000');
    if (allBase) im = floor; else { const gm = allOther ? new Uint8Array(im.width * im.height) : baseMask(im, mb, mo); const o2 = recolor({ width: im.width, height: im.height, data: new Uint8Array(im.data) }, OM, near);
      for (let p = 0; p < gm.length; p++) if (im.data[p * 4 + 3]) im.data.set(gm[p] ? floor.data.subarray(p * 4, p * 4 + 4) : o2.data.subarray(p * 4, p * 4 + 4), p * 4); }
    t.image.base64 = Buffer.from(encodePNG(im)).toString('base64'); } }
fix(A, true, ASH, null, shoots); fix(GR, false, GROWTH, null, hooks); fix(WL, false, STONE);
for (const [k, j] of [['a', A], ['growth-gravel', GR], ['wall-gravel', WL]]) { writeFileSync(`${D}/${id(k)}.json`, JSON.stringify(j)); mkdirSync(`${D}/${id(k)}`, { recursive: true }); for (const t of j.tileset.tiles) writeFileSync(`${D}/${id(k)}/wang_${key(t)}.png`, Buffer.from(t.image.base64, 'base64')); }
let L0 = 0, c0 = 0; for (let i = 0; i < floor.data.length; i += 4) { const s = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; L0 += 0.2126 * s(floor.data[i]) + 0.7152 * s(floor.data[i + 1]) + 0.0722 * s(floor.data[i + 2]); c0++; }
console.log('matched; floor luminance', (L0 / c0).toFixed(4));
