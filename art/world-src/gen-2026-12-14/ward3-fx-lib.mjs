// ward3-fx-lib.mjs (0 gens): shared helpers for the prestige effect overlays: clip loading from import-list.json rows, the 48->64
// frame lift (the bodies were drawn on a 48 canvas and sit in the shipped 64 px frame at +8,+16, feet on y 57), pixel tests, blits.
import { readFileSync, readdirSync } from 'node:fs'; import { decodePNG } from './plx.mjs';
export const L = JSON.parse(readFileSync(new URL('./import-list.json', import.meta.url), 'utf8')); const ROOT = new URL('../../../', import.meta.url);
export const FAC = { s: 'south', e: 'east', n: 'north', w: 'west', se: 'south-east', sw: 'south-west', ne: 'north-east', nw: 'north-west' };
export const LIFT = [8, 16];
export function frames(dir) { return readdirSync(dir).filter((n) => /^\d+\.png$/.test(n)).sort((a, b) => parseInt(a) - parseInt(b)).map((n) => decodePNG(readFileSync(dir + '/' + n))); }
export function clip(key, c, f) { const r = L.rows.find((r) => r.id === 'outfit_' + key && r.clip === c && r.facing === f); if (!r) return null; return frames(decodeURIComponent(new URL(r.source, ROOT).pathname).replace(/^\/([A-Z]:)/, '$1')); }
export function lift(im) { const o = { width: 64, height: 64, data: new Uint8Array(64 * 64 * 4) }; for (let y = 0; y < im.height; y++) { const Y = y + LIFT[1]; if (Y >= 64) break; o.data.set(im.data.subarray(y * im.width * 4, (y + 1) * im.width * 4), (Y * 64 + LIFT[0]) * 4); } return o; }
export const px = (im, x, y) => (x < 0 || y < 0 || x >= im.width || y >= im.height) ? null : im.data.subarray((y * im.width + x) * 4, (y * im.width + x) * 4 + 4);
export const op = (p) => p && p[3] > 127;
export function blit(dst, src, ox, oy) { for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) { const s = (y * src.width + x) * 4; if (src.data[s + 3] < 128) continue; const X = x + ox, Y = y + oy; if (X < 0 || Y < 0 || X >= dst.width || Y >= dst.height) continue; dst.data.set(src.data.subarray(s, s + 3), (Y * dst.width + X) * 4); dst.data[(Y * dst.width + X) * 4 + 3] = 255; } }
export function blank(w, h) { return { width: w, height: h, data: new Uint8Array(w * h * 4) }; }
export function ground(w, h, kind) { const c = blank(w, h); if (kind === 'dark') { for (let i = 0; i < c.data.length; i += 4) c.data.set([28, 26, 32, 255], i); return c; }
  const G = decodePNG(readFileSync(new URL('../../world/forest-floor/meadowbrook_ground.png', import.meta.url))); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((y % 32) * G.width + (x % 32)) * 4; c.data.set(G.data.subarray(i, i + 3), (y * w + x) * 4); c.data[(y * w + x) * 4 + 3] = 255; } return c; }
export function bbox(im) { let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] > 127) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return { x0, x1, y0, y1 }; }
