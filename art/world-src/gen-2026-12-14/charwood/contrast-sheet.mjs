// contrast-sheet.mjs (0 gens): the Charwood bodies before/after the value fix, each on char earth, the ash path and clamp turf, at 1x and
// 3x -> ../../review/gen-2026-12-14/charwood-contrast-x1-x3.png. Rows: per body, before then after; columns: three floors at 1x, then 3x.
import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG } from '../plx.mjs';
const n = JSON.parse(readFileSync('charwood/note.json', 'utf8')).calls, T = (k) => `charwood/tiles/${n['tiles-' + k].tileset}`;
const FL = [`${T('a')}/wang_0000.png`, `${T('a')}/wang_1111.png`, `${T('turf-char')}/wang_0000.png`].map((f) => decodePNG(readFileSync(f)));
const B = ['soot_devil', 'reek', 'smolder', 'char_oak'], C = 64, rows = []; for (const b of B) for (const src of [`_t/cw-before/${b}`, `charwood-final/${b}`]) rows.push(decodePNG(readFileSync(`${src}/rot/south-east.png`)));
const W = 3 * C + 3 * C * 3 + 6 * 4, H = rows.length * (C * 3 + 4), o = { width: W, height: H, data: new Uint8Array(W * H * 4) }; for (let i = 3; i < o.data.length; i += 4) o.data[i] = 255;
const cell = (im, fl, s, ox, oy) => { for (let y = 0; y < C * s; y++) for (let x = 0; x < C * s; x++) { const sx = (x / s) | 0, sy = (y / s) | 0, fi = ((sy % 32) * 32 + (sx % 32)) * 4, bi = (sy * im.width + sx) * 4, d = ((oy + y) * W + ox + x) * 4; o.data.set(sy < im.height && sx < im.width && im.data[bi + 3] >= 128 ? im.data.subarray(bi, bi + 3) : fl.data.subarray(fi, fi + 3), d); } };
rows.forEach((im, r) => { const oy = r * (C * 3 + 4); FL.forEach((fl, i) => cell(im, fl, 1, i * (C + 4), oy + C * 2)); FL.forEach((fl, i) => cell(im, fl, 3, 3 * (C + 4) + i * (C * 3 + 4), oy)); });
writeFileSync('../../review/gen-2026-12-14/charwood-contrast-x1-x3.png', encodePNG(o)); console.log('contrast sheet', rows.length, 'rows');
