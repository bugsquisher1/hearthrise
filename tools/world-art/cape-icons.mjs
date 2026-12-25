#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/cape-icons.mjs — THE TWO CAPES THAT SHOWED ANOTHER SLOT'S PIECE (2026-12-24)
//
// The owner's screenshot: a cape in the Hunt Report under a round shield's picture ("showing up as a buckler but its replacing a cape").
//   warband_bulwark   a cape drawn as a shield: a bearskin with its ears on the hood, closed by a steel clasp
//   sergeants_sash    a cape drawn as a sash: the company flag, half red and half bone, worn with its gold fringe down
// Both are drawn by hand: the left half as rows, mirrored, the right half in its own ramp.
//
//   node tools/world-art/cape-icons.mjs    write the two icons (tests/pixel-icons.mjs [drawn] holds the files to this script)
// ════════════════════════════════════════════════════════════════════════
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createImage, encodePNG } from './png.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = join(ROOT, 'assets', 'icons-bundle', 'pixel', 'items');
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/* 1 to 5 are the cloth, dark to light; the other letters keep one colour on both halves (art/world/palette.json) */
const FUR = ['#2a1c14', '#3d2a1d', '#553a26', '#6e4c30', '#8a6440'];
const FUR_SHADE = ['#2a1c14', '#2a1c14', '#3d2a1d', '#553a26', '#6e4c30'];   // the light comes from the upper left
const RED = ['#3e1216', '#5e1a1f', '#8e1f1f', '#8e1f1f', '#c23a2a'];
const BONE = ['#6a6865', '#8a867d', '#aaa49a', '#c9bfa0', '#e6dcbc'];
const FIXED = Object.freeze({ K: '#0b0a0c', D: '#17141a', d: '#231d1f', s: '#5c6c7a', S: '#8a9aa8', W: '#c4ccd2', G: '#a8743a', Y: '#e8c547' });

const BEARSKIN = [
  '................',
  '........KKK.....',
  '.......K343KKKKK',
  '.......K4D345455',
  '.......K34455454',
  '........K4454443',
  '.......K3454432K',
  '.......K34432KKD',
  '.....KKK3443KDDD',
  '....K45K344KDDDD',
  '...K45543K43KDDD',
  '..K4545443K3KKKK',
  '..K54544343KsSWS',
  '.K4545434343KsSs',
  '.K45443434323KKK',
  'K445343433234KDD',
  'K34434343K344KDD',
  'K3K43K34K2454KDD',
  '.K.K3KK3K2453KDD',
  '...KK3KK23454KDd',
  '...K34KK34453KDd',
  '...K345434543KDd',
  '..K3454345443KDd',
  '..K3453445433KDd',
  '..K4543454343KDd',
  '..K4533453433KDD',
  '..K3543453343KDD',
  '..K3K32K43K32KDD',
  '...K.K2K3KK2KKKK',
  '......K.K..K....',
];
const FLAG = [
  '................',
  '................',
  '..........KKKKKK',
  '........KK345554',
  '.......K34554KKK',
  '......K34543KDDD',
  '......K45543KDDD',
  '......K455443KKD',
  '.....KK3455443KK',
  '....K3KK34554KGY',
  '....K443KK332KYY',
  '...K345543KKKKGY',
  '...K4554434432KK',
  '...K45544345432K',
  '..K345543345432K',
  '..K455443345432K',
  '..K455443345432K',
  '..K455433445432K',
  '.K3455433455432K',
  '.K4554433455432K',
  '.K4554434455432K',
  '.K4554434554332K',
  '.K4554434554332K',
  'K34544334554332K',
  'K45543334554332K',
  'KYYGYYYGYYYGYYYK',
  'KGKYKGKYKGKYKGKK',
  'KYKGKYKGKYKGKYK.',
  '.K.K.K.K.K.K.K..',
];

/** The left half `rows`, mirrored on a 32x32 cell: the left in the ramp `left`, the right in `right`. */
export function mirror(rows, left, right) {
  const img = createImage(32, 32);
  rows.forEach((row, y) => {
    if (row.length !== 16) throw new Error('row ' + y + ' is ' + row.length + ' wide, want 16');
    [...row].forEach((c, x) => {
      if (c === '.') return;
      for (const [at, ramp] of [[x, left], [31 - x, right]]) img.data.set([...rgb(FIXED[c] || ramp[c - 1]), 255], ((y + 1) * 32 + at) * 4);
    });
  });
  return img;
}

/** id -> () => the icon. */
export const DRAW = Object.freeze({
  warband_bulwark: () => mirror(BEARSKIN, FUR, FUR_SHADE),
  sergeants_sash: () => mirror(FLAG, RED, BONE),
});

if (isMain(import.meta.url)) {
  for (const [id, fn] of Object.entries(DRAW)) writeFileSync(join(DIR, id + '.png'), encodePNG(fn()));
  console.log('cape-icons: wrote ' + Object.keys(DRAW).length + ' icons');
}
