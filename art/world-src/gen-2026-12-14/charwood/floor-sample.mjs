// floor-sample.mjs (0 gens): a 20x12-tile floor sample painted from the three chained pairs (vertex terrains -> wang tiles), with the two
// signature pieces, the props and one still of each body laid on it -> ../../review/gen-2026-12-14/charwood-floor-x2.png.
import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG } from '../plx.mjs';
const n = JSON.parse(readFileSync('charwood/note.json', 'utf8')).calls, T = (k) => `charwood/tiles/${n['tiles-' + k].tileset}`;
// every pair is chained on the base (char): a = char lower / ash upper; turf-char and leaves-char = terrain lower / char upper
const PAIRS = { 'ash|char': ['a', 'char'], 'char|turf': ['turf-char', 'turf'], 'char|leaves': ['leaves-char', 'leaves'] };
const TW = 20, TH = 12, V = Array.from({ length: TH + 1 }, () => Array(TW + 1).fill('char'));
const rect = (x0, y0, x1, y1, t) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) V[y][x] = t; };
rect(0, 6, 20, 7, 'ash'); rect(9, 0, 10, 6, 'ash'); rect(2, 1, 6, 4, 'turf'); rect(13, 9, 18, 12, 'leaves'); rect(14, 1, 19, 3, 'leaves'); rect(1, 9, 4, 12, 'turf');
const W = TW * 32, H = TH * 32, cv = { width: W, height: H, data: new Uint8Array(W * H * 4) }, cache = {};
for (let ty = 0; ty < TH; ty++) for (let tx = 0; tx < TW; tx++) { const c = [V[ty][tx], V[ty][tx + 1], V[ty + 1][tx], V[ty + 1][tx + 1]], set = [...new Set(c)].sort(); let file;
  if (set.length === 1) { const t = set[0]; file = t === 'char' ? `${T('a')}/wang_0000.png` : t === 'ash' ? `${T('a')}/wang_1111.png` : t === 'turf' ? `${T('turf-char')}/wang_0000.png` : `${T('leaves-char')}/wang_0000.png`; }
  else { const p = PAIRS[set.join('|')]; if (!p) throw new Error('no pair ' + set); const [k, lower] = p; file = `${T(k)}/wang_${c.map((x) => (x === lower ? 0 : 1)).join('')}.png`; }
  const im = cache[file] ||= decodePNG(readFileSync(file)); for (let y = 0; y < 32; y++) cv.data.set(im.data.subarray(y * 128, y * 128 + 128), ((ty * 32 + y) * W + tx * 32) * 4); }
const put = (f, cx, by) => { const im = decodePNG(readFileSync(f)); let y1 = 0; for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] >= 128) y1 = y; const ox = cx - (im.width >> 1), oy = by - y1;
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) { const s = (y * im.width + x) * 4, X = x + ox, Y = y + oy; if (im.data[s + 3] < 128 || X < 0 || Y < 0 || X >= W || Y >= H) continue; cv.data.set(im.data.subarray(s, s + 3), (Y * W + X) * 4); } };
const items = [['charwood/picks/pieces/cw_great_clamp.png', 130, 150], ['charwood/picks/pieces/cw_cord_stack.png', 560, 360],
  ...['cw_black_stump', 'cw_small_clamp', 'cw_coal_sacks', 'cw_collier_rake', 'cw_coal_tin', 'cw_ash_sieve', 'cw_turf_pile', 'cw_burned_log', 'cw_collier_hut', 'cw_ash_drift'].map((p, i) => [`charwood/picks/props/${p}.png`, [250, 230, 360, 420, 395, 470, 60, 600, 380, 200][i], [60, 360, 160, 300, 170, 240, 270, 120, 70, 230][i]]),
  ['charwood-final/soot_devil/rot/south.png', 300, 230], ['charwood-final/reek/rot/south-west.png', 520, 170], ['charwood-final/char_oak/rot/south.png', 460, 100], ['charwood-final/smolder/rot/south.png', 270, 330], ['assets-dead_collier', 0, 0]].filter((x) => !x[0].startsWith('assets-')).sort((a, b) => a[2] - b[2]);
for (const [f, x, y] of items) put(f, x, y);
const o = { width: W * 2, height: H * 2, data: new Uint8Array(W * H * 16) }; for (let y = 0; y < H * 2; y++) for (let x = 0; x < W * 2; x++) { const i = ((y >> 1) * W + (x >> 1)) * 4; o.data.set(cv.data.subarray(i, i + 4), (y * W * 2 + x) * 4); o.data[(y * W * 2 + x) * 4 + 3] = 255; }
writeFileSync('../../review/gen-2026-12-14/charwood-floor-x2.png', encodePNG(o)); console.log('floor ok');
