// mount-trim-preview.mjs (0 gens): standing knight, the old shaggy rider and the trimmed rider on Havora grass, feet on one line;
// walk GIFs for east and south; the walk sheet of the final clips.
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { decodePNG, encodePNG, createImage, join } from './plx.mjs';
import { crop, blit } from '../../../tools/world-art/png.mjs';
import { encodeGIF } from './gif.mjs';
const OUT = '../../review/gen-2026-12-14/mount-trim/'; mkdirSync(OUT, { recursive: true });
const ground = crop(decodePNG(readFileSync('../../../art/world/havora-floor/havora_grass_rock.png')), 0, 0, 32, 32);
const knight = decodePNG(readFileSync('d5-sx/stills/outfit_knight/south.png'));
const low = (im) => { for (let y = im.height - 1; y >= 0; y--) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3]) return y; return im.height - 1; };
const frames = (dir) => readdirSync(dir).filter((f) => /^\d+\.png$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b)).map((f) => decodePNG(readFileSync(join(dir, f))));
function scene(items, W, k) {
  const H = 110, S = createImage(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = ((y % 32) * 32 + (x % 32)) * 4, d = (y * W + x) * 4; for (let c = 0; c < 4; c++) S.data[d + c] = ground.data[s + c]; }
  for (const [im, x, isKnight] of items) blit(S, im, 0, 0, im.width, im.height, x, 100 - (isKnight ? 58 : low(im)), true);
  if (k === 1) return S; const B = createImage(W * k, H * k); for (let y = 0; y < H * k; y++) for (let x = 0; x < W * k; x++) { const s = (((y / k) | 0) * W + ((x / k) | 0)) * 4, d = (y * W * k + x) * 4; for (let c = 0; c < 4; c++) B.data[d + c] = S.data[s + c]; } return B;
}
const oldR = decodePNG(readFileSync('mount/rider/south.png')), newR = decodePNG(readFileSync('mount-trim/rider/south.png'));
writeFileSync(OUT + 'preview-ground-x3.png', encodePNG(scene([[knight, 10, true], [oldR, 70], [newR, 160]], 270, 3)));
writeFileSync(OUT + 'preview-ground-x1.png', encodePNG(scene([[knight, 10, true], [oldR, 70], [newR, 160]], 270, 1)));
for (const [d, dir] of [['east', 'mount-trim/final/walk/east'], ['south', 'mount-trim/final/walk/south']]) writeFileSync(OUT + `walk-${d}-x3.gif`, encodeGIF(frames(dir).map((f) => scene([[knight, 10, true], [f, 90]], 200, 1)), 10, 3));
console.log('ok');
const oldE = decodePNG(readFileSync('mount/rider/east.png')), newE = decodePNG(readFileSync('mount-trim/rider/east.png')), kE = decodePNG(readFileSync('d5-sx/stills/outfit_knight/east.png'));
writeFileSync(OUT + 'preview-ground-east-x3.png', encodePNG(scene([[kE, 10, true], [oldE, 70], [newE, 160]], 270, 3)));
