// floor-sample.mjs (0 gens): a 20x12-tile floor sample painted from the four chained pairs (vertex terrains -> wang tiles), with the two
// signature pieces, props and one still of each body laid on it -> ../../review/gen-2026-12-14/sallow_moss-floor-x2.png.
import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG } from '../plx.mjs';
const n = JSON.parse(readFileSync('sallow_moss/note.json', 'utf8')).calls, T = (k) => `sallow_moss/tiles/${n['tiles-' + k].tileset}`;
const PAIRS = { 'peat|sphagnum': ['a', 'sphagnum'], 'sphagnum|water': ['water-sphagnum', 'water'], 'cotton|sphagnum': ['cotton-sphagnum', 'cotton'], 'peat|water': ['water-peat', 'water'] };
const TW = 20, TH = 12, V = Array.from({ length: TH + 1 }, () => Array(TW + 1).fill('sphagnum'));
const rect = (x0, y0, x1, y1, t) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) V[y][x] = t; };
rect(2, 1, 9, 5, 'peat'); rect(4, 2, 7, 4, 'water'); rect(13, 7, 18, 11, 'water'); rect(11, 1, 15, 3, 'cotton'); rect(0, 9, 4, 12, 'cotton'); rect(17, 0, 20, 3, 'peat');
const W = TW * 32, H = TH * 32, cv = { width: W, height: H, data: new Uint8Array(W * H * 4) }, cache = {};
for (let ty = 0; ty < TH; ty++) for (let tx = 0; tx < TW; tx++) { const c = [V[ty][tx], V[ty][tx + 1], V[ty + 1][tx], V[ty + 1][tx + 1]], set = [...new Set(c)].sort(); let file;
  if (set.length === 1) { const t = set[0]; file = t === 'sphagnum' ? `${T('a')}/wang_0000.png` : t === 'peat' ? `${T('a')}/wang_1111.png` : t === 'water' ? `${T('water-peat')}/wang_0000.png` : `${T('cotton-sphagnum')}/wang_0000.png`; }
  else { const p = PAIRS[set.join('|')]; if (!p) throw new Error('no pair ' + set); const [k, lower] = p; file = `${T(k)}/wang_${c.map((x) => (x === lower ? 0 : 1)).join('')}.png`; }
  const im = cache[file] ||= decodePNG(readFileSync(file)); for (let y = 0; y < 32; y++) cv.data.set(im.data.subarray(y * 128, y * 128 + 128), ((ty * 32 + y) * W + tx * 32) * 4); }
const put = (f, cx, by) => { const im = decodePNG(readFileSync(f)); let y1 = 0; for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] >= 128) y1 = y; const ox = cx - (im.width >> 1), oy = by - y1;
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) { const s = (y * im.width + x) * 4, X = x + ox, Y = y + oy; if (im.data[s + 3] < 128 || X < 0 || Y < 0 || X >= W || Y >= H) continue; cv.data.set(im.data.subarray(s, s + 3), (Y * W + X) * 4); } };
const items = [['sallow_moss/picks/pieces/sm_turf_stacks.png', 330, 330], ['sallow_moss/picks/pieces/sm_drowned_stone.png', 500, 330],
  ...['sm_turf_spade', 'sm_peat_barrow', 'sm_bog_oak', 'sm_cutters_cart', 'sm_rushlight_post', 'sm_cotton_tufts', 'sm_sunk_helmet', 'sm_sunk_boots', 'sm_willow_basket', 'sm_cutting_steps', 'sm_bog_myrtle', 'sm_broken_pike', 'sm_red_cloth'].map((p, i) => [`sallow_moss/picks/props/${p}.png`, [310, 260, 600, 60, 360, 400, 450, 90, 200, 300, 40, 470, 60][i], [50, 60, 200, 230, 110, 60, 270, 360, 380, 170, 120, 300, 330][i]]),
  ['sallow_moss-final/marsh_light/rot/south.png', 220, 200], ['sallow_moss-final/turf_imp/rot/south-east.png', 150, 260], ['sallow_moss-final/moss_hag/rot/south.png', 560, 120], ['sallow_moss-final/bog_soldier/rot/south-west.png', 420, 200], ['sallow_moss-final/peat_brute/rot/south.png', 610, 330], ['sallow_moss-final/old_sallow/rot/south.png', 170, 360]].sort((a, b) => a[2] - b[2]);
for (const [f, x, y] of items) put(f, x, y);
const o = { width: W * 2, height: H * 2, data: new Uint8Array(W * H * 16) }; for (let y = 0; y < H * 2; y++) for (let x = 0; x < W * 2; x++) { const i = ((y >> 1) * W + (x >> 1)) * 4; o.data.set(cv.data.subarray(i, i + 4), (y * W * 2 + x) * 4); o.data[(y * W * 2 + x) * 4 + 3] = 255; }
writeFileSync('../../review/gen-2026-12-14/sallow_moss-floor-x2.png', encodePNG(o)); console.log('floor ok');
