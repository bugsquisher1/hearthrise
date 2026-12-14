// node strip.mjs <out.png> <scale> <dir>... : each dir's 0..N.png as one row, x scale, on the dark floor (a clip read sheet)
import { readdirSync, readFileSync } from 'node:fs';
import { decodePNG, encodePNG, createImage, save, join } from './plx.mjs';
const [out, sc, ...dirs] = process.argv.slice(2); const k = +sc;
const rows = dirs.map((d) => readdirSync(d).filter((f) => /^\d+\.png$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b)).map((f) => decodePNG(readFileSync(join(d, f)))));
const w = Math.max(...rows.flat().map((i) => i.width)) * k, h = Math.max(...rows.flat().map((i) => i.height)) * k, g = 2 * k;
const S = createImage(Math.max(...rows.map((r) => r.length)) * (w + g) + g, rows.length * (h + g) + g);
for (let i = 0; i < S.data.length; i += 4) { S.data[i] = 0x3a; S.data[i + 1] = 0x3a; S.data[i + 2] = 0x3e; S.data[i + 3] = 255; }
rows.forEach((r, ry) => r.forEach((im, n) => { const ox = g + n * (w + g), oy = g + ry * (h + g);
  for (let y = 0; y < im.height * k; y++) for (let x = 0; x < im.width * k; x++) { const s = ((y / k | 0) * im.width + (x / k | 0)) * 4; if (im.data[s + 3] < 128) continue; const d = ((oy + y) * S.width + ox + x) * 4; S.data[d] = im.data[s]; S.data[d + 1] = im.data[s + 1]; S.data[d + 2] = im.data[s + 2]; } }));
save(out, encodePNG(S)); console.log(out, S.width + 'x' + S.height);
