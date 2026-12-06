// d4-script-attacks.mjs (0 generations): the five attack facings PixelLab would not draw clean (a burst over the head on every roll),
// laid by script from two clean frames: the shipped still and an edited strike pose (edit-image-pro-flash, made in d3/d4).
// The pose is registered on the still by the feet (the lowest opaque row and the middle of the bottom 4 rows), then laid as
// 9 frames like a v3 clip: still, still, pose x4, still x3 (the blow on frame 3, clip-hook.js hitFrame). Out: d4-attacks/<o>/<f>/script/
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { decodePNG, encodePNG, createImage, join } from './plx.mjs';
const S = '../';
const STILL = { sweeps_coat: S + 'gen-2026-11-16/05-keykeeper/r5-2abf0617/', flamebearer: S + 'gen-2026-11-18/faction-outfits/flamebearer-b79926f4/', emberkeeper: S + 'gen-2026-11-18/faction-outfits/emberkeeper-3c9e676d/' };
const POSE = { 'sweeps_coat/north': 'd3-attacks/poses/sweeps_coat-north/0.png', 'flamebearer/north': 'd3-attacks/poses/flamebearer-north/0.png', 'emberkeeper/north': 'd3-attacks/poses/emberkeeper-north/0.png',
  'flamebearer/south': 'd4-attacks/poses/flamebearer-south-r2/0.png', 'emberkeeper/south': 'd4-attacks/poses/emberkeeper-south-r2/0.png' };
function feet(im) { let by = -1; for (let y = im.height - 1; y >= 0 && by < 0; y--) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] > 0) { by = y; break; }
  let sx = 0, n = 0; for (let y = by - 3; y <= by; y++) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] > 0) { sx += x; n++; } return [Math.round(sx / n), by]; }
function shift(im, dx, dy) { const o = createImage(im.width, im.height); for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) { const X = x - dx, Y = y - dy; if (X < 0 || Y < 0 || X >= im.width || Y >= im.height) continue; const s = (Y * im.width + X) * 4, d = (y * im.width + x) * 4; for (let c = 0; c < 4; c++) o.data[d + c] = im.data[s + c]; } return o; }
const note = { lane: 'batch 4 A (0 gens): the five owed attack facings laid by script from the still and a clean strike pose', layout: 'frames 0-1 still, 2-5 pose, 6-8 still (9 frames, the v3 clip shape; blow on frame 3)', facings: {} };
for (const [k, pf] of Object.entries(POSE)) {
  const [o, f] = k.split('/'); const still = decodePNG(readFileSync(STILL[o] + f + '.png')); let pose = decodePNG(readFileSync(pf));
  const [sx, sy] = feet(still), [px, py] = feet(pose); pose = shift(pose, sx - px, sy - py);
  const out = join('d4-attacks', o, f, 'script'); mkdirSync(out, { recursive: true });
  [still, still, pose, pose, pose, pose, still, still, still].forEach((im, i) => writeFileSync(join(out, `${i}.png`), encodePNG(im)));
  note.facings[k] = { still: STILL[o] + f + '.png', pose: pf, pose_shift: [sx - px, sy - py] };
}
writeFileSync('d4-attacks/script-note.json', JSON.stringify(note, null, 1)); console.log(JSON.stringify(note.facings));
