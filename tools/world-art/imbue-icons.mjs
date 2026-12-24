#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/imbue-icons.mjs — THE 25 IMBUEMENTS' ICONS, DRAWN BY HAND ON THE SHIPPED WAX SEAL (no generation spent).
//
// An imbuement is a wax seal (the retired ten's are). Each family takes the plain round seal (imbue_brute_edge.png) in its own ramp, its middle
// wiped and its own sign pressed in, and under it one gold stud a tier. Every colour is a RAMPS row of the locked palette, binary alpha, 32x32.
// tests/pixel-icons.mjs's `drawn` rule holds each file to what this draws: edit this script and rerun it, never the PNG.
//
//   node tools/world-art/imbue-icons.mjs     write its PNGs into assets/icons-bundle/pixel/items/
// ════════════════════════════════════════════════════════════════════════
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from '../../tests/_is-main.mjs';
import { encodePNG } from './png.mjs';
import { dye, RAMPS } from './step-tier-icons.mjs';
import { IMBUE_RULES, imbueMade, imbueItemOf } from '../../src/data/imbue-rules.js';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'icons-bundle', 'pixel', 'items');
const INK = '#17141a', GOLD = '#ffd36a', GILT = '#c49a5c';
/* the seal's middle, and the reach of the plain wax a sign stands on */
const CX = 16.5, CY = 15.5, WAX = 7.6;

/* each family: its ramp, the wax its sign stands on, the sign's two tones ('#' and '+'), and the sign, 11 by 11 */
const SIGNS = {
  human_slayer: ['dawn', '#3a4652', '#e6dcbc', '#c49a5c', [
    '....###....', '...#####...', '...#+#+#...', '...#####...', '....###....', '.....+.....', '..#######..', '.#########.', '.##+###+##.', '.##+###+##.', '...........']],
  undead_slayer: ['cerecloth', '#4f4e52', '#e6dcbc', '#aaa49a', [
    '...#####...', '..#######..', '.#########.', '.#..###..#.', '.#..###..#.', '.####.####.', '..#######..', '...#####...', '...#.#.#...', '...+.+.+...', '...........']],
  elemental_slayer: ['cobalt', '#1a2c44', '#a8e4ff', '#4fa8e8', [
    '.....#.....', '.....#.....', '..+..#..+..', '...+###+...', '...#####...', '###########', '...#####...', '...+###+...', '..+..#..+..', '.....#.....', '.....#.....']],
  might: ['ember', '#3e1216', '#ffd36a', '#f2a03a', [
    '...........', '..##.##....', '.####+##.#.', '.####+####.', '.####+####.', '.#######+#.', '.#########.', '..#######..', '...#####...', '...+++++...', '...#####...']],
  iron_ward: ['wolfram', '#3a3a3e', '#c4ccd2', '#8a9aa8', [
    '...........', '.#########.', '.####+++++.', '.####+++++.', '.####+++++.', '.####+++++.', '..###++++..', '..###++++..', '...##+++...', '....#++....', '.....+.....']],
  fire_ward: ['samite', '#5e1a1f', '#ffd36a', '#f2a03a', [
    '...........', '.#########.', '.#...+...#.', '.#..++...#.', '.#..+++..#.', '.#.+++++.#.', '..#+++++#..', '..#.+++.#..', '...#...#...', '....#.#....', '.....#.....']],
  life_leech: ['archmage', '#3e1216', '#c23a2a', '#f2a03a', [
    '...........', '..##...##..', '.####.####.', '.#+#######.', '.#+#######.', '.#########.', '..#######..', '...#####...', '....###....', '.....#.....', '...........']],
  full_belly: ['juniper', '#3d2a1d', '#ffd36a', '#c49a5c', [
    '....#..#...', '...#..#....', '....#..#...', '...........', '###########', '.+++++++++.', '.#########.', '.#########.', '..#######..', '...#####...', '...+++++...']],
  thrift: ['drakehide', '#16241a', '#c4ccd2', '#8a9aa8', [
    '........##.', '......####.', '.....###+#.', '....###+##.', '...###+##..', '...##+###..', '..##+###...', '..#+###....', '..+##......', '.+.........', '+..........']],
};
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** The icon of imbuement `family` at `tier` (1 to 3). */
export function drawImbue(family, tier) {
  const [ramp, wax, light, mid, sign] = SIGNS[family], img = dye('imbue_brute_edge', RAMPS[ramp]);
  const put = (x, y, c) => { const i = (y * img.width + x) * 4, [r, g, b] = hex(c); img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255; };
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (Math.hypot(x + 0.5 - CX, y + 0.5 - CY) <= WAX) put(x, y, wax);
  sign.forEach((line, y) => [...line].forEach((ch, x) => { if (ch !== '.') put(x + 11, y + 10, ch === '#' ? light : mid); }));
  /* the studs: a gold diamond a tier, over the seal's lower rim */
  for (let n = 0; n < tier; n++) {
    const cx = 16 + (n * 2 - (tier - 1)) * 3, cy = 27;
    for (const [dx, dy] of [[0, -2], [-1, -1], [1, -1], [-2, 0], [2, 0], [-1, 1], [1, 1], [0, 2]]) put(cx + dx, cy + dy, INK);
    for (const [dx, dy, c] of [[0, -1, GOLD], [-1, 0, GOLD], [0, 0, GOLD], [1, 0, GILT], [0, 1, GILT]]) put(cx + dx, cy + dy, c);
  }
  return img;
}

/** id -> () => the icon, for every imbuement that can be made. */
export const DRAW = Object.fromEntries(Object.keys(IMBUE_RULES).filter(imbueMade).map((id) => {
  const at = id.lastIndexOf('_');
  return [imbueItemOf(id), () => drawImbue(id.slice(0, at), Number(id.slice(at + 1)))];
}));

if (isMain(import.meta.url)) {
  for (const [id, fn] of Object.entries(DRAW)) writeFileSync(join(DIR, id + '.png'), encodePNG(fn()));
  console.log('imbue-icons: wrote ' + Object.keys(DRAW).length + ' icons');
}
