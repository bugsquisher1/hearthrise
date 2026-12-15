// clip-sheet.mjs <out.png> <scale> <dir>... (0 gens): raw clip folders as rows on grey, for reading re-rolls.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'; import { decodePNG, encodePNG } from './plx.mjs';
const [out, sc, ...dirs] = process.argv.slice(2), s = +sc, R = dirs.map((d) => readdirSync(d).filter((f) => /^\d+\.png$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b)).map((f) => decodePNG(readFileSync(`${d}/${f}`))));
const S = R[0][0].width, C = Math.max(...R.map((r) => r.length)), W = C * S, H = R.length * S, cv = new Uint8Array(W * H * 4).fill(100);
R.forEach((r, y) => r.forEach((im, x) => { for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const p = (j * im.width + i) * 4; if (im.data[p + 3] < 128) continue; cv.set(im.data.subarray(p, p + 3), ((y * S + j) * W + x * S + i) * 4); } }));
for (let i = 3; i < cv.length; i += 4) cv[i] = 255; const o = { width: W * s, height: H * s, data: new Uint8Array(W * H * s * s * 4) };
for (let y = 0; y < H * s; y++) for (let x = 0; x < W * s; x++) { const i = (((y / s) | 0) * W + ((x / s) | 0)) * 4; o.data.set(cv.subarray(i, i + 4), (y * W * s + x) * 4); } writeFileSync(out, encodePNG(o));
