// floor-sample.mjs (0 gens): a 20x12-tile floor sample painted from the four chained pairs (vertex terrains -> wang tiles), with the two
// signature pieces, props and one still of each body laid on it -> ../../review/gen-2026-12-14/the_tanyards-floor-x2.png.
import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG } from '../plx.mjs';
const n = JSON.parse(readFileSync('the_tanyards/note.json', 'utf8')).calls, T = (k) => `the_tanyards/tiles/${n['tiles-' + k].tileset}`;
const PAIRS = { 'cobble|mud': ['a', 'cobble'], 'cobble|liquor': ['liquor-cobble', 'liquor'], 'cobble|lime': ['lime-cobble', 'lime'], 'liquor|mud': ['liquor-mud', 'liquor'] };
const TW = 20, TH = 12, V = Array.from({ length: TH + 1 }, () => Array(TW + 1).fill('cobble'));
const rect = (x0, y0, x1, y1, t) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) V[y][x] = t; };
rect(0, 8, 9, 12, 'mud'); rect(13, 0, 20, 3, 'mud'); rect(3, 9, 5, 10, 'liquor'); rect(4, 2, 6, 4, 'liquor'); rect(9, 2, 11, 4, 'liquor'); rect(15, 7, 17, 9, 'lime');
const W = TW * 32, H = TH * 32, cv = { width: W, height: H, data: new Uint8Array(W * H * 4) }, cache = {};
for (let ty = 0; ty < TH; ty++) for (let tx = 0; tx < TW; tx++) { const c = [V[ty][tx], V[ty][tx + 1], V[ty + 1][tx], V[ty + 1][tx + 1]], set = [...new Set(c)].sort(); let file;
  if (set.length === 1) { const t = set[0]; file = t === 'cobble' ? `${T('a')}/wang_0000.png` : t === 'mud' ? `${T('a')}/wang_1111.png` : t === 'liquor' ? `${T('liquor-mud')}/wang_0000.png` : `${T('lime-cobble')}/wang_0000.png`; }
  else { const p = PAIRS[set.join('|')]; if (!p) throw new Error('no pair ' + set); const [k, lower] = p; file = `${T(k)}/wang_${c.map((x) => (x === lower ? 0 : 1)).join('')}.png`; }
  const im = cache[file] ||= decodePNG(readFileSync(file)); for (let y = 0; y < 32; y++) cv.data.set(im.data.subarray(y * 128, y * 128 + 128), ((ty * 32 + y) * W + tx * 32) * 4); }
const put = (f, cx, by) => { const im = decodePNG(readFileSync(f)); let y1 = 0; for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] >= 128) y1 = y; const ox = cx - (im.width >> 1), oy = by - y1;
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) { const s = (y * im.width + x) * 4, X = x + ox, Y = y + oy; if (im.data[s + 3] < 128 || X < 0 || Y < 0 || X >= W || Y >= H) continue; cv.data.set(im.data.subarray(s, s + 3), (Y * W + X) * 4); } };
const items = [['the_tanyards/picks/pieces/ty_drying_frames.png', 470, 120], ['the_tanyards/picks/pieces/ty_bark_mill.png', 290, 380],
  ...['ty_hide_stack', 'ty_fleshing_beam', 'ty_glue_pot', 'ty_dye_tub', 'ty_wet_skins', 'ty_bark_heap', 'ty_lime_barrow', 'ty_horn_pile', 'ty_scraper_rack', 'ty_tallow_cask'].map((p, i) => [`the_tanyards/picks/props/${p}.png`, [60, 120, 250, 410, 560, 610, 590, 180, 380, 30][i], [60, 170, 130, 200, 210, 330, 260, 250, 70, 250][i]]),
  ['the_tanyards-final/tanyard_flesher/rot/south.png', 200, 220], ['the_tanyards-final/hide_slinger/rot/south-east.png', 330, 210], ['the_tanyards-final/yard_bull/rot/south-west.png', 470, 300], ['the_tanyards-final/mother_brannock/rot/south.png', 560, 150]].sort((a, b) => a[2] - b[2]);
for (const [f, x, y] of items) put(f, x, y);
const o = { width: W * 2, height: H * 2, data: new Uint8Array(W * H * 16) }; for (let y = 0; y < H * 2; y++) for (let x = 0; x < W * 2; x++) { const i = ((y >> 1) * W + (x >> 1)) * 4; o.data.set(cv.data.subarray(i, i + 4), (y * W * 2 + x) * 4); o.data[(y * W * 2 + x) * 4 + 3] = 255; }
writeFileSync('../../review/gen-2026-12-14/the_tanyards-floor-x2.png', encodePNG(o)); console.log('floor ok');
