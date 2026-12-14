// gull-repour.mjs <atlas.png> <out.png> (0 gens): re-pours the Glade's carrion crow sheet as a gull. The outline (the darkest
// pixels) stays; the dark plumage maps up a light cool-grey ramp by its own luminance, so the crow's shading becomes a white bird
// with gray wings and back.
import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG } from './plx.mjs';
const [src, out] = process.argv.slice(2); const im = decodePNG(readFileSync(src));
const R = ['#5c6c7a', '#8a9aa8', '#c4ccd2', '#e6dcbc'].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
for (let i = 0; i < im.data.length; i += 4) { if (im.data[i + 3] < 128) continue; const l = 0.3 * im.data[i] + 0.59 * im.data[i + 1] + 0.11 * im.data[i + 2];
  if (l < 22) continue; const k = Math.min(R.length - 1, Math.floor((l - 22) / 24)); [im.data[i], im.data[i + 1], im.data[i + 2]] = R[k]; }
writeFileSync(out, encodePNG(im)); console.log(out);
