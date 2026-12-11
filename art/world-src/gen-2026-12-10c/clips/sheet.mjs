// clips/sheet.mjs <root> <out.png> [filter] (0 gens): every roll under <root> (<id>/<clip>/<facing>-rN/0.png…), frames in a row at x2
// on grey, one row a roll, the still (frame 0) first, for the read.
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { decodePNG, encodePNG, createImage } from '../../../../tools/world-art/png.mjs';
const [root, out, filter = ''] = process.argv.slice(2);
const rolls = [];
for (const id of readdirSync(root)) { const p = join(root, id); if (!existsSync(p) || id.endsWith('.json')) continue;
  for (const clip of readdirSync(p)) for (const r of readdirSync(join(p, clip))) { const k = `${id}/${clip}/${r}`; if (k.includes(filter)) rolls.push(k); } }
rolls.sort();
const S = 2, C = 64, MAXF = 10, img = createImage(C * S * MAXF, C * S * rolls.length);
for (let i = 0; i < img.data.length; i += 4) img.data.set([104, 104, 112, 255], i);
rolls.forEach((k, ry) => {
  const files = readdirSync(join(root, k)).filter((f) => /^\d+\.png$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b)).slice(0, MAXF);
  files.forEach((f, fx) => { const im = decodePNG(readFileSync(join(root, k, f)));
    for (let y = 0; y < Math.min(C, im.height); y++) for (let x = 0; x < Math.min(C, im.width); x++) { const q = (y * im.width + x) * 4; if (im.data[q + 3] < 128) continue;
      for (let a = 0; a < S; a++) for (let b = 0; b < S; b++) img.data.set([im.data[q], im.data[q + 1], im.data[q + 2], 255], ((ry * C * S + y * S + a) * img.width + fx * C * S + x * S + b) * 4); } });
});
writeFileSync(out, encodePNG(img));
console.log(rolls.map((r, i) => i + ' ' + r).join('\n'));
