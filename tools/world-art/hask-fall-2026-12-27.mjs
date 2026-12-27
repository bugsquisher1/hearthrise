#!/usr/bin/env node
// tools/world-art/hask-fall-2026-12-27.mjs — CAPTAIN HASK'S OWN FALL (Tyler 2026-12-27: "have him fall to his knees, drop his weapon and
// disintegrate into spectral particles. Let the moment breathe for a second").
//
//   node tools/world-art/hask-fall-2026-12-27.mjs    lays the `kneel` row under his sheet; then build.mjs --set muster
//
// Cut from the south fall he already has, whose fourth frame is him down on his knees with the blade still in his hand: his own pixels, moved.
// Nothing is generated and nothing is scaled. Seven frames, south only (he turns to face the player as he goes down):
//   0-1 the knees give · 2 down on both · 3 the hand opens, the blade tips · 4 it strikes the floor · 5 it lies, the cape settles, the head sinks
//   6 the head hangs. He is held there, then broken up by src/world/render/boss-look.js.
// How long each shows is src/data/boss-look.js BOSS_FALL. Running it twice changes nothing: the row is laid again in its own place.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePNG, encodePNG, createImage } from './png.mjs';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'art/world/muster');
const W = 128, H = 120, FLOOR = 116, CLIP = 'kneel', FRAMES = 7;
const side = JSON.parse(readFileSync(join(DIR, 'captain_hask.json'), 'utf8')), sheet = decodePNG(readFileSync(join(DIR, 'captain_hask.png')));
const rowOf = (name) => { let r = 0; for (const a of side.anims) { if (a.name === name) return r; r += Object.keys(a.dirs).length; } return r; };

/* a frame is a Map "x,y" -> [r, g, b, a], so a part is taken and put down whole */
const at = (x, y) => y * W + x;
function frameOf(row, i) {
  const f = new Map();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const j = ((row * H + y) * sheet.width + i * W + x) * 4;
    if (sheet.data[j + 3] > 127) f.set(at(x, y), [...sheet.data.subarray(j, j + 4)]);
  }
  return f;
}
const cut = (f, inside) => { const part = []; for (const [k, c] of f) { const x = k % W, y = (k - x) / W; if (inside(x, y, c)) { part.push([x, y, c]); f.delete(k); } } return part; };
const put = (f, part, move) => { for (const [x, y, c] of part) { const [u, v] = move(x, y); if (u >= 0 && u < W && v >= 0 && v <= FLOOR) f.set(at(u, v), c); } };

/* THE BLADE, off his hand: its own steel and gilt, drawn once level, 38 px from tip to pommel */
const INK = [11, 10, 12, 255], [EDGE, BONE, GREY, GILT, BRASS, GRIP] = (() => {
  const of = (x, y) => frameOf(rowOf('death'), 3).get(at(x, y)) || INK;
  return [of(20, 114), of(20, 115), of(24, 112), of(43, 107), of(81, 95), of(76, 104)];
})();
const BLADE = (() => {
  const px = [], dot = (x, y, c) => px.push([x, y, c]);
  for (let x = 0; x <= 25; x++) { const lift = x < 7 ? Math.round(((7 - x) * (7 - x)) / 14) : 0; dot(x, -lift, x % 9 === 4 ? EDGE : BONE); if (x > 1) dot(x, -lift - 1, BONE); if (x > 3) dot(x, -lift - 2, GREY); dot(x, -lift - (x > 3 ? 3 : x > 1 ? 2 : 1), INK); dot(x, -lift + 1, INK); }
  dot(-1, -3, INK);
  for (let y = -5; y <= 2; y++) { dot(26, y, Math.abs(y + 1) > 2 ? BRASS : GILT); dot(25, y, y < -2 || y > 1 ? INK : BRASS); dot(27, y, INK); }
  for (let x = 28; x <= 33; x++) { dot(x, 0, GRIP); dot(x, -1, x % 2 ? GRIP : BRASS); dot(x, -2, INK); dot(x, 1, INK); }
  dot(34, 0, GILT); dot(34, -1, GILT); dot(35, 0, INK); dot(35, -1, INK); dot(34, -2, INK); dot(34, 1, INK);
  return px;
})();
/* the blade turned whole px by whole px about its guard: `slope` px of rise a px of length */
const blade = (f, gx, gy, slope) => put(f, BLADE, (x, y) => [gx + x - 26, gy + y - Math.round((x - 26) * slope)]);

const fall = rowOf('death'), out = [frameOf(fall, 1), frameOf(fall, 2), frameOf(fall, 3)];
/* on his knees, the hand empty: the old blade and its guard taken off the frame they were drawn on */
const steel = (x, y) => (x <= 41 && y >= 106 && !(x >= 31 && y >= 112)) || (x <= 30 && y >= 105) || (x >= 38 && x <= 45 && y >= 104 && y <= 113);
function kneeling({ cape = 0, bow = 0 }) {
  const f = frameOf(fall, 3);
  cut(f, steel);
  /* the cape comes down: the further from him, the further it had flown, and it folds up on the floor */
  const left = cut(f, (x, y) => x < 45 && y < 108), right = cut(f, (x, y) => x > 91 && y < 95), wing = (d) => (x, y) => [x, Math.min(FLOOR, y + Math.round(d(x) * cape))];
  const body = [...f];
  put(f, right, wing((x) => (x - 91) * 1.05)); put(f, left, wing((x) => (45 - x) * 1.1));
  for (const [k, c] of body) f.set(k, c);
  if (bow) put(f, cut(f, (x, y) => (y <= 80 && x >= 58 && x <= 92) || (y > 80 && y <= 91 && x >= 71 && x <= 80)), (x, y) => [x - Math.round(bow / 3), y + bow]);
  return f;
}
const three = kneeling({ cape: 0.35 }); blade(three, 38, 107, 0.32); out.push(three);
const four = kneeling({ cape: 0.7, bow: 1 }); blade(four, 36, 112, -0.14); out.push(four);
const five = kneeling({ cape: 1, bow: 3 }); blade(five, 34, 115, 0); out.push(five);
const six = kneeling({ cape: 1, bow: 6 }); blade(six, 34, 115, 0); out.push(six);

const row = rowOf(CLIP), next = createImage(sheet.width, (row + 1) * H);
next.data.set(sheet.data.subarray(0, sheet.width * row * H * 4));
out.forEach((f, i) => { for (const [k, c] of f) { const x = k % W, y = (k - x) / W; next.data.set(c, ((row * H + y) * sheet.width + i * W + x) * 4); } });
side.anims = side.anims.filter((a) => a.name !== CLIP).concat({ name: CLIP, fps: 10, loop: false, dirs: { s: FRAMES } });
if (!side.notes.includes('hask-fall')) side.notes += ' His own fall (`kneel`) is cut from his south one by tools/world-art/hask-fall-2026-12-27.mjs.';
writeFileSync(join(DIR, 'captain_hask.png'), encodePNG(next));
writeFileSync(join(DIR, 'captain_hask.json'), JSON.stringify(side, null, 2) + '\n');
console.log('kneel: ' + out.length + ' frames at row ' + row);
