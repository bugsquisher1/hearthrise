// ground-look.mjs <out.png> <scale> <ground-tile.png> <cols> <cell> <png>... : sprites bottom-centred in cells over a tiled ground tile.
import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG } from './plx.mjs';
const [out, sc, gt, cols, cell, ...fs] = process.argv.slice(2), C = +cols, CW = +cell, R = Math.ceil(fs.length / C), W = C * CW, H = R * CW, T = decodePNG(readFileSync(gt)), cv = new Uint8Array(W * H * 4);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = ((y % T.height) * T.width + (x % T.width)) * 4; cv.set(T.data.subarray(i, i + 4), (y * W + x) * 4); cv[(y * W + x) * 4 + 3] = 255; }
fs.forEach((f, n) => { if (f === '-') return; const im = decodePNG(readFileSync(f)); const ox = (n % C) * CW + ((CW - im.width) >> 1), oy = ((n / C) | 0) * CW + CW - im.height;
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) { const s = (y * im.width + x) * 4; if (im.data[s + 3] < 128) continue; cv.set(im.data.subarray(s, s + 3), ((y + oy) * W + x + ox) * 4); } });
const S = +sc, o = { width: W * S, height: H * S, data: new Uint8Array(W * S * H * S * 4) }; for (let y = 0; y < o.height; y++) for (let x = 0; x < o.width; x++) { const i = (((y / S) | 0) * W + ((x / S) | 0)) * 4; o.data.set(cv.subarray(i, i + 4), (y * o.width + x) * 4); }
writeFileSync(out, encodePNG(o));
