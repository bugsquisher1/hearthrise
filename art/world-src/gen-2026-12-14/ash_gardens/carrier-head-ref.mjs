// carrier-head-ref.mjs (0 gens): native 32x32 head-and-shoulders crop of the ash carrier's south still, so the style image fits the 32 px icon canvas -> ash_gardens/carrier-head-ref.png
import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG } from '../plx.mjs'; import { crop } from '../../../../tools/world-art/png.mjs';
const im = decodePNG(readFileSync('ash_gardens-final/ash_carrier/rot/south.png')); let y0 = 99, x0 = 99, x1 = -1;
for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (im.data[(y * 64 + x) * 4 + 3] > 127) { y0 = Math.min(y0, y); if (y < y0 + 26) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); } }
const cx = (x0 + x1 + 1) >> 1; writeFileSync('ash_gardens/carrier-head-ref.png', encodePNG(crop(im, Math.max(0, Math.min(32, cx - 16)), y0, 32, 32))); console.log({ x0, x1, y0 });
