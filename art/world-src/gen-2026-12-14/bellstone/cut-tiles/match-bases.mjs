// match-bases.mjs (0 gens): the two pit-water sets came back CHAINED by terrain id (their metadata names the cut-floor's dust and
// block terrains) but redrawn, not pixel-identical: set 1's dust is lighter (mean 116 vs 100) and set 2's blocks a touch warmer.
// So the base tiles are made identical here: every set's all-one-terrain tile is replaced by the tile of the set that first drew that
// terrain (cut-floor's dust and blocks, set 1's water), and every other pixel of a re-drawn terrain is colour-matched to it by
// luminance quantile (pixel-weighted), so transition tiles carry the same palette as the base they meet. Water pixels (greenish,
// dark) and stone pixels are told apart by hue. The GET responses as returned are kept in raw/; the matched ones replace them.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'; import { decodePNG, encodePNG } from '../../plx.mjs';
const D = 'bellstone/cut-tiles', CUT = '46e30720-600d-46c1-99b0-5d63e6780ea2', S1 = '7c4026df-f283-473d-a518-2e821063bb65', S2 = '15990bbd-9361-4d50-afda-d86c6e9fcbd9';
mkdirSync(`${D}/raw`, { recursive: true }); for (const id of [S1, S2]) if (!existsSync(`${D}/raw/${id}.json.orig`)) writeFileSync(`${D}/raw/${id}.json.orig`, readFileSync(`${D}/${id}.json`));
const load = (id) => JSON.parse(readFileSync(id === CUT ? `${D}/${id}.json` : `${D}/raw/${id}.json.orig`, 'utf8'));
const key = (t) => ['NW', 'NE', 'SW', 'SE'].map((c) => (t.corners[c] === 'upper' ? '1' : '0')).join(''), img = (t) => decodePNG(Buffer.from(t.image.base64, 'base64'));
const tileOf = (j, k) => img(j.tileset.tiles.find((t) => key(t) === k));
const isWater = (p) => p[1] > p[0] + 5 && p[1] >= p[2] && p[0] + p[1] + p[2] < 300;
const lum = (p) => 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2];
// quantile map: colours of `from` (pixels passing sel) -> colours of `to` at the same pixel-weighted luminance quantile
function qmap(fromIm, toIm, sel) { const cdf = (im) => { const C = {}; let n = 0; for (let i = 0; i < im.data.length; i += 4) { const p = im.data.subarray(i, i + 4); if (!p[3] || !sel(p)) continue; const h = p.slice(0, 3).join(','); C[h] = (C[h] || 0) + 1; n++; } const L = Object.entries(C).sort((a, b) => lum(a[0].split(',').map(Number)) - lum(b[0].split(',').map(Number))); let a = 0; return L.map(([h, c]) => { const q = (a + c / 2) / n; a += c; return [h, q]; }); };
  const F = cdf(fromIm), T = cdf(toIm), M = {}; for (const [h, q] of F) { let best = T[0]; for (const t of T) if (Math.abs(t[1] - q) < Math.abs(best[1] - q)) best = t; M[h] = best[0].split(',').map(Number); } return M; }
function remap(j, maps, bases) { for (const t of j.tileset.tiles) { const k = key(t); let im = img(t); if (bases[k]) im = bases[k]; else for (let i = 0; i < im.data.length; i += 4) { const p = im.data.subarray(i, i + 4); if (!p[3]) continue; const m = isWater(p) ? maps.water : maps.stone; const h = p.slice(0, 3).join(','); if (m && m[h]) im.data.set(m[h], i); } t.image.base64 = Buffer.from(encodePNG(im)).toString('base64'); } return j; }
const cut = load(CUT), s1 = load(S1), s2 = load(S2), dust = tileOf(cut, '0000'), blocks = tileOf(cut, '1111'), water = tileOf(s1, '0000');
remap(s1, { stone: qmap(tileOf(s1, '1111'), dust, (p) => !isWater(p)) }, { '1111': dust });
remap(s2, { stone: qmap(tileOf(s2, '1111'), blocks, (p) => !isWater(p)), water: qmap(tileOf(s2, '0000'), water, isWater) }, { '1111': blocks, '0000': water });
for (const [id, j] of [[S1, s1], [S2, s2]]) { writeFileSync(`${D}/${id}.json`, JSON.stringify(j)); mkdirSync(`${D}/${id}`, { recursive: true }); for (const t of j.tileset.tiles) writeFileSync(`${D}/${id}/wang_${key(t)}.png`, Buffer.from(t.image.base64, 'base64')); }
console.log('bases matched: s1 1111 = cut 0000, s2 1111 = cut 1111, s2 0000 = s1 0000; stone/water colour-matched by quantile');
