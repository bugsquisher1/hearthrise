// b2-scene.mjs <ground.png[:tx,ty]> <out.png> <scale> <img...> (0 gens): bodies on one ground tile, feet on one line, gap 6 px.
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePNG, encodePNG, createImage } from './plx.mjs';
import { crop, blit } from '../../../tools/world-art/png.mjs';
const [g, out, k, ...ims] = process.argv.slice(2); const [gf, t = '0,0'] = g.split(':'); const [tx, ty] = t.split(',').map(Number);
const ground = crop(decodePNG(readFileSync(gf)), tx * 32, ty * 32, 32, 32);
const box = (im) => { let x0 = 1e9, x1 = -1, y1 = -1; for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return { x0, x1, y1 }; };
const L = ims.map((p) => { const im = decodePNG(readFileSync(p)); return { im, b: box(im) }; });
const W = L.reduce((a, l) => a + (l.b.x1 - l.b.x0 + 1) + 8, 8), H = Math.max(...L.map((l) => l.b.y1 + 1)) + 10, S = createImage(W, H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = ((y % 32) * 32 + (x % 32)) * 4, d = (y * W + x) * 4; for (let c = 0; c < 4; c++) S.data[d + c] = ground.data[s + c]; }
let x = 8; for (const l of L) { blit(S, l.im, 0, 0, l.im.width, l.im.height, x - l.b.x0, H - 6 - l.b.y1 - 1, true); x += l.b.x1 - l.b.x0 + 9; }
const K = +k, B = createImage(W * K, H * K); for (let y = 0; y < H * K; y++) for (let xx = 0; xx < W * K; xx++) { const s = (((y / K) | 0) * W + ((xx / K) | 0)) * 4, d = (y * W * K + xx) * 4; for (let c = 0; c < 4; c++) B.data[d + c] = S.data[s + c]; }
writeFileSync(out, encodePNG(B)); console.log(out, W * K, H * K);
