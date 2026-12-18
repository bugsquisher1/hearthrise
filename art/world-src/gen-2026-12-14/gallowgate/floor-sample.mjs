// floor-sample.mjs (0 gens): a 20x12-tile floor sample painted from the four chained pairs (vertex terrains -> wang tiles), with the two
// signature pieces, props and one still of each body laid on it -> ../../review/gen-2026-12-14/gallowgate-floor-x2.png.
import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG } from '../plx.mjs';
const n = JSON.parse(readFileSync('gallowgate/note.json', 'utf8')).calls, T = (k) => `gallowgate/tiles/${n['tiles-' + k].tileset}`;
const PAIRS = { 'grass|road': ['a', 'grass'], 'grass|grave': ['grave-grass', 'grave'], 'grass|wall': ['wall-grass', 'wall'] };
const TW = 20, TH = 12, V = Array.from({ length: TH + 1 }, () => Array(TW + 1).fill('grass'));
const rect = (x0, y0, x1, y1, t) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) V[y][x] = t; };
rect(0, 0, 20, 1, 'wall'); rect(13, 0, 20, 2, 'wall'); rect(0, 6, 20, 7, 'road'); rect(9, 3, 10, 12, 'road'); rect(2, 9, 4, 11, 'grave'); rect(14, 9, 17, 11, 'grave');
const W = TW * 32, H = TH * 32, cv = { width: W, height: H, data: new Uint8Array(W * H * 4) }, cache = {};
for (let ty = 0; ty < TH; ty++) for (let tx = 0; tx < TW; tx++) { const c = [V[ty][tx], V[ty][tx + 1], V[ty + 1][tx], V[ty + 1][tx + 1]], set = [...new Set(c)].sort(); let file;
  if (set.length === 1) { const t = set[0]; file = t === 'grass' ? `${T('wall-grass')}/wang_1111.png` : t === 'road' ? `${T('a')}/wang_1111.png` : t === 'grave' ? `${T('grave-grass')}/wang_0000.png` : `${T('wall-grass')}/wang_0000.png`; }
  else { const p = PAIRS[set.join('|')]; if (!p) throw new Error('no pair ' + set); const [k, lower] = p; file = `${T(k)}/wang_${c.map((x) => (x === lower ? 0 : 1)).join('')}.png`; }
  const im = cache[file] ||= decodePNG(readFileSync(file)); for (let y = 0; y < 32; y++) cv.data.set(im.data.subarray(y * 128, y * 128 + 128), ((ty * 32 + y) * W + tx * 32) * 4); }
const put = (f, cx, by) => { const im = decodePNG(readFileSync(f)); let y1 = 0; for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] >= 128) y1 = y; const ox = cx - (im.width >> 1), oy = by - y1;
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) { const s = (y * im.width + x) * 4, X = x + ox, Y = y + oy; if (im.data[s + 3] < 128 || X < 0 || Y < 0 || X >= W || Y >= H) continue; cv.data.set(im.data.subarray(s, s + 3), (Y * W + X) * 4); } };
const items = [['gallowgate/picks/pieces/gg_gibbet_row.png', 230, 300], ['gallowgate/picks/pieces/gg_body_cart.png', 540, 270],
  ...['gg_open_grave', 'gg_spade_pair', 'gg_lantern_post', 'gg_crossroads_stone', 'gg_rope_coil', 'gg_sack_shroud', 'gg_broken_coffin', 'gg_crow_perch', 'gg_watch_brazier', 'gg_footprints'].map((p, i) => [`gallowgate/picks/props/${p}.png`, [130, 180, 360, 360, 470, 60, 430, 30, 600, 230][i], [300, 300, 160, 260, 120, 340, 330, 330, 110, 230][i]]),
  ['gallowgate-final/body_taker/rot/south.png', 230, 330], ['gallowgate-final/resurrection_woman/rot/south-east.png', 410, 120], ['gallowgate-final/gravedigger_ox/rot/south-west.png', 540, 360], ['gallowgate-final/hangman_crale/rot/south.png', 400, 200]].sort((a, b) => a[2] - b[2]);
for (const [f, x, y] of items) put(f, x, y);
const o = { width: W * 2, height: H * 2, data: new Uint8Array(W * H * 16) }; for (let y = 0; y < H * 2; y++) for (let x = 0; x < W * 2; x++) { const i = ((y >> 1) * W + (x >> 1)) * 4; o.data.set(cv.data.subarray(i, i + 4), (y * W * 2 + x) * 4); o.data[(y * W * 2 + x) * 4 + 3] = 255; }
writeFileSync('../../review/gen-2026-12-14/gallowgate-floor-x2.png', encodePNG(o)); console.log('floor ok');
