#!/usr/bin/env node
// tools/make-ui-steel-art.mjs - draws the FORGED STEEL chrome (Tyler approved skin 1 on 2026-10-24; ART_DIRECTION §9).
//   node tools/make-ui-steel-art.mjs             write the PNGs into assets/ui/
//   node tools/make-ui-steel-art.mjs --check     exit 1 if a committed PNG differs from what this draws
//   node tools/make-ui-steel-art.mjs --selftest  prove --check bites: one changed pixel in each PNG is caught
// Hand-drawn by rule, hr-world-56-v2 colours only (art/world/palette.json: shadow, iron, bronze, gold), lit from
// the upper left like the world, shown at the one density: every art pixel is 2x2 screen px (image-rendering:
// pixelated), so a border-image slice of N art px is always drawn 2N px wide. The fills stay tokens (CSS).
//   steel-frame.png       16x16, slice 6 (12 px): a window's thin steel frame, a square stud in each corner
//   steel-frame-thin.png   8x8,  slice 3 (6 px): tooltips, menus, fold-outs, phone dialogs, HUD panels
//   steel-grain.png       32x32: sparse specks laid over a panel's fill (alpha; it fades with the fill)
//   steel-diamond.png      7x7: the small gold diamond at the middle of a heading's rule
//   gold-plate.png        10x12, slice 3 3 5 3: the one primary action, a raised gold plate with a lip
//   gold-plate-down.png   10x12, the same plate pressed (no lip, the shadow falls in at the top)
//   steel-arrow.png        3x5: the dark arrow on a primary that goes somewhere (Enter)
//   ground-shadow.png     24x5: the shadow a creature stands on in a window (shadow at half alpha)
//   std-frame-rare.png     7x7, slice 3: the Rare frame under an item's icon (frost and water; hunt.css .hh-std)
//   (iron/map/paper.png is the drawn region maps' own sheet since 2026-12-22, painted with them and not by this file)
//   std-frame-very-rare.png 9x9, slice 4: the Very Rare frame (arcane; two studs a corner, one a Trait)
//   std-frame-hearthforged.png 9x9, slice 4: the Hearthforged frame (torch; three studs a corner, one a Trait)
//   std-frame-signature.png 9x9, slice 4: the Signature frame (gold, bronze and a torch-lit corner point)
//   train-glow.png        256x128: the light round a training item's icon (hunt.css .is-train), 8 frames across, a row a skill
//   iron/map/tack.png      6x6: the bronze tack in each corner of the map (?ui=iron)
import { readFileSync, writeFileSync } from 'node:fs';
import { createImage, encodePNG, decodePNG } from './world-art/png.mjs';
import { isMain } from '../tests/_is-main.mjs';

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/* hr-world-56-v2 entries only (art/world/palette.json). */
const P = {
  out: '#0b0a0c', sh1: '#17141a',
  i0: '#2c2e33', i1: '#4a4d54', i2: '#6e727a', i3: '#969aa1',
  b1: '#7a4f26', b2: '#a8743a', b3: '#cfa25c', g: '#e8c547',
};

function img(W, H = W) {
  const im = createImage(W, H);
  im.put = (x, y, c, a = 255) => { if (c && x >= 0 && y >= 0 && x < W && y < H) im.data.set([...hex(c), a], (y * W + x) * 4); };
  return im;
}
const ring = (S, x, y) => Math.min(x, y, S - 1 - x, S - 1 - y);
const litAt = (S, x, y, d) => (x === d && y < S - 1 - d) || (y === d && x < S - 1 - d);

/* The window frame: outline, a lit steel line, a dark channel, an inner steel line, outline; a 6x6 square stud
   in each corner (outline, a lit bevel, a dark centre). */
function frame() {
  const S = 16, C = 6, im = img(S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const d = ring(S, x, y), lit = litAt(S, x, y, d);
    const c = d === 0 ? P.out : d === 1 ? (lit ? P.i3 : P.i2) : d === 2 ? P.i0 : d === 3 ? P.sh1 : d === 4 ? (lit ? P.i2 : P.i1) : d === 5 ? P.out : null;
    im.put(x, y, c);
  }
  for (const [ox, oy] of [[0, 0], [S - C, 0], [0, S - C], [S - C, S - C]]) {
    for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
      const d = ring(C, x, y), lit = litAt(C, x, y, d);
      im.put(ox + x, oy + y, d === 0 ? P.out : d === 1 ? (lit ? P.i3 : P.i0) : P.sh1);
    }
  }
  return im;
}

/* The thin frame: outline, a lit steel line, outline; a 3x3 stud in each corner with one lit pixel. */
function thin() {
  const S = 8, C = 3, im = img(S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const d = ring(S, x, y), lit = litAt(S, x, y, d);
    im.put(x, y, d === 0 ? P.out : d === 1 ? (lit ? P.i2 : P.i1) : d === 2 ? P.out : null);
  }
  for (const [ox, oy] of [[0, 0], [S - C, 0], [0, S - C], [S - C, S - C]]) {
    for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) im.put(ox + x, oy + y, x === 1 && y === 1 ? P.i3 : P.out);
  }
  return im;
}

/* THE STANDOUT FRAMES (v0.3.0 A1, 20-v030-the-roads.md gate 12): the steel family's thin frame in the rarity's own metal, drawn
   under an item's icon one art px outside it (hunt.css .hh-std). 7x7, slice 3; the edge is two art px (an outline and one lit
   line), so the icon keeps its room, and the corners carry the mark.
   Rare: a frost line (frost 1 up-left, water 2 down-right) and a 2x2 frost stud in each corner that bulges inward, lit at its
   top-left (frost 2), like the thin steel frame's studs. Very Rare (12-targets 8.14): the same line in arcane, deeper by a stud: each
   corner carries two, the second inside the first, one for each of its two Traits. Signature: a gold band two art px deep (gold up-left, bronze 3
   down-right, then bronze 2 inside), each outer corner cut and a torch-lit point where the lines meet. Two cues beside colour:
   line against band, one stud against two against a cut corner (ART_DIRECTION §8: colour is never the only cue). */
const STD = {
  rare: { lit: '#4fa8e8', shade: '#2b4a6a', hi: '#a8e4ff' },
  veryRare: { lit: '#9b72d0', shade: '#4a3370', hi: '#b8a0e2' },
  hearthforged: { lit: '#f2a03a', shade: '#8e1f1f', hi: '#ffd36a' },
  signature: { lit: '#e8c547', shade: '#cfa25c', hi: '#ffd36a' },
};
function rareFrame() {
  const S = 7, C = STD.rare, im = img(S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const d = ring(S, x, y), lit = litAt(S, x, y, d);
    im.put(x, y, d === 0 ? P.out : d === 1 ? (lit ? C.lit : C.shade) : null);
  }
  for (const [ox, oy] of [[1, 1], [4, 1], [1, 4], [4, 4]]) {
    im.put(ox, oy, C.hi); im.put(ox + 1, oy, C.lit); im.put(ox, oy + 1, C.lit); im.put(ox + 1, oy + 1, C.shade);
  }
  return im;
}
/* 9x9, slice 4: the Rare's line in arcane (tokens.css --rar-epic, lit by --chat-role-mage's arcane 3), a 2x2 stud on the line in each corner
   and a second one art px further in. */
function veryRareFrame(C = STD.veryRare) {
  const S = 9, im = img(S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const d = ring(S, x, y), lit = litAt(S, x, y, d);
    im.put(x, y, d === 0 ? P.out : d === 1 ? (lit ? C.lit : C.shade) : null);
  }
  for (const [ox, oy, nx, ny] of [[1, 1, 3, 3], [6, 1, 5, 3], [1, 6, 3, 5], [6, 6, 5, 5]]) {
    im.put(ox, oy, C.hi); im.put(ox + 1, oy, C.lit); im.put(ox, oy + 1, C.lit); im.put(ox + 1, oy + 1, C.shade);
    im.put(nx, ny, C.hi);
  }
  return im;
}
/* 9x9, slice 4: the Very Rare's frame in torch over blood (tokens.css --rar-legendary), a third stud on the outline of each corner. */
function hearthforgedFrame() {
  const S = 9, C = STD.hearthforged, im = veryRareFrame(C);
  for (const [x, y] of [[0, 0], [S - 1, 0], [0, S - 1], [S - 1, S - 1]]) im.put(x, y, C.lit);
  return im;
}
/* 9x9, slice 4: a DOUBLE gold rule (the ladder's double border for its top rung, §8): outline, the gold line lit up-left,
   a dark channel, an inner gold line; the outer corners cut and a torch-lit point where the top-left lines meet. */
function signatureFrame() {
  const S = 9, C = STD.signature, im = img(S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const d = ring(S, x, y), lit = litAt(S, x, y, d);
    im.put(x, y, d === 0 || d === 2 ? P.out : d === 1 || d === 3 ? (lit ? C.lit : C.shade) : null);
  }
  for (const [x, y] of [[0, 0], [S - 1, 0], [0, S - 1], [S - 1, S - 1]]) im.data.set([0, 0, 0, 0], (y * S + x) * 4);
  im.put(1, 1, C.hi);
  return im;
}

/* Sparse specks over the fill: a few lit, more dark, never a grid (a fixed seed, so --check is exact). */
function grain() {
  const S = 32, im = img(S);
  let seed = 3;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let i = 0; i < 34; i++) { const lit = rnd() < 0.5; im.put(Math.floor(rnd() * S), Math.floor(rnd() * S), lit ? P.i1 : P.out, lit ? 34 : 60); }
  return im;
}

/* A hollow gold diamond: lit gold up-left, bronze down-right, an outline inside, a bronze heart. */
function diamond() {
  const S = 7, c = 3, im = img(S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const d = Math.abs(x - c) + Math.abs(y - c);
    if (d === 3) im.put(x, y, x + y < 6 ? P.g : P.b2);
    else if (d === 2) im.put(x, y, P.out);
    else if (d < 2) im.put(x, y, P.b1);
  }
  return im;
}

/* The primary: a gold plate, lit gold up-left, a bronze lip two art px deep along the bottom; the face is the
   plate's own gold (fill). Pressed, the lip is gone and the shadow falls in along the top. */
function plate(down) {
  const W = 10, H = 12, im = img(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const top = y, left = x, right = W - 1 - x, bottom = H - 1 - y;
    let c = P.b3;
    if (Math.min(top, left, right, bottom) === 0) c = P.out;
    else if (!down && bottom <= 2) c = bottom === 1 ? P.b1 : P.b2;
    else if (down && top === 1) c = P.b1;
    else if (top === 1 || left === 1) c = down ? P.b2 : P.g;
    else if (right === 1 || bottom === (down ? 1 : 3)) c = P.b2;
    im.put(x, y, c);
  }
  return im;
}

/* A dark arrow pointing right, for a primary that takes you somewhere. */
function arrow() {
  const im = img(3, 5);
  for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) if (x <= 2 - Math.abs(y - 2)) im.put(x, y, P.sh1);
  return im;
}

/* The ground a creature stands on: a flat pixel ellipse, the shadow colour at half alpha. */
function groundShadow() {
  const W = 24, H = 5, im = img(W, H), cx = (W - 1) / 2, cy = (H - 1) / 2;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (((x - cx) / (W / 2)) ** 2 + ((y - cy) / (H / 2)) ** 2 <= 1) im.put(x, y, P.out, 128);
  return im;
}

function tack() {
  const im = img(6), box = (x, y, w, h, c) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) im.put(i, j, c); };
  box(1, 0, 4, 6, '#050607'); box(0, 1, 6, 4, '#050607');
  box(1, 1, 4, 4, '#8f7445'); box(2, 1, 2, 1, '#e6c986'); box(1, 2, 1, 2, '#b59658'); box(3, 3, 2, 2, '#5e4a2c');
  return im;
}

/* THE TRAINING ITEMS' LIGHT (Tyler 2026-12-30: "make the training weapons have a glowing effect or something so ppl know they're special").
   A green ring round the weapon's own silhouette, on the icon's grid: it brightens, a second ring opens outside it, both fall back, and
   two sparks light on the rim. Venom and leaf: the one light no Rare, Very Rare, Hearthforged or Signature frame wears and no weapon glow sold in the game
   burns with. Drawn BEHIND the icon and only outside it, so the 12 h, the 24 h and the bound copy share a row. Rows: hunt.css .is-train. */
export const TRAIN_ROWS = Object.freeze(['sword', 'bow', 'wand', 'shield']);
const TRAIN = { inner: ['#73944c', '#7ccf4a', '#7ccf4a', '#7ccf4a', '#7ccf4a', '#7ccf4a', '#7ccf4a', '#7ccf4a'],
  outer: [null, null, '#2c4a2c', '#3d6234', '#557a3e', '#3d6234', '#2c4a2c', null], spark: '#e6dcbc' };
function trainGlow() {
  const S = 32, N = TRAIN.inner.length, im = img(S * N, S * TRAIN_ROWS.length), near4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  TRAIN_ROWS.forEach((word, row) => {
    const src = decodePNG(readFileSync(new URL('../assets/icons-bundle/pixel/items/training_' + word + '_12h.png', import.meta.url)));
    /* the hours' pip in the corner is a label, not the weapon */
    const solid = (x, y) => src.data[(y * S + x) * 4 + 3] >= 128 && !(x > 26 && y > 26);
    /* the open air round the weapon, walked in from the edge: the gap between a bow and its string stays dark */
    const air = new Set(), walk = [[0, 0]];
    while (walk.length) {
      const [x, y] = walk.pop(), k = y * S + x;
      if (x < 0 || y < 0 || x >= S || y >= S || air.has(k) || solid(x, y)) continue;
      air.add(k);
      for (const [dx, dy] of near4) walk.push([x + dx, y + dy]);
    }
    const ringOf = (hit) => [...air].filter((k) => near4.some(([dx, dy]) => { const x = k % S + dx, y = Math.floor(k / S) + dy; return x >= 0 && y >= 0 && x < S && y < S && hit(x, y); })).sort((a, b) => a - b);
    const inner = ringOf(solid), on = new Set(inner), outer = ringOf((x, y) => on.has(y * S + x)).filter((k) => !on.has(k));
    for (let f = 0; f < N; f++) {
      const dot = (k, c) => im.put(f * S + k % S, row * S + Math.floor(k / S), c);
      if (TRAIN.outer[f]) for (const k of outer) dot(k, TRAIN.outer[f]);
      for (const k of inner) dot(k, TRAIN.inner[f]);
      /* two sparks a round, on opposite sides of the rim: a point, a cross, a point */
      [[1, 0.2], [4, 0.7]].forEach(([from, at]) => {
        const age = f - from, k = outer[Math.floor(outer.length * at)];
        if (age < 0 || age > 2) return;
        dot(k, TRAIN.spark);
        if (age === 1) for (const [dx, dy] of near4) { const x = k % S + dx, y = Math.floor(k / S) + dy; if (x >= 0 && y >= 0 && x < S && y < S) dot(y * S + x, TRAIN.spark); }
      });
    }
  });
  return im;
}

const ART = {
  'steel-frame.png': frame,
  'steel-frame-thin.png': thin,
  'steel-grain.png': grain,
  'steel-diamond.png': diamond,
  'gold-plate.png': () => plate(false),
  'gold-plate-down.png': () => plate(true),
  'steel-arrow.png': arrow,
  'ground-shadow.png': groundShadow,
  'std-frame-rare.png': rareFrame,
  'std-frame-very-rare.png': () => veryRareFrame(),
  'std-frame-hearthforged.png': hearthforgedFrame,
  'std-frame-signature.png': signatureFrame,
  'train-glow.png': trainGlow,
  'iron/map/tack.png': tack,
};

const urlOf = (name) => new URL('../assets/ui/' + name, import.meta.url);
/** The names whose committed PNG differs from what ART draws (`read` returns the committed bytes, or throws). */
export function differing(read = (name) => readFileSync(urlOf(name))) {
  const bad = [];
  for (const [name, draw] of Object.entries(ART)) {
    let same = false;
    try { same = Buffer.compare(read(name), Buffer.from(encodePNG(draw()))) === 0; } catch { same = false; }
    if (!same) bad.push(name);
  }
  return bad;
}

if (isMain(import.meta.url)) {
  const arg = process.argv[2];
  if (arg === '--check') {
    const bad = differing();
    for (const n of bad) console.log('differs: assets/ui/' + n);
    console.log(bad.length ? bad.length + ' steel art file(s) differ from tools/make-ui-steel-art.mjs' : 'steel art matches its tool');
    process.exit(bad.length ? 1 : 0);
  } else if (arg === '--selftest') {
    /* Each PNG with ONE pixel changed must be caught, and the untouched set must pass. */
    const fails = [];
    if (differing().length) fails.push('the committed art differs before any mutant (run without flags, then commit)');
    for (const name of Object.keys(ART)) {
      const im = decodePNG(readFileSync(urlOf(name)));
      im.data[3] = im.data[3] === 255 ? 254 : 255;   // the top-left pixel's alpha
      const planted = Buffer.from(encodePNG(im));
      const caught = differing((n) => (n === name ? planted : readFileSync(urlOf(n))));
      if (!caught.includes(name)) fails.push('a changed pixel in ' + name + ' was not caught');
    }
    for (const f of fails) console.log('SELFTEST: ' + f);
    console.log(fails.length ? 'make-ui-steel-art --selftest RED' : 'make-ui-steel-art --selftest: ' + Object.keys(ART).length + ' of ' + Object.keys(ART).length + ' planted pixels caught');
    process.exit(fails.length ? 1 : 0);
  } else {
    for (const [name, draw] of Object.entries(ART)) { writeFileSync(urlOf(name), encodePNG(draw())); console.log('wrote assets/ui/' + name); }
  }
}
