// floor-sample.mjs (0 gens): a 20x12-tile floor sample painted from the four chained pairs (vertex terrains -> wang tiles), with the two
// signature pieces, props and one still of each body laid on it -> ../../review/gen-2026-12-14/cobalt_delvings-floor-x2.png.
import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG } from '../plx.mjs';
const n = JSON.parse(readFileSync('cobalt_delvings/note.json', 'utf8')).calls, T = (k) => `cobalt_delvings/tiles/${n['tiles-' + k].tileset}`;
const PAIRS = { 'floor|ore': ['a', 'floor'], 'floor|plank': ['plank-floor', 'plank'], 'crag|floor': ['crag-floor', 'crag'] };
const TW = 20, TH = 12, V = Array.from({ length: TH + 1 }, () => Array(TW + 1).fill('floor'));
const rect = (x0, y0, x1, y1, t) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) V[y][x] = t; };
rect(0, 0, 20, 1, 'crag'); rect(0, 0, 4, 3, 'crag'); rect(0, 6, 12, 7, 'plank'); rect(14, 4, 18, 6, 'ore'); rect(3, 9, 8, 12, 'ore'); rect(16, 10, 20, 12, 'crag');
const W = TW * 32, H = TH * 32, cv = { width: W, height: H, data: new Uint8Array(W * H * 4) }, cache = {};
for (let ty = 0; ty < TH; ty++) for (let tx = 0; tx < TW; tx++) { const c = [V[ty][tx], V[ty][tx + 1], V[ty + 1][tx], V[ty + 1][tx + 1]], set = [...new Set(c)].sort(); let file;
  if (set.length === 1) { const t = set[0]; file = t === 'floor' ? `${T('a')}/wang_0000.png` : t === 'ore' ? `${T('a')}/wang_1111.png` : t === 'plank' ? `${T('plank-floor')}/wang_0000.png` : `${T('crag-floor')}/wang_0000.png`; }
  else { const p = PAIRS[set.join('|')]; if (!p) throw new Error('no pair ' + set); const [k, lower] = p; file = `${T(k)}/wang_${c.map((x) => (x === lower ? 0 : 1)).join('')}.png`; }
  const im = cache[file] ||= decodePNG(readFileSync(file)); for (let y = 0; y < 32; y++) cv.data.set(im.data.subarray(y * 128, y * 128 + 128), ((ty * 32 + y) * W + tx * 32) * 4); }
const put = (f, cx, by) => { const im = decodePNG(readFileSync(f)); let y1 = 0; for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] >= 128) y1 = y; const ox = cx - (im.width >> 1), oy = by - y1;
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) { const s = (y * im.width + x) * 4, X = x + ox, Y = y + oy; if (im.data[s + 3] < 128 || X < 0 || Y < 0 || X >= W || Y >= H) continue; cv.data.set(im.data.subarray(s, s + 3), (Y * W + X) * 4); } };
const items = [['cobalt_delvings/picks/pieces/cd_ore_tram.png', 300, 230], ['cobalt_delvings/picks/pieces/cd_kobold_shrine.png', 530, 300],
  ...['cd_pit_prop', 'cd_ore_tub', 'cd_pick_rack', 'cd_lamp_hook', 'cd_blue_caps', 'cd_rail_end', 'cd_powder_keg', 'cd_ore_sacks', 'cd_rope_ladder', 'cd_spill_decal'].map((p, i) => [`cobalt_delvings/picks/props/${p}.png`, [200, 470, 620, 160, 60, 420, 600, 130, 230, 290][i], [110, 250, 150, 230, 230, 230, 300, 330, 330, 360][i]]),
  ['cobalt_delvings-final/kobold_lamper/rot/south.png', 360, 290], ['cobalt_delvings-final/blue_cap/rot/south-east.png', 80, 300], ['cobalt_delvings-final/cobalt_beetle/rot/south-west.png', 460, 340], ['cobalt_delvings-final/vein_creeper/rot/south.png', 560, 160], ['cobalt_delvings-final/gaffer_nibb/rot/south.png', 420, 160]].sort((a, b) => a[2] - b[2]);
for (const [f, x, y] of items) put(f, x, y);
const o = { width: W * 2, height: H * 2, data: new Uint8Array(W * H * 16) }; for (let y = 0; y < H * 2; y++) for (let x = 0; x < W * 2; x++) { const i = ((y >> 1) * W + (x >> 1)) * 4; o.data.set(cv.data.subarray(i, i + 4), (y * W * 2 + x) * 4); o.data[(y * W * 2 + x) * 4 + 3] = 255; }
writeFileSync('../../review/gen-2026-12-14/cobalt_delvings-floor-x2.png', encodePNG(o)); console.log('floor ok');
