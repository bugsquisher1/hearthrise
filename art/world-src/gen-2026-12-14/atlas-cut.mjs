// atlas-cut.mjs <sidecar.json> <outdir> (0 gens): cuts a shipped unit sheet into <outdir>/<anim>/<facing>/<i>.png (64 px cells,
// rows in sidecar anim order, each anim's facings in its dirs order).
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG, join } from './plx.mjs';
import { crop } from '../../../tools/world-art/png.mjs';
const NAME = { s: 'south', e: 'east', n: 'north', w: 'west', se: 'south-east', sw: 'south-west', ne: 'north-east', nw: 'north-west' };
const [sc, out] = process.argv.slice(2); const j = JSON.parse(readFileSync(sc, 'utf8'));
const im = decodePNG(readFileSync(join(sc, '..', j.source))); const C = +(process.argv[4] || 64); let row = 0;
for (const a of j.anims) for (const [d, n] of Object.entries(a.dirs)) { const dir = join(out, a.name, NAME[d]); mkdirSync(dir, { recursive: true });
  for (let i = 0; i < n; i++) writeFileSync(join(dir, i + '.png'), encodePNG(crop(im, i * C, row * C, C, C))); row++; }
console.log(out, row, 'rows');
