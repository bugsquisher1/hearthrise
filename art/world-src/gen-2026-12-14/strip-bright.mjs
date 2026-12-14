// strip-bright.mjs <clip dir> <out dir> [dilate=2] (0 gens): clears bright warm or white pixels (arcs, flares, sparks) that lie outside
// frame 0's silhouette grown by <dilate> px, then the caller runs keep-main. Cool grey steel highlights (blue >= red) are kept.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { decodePNG, encodePNG, join } from './plx.mjs';
const [src, out, dl = 2] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const files = readdirSync(src).filter((f) => /^\d+\.png$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b));
const f0 = decodePNG(readFileSync(join(src, files[0]))); const W = f0.width, H = f0.height, D = +dl, M = new Uint8Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (f0.data[(y * W + x) * 4 + 3]) for (let dy = -D; dy <= D; dy++) for (let dx = -D; dx <= D; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < H) M[Y * W + X] = 1; }
let n = 0;
for (const f of files) { const im = decodePNG(readFileSync(join(src, f))); for (let i = 0; i < W * H; i++) { const p = i * 4; if (!im.data[p + 3] || M[i]) continue; const [r, g, b] = [im.data[p], im.data[p + 1], im.data[p + 2]]; const lum = 0.3 * r + 0.59 * g + 0.11 * b; if ((lum > 170 && r >= b - 4) || (r > 180 && b < 110) || (r > 150 && b > 150 && g < 110)) { im.data[p + 3] = 0; n++; } } writeFileSync(join(out, f), encodePNG(im)); }
console.log(out, n, 'px');
