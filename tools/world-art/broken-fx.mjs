#!/usr/bin/env node
// tools/world-art/broken-fx.mjs — A WIND-UP BROKEN BY A HERO, DRAWN BY RULE (2026-12-25, no generation).
//
// The Gnawler teaches the interrupt, so stopping an attack needs a picture of its own, not only the word over the monster: a jagged gold burst where the
// blow stopped him, cracking into eleven splinters of uneven size that tumble out and fall. fx_wind_broken, seven frames at 14 fps (half a second). Hard
// pixels and palette colours only, each splinter with the dark outline every sprite of the world has, so it reads on a dark cellar floor and a pale one.
// (The first try, an even ring in eight pieces, read as a gun sight.)
//
//   node tools/world-art/broken-fx.mjs [--check]     then: node tools/world-art/build.mjs --set vfx
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createImage, decodePNG, encodePNG, pixelHash } from './png.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'art', 'world', 'vfx');
const ID = 'fx_wind_broken', N = 65, C = 32, FPS = 14, LAST = 6;
const INK = Object.freeze({ line: '#231d1f', hot: '#e6dcbc', lit: '#ffd36a', gold: '#e8c547', deep: '#a8743a', dim: '#7a4f26' });
/* the burst: how far each of its points reaches, round from the right */
const POINTS = Object.freeze([1, 0.72, 0.9, 0.6, 1, 0.66, 0.84, 0.74, 0.96, 0.62, 0.86]);
/* a splinter: [the way it flies (degrees), how fast (px a frame), its length, its width, its turn a frame (degrees)] */
const SPLINTERS = Object.freeze([[8, 5.2, 9, 5, 40], [38, 4.1, 6, 4, -55], [74, 4.6, 8, 4, 30], [112, 3.6, 5, 4, 70], [146, 5, 9, 5, -35], [179, 4.3, 6, 4, 50],
  [207, 5.4, 8, 5, -60], [243, 4.2, 7, 4, 45], [272, 5.6, 10, 5, 25], [305, 4.4, 6, 4, -50], [334, 5.1, 8, 4, 60]]);
const LIGHT = Object.freeze([null, null, ['hot', 'lit'], ['lit', 'gold'], ['gold', 'deep'], ['deep', 'dim'], ['dim', 'dim']]);

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), rad = (d) => (d * Math.PI) / 180;
const side = (p, a, b) => (p[0] - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (p[1] - b[1]);
const inside = (p, [a, b, c]) => { const k = [side(p, a, b), side(p, b, c), side(p, c, a)]; return !(k.some((v) => v < 0) && k.some((v) => v > 0)); };

/** The burst's reach at angle `t`: straight edges between its points and the notches between them. */
function reach(t, r) {
  const n = POINTS.length, u = ((t / (2 * Math.PI)) * n + n) % n, i = Math.floor(u), f = u - i, k = Math.abs(f - 0.5) * 2;
  return r * (0.42 + (POINTS[f < 0.5 ? i : (i + 1) % n] - 0.42) * k * k);
}

/** The sheet: one row of frames. */
export function sheet() {
  const img = createImage(N * (LAST + 1), N);
  for (let n = 0; n <= LAST; n++) {
    const cell = new Map();   // 'x,y' -> ink
    const each = (f) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) f(x, y); };
    if (n < 2) each((x, y) => { const d = Math.hypot(x - C, y - C), out = reach(Math.atan2(y - C, x - C), n ? 21 : 13); if (d <= out) cell.set(x + ',' + y, d < out * (n ? 0.35 : 0.7) ? 'hot' : d < out * 0.8 ? 'lit' : 'gold'); });
    else for (const [way, speed, long, wide, turn] of SPLINTERS) {
      const age = n - 1, far = 8 + speed * age * (1 - 0.06 * age), k = 1 - 0.13 * (age - 1), at = [C + Math.cos(rad(way)) * far, C + Math.sin(rad(way)) * far + 0.45 * age * age], a = rad(way + turn * age);
      const L = [Math.cos(a), Math.sin(a)], S = [-L[1], L[0]];
      const p = (u, v) => [at[0] + L[0] * long * u * k + S[0] * wide * v * k, at[1] + L[1] * long * u * k + S[1] * wide * v * k];
      const tri = [p(0.55, 0), p(-0.45, 0.5), p(-0.3, -0.5)];
      each((x, y) => { if (inside([x, y], tri)) cell.set(x + ',' + y, LIGHT[n][(x - at[0]) + (y - at[1]) * 1.5 < 0 ? 0 : 1]); });
    }
    const put = (x, y, ink) => { if (x < 0 || y < 0 || x >= N || y >= N) return; img.data.set([...rgb(INK[ink]), 255], (y * img.width + n * N + x) * 4); };
    if (n < LAST) for (const k of cell.keys()) { const [x, y] = k.split(',').map(Number); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!cell.has((x + a) + ',' + (y + b))) put(x + a, y + b, 'line'); }
    for (const [k, ink] of cell) { const [x, y] = k.split(',').map(Number); put(x, y, ink); }
  }
  return img;
}

if (isMain(import.meta.url)) {
  const img = sheet();
  if (process.argv.includes('--check')) {
    const same = pixelHash(decodePNG(readFileSync(join(DIR, ID + '.png')))) === pixelHash(img);
    console.log(same ? 'broken-fx --check: the source matches this script' : 'stale: ' + ID);
    process.exit(same ? 0 : 1);
  }
  writeFileSync(join(DIR, ID + '.png'), encodePNG(img));
  writeFileSync(join(DIR, ID + '.json'), JSON.stringify({ id: ID, class: 'vfx', style: 's1', drawn: 'tools/world-art/broken-fx.mjs', material: 'light', source: ID + '.png', frame: [N, N], anchor_px: [C, C], footprint: [1, 1],
    anims: [{ name: 'play', fps: FPS, loop: false, dirs: { s: LAST + 1 } }], notes: 'A wind-up a hero ended. Drawn by tools/world-art/broken-fx.mjs: hard pixels, palette colours, no generation.' }, null, 2) + '\n');
  console.log('wrote ' + ID);
}
