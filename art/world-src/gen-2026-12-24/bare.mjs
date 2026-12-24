// The eight stills with the blade off the pole (the Reap's haul: the game draws the flying blade), cut by hand-measured limits. No generation.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'; import { decodePNG, encodePNG } from '../../../tools/world-art/png.mjs';
const T = { // row 0..14 always goes; then (x,y) => true is blade
  south: (x, y) => (y === 15 ? x >= 32 : y <= 23 && x >= 36), 'south-east': (x, y) => y <= 23 && x >= (y === 15 ? 34 : 37), east: (x, y) => y <= 15 ? x > 32 || x < 28 : y <= 20 && x >= 37,
  'north-east': (x, y) => y <= 23 && x <= 23, north: (x, y) => y <= 22 && x <= (y === 15 ? 27 : 24), 'north-west': (x, y) => y <= 28 && x <= 8 + Math.max(8, 18 - (y - 15)), 'south-west': (x, y) => y <= 24 ? x >= 37 : y <= 28 && x >= 45 };
const L = process.argv[2] || 'reaper';
mkdirSync(L + '/rot/bare', { recursive: true });
for (const [d, t] of Object.entries(T)) { const im = decodePNG(readFileSync(`${L}/rot/final/${d}.png`)); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (y <= (d === 'east' ? 11 : 14) || t(x, y)) im.data.fill(0, (y * 64 + x) * 4, (y * 64 + x) * 4 + 4); writeFileSync(`${L}/rot/bare/${d}.png`, encodePNG(im)); }
