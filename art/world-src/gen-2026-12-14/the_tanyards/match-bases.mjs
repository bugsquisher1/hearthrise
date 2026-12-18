// match-bases.mjs (0 gens): the Tanyards' chained sets came back with the base terrain ids but redrawn pixels (the chained cobble is
// darker, the two liquor pits differ). Bases: cobble and mud = tiles-a, liquor = tiles-liquor-mud (the darker, more liquid-reading pit),
// lime = tiles-lime-cobble. Every set's all-one-terrain tile is replaced by its base, and the rest of a re-drawn terrain is colour-matched to
// its base by luminance quantile (bellstone/cut-tiles/match-bases.mjs). Terrains are told apart per pair: cobble = low saturation,
// lime = pale, liquor vs mud = darker vs lighter than the midpoint of their base medians. Responses as returned are kept in tiles/raw/.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'; import { decodePNG, encodePNG } from '../plx.mjs'; import { hsv } from '../friend-valkyrie-wings.mjs';
const D = 'the_tanyards/tiles', n = JSON.parse(readFileSync('the_tanyards/note.json', 'utf8')).calls, id = (k) => n['tiles-' + k].tileset;
mkdirSync(`${D}/raw`, { recursive: true }); for (const k of ['a', 'liquor-cobble', 'lime-cobble', 'liquor-mud']) if (!existsSync(`${D}/raw/${id(k)}.json.orig`)) writeFileSync(`${D}/raw/${id(k)}.json.orig`, readFileSync(`${D}/${id(k)}.json`));
const load = (k) => JSON.parse(readFileSync(`${D}/raw/${id(k)}.json.orig`, 'utf8'));
const key = (t) => ['NW', 'NE', 'SW', 'SE'].map((c) => (t.corners[c] === 'upper' ? '1' : '0')).join(''), img = (t) => decodePNG(Buffer.from(t.image.base64, 'base64')), tileOf = (j, k) => img(j.tileset.tiles.find((t) => key(t) === k));
const lum = (p) => 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2], sat = (p) => hsv(p[0], p[1], p[2])[1];
function qmap(fromIm, toIm, sel) { const cdf = (im) => { const C = {}; let N = 0; for (let i = 0; i < im.data.length; i += 4) { const p = im.data.subarray(i, i + 4); if (!p[3] || !sel(p)) continue; const h = p.slice(0, 3).join(','); C[h] = (C[h] || 0) + 1; N++; } const L = Object.entries(C).sort((a, b) => lum(a[0].split(',').map(Number)) - lum(b[0].split(',').map(Number))); let a = 0; return L.map(([h, c]) => { const q = (a + c / 2) / N; a += c; return [h, q]; }); };
  const F = cdf(fromIm), T = cdf(toIm), M = {}; for (const [h, q] of F) { let best = T[0]; for (const t of T) if (Math.abs(t[1] - q) < Math.abs(best[1] - q)) best = t; M[h] = best[0].split(',').map(Number); } return M; }
const med = (im) => { const v = []; for (let i = 0; i < im.data.length; i += 4) if (im.data[i + 3]) v.push(lum(im.data.subarray(i, i + 3))); v.sort((a, b) => a - b); return v[v.length >> 1]; };
function remap(j, cls, maps, bases) { for (const t of j.tileset.tiles) { const k = key(t); let im = img(t); if (bases[k]) im = bases[k]; else for (let i = 0; i < im.data.length; i += 4) { const p = im.data.subarray(i, i + 4); if (!p[3]) continue; const m = maps[cls(p)], h = p.slice(0, 3).join(','); if (m && m[h]) im.data.set(m[h], i); } t.image.base64 = Buffer.from(encodePNG(im)).toString('base64'); } return j; }
const A = load('a'), LC = load('liquor-cobble'), MC = load('lime-cobble'), LM = load('liquor-mud');
const cobble = tileOf(A, '0000'), mud = tileOf(A, '1111'), liquor = tileOf(LM, '0000'), lime = tileOf(MC, '0000');
// liquor-cobble: lower liquor, upper cobble
remap(LC, (p) => (sat(p) < 0.18 ? 'cobble' : 'liquor'), { cobble: qmap(tileOf(LC, '1111'), cobble, (p) => sat(p) < 0.18), liquor: qmap(tileOf(LC, '0000'), liquor, (p) => sat(p) >= 0.18) }, { '1111': cobble, '0000': liquor });
// lime-cobble: lower lime, upper cobble
remap(MC, (p) => (lum(p) > 150 && sat(p) < 0.25 ? 'lime' : 'cobble'), { cobble: qmap(tileOf(MC, '1111'), cobble, (p) => !(lum(p) > 150 && sat(p) < 0.25)) }, { '1111': cobble });
// liquor-mud: lower liquor, upper mud
const cut = (med(liquor) + med(tileOf(LM, '1111'))) / 2; remap(LM, (p) => (lum(p) < cut ? 'liquor' : 'mud'), { mud: qmap(tileOf(LM, '1111'), mud, (p) => lum(p) >= cut) }, { '1111': mud });
for (const [k, j] of [['liquor-cobble', LC], ['lime-cobble', MC], ['liquor-mud', LM]]) { writeFileSync(`${D}/${id(k)}.json`, JSON.stringify(j)); mkdirSync(`${D}/${id(k)}`, { recursive: true }); for (const t of j.tileset.tiles) writeFileSync(`${D}/${id(k)}/wang_${key(t)}.png`, Buffer.from(t.image.base64, 'base64')); }
console.log('matched');
