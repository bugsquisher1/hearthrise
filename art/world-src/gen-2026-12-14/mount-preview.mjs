// mount-preview.mjs (0 gens): the rider on a real ground beside the standing knight at x1 and x3, and walk GIFs per facing.
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { decodePNG, encodePNG, createImage, join } from './plx.mjs';
import { crop, blit } from '../../../tools/world-art/png.mjs';
import { encodeGIF } from './gif.mjs';
const OUT = '../../review/gen-2026-12-14/mount/'; mkdirSync(OUT, { recursive: true });
const ground = crop(decodePNG(readFileSync('../../../art/world/havora-floor/havora_grass_rock.png')), 0, 0, 32, 32);
const knight = decodePNG(readFileSync('d5-sx/stills/outfit_knight/south.png'));
const frames = (dir) => readdirSync(dir).filter((f) => /^\d+\.png$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b)).map((f) => decodePNG(readFileSync(join(dir, f))));
function scene(rider, k) {
  const W = 200, H = 110, S = createImage(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = ((y % ground.height) * ground.width + (x % ground.width)) * 4, d = (y * W + x) * 4; for (let c = 0; c < 4; c++) S.data[d + c] = ground.data[s + c]; }
  // feet on one ground line: the knight's anchor row 58 and the rider's lowest opaque row both on y = 100
  const low = (im) => { for (let y = im.height - 1; y >= 0; y--) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3]) return y; return im.height - 1; };
  blit(S, knight, 0, 0, knight.width, knight.height, 30, 100 - 58, true);
  blit(S, rider, 0, 0, rider.width, rider.height, 90, 100 - low(rider), true);
  if (k === 1) return S; const B = createImage(W * k, H * k); for (let y = 0; y < H * k; y++) for (let x = 0; x < W * k; x++) { const s = (((y / k) | 0) * W + ((x / k) | 0)) * 4, d = (y * W * k + x) * 4; for (let c = 0; c < 4; c++) B.data[d + c] = S.data[s + c]; } return B;
}
const still = decodePNG(readFileSync('mount/rider/south.png'));
writeFileSync(OUT + 'preview-ground-x1.png', encodePNG(scene(still, 1)));
writeFileSync(OUT + 'preview-ground-x3.png', encodePNG(scene(still, 3)));
const WALK = { south: 'mount/clean/walk/south', east: 'mount/clean2/walk/east/r1', west: 'mount/clean/walk/west', 'south-west': 'mount/clean/walk/south-west', 'north-east': 'mount/clean/walk/north-east', 'south-east': 'mount/clean/walk/south-east', 'north-west': 'mount/clean/walk/north-west', north: 'mount/clean2/walk/north/r1' };
for (const [d, dir] of Object.entries(WALK)) { const fr = frames(dir).map((f) => scene(f, 1)); writeFileSync(OUT + `walk-${d}-x3.gif`, encodeGIF(fr, 10, 3)); }
console.log('previews written');
