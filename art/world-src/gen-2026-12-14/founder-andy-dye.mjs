// founder-andy-dye.mjs (0 gens): founder-andy-dye-x3.png. Row 3: armour recolours (skin-masks classify). Row 1: the cape (pale low-sat pixels) in six dyes; row 2: the glow family
// (saturated orange: hammer head, seams, crest) swapped to six colours. Both weapon versions, facing south. Prints region pixel counts.
import { readFileSync, writeFileSync } from 'node:fs'; import { blit, ground } from './ward3-fx-lib.mjs'; import { encodePNG, decodePNG } from './plx.mjs'; import { classify } from './skin-masks.mjs';
const hsv = (r, g, b) => { r /= 255; g /= 255; b /= 255; const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; let h = 0; if (d) h = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, M ? d / M : 0, M]; };
const rgb = (h, s, v) => { const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c; const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]; return [r + m, g + m, b + m].map((u) => Math.round(u * 255)); };
const cape = (p) => { const [h, s, v] = hsv(p[0], p[1], p[2]); return p[3] && s < 0.2 && v > 0.6 && (h > 120 && h < 220 || s < 0.06); };
const glow = (p) => { const [h, s, v] = hsv(p[0], p[1], p[2]); return p[3] && h > 8 && h < 40 && s > 0.6 && v > 0.75; };
// cape dye: [hue, sat, value scale]; glow: [hue, sat]
const CAPE = [null, [355, 0.7, 0.8], [222, 0.7, 0.75], [130, 0.6, 0.6], [0, 0, 0.28], [280, 0.55, 0.7]];
const GLOW = [null, [46, 0.85], [195, 0.7], [110, 0.75], [275, 0.6], [0, 0]];
function sw(im, test, f) { const o = { width: im.width, height: im.height, data: new Uint8Array(im.data) }; if (!f) return o; for (let i = 0; i < im.data.length; i += 4) { const p = im.data.subarray(i, i + 4); if (!test(p)) continue; o.data.set(f(hsv(p[0], p[1], p[2])), i); } return o; }
const V = ['sword', 'twohand'].map((v) => decodePNG(readFileSync(`founder-club/andy/full/${v}/rot/c03.png`))), cv = ground(6 * 100, 3 * 50, 'grass');
CAPE.forEach((c, i) => V.forEach((im, j) => blit(cv, sw(im, cape, c && (([, , v]) => rgb(c[0], c[1], Math.min(1, v * c[2])))), i * 100 + j * 46, 0)));
GLOW.forEach((g, i) => V.forEach((im, j) => blit(cv, sw(im, glow, g && (([, , v]) => rgb(g[0], g[1], v))), i * 100 + j * 46, 50)));
// row 3: ARMOR (gold plate, weapon split off by position) recoloured by hue and tone, shading kept: gold, silver steel, black iron, bronze, white enamel, deep red
const ARM = [null, (h, s, v) => [h, 0.06, Math.min(1, v * 1.05)], (h, s, v) => [h, 0.12, v * 0.42], (h, s, v) => [24, 0.62, v * 0.82], (h, s, v) => [h, 0.04, Math.min(1, v * 1.25)], (h, s, v) => [356, 0.72, v * 0.78]];
ARM.forEach((f, i) => V.forEach((im, j) => { const o = { width: im.width, height: im.height, data: new Uint8Array(im.data) }; if (f) { const { cls } = classify('andy_paladin', im); cls.forEach((c, k) => { if (c !== 'body') return; const p = im.data.subarray(k * 4, k * 4 + 4); o.data.set(rgb(...f(...hsv(p[0], p[1], p[2]))), k * 4); }); } blit(cv, o, i * 100 + j * 46, 100); }));
V.forEach((im, j) => { let a = 0, b = 0; for (let i = 0; i < im.data.length; i += 4) { const p = im.data.subarray(i, i + 4); if (cape(p)) a++; if (glow(p)) b++; } console.log(['sword', 'twohand'][j], 'cape px', a, 'glow px', b); });
const s = 3, o = { width: cv.width * s, height: cv.height * s, data: new Uint8Array(cv.width * s * cv.height * s * 4) }; for (let y = 0; y < o.height; y++) for (let x = 0; x < o.width; x++) { const i = (((y / s) | 0) * cv.width + ((x / s) | 0)) * 4; o.data.set(cv.data.subarray(i, i + 4), (y * o.width + x) * 4); } writeFileSync('../../review/gen-2026-12-14/founder-andy-dye-x3.png', encodePNG(o));
