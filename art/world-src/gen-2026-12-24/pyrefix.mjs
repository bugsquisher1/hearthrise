import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG } from '../../../tools/world-art/png.mjs';
const p = 'pyre_sworn/rot/final/south-east.png', im = decodePNG(readFileSync(p)); // the old axe's pole end at the hand
for (let y = 36; y <= 39; y++) for (let x = 14; x <= 21; x++) im.data.set(x === 21 && y > 36 ? [11, 10, 12, 255] : [0, 0, 0, 0], (y * 64 + x) * 4);
writeFileSync(p, encodePNG(im));
