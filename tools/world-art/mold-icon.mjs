#!/usr/bin/env node
// tools/world-art/mold-icon.mjs — THE HEARTH MOLD, DRAWN BY RULE (docs/design/hearthforged.md). No paid generations.
//
// A block of fired clay between two iron plates held by gold bolts, its hollow open to the front with a flame standing in it. Every colour is an entry
// of hr-world-56-v2 (art/world/palette.json), binary alpha, 32x32, a 1 px #0b0a0c outline, lit from the upper left. tests/pixel-icons.mjs rule `drawn`
// holds the file to this script: edit the script and rerun it, never the PNG.
//
//   node tools/world-art/mold-icon.mjs            write assets/icons-bundle/pixel/items/hearth_mold.png
//   node tools/world-art/mold-icon.mjs --out <d>  write to a folder instead (a preview)
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodePNG } from './png.mjs';
import { toImage } from './twin-icons.mjs';
import { isMain } from '../../tests/_is-main.mjs';

export { toImage };

const DEFAULT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'icons-bundle', 'pixel', 'items');
const INK = Object.freeze({
  k: '#0b0a0c', v: '#17141a', a: '#2c2e33', b: '#4a4d54', c: '#6e727a', d: '#969aa1', g: '#e8c547',
  1: '#3d2a1d', 2: '#553a26', 3: '#6e4c30', 4: '#8a6440', 5: '#a88457', r: '#8e1f1f', o: '#c23a2a', t: '#f2a03a', y: '#ffd36a', w: '#e6dcbc',
});
/* one letter a pixel (INK), a dot is clear */
const ART = [
  '................................',
  '................................',
  '..kkkkkkkkkkkkkkkkkkkkkkkkkkkk..',
  '..kdddddddddddddddddddddddddck..',
  '..kdggcccccccccccccccccccggcbk..',
  '..kcggbbbbbbbbbbbbbbbbbbbggbak..',
  '..kaaaaaaaaaaaaaaaaaaaaaaaaaak..',
  '...kkkkkkkkkkkkkkkkkkkkkkkkkk...',
  '...k555544444444444444443333k...',
  '...k54433333333333333333322 k...',
  '...k5433kkkkkkkkkkkkkkkk3221k...',
  '...k543kvvvvvvvvvvvvvvvvk221k...',
  '...k543kvvvvvvvorvvvvvvvk221k...',
  '...k543kvvvvvvvoovvvvvvvk221k...',
  '...k543kvvvvvvrtoovvvvvvk221k...',
  '...k543kvvvrvvottorvvvvvk221k...',
  '...k543kvvvovottttovrvvvk221k...',
  '...k543kvvvoottytttoovvvk221k...',
  '...k543kvvrotttyytttorvvk221k...',
  '...k543kvvottyyyyyttovvvk221k...',
  '...k543kvvottyywwyttovvvk221k...',
  '...k543kvvrottywwytorvvvk221k...',
  '...k543krrrrootyytoorrrrk221k...',
  '...k5433kkkkkkkkkkkkkkkk3221k...',
  '...k43322222222222222222211 k...',
  '...kkkkkkkkkkkkkkkkkkkkkkkkkk...',
  '..kdddddddddddddddddddddddddck..',
  '..kdggcccccccccccccccccccggcbk..',
  '..kcggbbbbbbbbbbbbbbbbbbbggbak..',
  '..kaaaaaaaaaaaaaaaaaaaaaaaaaak..',
  '..kkkkkkkkkkkkkkkkkkkkkkkkkkkk..',
  '................................',
].map((r) => r.replace(/ /g, '1'));

/** The icons this script draws, by file name. */
export const DRAW = Object.freeze({ hearth_mold: () => ART.map((r) => [...r].map((c) => INK[c] || null)) });

if (isMain(import.meta.url)) {
  const at = process.argv.indexOf('--out'), dir = at > 0 ? process.argv[at + 1] : DEFAULT_DIR;
  mkdirSync(dir, { recursive: true });
  for (const [id, draw] of Object.entries(DRAW)) writeFileSync(join(dir, id + '.png'), encodePNG(toImage(draw())));
  console.log('mold-icon: wrote ' + Object.keys(DRAW).length + ' icon to ' + dir);
}
