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
import { layHero, blade, steel, hex, on, at, put, each, RED, BLUE, WOOD } from './lay-hero.mjs';
import { isMain } from '../../tests/_is-main.mjs';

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
