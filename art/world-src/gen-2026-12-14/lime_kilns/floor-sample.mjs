// floor-sample.mjs (0 gens): a 20x12-tile floor sample painted from the four chained pairs (vertex terrains -> wang tiles), with the two
// signature pieces, props and one still of each body laid on it -> ../../review/gen-2026-12-14/lime_kilns-floor-x2.png.
import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG } from '../plx.mjs';
const n = JSON.parse(readFileSync('lime_kilns/note.json', 'utf8')).calls, T = (k) => `lime_kilns/tiles/${n['tiles-' + k].tileset}`;
const PAIRS = { 'ash|rubble': ['a', 'rubble'], 'blocks|rubble': ['blocks-rubble', 'blocks'], 'rubble|scarp': ['scarp-rubble', 'scarp'], 'ash|blocks': ['blocks-ash', 'blocks'] };
const TW = 20, TH = 12, V = Array.from({ length: TH + 1 }, () => Array(TW + 1).fill('rubble'));
const rect = (x0, y0, x1, y1, t) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) V[y][x] = t; };
rect(0, 0, 20, 2, 'scarp'); rect(0, 3, 4, 3, 'scarp'); rect(11, 8, 20, 12, 'ash'); rect(3, 6, 8, 9, 'blocks'); rect(12, 4, 15, 6, 'blocks'); rect(14, 9, 17, 11, 'blocks');
const W = TW * 32, H = TH * 32, cv = { width: W, height: H, data: new Uint8Array(W * H * 4) }, cache = {};
for (let ty = 0; ty < TH; ty++) for (let tx = 0; tx < TW; tx++) { const c = [V[ty][tx], V[ty][tx + 1], V[ty + 1][tx], V[ty + 1][tx + 1]], set = [...new Set(c)].sort(); let file;
  if (set.length === 1) { const t = set[0]; file = t === 'rubble' ? `${T('a')}/wang_0000.png` : t === 'ash' ? `${T('a')}/wang_1111.png` : t === 'blocks' ? `${T('blocks-rubble')}/wang_0000.png` : `${T('scarp-rubble')}/wang_0000.png`; }
  else { const p = PAIRS[set.join('|')]; if (!p) throw new Error('no pair ' + set); const [k, lower] = p; file = `${T(k)}/wang_${c.map((x) => (x === lower ? 0 : 1)).join('')}.png`; }
  const im = cache[file] ||= decodePNG(readFileSync(file)); for (let y = 0; y < 32; y++) cv.data.set(im.data.subarray(y * 128, y * 128 + 128), ((ty * 32 + y) * W + tx * 32) * 4); }
const put = (f, cx, by) => { const im = decodePNG(readFileSync(f)); let y1 = 0; for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] >= 128) y1 = y; const ox = cx - (im.width >> 1), oy = by - y1;
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) { const s = (y * im.width + x) * 4, X = x + ox, Y = y + oy; if (im.data[s + 3] < 128 || X < 0 || Y < 0 || X >= W || Y >= H) continue; cv.data.set(im.data.subarray(s, s + 3), (Y * W + X) * 4); } };
const items = [['lime_kilns/picks/pieces/lk_draw_kiln.png', 180, 250], ['lime_kilns/picks/pieces/lk_chalk_crane.png', 440, 170],
  ...['lk_chalk_stack', 'lk_lime_sacks', 'lk_coal_heap', 'lk_slaked_tub', 'lk_rake_and_shovel', 'lk_broken_kiln_door', 'lk_burners_hut', 'lk_cart_of_chalk', 'lk_quench_barrel', 'lk_white_footprints'].map((p, i) => [`lime_kilns/picks/props/${p}.png`, [520, 560, 300, 90, 40, 360, 600, 470, 120, 250][i], [150, 330, 330, 300, 170, 250, 120, 140, 360, 140][i]]),
  ['lime_kilns-final/kiln_mote/rot/south.png', 330, 190], ['lime_kilns-final/lime_burner/rot/south-east.png', 260, 300], ['lime_kilns-final/chalk_golem/rot/south-west.png', 560, 250], ['lime_kilns-final/quicklime_wight/rot/south.png', 400, 330], ['lime_kilns-final/the_burnmaster/rot/south.png', 520, 360]].sort((a, b) => a[2] - b[2]);
for (const [f, x, y] of items) put(f, x, y);
const o = { width: W * 2, height: H * 2, data: new Uint8Array(W * H * 16) }; for (let y = 0; y < H * 2; y++) for (let x = 0; x < W * 2; x++) { const i = ((y >> 1) * W + (x >> 1)) * 4; o.data.set(cv.data.subarray(i, i + 4), (y * W * 2 + x) * 4); o.data[(y * W * 2 + x) * 4 + 3] = 255; }
writeFileSync('../../review/gen-2026-12-14/lime_kilns-floor-x2.png', encodePNG(o)); console.log('floor ok');
