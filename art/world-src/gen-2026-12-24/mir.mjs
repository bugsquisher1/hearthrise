import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG, createImage } from '../../../tools/world-art/png.mjs';
const [i, o] = process.argv.slice(2), a = decodePNG(readFileSync(i)), b = createImage(a.width, a.height);
for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) b.data.set(a.data.subarray((y * a.width + x) * 4, (y * a.width + x) * 4 + 4), (y * a.width + a.width - 1 - x) * 4);
writeFileSync(o, encodePNG(b));
