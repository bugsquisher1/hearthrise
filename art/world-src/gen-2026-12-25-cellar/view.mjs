// node view.mjs : every picture x4 on one dark cellar grey sheet, to look at.
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { decodePNG, encodePNG, createImage } from '../../../tools/world-art/png.mjs';
const [out, cols, ...files] = process.argv.slice(2), C = +cols, S = 4, I = files.map((f) => decodePNG(readFileSync(f)));
const W = Math.max(...I.map((i) => i.width)) + 4, H = Math.max(...I.map((i) => i.height)) + 4, o = createImage(W * C * S, H * Math.ceil(I.length / C) * S);
for (let y = 0; y < o.height; y++) for (let x = 0; x < o.width; x++) { const k = (y * o.width + x) * 4, i = Math.floor(y / S / H) * C + Math.floor(x / S / W), px = Math.floor(x / S) % W - 2, py = Math.floor(y / S) % H - 2, im = I[i];
  let c = [74, 68, 62]; if (im && px >= 0 && py >= 0 && px < im.width && py < im.height) { const q = (py * im.width + px) * 4; if (im.data[q + 3] > 127) c = [...im.data.slice(q, q + 3)]; }
  o.data[k] = c[0]; o.data[k + 1] = c[1]; o.data[k + 2] = c[2]; o.data[k + 3] = 255; }
writeFileSync(out, encodePNG(o));
