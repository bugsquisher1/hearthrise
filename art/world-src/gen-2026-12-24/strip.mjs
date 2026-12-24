// node strip.mjs out.png zoom dir... : a clip folder a row
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'; import { decodePNG, encodePNG, createImage } from '../../../tools/world-art/png.mjs';
const [out, z, ...ds] = process.argv.slice(2), Z = +z, rows = ds.map((d) => readdirSync(d).filter((f) => /^\d+\.png$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b)).map((f) => decodePNG(readFileSync(d + '/' + f))));
const C = 64 * Z + 4, W = Math.max(...rows.map((r) => r.length)) * C, H = rows.length * C, o = createImage(W, H);
for (let i = 0; i < W * H; i++) o.data.set((i % W) % C >= C - 4 || (i / W | 0) % C >= C - 4 ? [70, 76, 62, 255] : [104, 112, 92, 255], i * 4);
rows.forEach((r, j) => r.forEach((im, k) => { for (let y = 0; y < 64 * Z; y++) for (let x = 0; x < 64 * Z; x++) { const s = ((y / Z | 0) * 64 + (x / Z | 0)) * 4; if (im.data[s + 3]) o.data.set(im.data.subarray(s, s + 4), ((j * C + y) * W + k * C + x) * 4); } }));
writeFileSync(out, encodePNG(o));
