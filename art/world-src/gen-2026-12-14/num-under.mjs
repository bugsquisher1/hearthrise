// num-under.mjs <in.png> <out.png> <cells> <skip> (0 gens): adds a band under a b2-scene row and writes 1..n under cells after the first <skip>.
import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG } from './plx.mjs';
const [src, out, cells, skip] = process.argv.slice(2); const im = decodePNG(readFileSync(src)); const W = im.width, H = im.height, B = 30, n = +cells, cw = W / n;
const o = { width: W, height: H + B, data: new Uint8Array(W * (H + B) * 4) }; o.data.set(im.data, 0);
for (let i = W * H * 4; i < o.data.length; i += 4) { o.data[i] = 23; o.data[i + 1] = 20; o.data[i + 2] = 26; o.data[i + 3] = 255; }
const F = { 1: ['010', '110', '010', '010', '111'], 2: ['111', '001', '111', '100', '111'], 3: ['111', '001', '111', '001', '111'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'], 6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '010', '010', '010'], 8: ['111', '101', '111', '101', '111'] };
for (let c = +skip; c < n; c++) { const d = F[c - +skip + 1]; const s = 4, x0 = Math.round(c * cw + cw / 2 - 6), y0 = H + 5;
  d.forEach((row, y) => [...row].forEach((b, x) => { if (b === '1') for (let yy = 0; yy < s; yy++) for (let xx = 0; xx < s; xx++) { const i = ((y0 + y * s + yy) * W + x0 + x * s + xx) * 4; o.data[i] = 230; o.data[i + 1] = 200; o.data[i + 2] = 120; } })); }
writeFileSync(out, encodePNG(o)); console.log(out, W, H + B);
