// sheet.mjs <rolldir> <out.png> [scale] (0 gens): every roll under <rolldir> as one row of frames, x scale, on a mid grey, for the read.
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { decodePNG, encodePNG, createImage } from '../../../../tools/world-art/png.mjs';
const [dirs, out, sc = "3"] = process.argv.slice(2); const S = Number(sc);
const rows = [];
for (const dir of dirs.split(",")) (function walk(d) { const fs = readdirSync(d); const pngs = fs.filter((f) => /^\d+\.png$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b));
  if (pngs.length) rows.push([d, pngs.map((f) => decodePNG(readFileSync(join(d, f))))]);
  for (const f of fs) if (statSync(join(d, f)).isDirectory()) walk(join(d, f)); })(dir);
const cw = Math.max(...rows.flatMap(([, fr]) => fr.map((i) => i.width))), ch = Math.max(...rows.flatMap(([, fr]) => fr.map((i) => i.height)));
const nf = Math.max(...rows.map(([, fr]) => fr.length));
const W = nf * (cw + 2) * S, H = rows.length * (ch + 2) * S, img = createImage(W, H);
for (let i = 0; i < W * H; i++) img.data.set([96, 96, 104, 255], i * 4);
rows.forEach(([, fr], r) => fr.forEach((im, c) => { for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) { const k = (y * im.width + x) * 4; if (im.data[k + 3] < 128) continue;
  for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++) { const X = (c * (cw + 2) + x) * S + dx, Y = (r * (ch + 2) + y) * S + dy; img.data.set([im.data[k], im.data[k + 1], im.data[k + 2], 255], (Y * W + X) * 4); } } }));
writeFileSync(out, encodePNG(img));
console.log(rows.map(([n, fr], i) => `${i}: ${n} (${fr.length})`).join('\n'));
