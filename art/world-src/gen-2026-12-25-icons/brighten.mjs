// node brighten.mjs <outdir> : the item icons that are nearly black on a dark slot (the brightest fifth of their pixels under 50 of 255), lifted along their own
// color ramps with a rim light inside the outline. No new drawing and no new shape. Writes copies to <outdir>; it never touches the game's own icons.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { decodePNG, encodePNG } from '../../../tools/world-art/png.mjs';
import { liftBody, rimLight } from '../../../tools/world-art/lock.mjs';
import { ITEMS } from '../../../src/data/items.js';
const DIR = new URL('../../../assets/icons-bundle/pixel/items/', import.meta.url), out = process.argv[2] || 'bright', LOST = 50, READS = 78;
// the short dark ramps go on into the lighter steps of their own hue, or a cloak drawn only in them could not lift at all
const INTO = { shadow: 'stone', cloth: 'blood', water: 'frost' };
// red cloth goes flat past one step: its ramp is short
const ONE_STEP = new Set(['dragonhide_body', 'warlock_helmet', 'warlock_body', 'warlock_pants', 'warlock_boots', 'warlock_gloves', 'yew_bow', 'pikemans_tabard', 'imbue_life_leech', 'drakehide_gloves']);
const bright = (im) => { const l = []; for (let i = 0; i < im.data.length; i += 4) if (im.data[i + 3]) l.push(0.299 * im.data[i] + 0.587 * im.data[i + 1] + 0.114 * im.data[i + 2]); l.sort((a, b) => a - b); return l[Math.floor(l.length * 0.8)]; };
mkdirSync(out, { recursive: true });
let n = 0;
for (const id of Object.keys(ITEMS)) {
  if (ITEMS[id].cutOf) continue;
  const im = decodePNG(readFileSync(new URL(id + '.png', DIR)));
  if (bright(im) >= LOST) continue;
  let b = im;
  for (let k = 1; k <= (ONE_STEP.has(id) ? 1 : 3); k++) { b = rimLight(liftBody(im, k, INTO), { steps: 1, into: INTO }); if (bright(b) >= READS) break; }
  writeFileSync(`${out}/${id}.png`, encodePNG(b)); n++;
}
console.log(n, 'icons brightened');
