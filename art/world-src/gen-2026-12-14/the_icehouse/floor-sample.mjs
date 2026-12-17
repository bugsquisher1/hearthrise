// floor-sample.mjs (0 gens): a 20x12-tile floor sample painted from the three chained pairs (vertex terrains -> wang tiles), with the two
// signature pieces, the props and one still of each body laid on it -> ../../review/gen-2026-12-14/the_icehouse-floor-x2.png.
import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG } from '../plx.mjs';
const n = JSON.parse(readFileSync('the_icehouse/note.json', 'utf8')).calls, T = (k) => `the_icehouse/tiles/${n['tiles-' + k].tileset}`;
// every pair is chained on the base (mud): a = mud lower / pond upper; sawdust-mud and snow-mud = terrain lower / mud upper
const PAIRS = { 'mud|pond': ['a', 'mud'], 'mud|sawdust': ['sawdust-mud', 'sawdust'], 'mud|snow': ['snow-mud', 'snow'] };
const TW = 20, TH = 12, V = Array.from({ length: TH + 1 }, () => Array(TW + 1).fill('mud'));
const rect = (x0, y0, x1, y1, t) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) V[y][x] = t; };
rect(2, 1, 8, 5, 'pond'); rect(0, 7, 20, 8, 'sawdust'); rect(10, 0, 11, 7, 'sawdust'); rect(15, 0, 20, 3, 'snow'); rect(0, 10, 3, 12, 'snow'); rect(13, 10, 18, 12, 'pond');
const W = TW * 32, H = TH * 32, cv = { width: W, height: H, data: new Uint8Array(W * H * 4) }, cache = {};
for (let ty = 0; ty < TH; ty++) for (let tx = 0; tx < TW; tx++) { const c = [V[ty][tx], V[ty][tx + 1], V[ty + 1][tx], V[ty + 1][tx + 1]], set = [...new Set(c)].sort(); let file;
  if (set.length === 1) { const t = set[0]; file = t === 'mud' ? `${T('a')}/wang_0000.png` : t === 'pond' ? `${T('a')}/wang_1111.png` : t === 'sawdust' ? `${T('sawdust-mud')}/wang_0000.png` : `${T('snow-mud')}/wang_0000.png`; }
  else { const p = PAIRS[set.join('|')]; if (!p) throw new Error('no pair ' + set); const [k, lower] = p; file = `${T(k)}/wang_${c.map((x) => (x === lower ? 0 : 1)).join('')}.png`; }
  const im = cache[file] ||= decodePNG(readFileSync(file)); for (let y = 0; y < 32; y++) cv.data.set(im.data.subarray(y * 128, y * 128 + 128), ((ty * 32 + y) * W + tx * 32) * 4); }
const put = (f, cx, by) => { const im = decodePNG(readFileSync(f)); let y1 = 0; for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] >= 128) y1 = y; const ox = cx - (im.width >> 1), oy = by - y1;
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) { const s = (y * im.width + x) * 4, X = x + ox, Y = y + oy; if (im.data[s + 3] < 128 || X < 0 || Y < 0 || X >= W || Y >= H) continue; cv.data.set(im.data.subarray(s, s + 3), (Y * W + X) * 4); } };
const items = [['the_icehouse/picks/pieces/ih_ice_house.png', 560, 120], ['the_icehouse/picks/pieces/ih_ice_plough.png', 160, 170],
  ...['ih_ice_blocks', 'ih_ice_saw', 'ih_tongs', 'ih_sawdust_heap', 'ih_sledge', 'ih_straw_bales', 'ih_cut_hole', 'ih_frozen_barrel', 'ih_rope_coil', 'ih_pike_in_ice'].map((p, i) => [`the_icehouse/picks/props/${p}.png`, [300, 230, 410, 360, 600, 470, 480, 60, 140, 520][i], [60, 290, 300, 220, 300, 180, 380, 300, 360, 360][i]]),
  ['the_icehouse-final/ice_block/rot/south.png', 240, 120], ['the_icehouse-final/ice_cutter/rot/south-west.png', 330, 250], ['the_icehouse-final/sleet_sprite/rot/south.png', 520, 260], ['the_icehouse-final/frozen_pikeman/rot/south.png', 90, 120], ['the_icehouse-final/coldwell/rot/south.png', 420, 120]].sort((a, b) => a[2] - b[2]);
for (const [f, x, y] of items) put(f, x, y);
const o = { width: W * 2, height: H * 2, data: new Uint8Array(W * H * 16) }; for (let y = 0; y < H * 2; y++) for (let x = 0; x < W * 2; x++) { const i = ((y >> 1) * W + (x >> 1)) * 4; o.data.set(cv.data.subarray(i, i + 4), (y * W * 2 + x) * 4); o.data[(y * W * 2 + x) * 4 + 3] = 255; }
writeFileSync('../../review/gen-2026-12-14/the_icehouse-floor-x2.png', encodePNG(o)); console.log('floor ok');
