// sheet.mjs <out.png> <scale> <cols> <png>... : sprites on the Cut's dust floor (tileset 46e30720 all-dust tile, tiled), one per
// 64x64 cell, bottom-centre on the cell's lower third, a 1 px grid line between cells; integer scale.
import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG } from '../../plx.mjs';
const [out, sc, cols, ...fs] = process.argv.slice(2), C = +cols, R = Math.ceil(fs.length / C), CW = 64, W = C * CW, H = R * CW;
const T = decodePNG(readFileSync('bellstone/cut-tiles/46e30720-600d-46c1-99b0-5d63e6780ea2/wang_0000.png')), cv = new Uint8Array(W * H * 4);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = ((y % 32) * 32 + (x % 32)) * 4; cv.set(T.data.subarray(i, i + 4), (y * W + x) * 4); if (x % CW === 0 || y % CW === 0) cv.set([60, 56, 52, 255], (y * W + x) * 4); }
fs.forEach((f, n) => { const im = decodePNG(readFileSync(f)); let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] > 127) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const ox = (n % C) * CW + 32 - Math.round((x0 + x1) / 2), oy = ((n / C) | 0) * CW + 56 - y1;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const s = (y * im.width + x) * 4; if (im.data[s + 3] < 128) continue; const X = x + ox, Y = y + oy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; cv.set(im.data.subarray(s, s + 3), (Y * W + X) * 4); cv[(Y * W + X) * 4 + 3] = 255; } });
const S = +sc, o = { width: W * S, height: H * S, data: new Uint8Array(W * S * H * S * 4) }; for (let y = 0; y < o.height; y++) for (let x = 0; x < o.width; x++) { const i = (((y / S) | 0) * W + ((x / S) | 0)) * 4; o.data.set(cv.subarray(i, i + 4), (y * o.width + x) * 4); }
writeFileSync(out, encodePNG(o));
