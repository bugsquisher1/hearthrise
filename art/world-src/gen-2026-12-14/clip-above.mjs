// clip-above.mjs <clip dir> <out dir> [margin=2] (0 gens): clears every pixel above the still's top row minus a margin (frame 0 is
// the still), which removes the puffs and streaks the still route draws over a rider's head; then keeps the main shape.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { decodePNG, encodePNG, join } from './plx.mjs';
const [src, out, mg = 2] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const files = readdirSync(src).filter((f) => /^\d+\.png$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b));
const top = (im) => { for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3]) return y; return 0; };
const T = top(decodePNG(readFileSync(join(src, files[0])))) - +mg; let n = 0;
for (const f of files) { const im = decodePNG(readFileSync(join(src, f))); for (let y = 0; y < Math.max(0, T); y++) for (let x = 0; x < im.width; x++) { const p = (y * im.width + x) * 4; if (im.data[p + 3]) { im.data[p + 3] = 0; n++; } } writeFileSync(join(out, f), encodePNG(im)); }
console.log(out, 'cleared above row', T, n, 'px');
