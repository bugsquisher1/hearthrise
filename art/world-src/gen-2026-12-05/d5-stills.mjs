// d5-stills.mjs (0 gens): a body's idle frame 0 per facing, cut from its shipped sheet (rows in sidecar anim order, each anim's
// facings in its dirs order, one row a facing, cells of sheet width / max frames). For bodies whose PixelLab object is gone.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { decodePNG, encodePNG, join } from './plx.mjs';
import { crop } from '../../../tools/world-art/png.mjs';
const NAME = { s: 'south', e: 'east', n: 'north', w: 'west', se: 'south-east', sw: 'south-west', ne: 'north-east', nw: 'north-west' };
export function stills(set, id, out) {
  const sc = JSON.parse(readFileSync(`../../../art/world/${set}/${id}.json`, 'utf8')), sheet = decodePNG(readFileSync(`../../../art/world/${set}/${id}.png`));
  const maxF = Math.max(...sc.anims.flatMap((a) => Object.values(a.dirs))); const cw = sheet.width / maxF;
  const rows = sc.anims.flatMap((a) => Object.keys(a.dirs).map((d) => [a.name, d])); const ch = sheet.height / rows.length;
  mkdirSync(out, { recursive: true }); const got = {};
  rows.forEach(([a, d], r) => { if (a !== 'idle') return; const im = crop(sheet, 0, r * ch, cw, ch); writeFileSync(join(out, NAME[d] + '.png'), encodePNG(im)); got[d] = [cw, ch]; });
  return got;
}
const L = process.argv.slice(2); for (const p of L) { const [set, id] = p.split('/'); console.log(p, JSON.stringify(stills(set, id, `d5-sx/stills/${id}`))); }
