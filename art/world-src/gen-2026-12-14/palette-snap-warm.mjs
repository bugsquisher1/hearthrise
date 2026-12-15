// palette-snap-warm.mjs <png>... (0 gens): re-snaps each opaque pixel that has a blue cast (hue 150-260, saturation > 0.08) or is off the
// locked palette onto the nearest palette colour WITHOUT a blue cast (CIE Lab, lightness weighted 1.3, as tools/world-art/lock.mjs).
// For heads, icons and frames recolored by script. Reports px off palette and px blue after. Also exports snapWarm(im) for scripts.
import { readFileSync, writeFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url'; import { decodePNG, encodePNG } from './plx.mjs'; import { hsv } from './friend-valkyrie-wings.mjs';
import { inPalette } from '../../../tools/world-art/lock.mjs'; import { PALETTE } from '../../../tools/world-art/palette.mjs';
const rgbOf = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16)), isBlue = (r, g, b) => { const [h, s] = hsv(r, g, b); return h > 150 && h < 260 && s > 0.08; };
const LIN = (i) => { const u = i / 255; return u > 0.04045 ? Math.pow((u + 0.055) / 1.055, 2.4) : u / 12.92; }, f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
const lab = (r, g, b) => { const R = LIN(r), G = LIN(g), B = LIN(b), x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.9505, y = R * 0.2126 + G * 0.7152 + B * 0.0722, z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.089; return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))]; };
const WARM = PALETTE.map(rgbOf).filter((c) => !isBlue(...c)).map((c) => [c, lab(...c)]), memo = new Map();
export function snapWarm(im) { let moved = 0, off = 0, blue = 0;
  for (let i = 0; i < im.data.length; i += 4) { if (im.data[i + 3] < 128) { im.data[i + 3] = 0; continue; } im.data[i + 3] = 255; const p = [im.data[i], im.data[i + 1], im.data[i + 2]];
    if (isBlue(...p) || !inPalette(...p)) { const k = p.join(); let best = memo.get(k); if (!best) { const [L, A, B] = lab(...p); let bd = Infinity; for (const [c, q] of WARM) { const d = (L - q[0]) ** 2 * 1.3 + (A - q[1]) ** 2 + (B - q[2]) ** 2; if (d < bd) { bd = d; best = c; } } memo.set(k, best); } im.data.set(best, i); moved++; }
    if (!inPalette(im.data[i], im.data[i + 1], im.data[i + 2])) off++; if (isBlue(im.data[i], im.data[i + 1], im.data[i + 2])) blue++; }
  return { im, moved, off, blue }; }
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) for (const file of process.argv.slice(2)) { const r = snapWarm(decodePNG(readFileSync(file))); writeFileSync(file, encodePNG(r.im)); console.log(file.split('/').pop(), 'moved', r.moved, 'off', r.off, 'blue', r.blue); }
// cyanToGreen(im): snaps ice-cyan/blue pixels (hue 175-260, saturation > 0.08) and any off-palette pixel onto the nearest palette colour
// outside that band. The palette's cold mint white (#c8e6e0, hue 168) stays allowed, so a marsh light keeps its cold green-white glow.
// For the Moss's marsh lights and wisps, which PixelLab draws ice-cyan where the brief asks green-white.
const isIce = (r, g, b) => { const [h, s] = hsv(r, g, b); return h >= 175 && h < 260 && s > 0.08; };
const COLD = PALETTE.map(rgbOf).filter((c) => !isIce(...c)).map((c) => [c, lab(...c)]), memo2 = new Map();
export function cyanToGreen(im) { let moved = 0, off = 0, blue = 0;
  for (let i = 0; i < im.data.length; i += 4) { if (im.data[i + 3] < 128) { im.data[i + 3] = 0; continue; } im.data[i + 3] = 255; const p = [im.data[i], im.data[i + 1], im.data[i + 2]];
    if (isIce(...p) || !inPalette(...p)) { const k = p.join(); let best = memo2.get(k); if (!best) { const [L, A, B] = lab(...p); let bd = Infinity; for (const [c, q] of COLD) { const d = (L - q[0]) ** 2 * 1.3 + (A - q[1]) ** 2 + (B - q[2]) ** 2; if (d < bd) { bd = d; best = c; } } memo2.set(k, best); } im.data.set(best, i); moved++; }
    if (!inPalette(im.data[i], im.data[i + 1], im.data[i + 2])) off++; if (isIce(im.data[i], im.data[i + 1], im.data[i + 2])) blue++; }
  return { im, moved, off, blue }; }
