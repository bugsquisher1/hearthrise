// art/world-src/gen-2026-12-07/combat-anim/strip.mjs — review strips: node strip.mjs <out.png> <k> <dir>[:lay] ...
// one row per raw frame folder (lay = comma frame indices, default all), every frame at xk on a flat ground colour.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePNG, encodePNG, createImage, blit, scaleNearest } from '../../../../tools/world-art/png.mjs';
const R = dirname(fileURLToPath(import.meta.url));
const [out, k, ...rows] = process.argv.slice(2);
const K = Number(k);
const list = rows.map((r) => {
  const [d, lay] = r.split(':');
  const abs = d.startsWith('art/') ? join(R, '../../../..', d) : join(R, d);
  let idx = lay ? lay.split(',').map(Number) : [];
  if (!lay) for (let i = 0; existsSync(join(abs, i + '.png')); i++) idx.push(i);
  return idx.map((i) => decodePNG(readFileSync(join(abs, i + '.png'))));
});
const cols = Math.max(...list.map((l) => l.length));
const W = 48 * K, img = createImage(cols * (W + 4), list.length * (W + 4));
for (let p = 0; p < img.data.length; p += 4) img.data.set([96, 112, 72, 255], p);
list.forEach((l, r) => l.forEach((f, c) => blit(img, scaleNearest(f, K), 0, 0, W, W, c * (W + 4), r * (W + 4), true)));
writeFileSync(out, encodePNG(img));
