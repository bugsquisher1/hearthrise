// node finish.mjs [outdir] : the picked candidates (picks.json: item id -> candidate file), centered on 32x32, snapped to the world palette, binary alpha.
// Writes <outdir>/<id>.png (default ./picks), which tools/world-art/import-item-icons-2026-12-05.mjs (ITEM_PICK_IDS_D25) puts in the game. A cut has no pick:
// it follows its base (tools/world-art/cut-icons.mjs).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { decodePNG, encodePNG, createImage } from '../../../tools/world-art/png.mjs';
import { snapTo, liftBody, rimLight } from '../../../tools/world-art/lock.mjs';
import { PALETTE, RAMPS } from '../../../tools/world-art/palette.mjs';
const out = process.argv[2] || 'picks', picks = JSON.parse(readFileSync('picks.json', 'utf8'));
const INTO = { shadow: 'stone', cloth: 'blood', water: 'frost' };
// drawn too dark for a bag slot: lifted this many steps along their own ramps, with a rim light inside the outline
const LIFT = { wolfram_hatchets: 2, wolfram_boots: 1, wolfram_scythe: 1, sootbound_grimoire: 1, steel_scythe: 1, wolfram_platelegs: 3, wolfram_platebody: 2, wolfram_javelin: 2, wolfram_sword: 2, steel_javelin: 2, ember_platelegs: 1 };
// drawn in plain gray metal: the grays move to the line's own metal, dark to light
const METAL = { mithril_scythe: 'mithril' };
const GRAYS = new Set(['stone', 'iron', 'steel'].flatMap((r) => RAMPS[r]));
const luma = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
const hexAt = (d, i) => '#' + [0, 1, 2].map((k) => d[i + k].toString(16).padStart(2, '0')).join('');
function toMetal(img, ramp) {
  for (let i = 0; i < img.data.length; i += 4) {
    if (!img.data[i + 3] || !GRAYS.has(hexAt(img.data, i))) continue;
    const l = luma(img.data[i], img.data[i + 1], img.data[i + 2]), c = ramp[l < 70 ? 0 : l < 110 ? 1 : l < 160 ? 2 : 3];
    img.data.set([1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16)), i);
  }
  return img;
}
mkdirSync(out, { recursive: true });
for (const [id, file] of Object.entries(picks)) {
  const src = decodePNG(readFileSync(file)), img = createImage(32, 32);
  let x0 = 99, y0 = 99, x1 = -1, y1 = -1;
  const on = (x, y) => src.data[(y * src.width + x) * 4 + 3] >= 128;
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) if (on(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const dx = Math.floor((32 - (x1 - x0 + 1)) / 2) - x0, dy = Math.floor((32 - (y1 - y0 + 1)) / 2) - y0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (on(x, y)) {
    const i = (y * src.width + x) * 4, o = ((y + dy) * 32 + x + dx) * 4;
    img.data.set([src.data[i], src.data[i + 1], src.data[i + 2], 255], o);
  }
  let own = snapTo(img, PALETTE);
  if (METAL[id]) own = toMetal(own, RAMPS[METAL[id]]);
  if (LIFT[id]) own = rimLight(liftBody(own, LIFT[id], INTO), { steps: 1, into: INTO });
  writeFileSync(`${out}/${id}.png`, encodePNG(own));
}
console.log(Object.keys(picks).length, 'icons finished');
