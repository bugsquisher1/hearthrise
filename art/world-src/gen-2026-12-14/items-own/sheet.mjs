// sheet.mjs <out.png> <scale> <cols> <png|-:label>... : icons on the inventory slot colour, one per 36x36 cell; '-' = empty cell.
import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG } from '../plx.mjs';
const [out, sc, cols, ...fs] = process.argv.slice(2), C = +cols, R = Math.ceil(fs.length / C), CW = 36, W = C * CW, H = R * CW, cv = new Uint8Array(W * H * 4);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) cv.set(x % CW < 1 || y % CW < 1 ? [20, 18, 22, 255] : [46, 42, 48, 255], (y * W + x) * 4);
fs.forEach((f, n) => { if (f === '-') return; const im = decodePNG(readFileSync(f)), ox = (n % C) * CW + 2 + ((32 - im.width) >> 1), oy = ((n / C) | 0) * CW + 2 + ((32 - im.height) >> 1);
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) { const s = (y * im.width + x) * 4; if (im.data[s + 3] < 128) continue; cv.set([...im.data.subarray(s, s + 3), 255], ((y + oy) * W + x + ox) * 4); } });
const S = +sc, o = { width: W * S, height: H * S, data: new Uint8Array(W * S * H * S * 4) }; for (let y = 0; y < o.height; y++) for (let x = 0; x < o.width; x++) { const i = (((y / S) | 0) * W + ((x / S) | 0)) * 4; o.data.set(cv.subarray(i, i + 4), (y * o.width + x) * 4); }
writeFileSync(out, encodePNG(o));
