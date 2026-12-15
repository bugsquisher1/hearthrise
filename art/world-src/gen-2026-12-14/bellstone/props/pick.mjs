// pick.mjs (0 gens) [r2: 13 picks came from the size re-roll, 3 calls with small style refs; first-roll versions were wider than the brief]: the 20 Bellstone Cut props picked from the four create-1-direction-object calls (slot i = ids[i % 5], read at
// x2 on the Cut's dust floor), trimmed to their opaque box, alpha made binary (>=128 kept), measured against the brief's limits
// (standing: 24-44 px tall, <= 44 wide; flat: <= 30 tall, <= 40 wide) -> picks/<id>.png, import-list.json, the x2 sheet.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'; import { decodePNG, encodePNG } from '../../plx.mjs'; import { execFileSync } from 'node:child_process';
const N = JSON.parse(readFileSync('bellstone/props/note.json', 'utf8')).calls;
const P = [ // [id, class, group, cand, verdict, read]
  ['bc_block_stack', 'standing', 'bc-sample', 'c00', 'pass', 'three cut blocks, timber wedge and tan rope; the rope and black outline carry it on the dust'],
  ['bc_split_block', 'standing', 'bc-sample', 'c01', 'weak', 'split block with iron wedges and a mallet; mostly grey stone on grey dust, read rests on the outline and the brown mallet'],
  ['bc_arms_crate', 'standing', 'bc-sample', 'c02', 'pass', 'open crate of swords and hatchets in straw, red brand on the side'],
  ['bc_chip_heap', 'flat', 'bc-sample', 'c08', 'weak', 'pale chip spill; low contrast on the dust by design (a floor scatter)'],
  ['bc_dropped_shield', 'flat', 'bc-r2-flat-a', 'c00', 'pass', 'red and bone banded shield face up, steel cap beside it'],
  ['bc_stone_sledge', 'standing', 'bc-r2-stand', 'c00', 'pass', 'timber sledge on runners with one roped block'],
  ['bc_quarry_tools', 'standing', 'bc-r2-stand', 'c01', 'pass', 'timber rack of picks, pry bars and a two-man saw'],
  ['bc_windlass', 'standing', 'bc-stand-a', 'c02', 'pass', 'A-frame hand windlass, rope on the drum, iron hook'],
  ['bc_water_butt', 'standing', 'bc-stand-a', 'c03', 'pass', 'iron-banded barrel with a hooked ladle'],
  ['bc_spear_stack', 'standing', 'fix', 'spear_stack', 'weak', 'spears in a cone with a red pennon; drawn with grass at its foot, grass cleared by strip-green.mjs (0 gens), the foot is a little ragged'],
  ['bc_lean_to', 'standing', 'bc-r2-stand', 'c03', 'pass', 'red and bone striped canvas on two poles, bedroll under it'],
  ['bc_cookpot', 'standing', 'bc-stand-b', 'c01', 'pass', 'iron pot on a tripod over embers, no big flame'],
  ['bc_rope_hook', 'flat', 'bc-r2-flat-a', 'c01', 'pass', 'coil of tan rope with an iron hook'],
  ['bc_bedroll', 'flat', 'bc-r2-flat-a', 'c02', 'pass', 'rolled red blanket and a leather pack'],
  ['bc_jackdaw_nest', 'flat', 'bc-r2-flat-a', 'c03', 'pass', 'stick nest with gold coins and a ring'],
  ['bc_wedges', 'flat', 'bc-r2-flat-a', 'c04', 'pass', 'iron wedges and a wooden mallet dropped on the floor'],
  ['bc_drill_line', 'flat', 'bc-r2-flat-b', 'c00', 'pass', 'pale slab with a row of drilled holes and two wedges; reads as a loose slab rather than holes in the floor'],
  ['bc_pit_puddle', 'flat', 'bc-r2-flat-b', 'c01', 'pass', 'small dark green-black pool with a pale stone rim, matches the pit water tiles'],
  ['bc_arrow_spill', 'flat', 'bc-r2-flat-b', 'c02', 'pass', 'tipped quiver and scattered arrows'],
  ['bc_dice_game', 'flat', 'bc-r2-flat-b', 'c03', 'pass', 'red blanket with dice, coins and a tin cup'],
];
mkdirSync('bellstone/props/picks', { recursive: true }); const rows = [], files = [];
for (const [id, cls, g, c, verdict, read] of P) { const im = decodePNG(readFileSync(`bellstone/props/${g}/${c}.png`)); let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] >= 128) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const w = x1 - x0 + 1, h = y1 - y0 + 1, o = { width: w, height: h, data: new Uint8Array(w * h * 4) };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = ((y + y0) * im.width + x + x0) * 4, d = (y * w + x) * 4; if (im.data[s + 3] >= 128) { o.data.set(im.data.subarray(s, s + 3), d); o.data[d + 3] = 255; } }
  const fits = cls === 'standing' ? h >= 24 && h <= 44 && w <= 44 : h <= 30 && w <= 40; const f = `bellstone/props/picks/${id}.png`; writeFileSync(f, encodePNG(o)); files.push(f);
  rows.push({ id, class: cls, verdict, size: `${w}x${h}`, fits_brief: fits, source: `art/world-src/gen-2026-12-14/${f}`, pixellab: { object: (N[g] || N['bc-r2-stand']).object, job: (N[g] || N['bc-r2-stand']).job, candidate: g === 'fix' ? 'bc-r2-stand/c02 (grass stripped)' : `${g}/${c}` }, read }); }
writeFileSync('bellstone/props/import-list.json', JSON.stringify({ about: 'Bellstone Cut quarry props, 12-14: one-tile props, one direction, palette hr-world-56-v2 forced, candidates only, not wired', rows }, null, 1));
execFileSync('node', ['bellstone/props/sheet.mjs', '../../review/gen-2026-12-14/bellstone-props-x2.png', '2', '5', ...files]);
console.log(rows.map((r) => `${r.id} ${r.size}${r.fits_brief ? '' : ' OVER'}`).join('\n'));
