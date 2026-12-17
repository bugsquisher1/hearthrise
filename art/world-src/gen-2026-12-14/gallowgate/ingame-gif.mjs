// ingame-gif.mjs (0 gens): gallowgate-ingame-x2.gif. The floor sample's ground, props and pieces as a still backdrop, with the four drawn
// bodies playing their real clips in place at x2: the body-taker walks the road east, Crale looses down the road, the woman aims from the
// verge, the ox stands then charges. Every frame is snapped to the palette (the importer's lock) so the preview shows the in-game colours.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'; import { decodePNG, encodePNG } from '../plx.mjs'; import { encodeGIF } from '../gif.mjs'; import { nearest } from '../../../../tools/world-art/lock.mjs'; import { PALETTE } from '../../../../tools/world-art/palette.mjs';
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
const bg = { width: W, height: H, data: new Uint8Array(cv.data) }; for (let i = 3; i < bg.data.length; i += 4) bg.data[i] = 255;
const PAL = PALETTE.map((x) => [1, 3, 5].map((k) => parseInt(x.slice(k, k + 2), 16))), memo = {};
const put = (cv, im, cx, by) => { let y1 = 0; for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] >= 128) y1 = y; const ox = cx - (im.width >> 1), oy = by - y1;
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) { const s = (y * im.width + x) * 4, X = x + ox, Y = y + oy; if (im.data[s + 3] < 128 || X < 0 || Y < 0 || X >= W || Y >= H) continue; const k = (im.data[s] << 16) | (im.data[s + 1] << 8) | im.data[s + 2]; cv.data.set(memo[k] ||= PAL[nearest(im.data[s], im.data[s + 1], im.data[s + 2])], (Y * W + X) * 4); } };
const still = [['gallowgate/picks/pieces/gg_gibbet_row.png', 230, 300], ['gallowgate/picks/pieces/gg_body_cart.png', 540, 270],
  ...['gg_open_grave', 'gg_spade_pair', 'gg_lantern_post', 'gg_crossroads_stone', 'gg_rope_coil', 'gg_sack_shroud', 'gg_broken_coffin', 'gg_crow_perch', 'gg_watch_brazier', 'gg_footprints'].map((p, i) => [`gallowgate/picks/props/${p}.png`, [130, 180, 360, 360, 470, 60, 430, 30, 600, 230][i], [300, 300, 160, 260, 120, 340, 330, 330, 110, 230][i]])].map(([f, x, y]) => [decodePNG(readFileSync(f)), x, y]);
const clip = (b, c, d) => { const D2 = `gallowgate-final/${b}/${c}/${d}`; return readdirSync(D2).filter((f) => f.endsWith('.png')).sort((p, q) => parseInt(p) - parseInt(q)).map((f) => decodePNG(readFileSync(`${D2}/${f}`))); };
const seq = (...parts) => parts.flatMap(([b, c, d, n]) => { const F = clip(b, c, d); return Array.from({ length: n }, (_, i) => F[i % F.length]); });
const N = 48, actors = [
  { f: seq(['body_taker', 'walk', 'east', N]), x: (k) => 120 + k * 2, y: () => 212 },
  { f: seq(['hangman_crale', 'idle', 'south', 12], ['hangman_crale', 'attack', 'south', 9], ['hangman_crale', 'idle', 'south', 27]), x: () => 400, y: () => 200 },
  { f: seq(['resurrection_woman', 'idle', 'south-east', 20], ['resurrection_woman', 'attack', 'south-east', 9], ['resurrection_woman', 'idle', 'south-east', 19]), x: () => 410, y: () => 120 },
  { f: seq(['gravedigger_ox', 'idle', 'south-west', 26], ['gravedigger_ox', 'attack', 'south-west', 9], ['gravedigger_ox', 'idle', 'south-west', 13]), x: () => 540, y: () => 360 }];
const frames = [];
for (let k = 0; k < N; k++) { const cv = { width: W, height: H, data: new Uint8Array(bg.data) }; const all = [...still.map(([im, x, y]) => [im, x, y]), ...actors.map((a) => [a.f[k], a.x(k), a.y(k)])].sort((p, q) => p[2] - q[2]);
  for (const [im, x, y] of all) put(cv, im, x, y); frames.push(cv); }
writeFileSync('../../review/gen-2026-12-14/gallowgate-ingame-x2.gif', encodeGIF(frames, 10, 2)); console.log('ingame gif', frames.length);
