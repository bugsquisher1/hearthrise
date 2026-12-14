// node sheet.mjs <dir> <out.png> [scale=2] [cols=8] : x2 contact sheet of dir/*.png on a dark game floor, 4 px gutters
import { readdirSync, readFileSync } from 'node:fs';
import { decodePNG, encodePNG, createImage, save, join } from './plx.mjs';
const [dir, out, sc = 2, cols = 8] = process.argv.slice(2);
const files = readdirSync(dir).filter((f) => f.endsWith('.png')).sort();
const ims = files.map((f) => decodePNG(readFileSync(join(dir, f))));
const cw = Math.max(...ims.map((i) => i.width)) * sc, ch = Math.max(...ims.map((i) => i.height)) * sc, g = 4 * sc;
const C = +cols, R = Math.ceil(ims.length / C);
const S = createImage(C * (cw + g) + g, R * (ch + g) + g);
for (let i = 0; i < S.data.length; i += 4) { S.data[i] = 0x23; S.data[i + 1] = 0x1d; S.data[i + 2] = 0x1f; S.data[i + 3] = 255; }
ims.forEach((im, n) => {
  const ox = g + (n % C) * (cw + g) + ((cw - im.width * sc) >> 1), oy = g + Math.floor(n / C) * (ch + g) + ((ch - im.height * sc) >> 1);
  for (let y = 0; y < im.height * sc; y++) for (let x = 0; x < im.width * sc; x++) {
    const s = ((y / sc | 0) * im.width + (x / sc | 0)) * 4, a = im.data[s + 3]; if (!a) continue;
    const d = ((oy + y) * S.width + ox + x) * 4; for (let c = 0; c < 3; c++) S.data[d + c] = Math.round((im.data[s + c] * a + S.data[d + c] * (255 - a)) / 255);
  }
});
save(out, encodePNG(S)); console.log(out, files.length, 'cells', S.width + 'x' + S.height);
