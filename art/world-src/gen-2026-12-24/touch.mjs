// Hand finish of the reaper's south still (no generation): a square-on skull with two hollow eyes, clean steel, no stray light on the hem.
import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG } from '../../../tools/world-art/png.mjs';
const K = { K: '0b0a0c', k: '17141a', i: '2c2e33', g: '3a3a3e', I: '4a4d54', S: '6e727a', s: '969aa1', W: 'c4ccd2', b: 'c9bfa0', B: 'e6dcbc', d: '8a867d' };
const f = 'reaper/south.png', im = decodePNG(readFileSync(f)), X = 11;
for (const [y, x, t] of [[21, 14, 'KkdBBBdK'], [22, 14, 'KdBBBBBdK'], [23, 13, 'KidKKBKKdik'], [24, 13, 'KidKKBKKdK'], [25, 15, 'KbBKBbK'], [26, 15, 'KKbKbKK'], [13, 19, 'W'], [19, 36, 'W'], [47, 33, 'I'], [48, 32, 'Ik'], [52, 13, 'K'], [55, 14, 's']])
  [...t].forEach((c, i) => { const h = K[c]; im.data.set([0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16)).concat(255), (y * 64 + X + x + i) * 4); });
writeFileSync(f, encodePNG(im));
