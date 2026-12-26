// node prep.mjs : pads the three shipped style pictures to 64x64 (the style size sets the picture size: 64 px gives 16 pictures).
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePNG, encodePNG, createImage } from '../../../tools/world-art/png.mjs';
for (const n of ['mg_glowing_moss_rock', 'mg_carved_stump', 'mg_fallen_cairn']) {
  const s = decodePNG(readFileSync(`styles/src-${n}.png`)), o = createImage(64, 64);
  console.log(n, s.width, s.height);
  const w = Math.min(64, s.width), h = Math.min(64, s.height), ox = (64 - w) >> 1, oy = (64 - h) >> 1, sx = (s.width - w) >> 1, sy = (s.height - h) >> 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 4; c++) o.data[((y + oy) * 64 + x + ox) * 4 + c] = s.data[((y + sy) * s.width + x + sx) * 4 + c];
  writeFileSync(`styles/${n}.png`, encodePNG(o));
}
