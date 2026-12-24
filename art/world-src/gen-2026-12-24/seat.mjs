// node seat.mjs in.png out.png look [dx] : one still on the locked palette, hard alpha, on a 64x64 hero frame with its feet on the anchor row (32,58)
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePNG, encodePNG, createImage } from '../../../tools/world-art/png.mjs';
import { snapper } from './pal.mjs';
const [inp, out, look, dx] = process.argv.slice(2), snap = snapper(look), im = decodePNG(readFileSync(inp)), o = createImage(64, 64);
let x0 = 99, x1 = -1, y0 = 99, y1 = -1;
for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] > 127) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
const ox = 32 - Math.round(im.width / 2) + (+dx || 0), oy = 57 - y1;
for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
  const s = (y * im.width + x) * 4; if (im.data[s + 3] < 128) continue;
  o.data.set([...snap(im.data[s], im.data[s + 1], im.data[s + 2]), 255], ((y + oy) * 64 + x + ox) * 4);
}
writeFileSync(out, encodePNG(o)); console.log(out, 'box', x0 + ox, y0 + oy, x1 + ox, y1 + oy);
