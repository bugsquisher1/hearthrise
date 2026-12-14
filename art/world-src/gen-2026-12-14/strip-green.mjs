// strip-green.mjs <in.png> <out.png> (0 gens): removes grass tufts from a prop: clears every green pixel (g above r and b by 12+)
// in the bottom 12 rows of the opaque box, then any opaque pixel left with no opaque neighbour.
import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG } from './plx.mjs';
const [src, out] = process.argv.slice(2); const im = decodePNG(readFileSync(src)); const W = im.width, H = im.height, a = (x, y) => im.data[(y * W + x) * 4 + 3] > 127;
let y1 = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (a(x, y)) y1 = y;
for (let y = Math.max(0, y1 - 11); y <= y1; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, [r, g, b] = [im.data[i], im.data[i + 1], im.data[i + 2]];
  if (im.data[i + 3] > 127 && g > r + 12 && g > b + 12) im.data[i + 3] = 0; }
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (a(x, y)) { let n = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < H && a(X, Y)) n++; } if (!n) im.data[(y * W + x) * 4 + 3] = 0; }
writeFileSync(out, encodePNG(im)); console.log(out);
