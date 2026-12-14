// salt-dim.mjs <in dir> <out dir> (0 gens): dims a salt crust tileset so a body reads on it. Every low-saturation light pixel
// (luminance over 120) moves to the palette grey whose luminance is about 0.74 of its own, cool greys only; colour pixels (brine, mud) are kept.
import { readdirSync, readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs'; import { decodePNG, encodePNG, join } from './plx.mjs';
const GREYS = ['#3a4652', '#5c6c7a', '#8a9aa8', '#aaa49a', '#c4ccd2'].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
const lum = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const walk = (src, out) => { mkdirSync(out, { recursive: true }); for (const f of readdirSync(src)) { const p = join(src, f);
  if (statSync(p).isDirectory()) { walk(p, join(out, f)); continue; } if (!f.endsWith('.png')) { writeFileSync(join(out, f), readFileSync(p)); continue; }
  const im = decodePNG(readFileSync(p));
  for (let i = 0; i < im.data.length; i += 4) { const c = [im.data[i], im.data[i + 1], im.data[i + 2]]; const l = lum(c), sat = Math.max(...c) - Math.min(...c);
    if (im.data[i + 3] < 128 || l < 120 || sat > 40) continue; const t = l * 0.74; let best = GREYS[0], d = 1e9;
    for (const g of GREYS) { const e = Math.abs(lum(g) - t); if (e < d) { d = e; best = g; } } [im.data[i], im.data[i + 1], im.data[i + 2]] = best; }
  writeFileSync(join(out, f), encodePNG(im)); } };
const [src, out] = process.argv.slice(2); walk(src, out); console.log(out);
