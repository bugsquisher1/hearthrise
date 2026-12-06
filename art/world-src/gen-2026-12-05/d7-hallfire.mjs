// d7-hallfire.mjs (0 generations): premium hall-fire colours for the Great Hearth's fire, flare and sparks, by the same rule as
// tools/world-art/hearth-flames.mjs: a pixel that differs between a base and its _verdigris twin is a flame pixel; each colour re-pours
// those pixels (ranked dark to light by luminance) onto its ramp, everything else is the base's. hr-world-56-v2 has no violet ramp,
// so violet is not made (palette is law: a violet needs a palette ruling first). Out: d7-hallfire/<colour>/<base>.png
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { decodePNG, encodePNG, join } from './plx.mjs';
const DIR = '../../../art/world/hearth/';
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
export const RAMPS = {
  bluewhite: ['#1a2c44', '#2b4a6a', '#4fa8e8', '#a8e4ff', '#c8e6e0', '#e6dcbc'],   // water to frost to bone: a cold white heart
  green: ['#1f3322', '#2c4a2c', '#3d6234', '#557a3e', '#73944c', '#7ccf4a'],       // leaf to venom
  deepred: ['#3e1216', '#5e1a1f', '#8e1f1f', '#c23a2a', '#f2a03a'],                // cloth to blood, a torch-orange tip
};
for (const base of ['hearth_fire', 'hearth_flare', 'hearth_burn_sparks']) {
  const B = decodePNG(readFileSync(DIR + base + '.png')), V = decodePNG(readFileSync(DIR + base + '_verdigris.png'));
  const mask = []; for (let i = 0; i < B.data.length; i += 4) if (B.data[i + 3] && (B.data[i] !== V.data[i] || B.data[i + 1] !== V.data[i + 1] || B.data[i + 2] !== V.data[i + 2] || B.data[i + 3] !== V.data[i + 3])) mask.push(i);
  const ls = mask.map((i) => lum(B.data[i], B.data[i + 1], B.data[i + 2])).sort((a, b) => a - b);
  const rank = (l) => { let lo = 0, hi = ls.length; while (lo < hi) { const m = (lo + hi) >> 1; if (ls[m] < l) lo = m + 1; else hi = m; } return lo / Math.max(1, ls.length - 1); };
  for (const [name, ramp] of Object.entries(RAMPS)) {
    const R = ramp.map(hex).sort((a, b) => lum(...a) - lum(...b)); const O = decodePNG(readFileSync(DIR + base + '.png'));
    for (const i of mask) { const k = Math.min(R.length - 1, Math.floor(rank(lum(B.data[i], B.data[i + 1], B.data[i + 2])) * R.length)); [O.data[i], O.data[i + 1], O.data[i + 2]] = R[k]; O.data[i + 3] = B.data[i + 3]; }
    mkdirSync(join('d7-hallfire', name), { recursive: true }); writeFileSync(join('d7-hallfire', name, base + '.png'), encodePNG(O));
  }
  console.log(base, B.width + 'x' + B.height, mask.length, 'flame px');
}
