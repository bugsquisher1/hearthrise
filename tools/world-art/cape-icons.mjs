#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/cape-icons.mjs — THE TWO CAPES THAT SHOWED ANOTHER SLOT'S PIECE (2026-12-24)
//
// The owner's screenshot: a cape in the Hunt Report under a round shield's picture ("showing up as a buckler but its replacing a cape").
//   warband_bulwark   a cape drawn as a shield: a bearskin with its ears on the hood, closed by a steel clasp
//   sergeants_sash    a cape drawn as a sash: the company flag, half red and half bone, worn with its gold fringe down
// Four more capes and a belt that nobody could read at a glance (the same day):
//   barrowking_mantle  a king's rotting cloak: a gray fur collar, a gold chain, the hem in rags
//   chitinweave_cloak  rows of dark shell plates sewn on pale silk
//   wyrmgilt_mantle    a red cape gilded in scales, the gold thickest at the hem
//   dawnlit_mantle     pale cloth, a high collar, and the hem alight
//   watchknight_belt   (a drawn pick since 2026-12-25, not written here) the Watchknight's death-steel plates and gold buckle, as a belt
// All are drawn by hand: the left half as rows, mirrored, the right half in its own ramp.
//
//   node tools/world-art/cape-icons.mjs    write the icons (tests/pixel-icons.mjs [drawn] holds the files to this script)
// ════════════════════════════════════════════════════════════════════════
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createImage, encodePNG } from './png.mjs';
import { withoutPicks } from './import-item-icons-2026-12-05.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = join(ROOT, 'assets', 'icons-bundle', 'pixel', 'items');
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/* 1 to 5 are the cloth, dark to light; the other letters keep one colour on both halves (art/world/palette.json) */
const FUR = ['#2a1c14', '#3d2a1d', '#553a26', '#6e4c30', '#8a6440'];
const FUR_SHADE = ['#2a1c14', '#2a1c14', '#3d2a1d', '#553a26', '#6e4c30'];   // the light comes from the upper left
const RED = ['#3e1216', '#5e1a1f', '#8e1f1f', '#8e1f1f', '#c23a2a'];
const BONE = ['#6a6865', '#8a867d', '#aaa49a', '#c9bfa0', '#e6dcbc'];
const FIXED = Object.freeze({ K: '#0b0a0c', D: '#17141a', d: '#231d1f', s: '#5c6c7a', S: '#8a9aa8', W: '#c4ccd2', G: '#a8743a', Y: '#e8c547', L: '#ffd36a', O: '#f2a03a', B: '#e6dcbc', b: '#c9bfa0', g: '#8a867d', h: '#6a6865' });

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

const KING = ['#17141a', '#1a2c44', '#2e4a52', '#2b4a6a', '#4f7a80'];
const KING_SHADE = ['#17141a', '#17141a', '#1a2c44', '#2e4a52', '#2b4a6a'];
const BARROWKING = [
  '................',
  '.........KKKKKKK',
  '.......KKgbBbgBb',
  '......KgBbghgbgh',
  '.....KgbBghKKKKK',
  '....KgBbghKDDDDD',
  '...KgbBgbhKDDDDD',
  '...KbBghgbhKDDDD',
  '..KhgbBgbghYKDDD',
  '..KKhghbghgKYGKK',
  '..K4KhghghKKKGYL',
  '..K454KKKK32KKGY',
  '.K4544354432KDKK',
  '.K4543354432KDDD',
  '.K4543454332KDDD',
  '.K4543454332KDDD',
  'K45433454322KDDD',
  'K45433544322KDDD',
  'K4543K544332KDDD',
  'K4543K543332KDDD',
  'K4433K543332KDDD',
  'K443KK443332KDDD',
  'K443K.K43K32KDDD',
  '.K43K.K43KK2KDDK',
  '.K4K..K43K.KKKK.',
  '..K4K..K3K.K2K..',
  '..KK...K4K..K...',
  '...K....K.......',
];
const SHELL = ['#17141a', '#1a2c44', '#2b4a6a', '#5c6c7a', '#c4ccd2'];
const SHELL_SHADE = ['#17141a', '#17141a', '#1a2c44', '#2b4a6a', '#8a9aa8'];
const CHITIN = [
  '................',
  '.......KKK......',
  '......KBbKKKKKKK',
  '......KBbgK43432',
  '......KbbgK3KKKK',
  '.....KKKbgKKDDDD',
  '....K54KKbgKDDDD',
  '...KK4322KbbKKDD',
  '...KKK32KKKBbgKK',
  '..K4543K4543KbBb',
  '..K5432K5432KgbB',
  '..K4322K4322KKKK',
  '..KK32KKK32KKKDD',
  '.K43K4543K454KDD',
  '.K32K5432K543KDD',
  '.K22K4322K432KDD',
  '.K2KKK32KKK32KDD',
  '.KK4543K4543KKDD',
  'K2K5432K5432KKDD',
  'K2K4322K4322KKDD',
  'KKKK32KKK32KKKDD',
  'K543K4543K454KDD',
  'K432K5432K5432KD',
  'K322K4322K4322KD',
  'K32KKK32KKK32KKD',
  'KbBbBbBbBbBbBbKK',
  'KBbBbBbBbBbBbBbK',
  'KBKbBKbBKbBKbBK.',
  '.K.KK.KK.KK.KK..',
];
const WYRM = ['#3e1216', '#5e1a1f', '#8e1f1f', '#c23a2a', '#e8c547'];
const WYRM_SHADE = ['#3e1216', '#3e1216', '#5e1a1f', '#8e1f1f', '#cfa25c'];
const WYRMGILT = [
  '................',
  '.......KKK......',
  '......KLYKKKKKKK',
  '......KLYGK43432',
  '......KYYGK3KKKK',
  '.....KKKYGKKDDDD',
  '....K44KKYGKDDDD',
  '...K44334KYYKKDD',
  '...K43334KKLYGKK',
  '..K443343322KYLY',
  '..K443343332KGYL',
  '..K4333433322KKK',
  '..K4333433322KDD',
  '.K44334333322KDD',
  '.K43334333322KDD',
  '.K43353335332KDD',
  '.K43555355532KDD',
  '.K43353335332KDD',
  'K443343334332KDD',
  'K453335333533KDD',
  'K555355535553KDD',
  'K45G35G353G53KDD',
  'K3533353335332KD',
  'K5553555355553KD',
  'K5G555G555G555KD',
  'KY5YYY5YYY5YYYKK',
  'KLYYLYYYLYYLYYGK',
  'KGGYGGGYGGGYGGK.',
  '.KKKKKKKKKKKKK..',
];
const DAWN = ['#5c6c7a', '#86b4b4', '#c4ccd2', '#c8e6e0', '#e6dcbc'];
const DAWN_SHADE = ['#5c6c7a', '#5c6c7a', '#8a9aa8', '#c4ccd2', '#c8e6e0'];
const DAWNLIT = [
  '.......KK.......',
  '......K45K......',
  '......K454KKKKKK',
  '......K3443DDDDD',
  '.......K344KDDDD',
  '.......K3344KDDD',
  '......KKK344KKDD',
  '.....K45KK344KKK',
  '....K4554KKK3KLL',
  '....K455433KKLOL',
  '...K45544332KKLL',
  '...K455443432KKK',
  '...K45434343232K',
  '..K455434434332K',
  '..K454434434332K',
  '..K454434443332K',
  '..K454344443332K',
  '.K4543444343332K',
  '.K4543443343332K',
  '.K4543443344332K',
  '.K4543443344332K',
  '.K4543443444332K',
  'K45434434443432K',
  'K4L4344L44343L2K',
  'KLL4L4LL4L4LLL4K',
  'KLOLLLLOLLLLOLLK',
  'KOOLOOLOOLOOLOOK',
  'KGOOGOOOGOOGOOGK',
  '.KKKKKKKKKKKKKK.',
];
const STEEL = ['#2c2e33', '#3a3a3e', '#4a4d54', '#6e727a', '#969aa1'];
const STEEL_SHADE = ['#17141a', '#2c2e33', '#3a3a3e', '#4a4d54', '#6e727a'];
/* rows 5 on: the back of the belt, the empty middle, the front with its plates and the buckle */
const BELT = [
  '................',
  '................',
  '................',
  '................',
  '..........KKKKKK',
  '.......KKKYYYYYY',
  '.....KKYY2211221',
  '....KYY22112K221',
  '...KY21K11KKKKKK',
  '..KY5KKKKK......',
  '..KY4K..........',
  '..KY54K.........',
  '..KY543KK.......',
  '..KY54Y33KK..KKK',
  '..KY54YY443KKLLL',
  '..KY44Y5443KLYYY',
  '..KY43Y5443KLYKK',
  '...KG3Y5433KLYKW',
  '....KGY5433KLYKS',
  '.....KY4433KLYKs',
  '......KKG33KLYKK',
  '........KKGKYGYY',
  '..........KKYGGG',
  '............KKKK',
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
export const DRAW = withoutPicks({
  warband_bulwark: () => mirror(BEARSKIN, FUR, FUR_SHADE),
  sergeants_sash: () => mirror(FLAG, RED, BONE),
  barrowking_mantle: () => mirror(BARROWKING, KING, KING_SHADE),
  chitinweave_cloak: () => mirror(CHITIN, SHELL, SHELL_SHADE),
  wyrmgilt_mantle: () => mirror(WYRMGILT, WYRM, WYRM_SHADE),
  dawnlit_mantle: () => mirror(DAWNLIT, DAWN, DAWN_SHADE),
  watchknight_belt: () => mirror(BELT, STEEL, STEEL_SHADE),
});

if (isMain(import.meta.url)) {
  for (const [id, fn] of Object.entries(DRAW)) writeFileSync(join(DIR, id + '.png'), encodePNG(fn()));
  console.log('cape-icons: wrote ' + Object.keys(DRAW).length + ' icons');
}
