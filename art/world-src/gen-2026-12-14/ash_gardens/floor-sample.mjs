// floor-sample.mjs (0 gens): a 20x12-tile floor sample painted from the three chained pairs (vertex terrains -> wang tiles), with the two
// signature pieces, the props and one still of each body laid on it -> ../../review/gen-2026-12-14/ash_gardens-floor-x2.png.
import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG } from '../plx.mjs';
const n = JSON.parse(readFileSync('ash_gardens/note.json', 'utf8')).calls, T = (k) => `ash_gardens/tiles/${n['tiles-' + k].tileset}`;
// every pair is chained on the base (gravel): a = gravel lower / ash bed upper; growth-gravel and wall-gravel = terrain lower / gravel upper
const PAIRS = { 'ash|gravel': ['a', 'gravel'], 'gravel|growth': ['growth-gravel', 'growth'], 'gravel|wall': ['wall-gravel', 'wall'] };
const TW = 20, TH = 12, V = Array.from({ length: TH + 1 }, () => Array(TW + 1).fill('gravel'));
const rect = (x0, y0, x1, y1, t) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) V[y][x] = t; };
rect(0, 0, 20, 1, 'wall'); rect(0, 0, 1, 12, 'wall'); rect(3, 3, 7, 6, 'ash'); rect(9, 3, 12, 6, 'ash'); rect(4, 9, 8, 11, 'ash'); rect(15, 3, 18, 8, 'growth'); rect(11, 9, 13, 11, 'growth');
const W = TW * 32, H = TH * 32, cv = { width: W, height: H, data: new Uint8Array(W * H * 4) }, cache = {};
for (let ty = 0; ty < TH; ty++) for (let tx = 0; tx < TW; tx++) { const c = [V[ty][tx], V[ty][tx + 1], V[ty + 1][tx], V[ty + 1][tx + 1]], set = [...new Set(c)].sort(); let file;
  if (set.length === 1) { const t = set[0]; file = t === 'gravel' ? `${T('a')}/wang_0000.png` : t === 'ash' ? `${T('a')}/wang_1111.png` : t === 'growth' ? `${T('growth-gravel')}/wang_0000.png` : `${T('wall-gravel')}/wang_0000.png`; }
  else { const p = PAIRS[set.join('|')]; if (!p) throw new Error('no pair ' + set); const [k, lower] = p; file = `${T(k)}/wang_${c.map((x) => (x === lower ? 0 : 1)).join('')}.png`; }
  const im = cache[file] ||= decodePNG(readFileSync(file)); for (let y = 0; y < 32; y++) cv.data.set(im.data.subarray(y * 128, y * 128 + 128), ((ty * 32 + y) * W + tx * 32) * 4); }
const put = (f, cx, by) => { const im = decodePNG(readFileSync(f)); let y1 = 0; for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] >= 128) y1 = y; const ox = cx - (im.width >> 1), oy = by - y1;
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) { const s = (y * im.width + x) * 4, X = x + ox, Y = y + oy; if (im.data[s + 3] < 128 || X < 0 || Y < 0 || X >= W || Y >= H) continue; cv.data.set(im.data.subarray(s, s + 3), (Y * W + X) * 4); } };
const items = [['ash_gardens/picks/pieces/ag_ash_heap.png', 470, 150], ['ash_gardens/picks/pieces/ag_sowing_chapel.png', 600, 100],
  ...['ag_ash_basket', 'ag_seed_sacks', 'ag_watering_can', 'ag_cold_frame', 'ag_trellis', 'ag_broken_urn', 'ag_rake_and_hoe', 'ag_thorn_clump', 'ag_stepping_stones', 'ag_ash_spill'].map((p, i) => [`ash_gardens/picks/props/${p}.png`, [80, 250, 330, 160, 440, 60, 360, 260, 520, 200][i], [200, 110, 300, 110, 330, 330, 230, 240, 300, 360][i]]),
  ['ash_gardens-final/ash_briar/rot/south.png', 120, 250], ['ash_gardens-final/seed_spitter/rot/south.png', 290, 170], ['ash_gardens-final/ash_sower/rot/south-west.png', 400, 230], ['ash_gardens-final/ash_carrier/rot/south.png', 230, 300], ['ash_gardens-final/sister_marl/rot/south.png', 540, 250]].sort((a, b) => a[2] - b[2]);
for (const [f, x, y] of items) put(f, x, y);
const o = { width: W * 2, height: H * 2, data: new Uint8Array(W * H * 16) }; for (let y = 0; y < H * 2; y++) for (let x = 0; x < W * 2; x++) { const i = ((y >> 1) * W + (x >> 1)) * 4; o.data.set(cv.data.subarray(i, i + 4), (y * W * 2 + x) * 4); o.data[(y * W * 2 + x) * 4 + 3] = 255; }
writeFileSync('../../review/gen-2026-12-14/ash_gardens-floor-x2.png', encodePNG(o)); console.log('floor ok');
