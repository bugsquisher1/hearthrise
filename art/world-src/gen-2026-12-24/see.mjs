// node see.mjs out.png zoom file... : sprites side by side on hunt-ground green, enlarged and at the game's x2
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePNG, encodePNG, createImage } from '../../../tools/world-art/png.mjs';
const [out, z, ...fs] = process.argv.slice(2), Z = +z, ims = fs.map((f) => decodePNG(readFileSync(f)));
const W = ims.reduce((a, i) => a + i.width * Z + 8, 0), H = Math.max(...ims.map((i) => i.height)) * (Z + 2) + 8, o = createImage(W, H);
for (let i = 0; i < W * H; i++) o.data.set([96, 104, 84, 255], i * 4);
let X = 0; const top = Math.max(...ims.map((i) => i.height)) * Z + 8;
const put = (im, k, x0, y0) => { for (let y = 0; y < im.height * k; y++) for (let x = 0; x < im.width * k; x++) { const s = ((y / k | 0) * im.width + (x / k | 0)) * 4; if (im.data[s + 3] > 127) o.data.set([im.data[s], im.data[s + 1], im.data[s + 2], 255], ((y0 + y) * W + x0 + x) * 4); } };
for (const im of ims) { put(im, Z, X, 0); put(im, 2, X, top); X += im.width * Z + 8; }
writeFileSync(out, encodePNG(o));
