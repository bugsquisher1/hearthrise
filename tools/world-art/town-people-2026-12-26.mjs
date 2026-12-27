#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/town-people-2026-12-26.mjs — NINE MORE PEOPLE AT WORK IN HAVORA → art/world/townsfolk/.
//
//   node tools/world-art/town-people-2026-12-26.mjs      then calm-breath.mjs, build.mjs --set townsfolk, tests/world-assets.mjs, tests/town-life.mjs
//
// Tyler 2026-12-26: "we obviously need more npcs than we have lmfao". No generation: each is a body the game already has, its idle and walk
// repainted on the world palette in other clothes, so nobody in town wears a hero's outfit and no two townsfolk are one drawing.
//   bands   [from, to, { colour: colour }] rows down from the crown of the head in each frame, first band that names a colour wins
//   fix     (f, at) one frame's own repair: a spear made a staff, a sword a walking cane
//   trim    a fix took something off the drawing: the line left round it goes too
//   short   rows and columns taken out of every frame to make a child of a grown body, never scaled
// Repeatable: every pixel is a function of the source sheets.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePNG, encodePNG, createImage } from './png.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..'), F = 64, INK = '#0b0a0c';
const FACES = ['s', 'e', 'n', 'w', 'se', 'sw', 'ne', 'nw'];
const swap = (from, to) => Object.fromEntries(from.map((c, i) => [c, to[Math.min(i, to.length - 1)]]));
const BARK = ['#c49a5c', '#a88457', '#8a6440', '#6e4c30', '#553a26', '#3d2a1d'], HIDE = ['#cfa25c', '#a8743a', '#7a4f26', '#4a2e18'], RED = ['#c23a2a', '#8e1f1f', '#5e1a1f', '#3e1216'];
const STEEL = new Set(['#c8e6e0', '#c4ccd2', '#969aa1', '#6e727a', '#aaa49a', '#8a867d', '#8a9aa8', '#86b4b4', '#6a6865', '#5c6c7a']);
/* how wide the body is at a pixel, its line and all: a pole or a blade is thin, a beard is not */
const wide = (f, x, y) => { let a = x, b = x; while (f[y][a - 1]) a--; while (f[y][b + 1]) b++; return b - a + 1; };

export const PEOPLE = Object.freeze({
  folk_old_traveler: { from: 'oxroadfolk/drover', notes: 'an old man of the road: a slate cloak, a grey hat, a white beard, a walking staff', trim: true,
    bands: [[0, 9, swap(BARK, ['#8a867d', '#6a6865', '#4f4e52', '#4f4e52', '#3a3a3e', '#2c2e33'])], [9, 35, swap(BARK.concat('#a8743a'), ['#8a9aa8', '#5c6c7a', '#5c6c7a', '#3a4652', '#3a4652', '#2c2e33', '#5c6c7a'])]],
    /* the spear: its head goes and the shaft stays wood */
    fix: (f, at) => { for (let y = 0; y < F; y++) for (let x = 1; x < F - 1; x++) if (at[y][x] && wide(at, x, y) <= 5) f[y][x] = STEEL.has(at[y][x]) ? (y < 24 ? null : '#8a6440') : at[y][x]; } },
  folk_miner: { from: 'wardrobe/outfit_copper_delver', notes: 'a miner off to the face: a rust shirt, a hide apron, a pick',
    bands: [[0, 6, swap(BARK, ['#aaa49a', '#8a867d', '#6a6865', '#4f4e52', '#3a3a3e', '#2c2e33'])]],
    /* the shirt, not the pick: grey within two pixels of bright metal is the pick's */
    fix: (f, at) => { const to = swap(['#6e727a', '#5c6c7a', '#4a4d54', '#3a3a3e', '#2c2e33'], ['#8e1f1f', '#8e1f1f', '#5e1a1f', '#5e1a1f', '#3e1216']), metal = (x, y) => { for (let j = -2; j < 3; j++) for (let i = -2; i < 3; i++) if (['#969aa1', '#c4ccd2', '#8a9aa8'].includes((at[y + j] || [])[x + i])) return true; return false; };
      for (let y = 33; y < 53; y++) for (let x = 0; x < F; x++) if (to[at[y][x]] && !metal(x, y)) f[y][x] = to[at[y][x]]; } },
  folk_woodcutter: { from: 'wardrobe2/outfit_pine_feller', notes: 'a woodcutter: a red cap, a green jerkin, an axe over the shoulder',
    bands: [],
    /* by where they are, for the axe is the same wood */
    fix: (f, at) => { const cap = swap(HIDE.concat('#553a26', '#3d2a1d', '#8a6440'), ['#c23a2a', '#c23a2a', '#8e1f1f', '#5e1a1f', '#8e1f1f', '#5e1a1f', '#c23a2a']), vest = swap(BARK, ['#557a3e', '#557a3e', '#3d6234', '#3d6234', '#2c4a2c', '#1f3322']);
      for (let y = 0; y < 51; y++) for (let x = 24; x < 38; x++) { const to = y < 30 && x < 34 ? cap : y > 32 ? vest : {}; if (to[at[y][x]]) f[y][x] = to[at[y][x]]; } } },
  folk_fisherman: { from: 'wardrobe/outfit_bargeman_oilskins', notes: 'a fisherman: sea-green oilskins and a boat hook',
    bands: [[0, 28, swap(HIDE.concat(BARK), ['#4f7a80', '#2e4a52', '#1a2c44', '#17141a', '#4f7a80', '#4f7a80', '#2e4a52', '#2e4a52', '#1a2c44', '#17141a'])]] },
  folk_farmhand: { from: 'wardrobe2/outfit_salt_boiler_garb', notes: 'a farmhand: a straw-coloured cap, an ochre shirt, a green apron, a hay rake',
    bands: [[0, 6, swap(['#c4ccd2', '#aaa49a', '#969aa1', '#8a867d', '#6e727a', '#6a6865'], ['#ffd36a', '#e8c547', '#e8c547', '#cfa25c', '#cfa25c', '#a8743a'])], [6, 18, swap(['#c4ccd2', '#aaa49a', '#969aa1', '#8a867d', '#6e727a', '#6a6865'], ['#e6dcbc', '#e6dcbc', '#c9bfa0', '#c9bfa0', '#aaa49a', '#8a867d'])]],
    /* only the wide of the body is apron: the rake keeps its wood */
    fix: (f, at) => { const to = swap(['#8a6440', '#7a4f26', '#6e4c30', '#553a26'], ['#6b7a38', '#6b7a38', '#4a5a2a', '#2c4a2c']); for (let y = 30; y < 53; y++) for (let x = 0; x < F; x++) if (to[at[y][x]] && wide(at, x, y) > 9) f[y][x] = to[at[y][x]]; } },
  folk_lamplighter: { from: 'vaultdead/keeper_dunn', notes: 'the lamplighter: a dark blue habit and a lit taper',
    bands: [[0, 44, { '#c49a5c': '#5c6c7a', '#a88457': '#2b4a6a', '#8a6440': '#2b4a6a', '#6e4c30': '#1a2c44', '#553a26': '#1a2c44', '#cfa25c': '#5c6c7a', '#aaa49a': '#5c6c7a', '#2a1c14': '#17141a' }]] },
  folk_scholar: { from: 'wardrobe10/outfit_grimoire', notes: 'a scholar who reads as she walks: black hair, a green gown',
    bands: [[0, 44, Object.assign(swap(['#c4ccd2', '#969aa1', '#8a9aa8', '#aaa49a'], ['#3a3a3e', '#2c2e33', '#2c2e33', '#3a3a3e']), { '#4a4d54': '#2c2e33' })], [12, 44, swap(RED, ['#557a3e', '#3d6234', '#2c4a2c', '#1f3322'])]],
    /* her book and her face keep their own colours: a page is beside a page */
    fix: (f, at) => { for (let y = 1; y < F - 1; y++) for (let x = 1; x < F - 1; x++) { if (at[y][x] === '#e6dcbc') f[y][x] = y < 25 ? '#dcae86' : '#e6dcbc'; } } },
  folk_merchant: { from: 'wardrobe4/outfit_slake_corsair', notes: 'a merchant about his money: a plum coat, a white plume, a walking cane',
    bands: [[-9, 12, swap(RED, ['#e6dcbc', '#c9bfa0', '#aaa49a', '#8a867d'])], [0, 44, swap(['#2b4a6a', '#1a2c44'], ['#5e1a1f', '#3e1216'])], [12, 44, swap(RED, ['#e8c547', '#cfa25c', '#a8743a', '#7a4f26'])]],
    fix: (f, at) => { for (let y = 34; y < F; y++) for (let x = 0; x < F; x++) if (at[y][x] === '#c8e6e0' || at[y][x] === '#c4ccd2' || at[y][x] === '#969aa1') f[y][x] = '#553a26'; } },
  folk_girl: { from: 'townsfolk/folk_market_woman', notes: 'a girl selling flowers: fair hair, a blue frock, a basket', short: { rows: [37, 41, 44, 47, 50], cols: [5, -6] },
    bands: [[0, 9, swap(['#e6dcbc', '#c9bfa0', '#a88457', '#8a6440', '#7a4f26', '#6e4c30', '#4a2e18'], ['#ffd36a', '#e8c547', '#cfa25c', '#cfa25c', '#cfa25c', '#a8743a', '#a8743a'])], [9, 44, Object.assign(swap(RED, ['#4fa8e8', '#2b4a6a', '#1a2c44', '#17141a']), swap(['#557a3e', '#73944c', '#e8c547'], ['#c23a2a', '#e6dcbc', '#ffd36a']))]] },
});

/** One frame of a source sheet repainted. */
function repaint(at, p) {
  const top = at.findIndex((r) => r.some(Boolean)), f = at.map((r) => r.slice());
  if (top < 0) return f;
  /* a pole over the head is not the head: the crown is the first row wider than one */
  const crown = at.findIndex((r, y) => r.some((c, x) => c && wide(at, x, y) > 5));
  for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) { const c = at[y][x], b = c && p.bands.find(([a, z, to]) => y - crown >= a && y - crown < z && to[c]); if (b) f[y][x] = b[2][c]; }
  if (p.fix) p.fix(f, at);
  /* the line round what a fix took away goes with it */
  if (p.trim) for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) if (f[y][x] === INK && ![-1, 0, 1].some((j) => [-1, 0, 1].some((i) => { const c = (f[y + j] || [])[x + i]; return c && c !== INK && c !== '#17141a'; })) && wide(f, x, y) <= 5) f[y][x] = null;
  if (!p.short) return f;
  const out = f.filter((_, y) => !p.short.rows.includes(y)), cx = 32;
  while (out.length < F) out.unshift(Array(F).fill(null));
  return out.map((r) => {
    const l = r.slice(0, cx).filter((_, x) => !p.short.cols.includes(x - cx)), k = r.slice(cx).filter((_, x) => !p.short.cols.includes(x));
    while (l.length < cx) l.unshift(null);
    while (k.length < F - cx) k.push(null);
    return l.concat(k);
  });
}

/** The idle and walk rows of `id`'s sheet. */
export function pour(id) {
  const p = PEOPLE[id], im = decodePNG(readFileSync(join(ROOT, 'art/world', p.from + '.png'))), sc = JSON.parse(readFileSync(join(ROOT, 'art/world', p.from + '.json'), 'utf8'));
  const anims = sc.anims.filter((a) => a.name === 'idle' || a.name === 'walk');
  if (sc.anims[0].name !== 'idle' || sc.anims[1].name !== 'walk') throw new Error(p.from + ': its sheet does not open with idle and walk');
  const wide1 = Math.max(...anims.map((a) => a.dirs.s)), to = createImage(wide1 * F, anims.length * 8 * F);
  anims.forEach((a, k) => FACES.forEach((d, r) => {
    for (let c = 0; c < a.dirs[d]; c++) {
      const at = Array.from({ length: F }, (_, y) => Array.from({ length: F }, (_, x) => { const i = (((k * 8 + r) * F + y) * im.width + c * F + x) * 4; return im.data[i + 3] ? '#' + [0, 1, 2].map((n) => im.data[i + n].toString(16).padStart(2, '0')).join('') : null; }));
      repaint(at, p).forEach((row, y) => row.forEach((h, x) => { if (!h) return; const i = (((k * 8 + r) * F + y) * to.width + c * F + x) * 4; for (let n = 0; n < 3; n++) to.data[i + n] = parseInt(h.slice(1 + n * 2, 3 + n * 2), 16); to.data[i + 3] = 255; }));
    }
  }));
  return { im: to, sc: { id, class: sc.class, style: sc.style, material: sc.material, source: id + '.png', anchor_px: sc.anchor_px, footprint: sc.footprint, anims,
    pixellab: { tool: sc.pixellab.tool, object: sc.pixellab.object, n_directions: 8, repoured_from: p.from.split('/')[1] }, notes: p.notes[0].toUpperCase() + p.notes.slice(1) + ' (town-people-2026-12-26.mjs). No generation.' } };
}

if (isMain(import.meta.url)) for (const id of Object.keys(PEOPLE)) {
  const { im, sc } = pour(id), file = join(ROOT, 'art/world/townsfolk', id);
  writeFileSync(file + '.png', encodePNG(im));
  writeFileSync(file + '.json', JSON.stringify(sc, null, 2) + '\n');
  console.log('poured ' + id + ' from ' + PEOPLE[id].from);
}
