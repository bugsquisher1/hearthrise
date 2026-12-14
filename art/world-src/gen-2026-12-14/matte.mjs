// node matte.mjs <in.png> <out.png> : clears the flat background colour reachable from the border (4-connected flood fill of the
// corner pixel's exact colour). Free: for pro images generated with no_background false on a single flat colour.
import { readFileSync } from 'node:fs';
import { decodePNG, encodePNG, save } from './plx.mjs';
const [inp, out] = process.argv.slice(2);
const im = decodePNG(readFileSync(inp)), W = im.width, H = im.height, d = im.data;
const key = d.slice(0, 4).join(','), seen = new Uint8Array(W * H), st = [];
for (let x = 0; x < W; x++) st.push(x, (H - 1) * W + x); for (let y = 0; y < H; y++) st.push(y * W, y * W + W - 1);
let n = 0;
while (st.length) { const p = st.pop(); if (seen[p]) continue; seen[p] = 1; if ([d[p * 4], d[p * 4 + 1], d[p * 4 + 2], d[p * 4 + 3]].join(',') !== key) continue;
  d[p * 4 + 3] = 0; n++; const x = p % W, y = (p / W) | 0; if (x > 0) st.push(p - 1); if (x < W - 1) st.push(p + 1); if (y > 0) st.push(p - W); if (y < H - 1) st.push(p + W); }
save(out, encodePNG(im)); console.log(out, 'cleared', n);
