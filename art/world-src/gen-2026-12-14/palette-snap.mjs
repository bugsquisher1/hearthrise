// palette-snap.mjs <png>... (0 gens): snaps every opaque pixel to the locked world palette with tools/world-art/lock.mjs nearest()
// (alpha stays binary) and reports px still off palette and px with a blue cast (hue 150-260, saturation > 0.08). Run after any
// scripted recolor of a head or icon, before pushing.
import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG } from './plx.mjs'; import { hsv } from './friend-valkyrie-wings.mjs';
import { nearest, inPalette } from '../../../tools/world-art/lock.mjs'; import { PALETTE } from '../../../tools/world-art/palette.mjs';
const rgbOf = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
for (const f of process.argv.slice(2)) { const im = decodePNG(readFileSync(f)); let moved = 0, off = 0, blue = 0;
  for (let i = 0; i < im.data.length; i += 4) { if (im.data[i + 3] < 128) { im.data[i + 3] = 0; continue; } im.data[i + 3] = 255;
    if (!inPalette(im.data[i], im.data[i + 1], im.data[i + 2])) { const n = nearest(im.data[i], im.data[i + 1], im.data[i + 2]); im.data.set(rgbOf(PALETTE[n]), i); moved++; }
    if (!inPalette(im.data[i], im.data[i + 1], im.data[i + 2])) off++; const [h, s] = hsv(im.data[i], im.data[i + 1], im.data[i + 2]); if (h > 150 && h < 260 && s > 0.08) blue++; }
  writeFileSync(f, encodePNG(im)); console.log(f.split('/').pop(), 'snapped', moved, 'off', off, 'blue', blue); }
