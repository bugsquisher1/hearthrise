// match-bases.mjs (0 gens): the three sets came back with three different grasses (a: pale beige speckle that reads as gravel; grave-grass:
// blue-grey; wall-grass: dark cold green with pale dead blades, the one that reads as winter grass) and an orange-brown road (the brief: a
// grey crossroads). The base grass is wall-grass's all-grass tile; in every set each grass pixel (found by colour projection, below) takes
// that tile's pixel at the same spot, so one grass runs on without a seam. The road's colours are re-ranked by luminance onto the
// palette's neutral greys (#2f2723, #3a3a3e, #4f4e52, #6a6865, #8a867d). The first tilesets (a2afbc51...) were rejected for the gravel grass; responses
// as returned are kept in tiles/raw/.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'; import { decodePNG, encodePNG } from '../plx.mjs';
const D = 'gallowgate/tiles', n = JSON.parse(readFileSync('gallowgate/note.json', 'utf8')).calls, id = (k) => n['tiles-' + k].tileset, KEYS = ['a', 'grave-grass', 'wall-grass'];
mkdirSync(`${D}/raw`, { recursive: true }); for (const k of KEYS) if (!existsSync(`${D}/raw/${id(k)}.json.orig`)) writeFileSync(`${D}/raw/${id(k)}.json.orig`, readFileSync(`${D}/${id(k)}.json`));
const load = (k) => JSON.parse(readFileSync(`${D}/raw/${id(k)}.json.orig`, 'utf8'));
const key = (t) => ['NW', 'NE', 'SW', 'SE'].map((c) => (t.corners[c] === 'upper' ? '1' : '0')).join(''), img = (t) => decodePNG(Buffer.from(t.image.base64, 'base64')), tileOf = (j, k) => img(j.tileset.tiles.find((t) => key(t) === k));
const lum = (p) => 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2], cols = (im) => { const S = new Set(); for (let i = 0; i < im.data.length; i += 4) if (im.data[i + 3]) S.add(im.data.subarray(i, i + 3).join(',')); return S; };
function qmap(fromIm, toIm, only) { const cdf = (im, sel, src) => { if (src) { const C = {}; let N = 0; for (const h of src) { const p = h.split(',').map(Number); C[h] = 1; N++; } const L = Object.keys(C).sort((a, b) => lum(a.split(',').map(Number)) - lum(b.split(',').map(Number))); return L.map((h, i) => [h, (i + 0.5) / L.length]); } const C = {}; let N = 0; for (let i = 0; i < im.data.length; i += 4) { if (!im.data[i + 3]) continue; const h = im.data.subarray(i, i + 3).join(','); if (sel && !sel.has(h)) continue; C[h] = (C[h] || 0) + 1; N++; } const L = Object.entries(C).sort((a, b) => lum(a[0].split(',').map(Number)) - lum(b[0].split(',').map(Number))); let a = 0; return L.map(([h, c]) => { const q = (a + c / 2) / N; a += c; return [h, q]; }); };
  const F = cdf(fromIm, null, only), T = cdf(toIm), M = {}; for (const [h, q] of F) { if (!only.has(h)) continue; let best = T[0]; for (const t of T) if (Math.abs(t[1] - q) < Math.abs(best[1] - q)) best = t; M[h] = best[0].split(',').map(Number); } return M; }
function match(j, lowerBase, upperBase, upperOwnsShared = false) { const lo = tileOf(j, '0000'), up = tileOf(j, '1111'), cl = cols(lo), cu = cols(up), onlyLo = new Set([...cl].filter((c) => !cu.has(c))), onlyUp = upperOwnsShared ? (() => { const S = new Set(); for (const t of j.tileset.tiles) for (const c of cols(img(t))) if (!cl.has(c)) S.add(c); return S; })() : new Set([...cu].filter((c) => !cl.has(c)));
  const M = { ...(lowerBase ? qmap(lo, lowerBase, onlyLo) : {}), ...(upperBase ? qmap(up, upperBase, onlyUp) : {}) };
  for (const t of j.tileset.tiles) { const k = key(t); let im = img(t); if (k === '0000' && lowerBase) im = lowerBase; else if (k === '1111' && upperBase) im = upperBase; else for (let i = 0; i < im.data.length; i += 4) { if (!im.data[i + 3]) continue; const m = M[im.data.subarray(i, i + 3).join(',')]; if (m) im.data.set(m, i); } t.image.base64 = Buffer.from(encodePNG(im)).toString('base64'); } return j; }
const A = load('a'), GG = load('grave-grass'), WG = load('wall-grass');
// Which pixels are grass: each pixel's colour is projected on the line between the mean colours of the set's two pure tiles, blurred 5x5,
// and split at the midpoint (a pixel nearer the grass mean is grass). Labels come from the raw response, before any recolor.
const mean = (im) => { const m = [0, 0, 0]; let n = 0; for (let i = 0; i < im.data.length; i += 4) { if (!im.data[i + 3]) continue; for (let c = 0; c < 3; c++) m[c] += im.data[i + c]; n++; } return m.map((v) => v / n); };
const grassMask = (im, mg, mo) => { const W = im.width, H = im.height, d = mo.map((v, c) => v - mg[c]), dd = d.reduce((a, v) => a + v * v, 0), f = new Float32Array(W * H), out = new Uint8Array(W * H);
  for (let p = 0; p < W * H; p++) f[p] = [0, 1, 2].reduce((a, c) => a + (im.data[p * 4 + c] - mg[c]) * d[c], 0) / dd;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0, n = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const yy = y + dy, xx = x + dx; if (yy >= 0 && xx >= 0 && yy < H && xx < W) { v += f[yy * W + xx]; n++; } } out[y * W + x] = v / n < 0.5 ? 1 : 0; } return out; };

// The wall's foot: grass pixels 1-2 px below wall pixels take #16241a, a shadow line where the raised wall meets the grass.
// The wall set was re-rolled once in the polish pass for a raised wall (59f854b6); the ground grass stays the first wall set's (c667e6c9) all-grass tile.
const floor = tileOf(load('wall-grass-v2-replaced'), '1111');
const RD = [[0.2, '#2f2723'], [0.45, '#3a3a3e'], [0.72, '#4f4e52'], [0.92, '#6a6865'], [1.01, '#8a867d']].map(([q, x]) => [q, [1, 3, 5].map((k) => parseInt(x.slice(k, k + 2), 16))]), r1 = tileOf(A, '1111'), RC = {};
for (let i = 0; i < r1.data.length; i += 4) { const k = r1.data.subarray(i, i + 3).join(','); RC[k] = (RC[k] || 0) + 1; }
const RM = {}; { const L2 = Object.entries(RC).sort((a, b) => lum(a[0].split(',').map(Number)) - lum(b[0].split(',').map(Number))), N2 = L2.reduce((a, x) => a + x[1], 0); let acc = 0; for (const [k, c] of L2) { const q = (acc + c / 2) / N2; acc += c; RM[k] = RD.find((r) => q < r[0])[1]; } }
// a: lower grass, upper road. Grass pixels of every tile take the recolored base grass pixel at the same spot (seamless with the base).
// chains: lower grave earth / wall, upper grass. Same, with the grass side upper.
function fix(j, grassIsLower) { const lo = tileOf(j, '0000'), up = tileOf(j, '1111'), [g, o] = grassIsLower ? [lo, up] : [up, lo], mg = mean(g), mo = mean(o);
  for (const t of j.tileset.tiles) { const k = key(t); let im = img(t); if (k === (grassIsLower ? '0000' : '1111')) im = floor; else { const gm = k === (grassIsLower ? '1111' : '0000') ? new Uint8Array(im.width * im.height) : grassMask(im, mg, mo); for (let p = 0; p < gm.length; p++) { if (gm[p]) im.data.set(floor.data.subarray(p * 4, p * 4 + 4), p * 4); else if (j === A) { const m = RM[im.data.subarray(p * 4, p * 4 + 3).join(',')]; if (m) im.data.set(m, p * 4); } }  if (j === WG && gm) { const W = im.width; for (let p = 0; p < gm.length; p++) if (gm[p] && ((p >= W && !gm[p - W]) || (p >= 2 * W && !gm[p - 2 * W]))) im.data.set([0x16, 0x24, 0x1a], p * 4); } }
    t.image.base64 = Buffer.from(encodePNG(im)).toString('base64'); } }
fix(A, true); fix(GG, false); fix(WG, false);
for (const [k, j] of [['a', A], ['grave-grass', GG], ['wall-grass', WG]]) { writeFileSync(`${D}/${id(k)}.json`, JSON.stringify(j)); mkdirSync(`${D}/${id(k)}`, { recursive: true }); for (const t of j.tileset.tiles) writeFileSync(`${D}/${id(k)}/wang_${key(t)}.png`, Buffer.from(t.image.base64, 'base64')); }
console.log('matched');
