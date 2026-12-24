// node squat.mjs in.png out.png look height [y0 y1] : a still on the anchor row at exactly `height` px tall: drops the body rows (between y0 and y1) that differ least from the row under them
import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG, createImage } from '../../../tools/world-art/png.mjs'; import { tidy } from './tidy.mjs';
const [inp, out, look, h, y0 = 24, y1 = 53] = process.argv.slice(2), im = tidy(decodePNG(readFileSync(inp)), look), W = im.width;
let rows = []; for (let y = 0; y < im.height; y++) { const r = im.data.slice(y * W * 4, (y + 1) * W * 4); if (r.some((v, i) => i % 4 === 3 && v)) rows.push(r); }
const last = []; while (rows.length > +h) { const top = 58 - rows.length; let best = 1e9, at = -1;
  for (let i = 1; i < rows.length - 1; i++) { const y = i + top; if (y < +y0 || y > +y1) continue; let d = 0; for (let k = 0; k < W * 4; k++) d += Math.abs(rows[i][k] - rows[i + 1][k]); for (const l of last) if (Math.abs(l - i) < 3) d += 4000; if (d < best) { best = d; at = i; } }
  rows.splice(at, 1); for (let k = 0; k < last.length; k++) if (last[k] > at) last[k]--; last.push(at); }
const o = createImage(64, 64), ox = 32 - (W >> 1); rows.forEach((r, i) => { for (let x = 0; x < W; x++) if (r[x * 4 + 3] && x + ox >= 0 && x + ox < 64) o.data.set(r.subarray(x * 4, x * 4 + 4), ((58 - rows.length + i) * 64 + x + ox) * 4); });
writeFileSync(out, encodePNG(o));
