#!/usr/bin/env node
// tools/world-art/import-heroes-2026-12-31.mjs — THE STARTING HEROES' SECOND LOOKS (Tyler, 2026-12-30: "don't remove the original", then "we need female versions").
//
//   node tools/world-art/import-heroes-2026-12-31.mjs [id]     lay one look, or all, into its hero set (art/world/<set>/outfit_<id>.{png,json}); then build.mjs --set <set>
//
// Every look here stands beside a starting hero's own, which stays as it is. The drawing jobs are in art/world-src/gen-2026-12-31-knight and gen-2026-12-31-women;
// lay-hero.mjs does the laying. Free, no generation. Exit 0 · 2 harness error.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './build.mjs';
import { encodePNG } from './png.mjs';
import { layHero, snap, blade, steel, hex, on, at, put, each, RED, BLUE, WOOD } from './lay-hero.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const WOMEN = 'art/world-src/gen-2026-12-31-women';
/** Sparks and arcs drawn along a blow go, and a glint that came back mint or white is plain steel. */
const plain = (r, g, b) => { const lo = Math.min(r, g, b); if (lo > 226) return null; return lo > 150 && g - r > 10 && b - r < 40 ? hex('#c4ccd2') : undefined; };
/** Wheat, not cream: in the town's evening light her pale hair turned gray and hung like an old man's beard. */
const wheat = (r, g, b) => { const t = plain(r, g, b); if (t === null) return t; const c = t || snap(r, g, b); return String(c) === String(hex('#c9bfa0')) ? hex('#cfa25c') : c; };
/** The staff behind her, lost under its crystal in a stride: a straight pole down to the ground wherever nothing covers it. */
const pole = (im, tip, foot = 68) => {
  let sx = 0, n = 0, low = 0; each(im, (x, y, h) => { if (tip.includes(h) && y < 34) { sx += x; n++; low = Math.max(low, y); } });
  if (n) for (let y = low + 1, x = Math.round(sx / n) - 1; y <= foot; y++) for (const [k, h] of [[-1, '#0b0a0c'], [0, '#553a26'], [1, '#6e4c30'], [2, '#0b0a0c']]) if (!on(im, x + k, y)) put(im, x + k, y, h);
};
/** Only the body and what it holds: every loose arc, ring and spark drawn round it goes. */
const alone = (im) => {
  const w = im.width, seen = new Set(), parts = [];
  each(im, (x, y) => {
    if (seen.has(y * w + x)) return;
    const c = [y * w + x]; seen.add(c[0]);
    for (let k = 0; k < c.length; k++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const X = (c[k] % w) + a, Y = ((c[k] / w) | 0) + b; if (on(im, X, Y) && !seen.has(Y * w + X)) { seen.add(Y * w + X); c.push(Y * w + X); } }
    parts.push(c);
  });
  for (const c of parts.sort((a, b) => b.length - a.length).slice(1)) for (const j of c) put(im, j % w, (j / w) | 0, null);
};
/** An arrow of wood with a steel tip, from its tip to its feathers, passing behind the bow and the hand between the columns `behind`. */
const arrow = (im, x0, y0, x1, y1, behind) => {
  for (let x = x0; x <= x1; x++) {
    if (x >= behind[0] && x <= behind[1]) continue;
    const y = Math.round(y0 + ((y1 - y0) * (x - x0)) / (x1 - x0));
    put(im, x, y, x < x0 + 3 ? '#c4ccd2' : x > x1 - 3 ? '#e6dcbc' : '#a8743a');
    if (x === x0 + 1) for (const b of [-1, 1]) put(im, x, y + b, '#969aa1');
  }
};
/** A staff `n` px shorter on the standing picture: its head slides down its shaft, columns x0 to x1, to row y1. */
const lower = (x0, x1, y1, n) => (im) => { for (let y = y1; y >= 0; y--) for (let x = x0; x <= x1; x++) put(im, x, y, on(im, x, y - n) ? at(im, x, y - n) : null); };
const EIGHT = ['s', 'se', 'e', 'ne', 'n', 'nw', 'w', 'sw'], CARDINAL = ['s', 'e', 'n', 'w'];
/** One fix for a clip's every facing. */
const every = (clip, fn, facings = EIGHT) => Object.fromEntries(facings.map((f) => [clip + '/' + f, fn]));
const leaves = (im, read, dx, dy) => {
  each(im, (x, y) => { if (x >= 47 + dx && y <= 42 + dy) put(im, x, y, null); });
  const se = read('attack', 'south-east', '4.png'); each(se, (x, y, h) => { if (x >= 47 && y <= 42) put(im, x + dx, y + dy, h); });
};
const FLAME = { '#ffd36a': '#7ccf4a', '#e8c547': '#7ccf4a', '#f2a03a': '#4f8a3a', '#d9661f': '#8a6440', '#c23a2a': '#6e4c30' };
/** The lit edge of the fur on her shoulders has her hair's color: outside the columns her hair hangs in, it is fur. */
const FALL = { s: [26, 38], se: [27, 41], sw: [22, 36], ne: [18, 36], nw: [27, 45] };
const furs = (im, f, dx = 8, dy = 14) => each(im, (x, y, h) => { if (CREAM[h] && (x - dx < FALL[f][0] || x - dx > FALL[f][1]) && y - dy > 17 && y - dy < 34) put(im, x, y, CREAM[h]); });
const CREAM = { '#e6dcbc': '#c4ccd2', '#c9bfa0': '#969aa1', '#cfa25c': '#969aa1', '#a88457': '#6e727a' }, GLINT = ['#c8e6e0', '#c4ccd2', '#f4ecd8', '#969aa1', '#6e727a'], CRYSTAL = ['#4fa8e8', '#a8e4ff'];

/* THE SORCERESS'S COLORS. Drawn, her hair, her robe's folds and her hat were one gray with a white lock beside a long face, and at game size she was an old man with a
   beard. Her hair is black with one lock of her crystal's blue, her chin ends two rows under her eyes with a pale collar under it, and hat and robe are midnight blue
   with a cream hem, so every fold of them takes a dye. */
const SKIN = ['#dcae86', '#b5835f', '#e6dcbc'], STRAND = { '#4a4d54': '#3a3a3e', '#4f4e52': '#3a3a3e', '#6e727a': '#4a4d54', '#3a4652': '#231d1f', '#2c2e33': '#231d1f', '#3a3a3e': '#231d1f', '#231d1f': '#17141a', '#2f2723': '#17141a' };
const NIGHT = { '#3a4652': '#2b4a6a', '#3a3a3e': '#1a2c44', '#2c2e33': '#1a2c44', '#c4ccd2': '#e6dcbc', '#c8e6e0': '#e6dcbc', '#969aa1': '#c9bfa0', '#aaa49a': '#c9bfa0', '#8a867d': '#a88457', '#6a6865': '#a88457', '#6e727a': '#a88457' };
const WOOD_OR_SKIN = (h) => SKIN.includes(h) || ['#6e4c30', '#553a26', '#3d2a1d', '#4fa8e8'].includes(h);
/** The parts of `im` whose px pass `ok`, joined by their sides. */
const partsOf = (im, ok) => {
  const w = im.width, seen = new Set(), out = [];
  each(im, (x, y, h) => {
    if (seen.has(y * w + x) || !ok(h, x, y)) return;
    const c = [[x, y]]; seen.add(y * w + x);
    for (let k = 0; k < c.length; k++) for (const [a, b] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const X = c[k][0] + a, Y = c[k][1] + b; if (on(im, X, Y) && !seen.has(Y * w + X) && ok(at(im, X, Y), X, Y)) { seen.add(Y * w + X); c.push([X, Y]); } }
    out.push(c);
  });
  return out;
};
const midnight = (im, f) => {
  const was = new Map(); each(im, (x, y, h) => was.set(y * 64 + x, h));
  const of = (x, y) => was.get(y * 64 + x), least = (c, k) => Math.min(...c.map((p) => p[k]));
  /* from the side her face is a sliver: the skin highest up on the east, furthest forward on the west; from the front it is the most skin there is */
  const skin = partsOf(im, (h) => SKIN.includes(h)), face = f === 'e' ? skin.filter((c) => c.length > 2).sort((a, b) => least(a, 1) - least(b, 1))[0]
    : f === 'w' ? skin.filter((c) => c.length > 4 && least(c, 1) < 40).sort((a, b) => least(a, 0) - least(b, 0))[0] : skin.filter((c) => c.length > 11).sort((a, b) => b.length - a.length)[0];
  const xs = face ? face.map((p) => p[0]) : [0], ys = face ? face.map((p) => p[1]) : [0], x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  /* hair: every strand gray, and the dark px joined to them; the white lock is a column beside her face */
  const hair = new Set(), CORE = ['#4a4d54', '#4f4e52', '#6e727a'];
  for (const c of partsOf(im, (h, x, y) => h in STRAND && h !== '#3a4652' && y < 56)) if (c.filter(([x, y]) => CORE.includes(of(x, y))).length > c.length * 0.2) for (const [x, y] of c) hair.add(y * 64 + x);
  const near = (x, y) => !!face && y >= y0 - 1 && y <= y1 + 6 && x >= x0 - 3 && x <= x1 + 3;
  /* from the side it falls down her back in the folds' own gray: a long dark piece from her hat to her belt that no cloth shows through */
  if (face && ['e', 'w'].includes(f)) for (const c of partsOf(im, (h, x, y) => ['#2c2e33', '#231d1f', '#2f2723'].includes(h) && y > y0 - 2 && y < y0 + 20)) {
    const cloth = c.filter(([x, y]) => [[0, 1], [1, 0], [0, -1], [-1, 0]].some(([a, b]) => ['#3a4652', '#5c6c7a'].includes(of(x + a, y + b)))).length;
    if (c.length > 9 && cloth < c.length * 0.34) for (const [x, y] of c) hair.add(y * 64 + x);
  }
  if (face && f === 'e' && y0 < 31) each(im, (x, y, h) => { if (x < x0 - 7 && y > y0 && (h === '#2c2e33' && y < y0 + 18 || h === '#3a4652' && y < y0 + 15)) hair.add(y * 64 + x); });
  if (face && f === 'w' && y0 < 31) each(im, (x, y, h) => { if (y > y0 && y < y1 + 7 && (x < x0 && ['#3a4652', '#2c2e33', '#3a3a3e'].includes(h) || x > x1 + 7 && h === '#2c2e33')) hair.add(y * 64 + x); });
  each(im, (x, y, h) => {
    if (near(x, y) && h === '#c4ccd2' && (x < x0 || x > x1) && y <= y1 + 4) put(im, x, y, '#4fa8e8');
    else if (hair.has(y * 64 + x) || near(x, y) && h in STRAND && h !== '#3a4652' && (x < x0 || x > x1)) put(im, x, y, STRAND[h]);
    else if (NIGHT[h]) put(im, x, y, NIGHT[h]);
  });
  /* the crystal's white tip is light, not cloth */
  for (const c of partsOf(im, (h) => h === '#e6dcbc' || h === '#c9bfa0')) if (c.length < 8 && c.some(([x, y]) => [[0, 1], [1, 0], [0, -1], [-1, 0]].some(([a, b]) => CRYSTAL.includes(of(x + a, y + b)))) && !c.some(([x, y]) => SKIN.includes(of(x, y)))) for (const [x, y] of c) if (y < y0 || !near(x, y)) put(im, x, y, '#a8e4ff');
  /* her chin, two rows under her eyes, the shade under it, and the collar's V */
  if (!face || !['s', 'se', 'sw'].includes(f)) return;
  const eyes = face.map((p) => p[1]).sort((a, b) => a - b).find((y) => { for (let x = x0 + 1; x < x1; x++) if (of(x, y) === '#0b0a0c' && SKIN.includes(of(x - 1, y)) && SKIN.includes(of(x + 1, y))) return true; return false; });
  if (!eyes) return;
  const low = face.filter(([, y]) => y > eyes + 2), neck = low.map(([x]) => x);
  if (!low.length || Math.max(...neck) - Math.min(...neck) > 4) return;
  const n0 = Math.min(...neck), n1 = Math.max(...neck);
  for (const [x, y] of low) put(im, x, y, y === eyes + 3 ? '#a88457' : '#2b4a6a');
  /* the front of her robe is one plain cloth: its folds, drawn as strands, hung from her chin like a beard */
  for (let y = eyes + 4; y < eyes + 12; y++) for (let x = n0 - 1; x <= n1 + 1; x++) if (on(im, x, y) && at(im, x, y) === '#1a2c44') put(im, x, y, '#2b4a6a');
  for (const [x, y] of [[n0 - 1, eyes + 4], [n1 + 1, eyes + 4], ...Array.from({ length: n1 - n0 + 1 }, (_, i) => [n0 + i, eyes + 5])]) if (on(im, x, y) && !WOOD_OR_SKIN(of(x, y))) put(im, x, y, '#c9bfa0');
};

export const HEROES = {
  /* the knight again, in the newer drawing's detail: Veteran's Plate */
  veteran: {
    set: 'wardrobe19', src: 'art/world-src/gen-2026-12-31-knight', who: 'knight', canvas: 84,
    picks: {
      attack: { s: [0, 3, 4, 1, 7, 8], se: [1, 3, 4, 5, 7, 8], e: [1, 2, 2, 5, 6, 7], ne: [0, 2, 5, 1, 7, 8], n: [1, 2, 5, 2, 2, 8], nw: [1, 2, 2, 5, 7, 8], w: [0, 4, 5, 1, 7, 8], sw: [0, 3, 4, 1, 7, 8] },
      /* south, north and west never lie down in their own (a slump, a sword left standing): they end on the east's fall */
      death: { s: [1, 2, 3, 4, '@e/death/6', '@e/death/8'], e: [1, 2, 3, 4, 6, 8], n: [1, 2, 3, 4, '~e/death/6', '~e/death/8'], w: [1, 2, '~e/death/3', '~e/death/4', '~e/death/6', '~e/death/8'] },
      /* the pose a knight holds between blows (src/data/hunt-motion.js STANCE): the east's shield came back as a white shape, so it is the crouch its fall starts with */
      guard: { s: [2, 5, 5, 2], e: ['still', 'death/2', 'death/2', 'still'], n: [6, 1, 1, 6], w: [2, 3, 3, 2] },
    },
    fix: {
      /* the cut to the south has two blades: the low one stays, in steel */
      'attack/s/1': (im) => each(im, (x, y, h) => { if (x <= 26 && y <= 48) put(im, x, y, null); else if (x < 29 && y > 48 && ['#c8e6e0', '#e6dcbc'].includes(h)) put(im, x, y, '#c4ccd2'); }),
      /* the shield's back is plain wood */
      'attack/n': (im) => each(im, (x, y, h) => { if (x < 38 && y > 34) { if (RED.includes(h) || h === '#e6dcbc' || h === '#c4ccd2' && x < 32) put(im, x, y, '#6e4c30'); else if (WOOD[h]) put(im, x, y, WOOD[h]); } }),
      /* the flame on the shield is gold, and so is its rim, which came back white */
      'death/e': (im) => { const src = { ...im, data: Uint8Array.from(im.data) }; each(src, (x, y, h) => { if (['#c8e6e0', '#a8e4ff', '#4f7a80'].includes(h) && y > 42 && [-1, 0, 1].some((b) => [-1, 0, 1].some((a) => on(src, x + a, y + b) && BLUE.slice(0, 2).includes(at(src, x + a, y + b))))) put(im, x, y, '#e8c547'); if (RED.includes(h) && [-2, -1, 0, 1, 2].some((b) => [-2, -1, 0, 1, 2].some((a) => on(src, x + a, y + b) && BLUE.includes(at(src, x + a, y + b)))) && y > 42) put(im, x, y, '#e8c547'); }); },
      /* a belt is brown on every other side */
      'guard/w': (im) => each(im, (x, y, h) => { if (RED.includes(h) && y > 46) put(im, x, y, '#553a26'); }),
      /* the blade came back a stump: the east's, at the same height of its swing */
      'attack/ne/1': (im, read) => { const e = read('attack', 'east', '1.png'); for (let y = 47; y < 57; y++) for (let x = 51; x < 67; x++) if (on(e, x, y)) put(im, x + 8, y + 3, at(e, x, y)); },
    },
    /* THE HEIGHT EVERY HERO HAS. He came back 50 px tall and no other hero's body passes 44, so whole rows come out where there is nothing to miss: the
       shins, the belly, the chest plate, the crown of the helm, counted from the boots. A body already down on a knee gives up fewer, one lying down none. */
    spare: [53, 49, 46, 30, 24, 14],
    /* AS LEAN AS TODAY'S KNIGHT (Tyler, 2026-12-30: "the fatter one"). Shorter and no narrower, the shoulders stood 0.75 of the height wide against today's 0.6, so
       columns come out too, counted from the middle: outside the helm, through the shoulders and arms, and the shield's inner side. Seen from the side he is lean already. */
    slim: { s: [6, 9, 12], n: [6, 9, 12], se: [6, 10], sw: [6, 10], ne: [6, 10], nw: [6, 10], e: [], w: [] },
  },
  /* the woman knight, in the same plate and with the same shield, her head bare and her red braid over her shoulder: Shieldmaiden's Plate. Drawn at 41 px, so nothing comes out */
  shieldmaiden: {
    set: 'wardrobe20', src: 'art/world-src/gen-2026-12-31-women', who: 'knight', canvas: 80,
    /* white arcs drawn along a cut go; gold that came back neon or glowing, cloth that came back sky blue and steel that came back mint are the still's own */
    tint: (r, g, b) => {
      const lo = Math.min(r, g, b), hi = Math.max(r, g, b);
      if (lo > 224) return null;
      if (r > 170 && g >= 165 && b < 115) return hex('#e8c547');
      if (r > 215 && g > 128 && b < 90) return hex('#a8743a');
      if (b > r + 38 && b > 105) return hex('#2b4a6a');
      return lo > 70 && hi - lo < 44 && (g > r || b > r) ? steel(r, g, b) : undefined;
    },
    picks: {
      walk: { s: [2, 3, 4, 5, 6, 7] },   // the first and the last turn her shield another way
      attack: { s: [2, 3, 3, 1, 8, 0], se: [2, 3, 3, 6, 7, 8], e: [1, 3, 4, 8, 6, 0], ne: [6, 3, 5, 1, 7, 8], n: [6, 3, 3, 1, 7, 8], nw: [6, 3, 3, 7, 1, 8], w: [2, 3, 4, 1, 7, 8], sw: [2, 3, 3, 1, 8, 0] },
      /* the south only kneels: it lies down as the east does */
      death: { s: [1, 2, 3, 5, '@e/death/5', '@e/death/8'], e: [1, 2, 3, 4, 5, 8], n: [1, 2, 3, 5, 6, 8], w: [1, 2, 3, 4, 5, 8] },
      /* the east's own guard came back with a wheel behind her: she stands behind her raised shield as her fall starts */
      guard: { s: [2, 4, 4, 2], e: ['still', 'death/2', 'death/2', 'still'], n: [1, 2, 2, 1], w: [1, 3, 3, 1] },
    },
    fix: {
      /* a boot is steel */
      'walk/w': (im) => each(im, (x, y, h) => { if (y > 63 && BLUE.includes(h)) put(im, x, y, '#6e727a'); }),
      /* the cut to the south never comes down: the arm is out, the blade points at the ground before her */
      'attack/s/1': (im) => { for (let y = 0; y < 53; y++) for (let x = 0; x < 29; x++) if (y < 45 || x < 25 || y > 48) put(im, x, y, null); blade(im, 25, 48, 13, 65); for (const [x, y] of [[22, 46], [23, 47], [24, 48], [25, 49], [26, 50], [27, 51]]) put(im, x, y, '#e8c547'); },
      /* seen from behind her other shoulder, the cut lands past the shield */
      'attack/nw/7': (im) => { for (let y = 51; y < 62; y++) for (let x = 49; x < 62; x++) put(im, x, y, null); blade(im, 32, 54, 8, 56, (x, y) => x < 32 && !on(im, x, y)); },
    },
  },
  /* the sorceress: black hair with one white lock under the bent hat, her staff raised for every spell: Stargazer's Robe */
  stargazer: {
    set: 'wardrobe23', src: WOMEN, who: 'sorcerer', canvas: 80, tint: plain, paint: midnight,
    picks: {
      walk: { s: [1, 2, 6, 7, 8, 6] },   // the middle of the stride turns her half away
      attack: { s: [1, 7, 6, 4, 6, 8], se: [1, 7, 7, 2, 6, 8], e: [1, 7, 6, 6, 7, 8], ne: [1, 2, 6, 6, 2, 7], n: [1, 2, 3, 4, 6, 7], nw: [1, 2, 3, 3, 7, 8], w: [1, 7, 2, 5, 6, 8], sw: [1, 3, 3, 4, 5, 7] },
      death: { s: [1, 2, 3, 4, 5, 8], e: [1, 2, 3, 4, 6, 8], n: [1, 2, 3, 4, 6, 8], w: [1, 2, 3, 4, 6, 8] },
      skill: { s: [1, 7, 6, 6, 7, 8], e: [1, 2, 6, 6, 7, 8], n: [1, 2, 2, 7, 7, 8], w: [1, 2, 3, 4, 5, 7] },
    },
    fix: {
      'walk/e': (im) => pole(im, CRYSTAL), 'walk/se': (im) => pole(im, CRYSTAL),
      'attack/sw/3': (im) => each(im, (x, y) => { if (x > 46 && y < 18) put(im, x, y, null); }),   // the outline of a spark that is gone
    },
  },
  /* the woman ranger: a long gold braid over her shoulder, the old hood down, the longbow taller than her: Wayfarer's Leathers. She shoots east and west only
     (src/data/hunt-motion.js STANCE), and the east's draw hid her face behind her hand, so both are the west's: bow up, two draws, the arrow gone */
  wayfarer: {
    set: 'wardrobe22', src: WOMEN, who: 'ranger', canvas: 80, tint: plain,
    picks: {
      attack: Object.fromEntries(EIGHT.map((f) => [f, [1, 4, 3, 2, 7, 8].map((n) => (['e', 'ne', 'se'].includes(f) ? '~' : '@') + 'w/attack/' + n)])),
      death: Object.fromEntries(CARDINAL.map((f) => [f, [1, 2, 3, 5, 6, 8]])),
    },
    fix: {
      /* the puffs and the blue dashes under her steps go with the sparks */
      ...every('walk', (im) => { alone(im); each(im, (x, y, h) => { if (y > 63 && GLINT.includes(h) || y > 68 && BLUE.includes(h)) put(im, x, y, null); }); }), ...every('death', alone, CARDINAL),
      /* the shadow under her as she lies */
      ...every('death', (im) => { alone(im); const low = []; each(im, (x, y, h) => { if (y > 68 && ['#4f4e52', '#3a4652', '#3a3a3e'].includes(h)) low.push([x, y]); }); for (const [x, y] of low) for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, 1]]) put(im, x + dx, y + dy, null); }, ['n']),
      /* the arrow came back as a white streak: wood and steel while she holds it, gone when it is loosed */
      'attack/w/4': (im) => { each(im, (x, y, h) => { if (x < 43 && y > 30 && y < 42 && GLINT.includes(h)) put(im, x, y, x < 32 ? null : '#dcae86'); }); arrow(im, 20, 33, 41, 38, [25, 28]); },
      'attack/w/3': (im) => arrow(im, 15, 35, 41, 37, [24, 28]),
      'attack/w/2': (im) => { for (const [x, h] of [[26, '#0b0a0c'], [27, '#dcae86'], [28, '#dcae86'], [29, '#0b0a0c'], [30, '#0b0a0c'], [31, '#0b0a0c'], [32, '#0b0a0c'], [33, '#0b0a0c'], [34, '#0b0a0c']]) put(im, x, 38, h); for (const [x, y] of [[34, 37], [33, 39], [34, 39]]) put(im, x, y, '#0b0a0c'); },
    },
  },
  /* the woman druid: long brown hair, a moss cape, a living staff that still has its leaves: Wildwood Robe. Only two sides thrust the staff, so every side that shows
     her face strikes with the south-east's thrust */
  wildwood: {
    set: 'wardrobe24', src: WOMEN, who: 'druid', canvas: 80,
    /* the light on her face is skin, not cream: half of it read as a mask */
    tint: (r, g, b) => plain(r, g, b) ?? (plain(r, g, b) === null ? null : r > 215 && g > 188 && r > b + 20 ? hex('#dcae86') : undefined),
    picks: {
      walk: { w: [1, 2, 3, 5, 6, 7] },   // the last loses her staff
      attack: {
        s: [1, 2, 3, 4, 6, 8], se: [1, 2, 3, 4, 5, 8], e: [1, 2, 3, '@se/attack/4', '@se/attack/5', 8], ne: [1, 2, 7, 3, 2, 8],
        n: [1, 2, 3, 4, 7, 8], nw: [1, 2, 3, 4, 7, 8], w: [1, 6, 2, '~se/attack/4', '~se/attack/5', 8], sw: [1, 2, 3, '~se/attack/4', '~se/attack/5', 8],
      },
      death: Object.fromEntries(CARDINAL.map((f) => [f, [1, 2, 3, 4, 6, 8]])), skill: Object.fromEntries(CARDINAL.map((f) => [f, [1, 2, 3, 4, 7, 8]])),
    },
    fix: {
      ...every('walk', alone), ...every('attack', alone),
      /* the leaves stand whole in a window's niche (outfit-sprite.js FIGURE_BODY) */
      'still/s': lower(15, 24, 28, 2), 'still/sw': lower(15, 24, 28, 1), 'still/n': lower(41, 48, 28, 1), 'still/ne': lower(41, 48, 28, 2),
      'still/se': lower(21, 27, 28, 1), 'still/e': lower(33, 41, 28, 1), 'still/w': lower(20, 27, 28, 1), 'still/nw': lower(26, 37, 18, 1),
      /* to the south the leaves came back as white fire: the south-east's, at the same end of the staff */
      'attack/s/4': (im, read) => leaves(im, read, 0, 0), 'attack/s/6': (im, read) => leaves(im, read, 1, -4),
      /* seen past her hair the staff's head came back a lit torch: it is wood and leaves */
      'attack/nw': (im) => { alone(im); each(im, (x, y, h) => { if (FLAME[h] && y < 36) put(im, x, y, FLAME[h]); }); },
      /* the leaves by her face keep a bright one as she lies */
      ...Object.fromEntries([6, 8].map((n) => ['death/w/' + n, (im) => each(im, (x, y, h) => { if (h === '#73944c' && y < 63 && x > 49) put(im, x, y, '#7ccf4a'); })])),
    },
  },
  /* the woman berserker: long fair hair, wolf fur on her shoulders, an axe in each hand: Wolfmane Furs. To the east her axes came back as one, so those blows are the
     west's, seen from the other side */
  wolfmane: {
    set: 'wardrobe21', src: WOMEN, who: 'berserker', canvas: 80, tint: wheat,
    picks: {
      attack: {
        s: ['skill/1', 4, 4, 5, 6, 8], n: [1, 2, 4, 1, 6, 8], w: [2, 3, 4, 5, 6, 8], sw: [1, 3, 4, 5, 6, 8],
        e: [2, 3, 4, 5, 6, 8].map((n) => '~w/attack/' + n), se: [1, 3, 4, 5, 6, 8].map((n) => '~sw/attack/' + n),
        ne: [1, 4, 4, '~nw/attack/6', '~nw/attack/7', 8], nw: [1, '~ne/attack/4', '~ne/attack/4', 6, 7, 8],
      },
      /* the south holds her head up and the north stays on her knees: they end on the falls that lie down */
      death: { s: [1, 2, 3, '@w/death/4', '@w/death/6', '@w/death/8'], e: [1, 2, 3, 4, 5, 8], n: [1, 2, 3, '@e/death/4', '@e/death/5', '@e/death/8'], w: [1, 2, 3, 4, 6, 8] },
      skill: { s: [1, 2, 4, 5, 6, 8], e: [1, 3, 4, 6, 7, 8].map((n) => '~w/skill/' + n), n: [1, 2, 4, 6, 7, 8], w: [1, 3, 4, 6, 7, 8] },
    },
    fix: {
      ...Object.fromEntries(Object.keys(FALL).flatMap((f) => [['still/' + f, (im) => furs(im, f, 0, 0)], ['walk/' + f, (im) => furs(im, f)], ['attack/' + f, (im) => furs(im, f)]])),
      'skill/s': (im) => furs(im, 's'),
      /* the far axe came back cream */
      'walk/ne': (im) => { furs(im, 'ne'); each(im, (x, y, h) => { if (x < 31 && y > 54 && y < 68 && CREAM[h]) put(im, x, y, CREAM[h]); }); },
      'attack/s/5': (im) => { each(im, (x, y) => { if (y < 32 || y === 32 && x < 38) put(im, x, y, null); }); },
      'skill/s/5': (im) => each(im, (x, y) => { if (y < 35 && x < 39) put(im, x, y, null); }),
      'skill/w/1': (im) => { alone(im); each(im, (x, y) => { if (y > 58 && x > 45 || y > 62 && x > 43) put(im, x, y, null); }); },
    },
  },
};

if (isMain(import.meta.url)) {
  const only = process.argv[2];
  if (only && !HEROES[only]) { console.error(only + ' is not one of ' + Object.keys(HEROES).join(', ')); process.exit(2); }
  for (const [key, { set, ...hero }] of Object.entries(HEROES)) {
    if (only && key !== only) continue;
    const id = 'outfit_' + key, dir = join(ROOT, 'art/world', set), { sheet, side } = layHero({ id, ...hero });
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, id + '.png'), encodePNG(sheet)); writeFileSync(join(dir, id + '.json'), JSON.stringify(side, null, 1) + '\n');
    console.log(`${id} ${sheet.width}x${sheet.height} -> art/world/${set}`);
  }
}
