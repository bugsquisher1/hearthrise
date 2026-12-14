// num-at.mjs <in.png> <out.png> <x>... (0 gens): adds a band under a sheet and writes 1..n centred at each pixel x of the sheet.
import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG } from './plx.mjs';
const [src, out, ...xs] = process.argv.slice(2); const im = decodePNG(readFileSync(src)); const W = im.width, H = im.height, B = 30;
const o = { width: W, height: H + B, data: new Uint8Array(W * (H + B) * 4) }; o.data.set(im.data, 0);
for (let i = W * H * 4; i < o.data.length; i += 4) o.data.set([23, 20, 26, 255], i);
const F = { 1: ['010', '110', '010', '010', '111'], 2: ['111', '001', '111', '100', '111'], 3: ['111', '001', '111', '001', '111'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'], 6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '010', '010', '010'], 8: ['111', '101', '111', '101', '111'] };
xs.forEach((cx, n) => { const s = 4, x0 = +cx - 6, y0 = H + 5; F[n + 1].forEach((row, y) => [...row].forEach((b, x) => { if (b === '1') for (let yy = 0; yy < s; yy++) for (let xx = 0; xx < s; xx++) o.data.set([230, 200, 120], ((y0 + y * s + yy) * W + x0 + x * s + xx) * 4); })); });
writeFileSync(out, encodePNG(o)); console.log(out, W, H + B);
