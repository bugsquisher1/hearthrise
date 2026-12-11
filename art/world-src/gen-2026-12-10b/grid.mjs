// grid.mjs <dir> <out.png> (0 gens): lane/art-gen-1210b. The 64 candidates of one call as an 8x8 grid (slot = row x 8 + col), x2, on grey, for the read.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodePNG, encodePNG, createImage } from '../../../tools/world-art/png.mjs';
const [dir, out] = process.argv.slice(2), S = 2;
const fr = readdirSync(dir).filter((f) => /^c\d+\.png$/.test(f)).sort().map((f) => decodePNG(readFileSync(join(dir, f))));
const cw = Math.max(...fr.map((i) => i.width)) + 4, ch = Math.max(...fr.map((i) => i.height)) + 4;
const W = 8 * cw * S, H = Math.ceil(fr.length / 8) * ch * S, img = createImage(W, H);
for (let i = 0; i < W * H; i++) img.data.set(((i % W) / (cw * S) | 0) % 2 ^ ((i / W / (ch * S)) | 0) % 2 ? [96, 96, 104, 255] : [112, 112, 120, 255], i * 4);
fr.forEach((im, n) => { const c = n % 8, r = n / 8 | 0; for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) { const k = (y * im.width + x) * 4; if (im.data[k + 3] < 128) continue;
  for (let d = 0; d < S * S; d++) { const X = (c * cw + 2 + x) * S + d % S, Y = (r * ch + 2 + y) * S + (d / S | 0); img.data.set([im.data[k], im.data[k + 1], im.data[k + 2], 255], (Y * W + X) * 4); } } });
writeFileSync(out, encodePNG(img));
