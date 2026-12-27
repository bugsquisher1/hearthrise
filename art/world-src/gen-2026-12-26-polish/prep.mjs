// node prep.mjs : pads our own shipped pieces to 64x64, the style pictures of the props sheets (64 px gives 16 pictures a sheet).
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePNG, encodePNG, createImage } from '../../../tools/world-art/png.mjs';
for (const n of ['stead/wk_charred_beams', 'glade/mg_carved_stone', 'forest/th_mossy_rocks', 'stead/wk_feed_barrel', 'mill/mc_cask', 'stead/wk_stook']) {
  const s = decodePNG(readFileSync(`../../world/${n}.png`)), o = createImage(64, 64);
  const w = Math.min(64, s.width), h = Math.min(64, s.height), ox = (64 - w) >> 1, oy = (64 - h) >> 1, sx = (s.width - w) >> 1, sy = (s.height - h) >> 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 4; c++) o.data[((y + oy) * 64 + x + ox) * 4 + c] = s.data[((y + sy) * s.width + x + sx) * 4 + c];
  writeFileSync(`styles/${n.split('/')[1]}.png`, encodePNG(o));
}
