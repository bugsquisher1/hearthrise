// hound-repour.mjs <atlas.png> <out.png> (0 gens): re-pours a shipped hound atlas as a brindle brown hound. The outline (near black)
// and cool grey steel stay; every other opaque pixel takes the brown ramp step of its own luminance, and every third diagonal band
// of the coat drops one step (the brindle), laid in each frame's own 64 px cell so the stripes move with the body.
import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG } from './plx.mjs';
const [src, out] = process.argv.slice(2); const im = decodePNG(readFileSync(src));
const R = ['#17141a', '#2a1c14', '#3d2a1d', '#553a26', '#6e4c30', '#8a6440', '#a88457'].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) {
  const i = (y * im.width + x) * 4; if (im.data[i + 3] < 128) continue;
  const [r, g, b] = [im.data[i], im.data[i + 1], im.data[i + 2]]; const l = 0.3 * r + 0.59 * g + 0.11 * b;
  if (l < 30) continue; if (Math.abs(r - b) < 10 && b > g - 4 && l > 60 && l < 170 && b >= r) continue; // outline, steel
  let k = Math.min(R.length - 1, Math.max(1, Math.round((l - 5) / 28)));
  const cx = x % 64, cy = y % 64; if (((cx + cy) >> 1) % 3 === 0 && k > 1) k--;
  [im.data[i], im.data[i + 1], im.data[i + 2]] = R[k];
}
writeFileSync(out, encodePNG(im)); console.log(out);
