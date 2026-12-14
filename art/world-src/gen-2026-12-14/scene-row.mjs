// scene-row.mjs <ground.png:tx,ty> <out.png> <scale> <W>x<H> <png@x,y> ... (0 gens): tiles one 32 px ground tile over a WxH art-px
// canvas, then lays each sprite with the bottom-centre of its opaque box at (x,y) in art px; no sprite is scaled, the whole canvas is
// blown up by the integer <scale>.
import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG } from './plx.mjs';
const [g, out, sc, wh, ...items] = process.argv.slice(2); const [gp, t] = g.split(':'); const [tx, ty] = t.split(',').map(Number);
const G = decodePNG(readFileSync(gp)), [W, H] = wh.split('x').map(Number), S = +sc, T = 32; const c = new Uint8Array(W * H * 4);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (((ty * T + (y % T)) * G.width) + tx * T + (x % T)) * 4; c.set(G.data.subarray(i, i + 4), (y * W + x) * 4); }
for (const it of items) { const [f, p] = it.split('@'); const [px, py] = p.split(',').map(Number); const im = decodePNG(readFileSync(f));
  let x0 = 1e9, x1 = -1, y1 = -1; for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] > 127) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const ox = px - Math.round((x0 + x1) / 2), oy = py - y1;
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) { const s = (y * im.width + x) * 4; if (im.data[s + 3] < 128) continue; const X = x + ox, Y = y + oy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; c.set(im.data.subarray(s, s + 3), (Y * W + X) * 4); c[(Y * W + X) * 4 + 3] = 255; } }
const o = { width: W * S, height: H * S, data: new Uint8Array(W * S * H * S * 4) };
for (let y = 0; y < H * S; y++) for (let x = 0; x < W * S; x++) o.data.set(c.subarray(((y / S | 0) * W + (x / S | 0)) * 4, ((y / S | 0) * W + (x / S | 0)) * 4 + 4), (y * W * S + x) * 4);
writeFileSync(out, encodePNG(o)); console.log(out, W * S, H * S);
