// match-bases.mjs (0 gens): the Delvings' ore spill came back as brown earth with blue stones (the brief rejects the Sewer/Warrens browns),
// and the chained sets redrew the cave floor. The ore spill's own colours (those the floor tile never uses) that are brown are re-ranked by
// luminance onto the palette's dark blue-grey ramp (#2c2e33, #3a3a3e, #3a4652, #4a4d54, #5c6c7a); the blue ore stones are kept. In the
// chained sets each all-floor tile is replaced by the base floor and the floor-only colours are matched to it by luminance rank
// (bellstone/cut-tiles/match-bases.mjs). Responses as returned are kept in tiles/raw/.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'; import { decodePNG, encodePNG } from '../plx.mjs';
const D = 'cobalt_delvings/tiles', n = JSON.parse(readFileSync('cobalt_delvings/note.json', 'utf8')).calls, id = (k) => n['tiles-' + k].tileset, KEYS = ['a', 'plank-floor', 'crag-floor'];
mkdirSync(`${D}/raw`, { recursive: true }); for (const k of KEYS) if (!existsSync(`${D}/raw/${id(k)}.json.orig`)) writeFileSync(`${D}/raw/${id(k)}.json.orig`, readFileSync(`${D}/${id(k)}.json`));
const load = (k) => JSON.parse(readFileSync(`${D}/raw/${id(k)}.json.orig`, 'utf8'));
const key = (t) => ['NW', 'NE', 'SW', 'SE'].map((c) => (t.corners[c] === 'upper' ? '1' : '0')).join(''), img = (t) => decodePNG(Buffer.from(t.image.base64, 'base64')), tileOf = (j, k) => img(j.tileset.tiles.find((t) => key(t) === k));
const lum = (p) => 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2], cols = (im) => { const S = new Set(); for (let i = 0; i < im.data.length; i += 4) if (im.data[i + 3]) S.add(im.data.subarray(i, i + 3).join(',')); return S; };
function qmap(fromIm, toIm, only) { const cdf = (im, sel, src) => { if (src) { const C = {}; let N = 0; for (const h of src) { const p = h.split(',').map(Number); C[h] = 1; N++; } const L = Object.keys(C).sort((a, b) => lum(a.split(',').map(Number)) - lum(b.split(',').map(Number))); return L.map((h, i) => [h, (i + 0.5) / L.length]); } const C = {}; let N = 0; for (let i = 0; i < im.data.length; i += 4) { if (!im.data[i + 3]) continue; const h = im.data.subarray(i, i + 3).join(','); if (sel && !sel.has(h)) continue; C[h] = (C[h] || 0) + 1; N++; } const L = Object.entries(C).sort((a, b) => lum(a[0].split(',').map(Number)) - lum(b[0].split(',').map(Number))); let a = 0; return L.map(([h, c]) => { const q = (a + c / 2) / N; a += c; return [h, q]; }); };
  const F = cdf(fromIm, null, only), T = cdf(toIm), M = {}; for (const [h, q] of F) { if (!only.has(h)) continue; let best = T[0]; for (const t of T) if (Math.abs(t[1] - q) < Math.abs(best[1] - q)) best = t; M[h] = best[0].split(',').map(Number); } return M; }
function match(j, lowerBase, upperBase, upperOwnsShared = false) { const lo = tileOf(j, '0000'), up = tileOf(j, '1111'), cl = cols(lo), cu = cols(up), onlyLo = new Set([...cl].filter((c) => !cu.has(c))), onlyUp = upperOwnsShared ? (() => { const S = new Set(); for (const t of j.tileset.tiles) for (const c of cols(img(t))) if (!cl.has(c)) S.add(c); return S; })() : new Set([...cu].filter((c) => !cl.has(c)));
  const M = { ...(lowerBase ? qmap(lo, lowerBase, onlyLo) : {}), ...(upperBase ? qmap(up, upperBase, onlyUp) : {}) };
  for (const t of j.tileset.tiles) { const k = key(t); let im = img(t); if (k === '0000' && lowerBase) im = lowerBase; else if (k === '1111' && upperBase) im = upperBase; else for (let i = 0; i < im.data.length; i += 4) { if (!im.data[i + 3]) continue; const m = M[im.data.subarray(i, i + 3).join(',')]; if (m) im.data.set(m, i); } t.image.base64 = Buffer.from(encodePNG(im)).toString('base64'); } return j; }
import { hsv } from '../friend-valkyrie-wings.mjs';
const A = load('a'), PF = load('plank-floor'), CF = load('crag-floor'), floor = tileOf(A, '0000');
{ const RAMP = [[0.2, [0x2c, 0x2e, 0x33]], [0.45, [0x3a, 0x3a, 0x3e]], [0.7, [0x3a, 0x46, 0x52]], [0.9, [0x4a, 0x4d, 0x54]], [1.01, [0x5c, 0x6c, 0x7a]]], fl = cols(floor), C = {};
  for (const t of A.tileset.tiles) { const im = img(t); for (let i = 0; i < im.data.length; i += 4) { if (!im.data[i + 3]) continue; const p = im.data.subarray(i, i + 3), k = p.join(','); if (fl.has(k)) continue; const [H, S] = hsv(p[0], p[1], p[2]); if (H >= 0 && H <= 60 && S > 0.15) C[k] = (C[k] || 0) + 1; } }
  const L = Object.entries(C).sort((a, b) => lum(a[0].split(',').map(Number)) - lum(b[0].split(',').map(Number))), N = L.reduce((a, x) => a + x[1], 0), M = {}; let acc = 0;
  for (const [k, c] of L) { const q = (acc + c / 2) / N; acc += c; M[k] = RAMP.find((r) => q < r[0])[1]; }
  for (const t of A.tileset.tiles) { const im = img(t); for (let i = 0; i < im.data.length; i += 4) { if (!im.data[i + 3]) continue; const m = M[im.data.subarray(i, i + 3).join(',')]; if (m) im.data.set(m, i); } t.image.base64 = Buffer.from(encodePNG(im)).toString('base64'); } }
// Chained sets: rank-matching left a pale or dark halo of floor round the planks and the crag, so floor pixels are re-textured instead.
// Each pixel is labelled floor (a colour only the set's own all-floor tile uses), other (a colour only its all-plank/crag tile uses) or,
// for shared colours, by the majority of labelled pixels within 2 px; every floor pixel takes the base floor tile's pixel at the same spot,
// so the floor runs on seamlessly from the neighbouring all-floor tiles.
function retexture(j) { const lo = tileOf(j, '0000'), up = tileOf(j, '1111'), cl = cols(lo), cu = cols(up);
  for (const t of j.tileset.tiles) { const k = key(t); let im = img(t); if (k === '1111') im = floor; else if (k !== '0000') { const W = im.width, H = im.height, lab = new Int8Array(W * H);
      for (let p = 0; p < W * H; p++) { if (!im.data[p * 4 + 3]) continue; const c = im.data.subarray(p * 4, p * 4 + 3).join(','); lab[p] = cu.has(c) && !cl.has(c) ? 1 : cl.has(c) && !cu.has(c) ? -1 : 0; }
      const out = new Int8Array(lab); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = y * W + x; if (lab[p]) continue; let v = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const yy = y + dy, xx = x + dx; if (yy >= 0 && xx >= 0 && yy < H && xx < W) v += lab[yy * W + xx]; } out[p] = v >= 0 ? 1 : -1; }
      for (let p = 0; p < W * H; p++) if (out[p] === 1) im.data.set(floor.data.subarray(p * 4, p * 4 + 4), p * 4); }
    t.image.base64 = Buffer.from(encodePNG(im)).toString('base64'); } }
retexture(PF); retexture(CF);
for (const [k, j] of [['a', A], ['plank-floor', PF], ['crag-floor', CF]]) { writeFileSync(`${D}/${id(k)}.json`, JSON.stringify(j)); mkdirSync(`${D}/${id(k)}`, { recursive: true }); for (const t of j.tileset.tiles) writeFileSync(`${D}/${id(k)}/wang_${key(t)}.png`, Buffer.from(t.image.base64, 'base64')); }
console.log('matched');
