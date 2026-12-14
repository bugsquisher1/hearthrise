// script-clip.mjs flinch <still.png> <facing> <outdir> (0 gens): 6 frames, the still moved 1 px away from the facing on frames 1-2
// (straight north or south: dropped 1 px, a crouch), then held.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { decodePNG, encodePNG, createImage, join } from './plx.mjs';
const [mode, st, f, out] = process.argv.slice(2);
const V = { south: 0, north: 0, east: 1, west: -1, 'south-east': 1, 'south-west': -1, 'north-east': 1, 'north-west': -1 };
const move = (im, dx, dy) => { const o = createImage(im.width, im.height); for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) { const X = x - dx, Y = y - dy; if (X < 0 || Y < 0 || X >= im.width || Y >= im.height) continue; const s = (Y * im.width + X) * 4, d = (y * im.width + x) * 4; for (let c = 0; c < 4; c++) o.data[d + c] = im.data[s + c]; } return o; };
if (mode === 'flinch') { mkdirSync(out, { recursive: true }); const im = decodePNG(readFileSync(st)); const vx = V[f]; const back = vx ? move(im, -vx, 0) : move(im, 0, 1);
  [im, back, back, im, im, im].forEach((fr, i) => writeFileSync(join(out, i + '.png'), encodePNG(fr))); console.log(out); }
