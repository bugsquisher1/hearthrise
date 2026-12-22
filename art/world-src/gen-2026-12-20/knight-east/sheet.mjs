// sheet.mjs (0 gens): one row per cleaned roll, its 9 frames at x3 on a grey ground. node sheet.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePNG, encodePNG, createImage } from '../../../../tools/world-art/png.mjs';
const S = 3, C = 64 * S, rolls = [1, 2, 3, 4];
const img = createImage(C * 9, C * rolls.length);
for (let i = 0; i < img.data.length; i += 4) { img.data[i] = img.data[i + 1] = img.data[i + 2] = 110; img.data[i + 3] = 255; }
rolls.forEach((r, y) => { for (let k = 0; k < 9; k++) {
  const f = decodePNG(readFileSync(`clean/out/outfit_knight/attack/east-r${r}/${k}.png`));
  for (let py = 0; py < f.height * S; py++) for (let px = 0; px < f.width * S; px++) {
    const s = ((py / S | 0) * f.width + (px / S | 0)) * 4; if (f.data[s + 3] < 128) continue;
    const d = ((y * C + py) * img.width + k * C + px) * 4; img.data[d] = f.data[s]; img.data[d + 1] = f.data[s + 1]; img.data[d + 2] = f.data[s + 2];
  } } });
writeFileSync('sheet.png', encodePNG(img)); console.log('sheet', img.width, img.height);
