// node bareskin.mjs <look> : the look's eight scythe stills with the blade gone: everything over the head row goes, then every piece no longer joined to the body
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs'; import { decodePNG, encodePNG } from '../../../tools/world-art/png.mjs'; import { tidy } from './tidy.mjs';
const look = process.argv[2]; mkdirSync(look + '/rot/bare', { recursive: true });
for (const f of readdirSync(look + '/rot/final')) { const im = decodePNG(readFileSync(`${look}/rot/final/${f}`)), D = im.data; let top = 57;
  for (let x = 28; x <= 36; x++) { let b = [0, 0], s = -1; for (let y = 0; y <= 64; y++) { const on = y < 64 && D[(y * 64 + x) * 4 + 3]; if (on && s < 0) s = y; if (!on && s >= 0) { if (y - s > b[0]) b = [y - s, s]; s = -1; } } if (b[0] > 16 && b[1] > 10) top = Math.min(top, b[1]); }
  if (f === 'east.png' && look === 'mosslight_stalker') top = 18; /* its pole stands over the anchor column */ D.fill(0, 0, top * 256); writeFileSync(`${look}/rot/bare/${f}`, encodePNG(tidy(im, look, { speck: 90 }))); console.log(look, f, 'head row', top); }
