// pad64.mjs <in dir> <out dir> [size=64] (0 gens): centres each frame on a bigger canvas, bottom-aligned (feet keep their row from the bottom).
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'; import { decodePNG, encodePNG, createImage, join } from './plx.mjs';
const [src, out, n = 64] = process.argv.slice(2); mkdirSync(out, { recursive: true }); const N = +n;
for (const f of readdirSync(src).filter((x) => x.endsWith('.png'))) { const im = decodePNG(readFileSync(join(src, f))); const o = createImage(N, N), dx = (N - im.width) >> 1, dy = N - im.height;
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) { const s = (y * im.width + x) * 4, d = ((y + dy) * N + x + dx) * 4; for (let c = 0; c < 4; c++) o.data[d + c] = im.data[s + c]; } writeFileSync(join(out, f), encodePNG(o)); }
console.log(out);
