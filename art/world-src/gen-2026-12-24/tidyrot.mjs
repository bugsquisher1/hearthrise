import { readFileSync, writeFileSync, readdirSync } from 'node:fs'; import { decodePNG, encodePNG } from '../../../tools/world-art/png.mjs'; import { tidy } from './tidy.mjs';
const [look, dir, rust] = process.argv.slice(2);
for (const f of readdirSync(dir)) if (f.endsWith('.png')) writeFileSync(dir + '/' + f, encodePNG(tidy(decodePNG(readFileSync(dir + '/' + f)), look, { rust: +rust || 0, rustTo: 14 })));
