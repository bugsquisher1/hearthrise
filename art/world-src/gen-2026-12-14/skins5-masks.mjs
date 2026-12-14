// skins5-masks.mjs (0 gens): colour-area masks for the kept skins5 skins, every frame the import rows use (skins5-pick src(), so
// fixes and the rounded Bellfounder helm are what gets masked). body key = ARMOR, legs key = CLOTH, head key = a third area (trim,
// plume). Barrow King: armour and cape are one bone-white area by ruling (12-14). Masks: skins5/<skin>/<v>/mask/<clip>/<facing>/.
// UNSTABLE frame = an area's pixel count off its clip median by more than half (median >= 8): the area took a weapon or effect.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs'; import { decodePNG, encodePNG } from './plx.mjs';
import { hsv } from './friend-valkyrie-wings.mjs'; import { src } from './skins5-pick.mjs'; import { MASK_COLOURS } from '../../../src/data/outfits.js';
const inH = (h, a, b) => (a <= b ? h >= a && h <= b : h >= a || h <= b);
export const R = {
  barrow_king: [['body', [0, 360, 0, 0.25, 0.42, 1]], ['head', [28, 55, 0.3, 1, 0.3, 1]]],
  bellfounder: [['legs', [195, 240, 0.3, 1, 0.2, 1]], ['body', [15, 52, 0.35, 1, 0.22, 1]]],
  pyre_sworn: [['head', [345, 15, 0.55, 1, 0.3, 1]], ['legs', [195, 250, 0.18, 1, 0.18, 0.6]], ['body', [0, 360, 0, 0.18, 0.13, 0.42]]],
  frost_reaver: [['legs', [0, 360, 0, 0.12, 0.72, 1]], ['body', [190, 240, 0.15, 0.7, 0.13, 0.62]]],
  mosslight_stalker: [['legs', [60, 160, 0.22, 1, 0.15, 0.8]], ['body', [8, 45, 0.3, 1, 0.15, 0.8]]],
};
const KEY = { head: MASK_COLOURS[0], body: MASK_COLOURS[1], legs: MASK_COLOURS[2] };
export const areaOf = (k, p) => { if (!p[3]) return null; const [h, s, v] = hsv(p[0], p[1], p[2]); if (v < 0.12) return null; for (const [a, [h0, h1, s0, s1, v0, v1]] of R[k]) if (inH(h, h0, h1) && s >= s0 && s <= s1 && v >= v0 && v <= v1) return a; return null; };
const rep = {};
for (const k of Object.keys(R)) { rep[k] = {}; for (const v of ['sword', 'twohand', 'bow', 'staff']) { let fr = 0, bad = 0;
  for (const c of ['idle', 'walk', 'attack', 'hit', 'death']) for (const d of ['south', 'south-west', 'west', 'north-west', 'north', 'north-east', 'east', 'south-east']) {
    const s = src(k, v, c, d); if (!existsSync(`${s}/0.png`)) continue; const out = `skins5/${k}/${v}/mask/${c}/${d}`, cnt = []; mkdirSync(out, { recursive: true });
    for (const f of readdirSync(s).filter((f) => f.endsWith('.png'))) { const im = decodePNG(readFileSync(`${s}/${f}`)), o = { width: im.width, height: im.height, data: new Uint8Array(im.data.length) }, n = { head: 0, body: 0, legs: 0 };
      for (let i = 0; i < im.data.length; i += 4) { const a = areaOf(k, im.data.subarray(i, i + 4)); if (a) { o.data.set(KEY[a], i); o.data[i + 3] = 255; n[a]++; } } writeFileSync(`${out}/${f}`, encodePNG(o)); cnt.push(n); }
    for (const n of cnt) { fr++; if (['head', 'body', 'legs'].some((a) => { const m = cnt.map((x) => x[a]).sort((x, y) => x - y)[cnt.length >> 1]; return m >= 8 && Math.abs(n[a] - m) > m * 0.5; })) bad++; } }
  rep[k][v] = `${bad}/${fr}`; } }
console.log(JSON.stringify(rep));
