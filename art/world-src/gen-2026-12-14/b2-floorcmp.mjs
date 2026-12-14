// b2-floorcmp.mjs <out.png> <label:img[:x,y]>... (0 gens): 192x128 crops side by side at x2 (a preview already at x2 is taken as is), 8 px gap.
import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG, createImage } from './plx.mjs'; import { crop } from '../../../tools/world-art/png.mjs';
const [out, ...items] = process.argv.slice(2); const k = 2, w = 192 * k, h = 128 * k, g = 8;
const S = createImage(items.length * (w + g) + g, h + 2 * g); S.data.fill(40);
items.forEach((it, n) => { const [, f, xy = '0,0', pre] = it.split(':'); const [x, y] = xy.split(',').map(Number); const im = decodePNG(readFileSync(f)); const pk = pre ? 1 : k;
  const c = crop(im, x, y, w / pk, h / pk); for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) { const s = (((yy / pk) | 0) * c.width + ((xx / pk) | 0)) * 4, d = ((g + yy) * S.width + g + n * (w + g) + xx) * 4; for (let q = 0; q < 4; q++) S.data[d + q] = c.data[s + q]; } });
for (let i = 3; i < S.data.length; i += 4) S.data[i] = 255; writeFileSync(out, encodePNG(S)); console.log(out, S.width, S.height);
