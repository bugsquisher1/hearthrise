// contrast.mjs (0 gens): every Ash Gardens body's south-east still at 1x and 3x on each floor material (gravel walk, ash bed, growth, wall footing),
// and |mean body luminance - mean floor luminance| per pair (linear sRGB weights, as value-fx.mjs lum) -> ash_gardens-contrast-x1-x3.png.
import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG } from '../plx.mjs'; import { lum } from '../value-fx.mjs';
const n = JSON.parse(readFileSync('ash_gardens/note.json', 'utf8')).calls, T = (k) => `ash_gardens/tiles/${n['tiles-' + k].tileset}`;
const FN = ['gravel', 'ash', 'growth', 'wall'], FL = [`${T('a')}/wang_0000.png`, `${T('a')}/wang_1111.png`, `${T('growth-gravel')}/wang_0000.png`, `${T('wall-gravel')}/wang_0000.png`].map((f) => decodePNG(readFileSync(f))), FLL = FL.map(lum);
const B = ['ash_briar', 'seed_spitter', 'ash_sower', 'ash_carrier', 'sister_marl'], C = 64, rows = B.map((b) => decodePNG(readFileSync(`ash_gardens-final/${b}/rot/south-east.png`)));
console.log('floors', FN.map((f, i) => `${f} ${FLL[i].toFixed(4)}`).join(', ')); let min = 1;
B.forEach((b, r) => { const L = lum(decodePNG(readFileSync(`ash_gardens-final/${b}/rot/south.png`))), c = FLL.map((f) => Math.abs(L - f)); min = Math.min(min, ...c); console.log(b, 'body', L.toFixed(4), '|', FN.map((f, i) => `${f} ${c[i].toFixed(4)}`).join(', ')); });
const W = 4 * (C + 4) + 4 * (C * 3 + 4), H = rows.length * (C * 3 + 4), o = { width: W, height: H, data: new Uint8Array(W * H * 4) }; for (let i = 3; i < o.data.length; i += 4) o.data[i] = 255;
const cell = (im, fl, s, ox, oy) => { for (let y = 0; y < C * s; y++) for (let x = 0; x < C * s; x++) { const sx = (x / s) | 0, sy = (y / s) | 0, fi = ((sy % 32) * 32 + (sx % 32)) * 4, bi = (sy * im.width + sx) * 4, d = ((oy + y) * W + ox + x) * 4; o.data.set(sy < im.height && sx < im.width && im.data[bi + 3] >= 128 ? im.data.subarray(bi, bi + 3) : fl.data.subarray(fi, fi + 3), d); } };
rows.forEach((im, r) => { const oy = r * (C * 3 + 4); FL.forEach((fl, i) => cell(im, fl, 1, i * (C + 4), oy + C * 2)); FL.forEach((fl, i) => cell(im, fl, 3, 4 * (C + 4) + i * (C * 3 + 4), oy)); });
writeFileSync('../../review/gen-2026-12-14/ash_gardens-contrast-x1-x3.png', encodePNG(o)); console.log('min contrast', min.toFixed(4));
