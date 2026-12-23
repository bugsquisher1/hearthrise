#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/tool-icons.mjs — THE NINE TRADE TOOLS, THEIR HAFT AND THE THREE FITTINGS, DRAWN BY RULE (09-crafting 4.19 and 4.20, 2026-12-23)
//
// STAND-INS for the Art Director: the tools are dark behind hr_flags work_benches, and each is replaced by a generated pick when there are
// generations for them. One family: iron on oak, on the up-right diagonal, the working end at the top. A tool is a list of polygons
// in pixel space, each a material and a depth: the lit rim is where the shape meets air at its upper left, the dark rim at its lower
// right, the body between. Every colour is an entry of hr-world-56-v2, binary alpha, 32x32, a 1 px #0b0a0c outline.
// tests/pixel-icons.mjs rule `drawn` holds the files to this script: edit the script and rerun it, never the PNG.
//
//   node tools/world-art/tool-icons.mjs            write assets/icons-bundle/pixel/items/<id>.png
//   node tools/world-art/tool-icons.mjs --out <d>  write to a folder instead (a preview)
// ════════════════════════════════════════════════════════════════════════
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodePNG } from './png.mjs';
import { toImage } from './arrowhead-icons.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const DEFAULT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'icons-bundle', 'pixel', 'items');
const K = '#0b0a0c';
/* dark, mid, lit, top */
const RAMP = Object.freeze({
  iron: ['#2c2e33', '#4a4d54', '#6e727a', '#969aa1'],
  edge: ['#4a4d54', '#969aa1', '#969aa1', '#c4ccd2'],
  oak: ['#3d2a1d', '#553a26', '#7a4f26', '#a8743a'],
  cord: ['#4f4e52', '#6a6865', '#8a867d', '#8a867d'],
  leather: ['#2a1c14', '#3d2a1d', '#553a26', '#6e4c30'],
  copper: ['#7a4f26', '#a8743a', '#cfa25c', '#ffd36a'],
  strap: ['#553a26', '#6e4c30', '#8a6440', '#a88457'],
  whisker: ['#8a867d', '#c9bfa0', '#e6dcbc', '#e6dcbc'],
});

/** A bar from (x0, y0) to (x1, y1), `w` wide: the haft, a tang, a blade's spine. */
const bar = (mat, x0, y0, x1, y1, w) => {
  const l = Math.hypot(x1 - x0, y1 - y0), nx = (-(y1 - y0) / l) * (w / 2), ny = ((x1 - x0) / l) * (w / 2);
  return { mat, pts: [[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]] };
};
const poly = (mat, ...pts) => ({ mat, pts });
const box = (mat, x, y, r) => poly(mat, [x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]);
const buckle = (x, y) => [bar('strap', x - 4.5, y - 4.5, x + 4.5, y + 4.5, 2.4), box('copper', x, y, 3), box('leather', x, y, 1)];
const haft = (x0 = 4, y0 = 28, x1 = 24, y1 = 8) => bar('oak', x0, y0, x1, y1, 3.6);

const SHAPES = Object.freeze({
  tool_haft: [bar('oak', 5, 27, 24, 8, 4.6), bar('oak', 23, 9, 28, 4, 3)],
  pickaxe: [haft(), poly('iron', [7, 6], [14, 3.5], [22, 5], [27, 10], [28.5, 18], [26, 25], [24.5, 17], [21, 11], [15, 7.5]), bar('iron', 20, 12, 25, 7, 6)],
  woodcutters_axe: [haft(5, 29, 25, 5), poly('iron', [14, 9], [19, 5], [25, 11], [20, 16]), poly('edge', [14, 9], [16, 11], [12, 19], [5, 17], [8, 9])],
  fishing_rod: [bar('oak', 3, 29, 12, 20, 4), bar('oak', 11, 21, 27, 4, 2.2), bar('iron', 11, 24, 15, 24, 4), bar('cord', 27.5, 4, 27.5, 21, 1.1), poly('iron', [27, 20], [29, 20], [29, 26], [24, 26], [24, 23], [25.4, 23], [25.4, 24.6], [27, 24.6])],
  hoe: [haft(8, 30, 26, 6), bar('iron', 26, 7, 16, 4, 3.2), poly('edge', [14, 2], [19, 4], [13, 19], [3, 15])],
  kitchen_knife: [bar('oak', 4, 28, 12, 20, 4.6), poly('iron', [10, 18], [14, 22], [17, 21], [12, 16]), poly('edge', [12, 16], [26, 3], [28.5, 4], [27, 12], [17, 22])],
  smithing_hammer: [haft(5, 28, 22, 11), poly('iron', [12, 8], [18, 2], [29, 13], [23, 19])],
  handsaw: [poly('edge', [3, 24], [20, 5], [26, 11], [25, 14], [23, 14], [22, 17], [20, 17], [19, 20], [17, 20], [16, 23], [14, 23], [13, 26], [11, 26], [10, 29], [8, 29], [7, 28]), poly('oak', [19, 6], [24, 2], [30, 8], [26, 13], [23.6, 10.6], [26, 8], [24, 6], [21.4, 8.4])],
  stone_chisel: [bar('oak', 19, 13, 27, 5, 6.4), bar('iron', 17, 15, 20, 12, 7), bar('iron', 9, 23, 18, 14, 3.8), poly('edge', [4, 24], [9, 20], [12, 23], [8, 28])],
  buckled_grip: [bar('leather', 5, 27, 26, 6, 10), bar('iron', 4, 23, 9, 28, 3), bar('iron', 23, 4, 28, 9, 3), ...buckle(12, 20), ...buckle(20, 12)],
  copper_gauge: [poly('copper', [4, 4], [10, 4], [10, 22], [28, 22], [28, 28], [4, 28]), ...[7, 11, 15].map((y) => poly('leather', [7, y], [10, y], [10, y + 1], [7, y + 1])), ...[14, 18, 22].map((x) => poly('leather', [x, 22], [x + 1, 22], [x + 1, 25], [x, 25]))],
  marking_brush: [bar('oak', 12, 20, 27, 5, 3), bar('iron', 9.5, 22.5, 14, 18, 5), poly('whisker', [8, 19], [13, 24], [9, 28], [3, 29], [4, 23])],
  graver: [poly('oak', [20, 7], [24, 4], [28, 8], [25, 12], [20, 15], [17, 12]), bar('iron', 16.5, 15.5, 19.5, 12.5, 4.6), bar('edge', 5, 27, 17, 15, 2.4)],
});

const inside = (pts, x, y) => {
  let r = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) r = !r;
  }
  return r;
};

/** The finished grid for a tool: its parts in order, each rimmed over the ones before it, then the outline. */
export function drawGrid(id) {
  const g = Array.from({ length: 32 }, () => Array(32).fill(null));
  for (const { mat, pts } of SHAPES[id]) {
    const [dark, mid, lit, top] = RAMP[mat];
    const m = (x, y) => x > 0 && y > 0 && x < 31 && y < 31 && inside(pts, x + 0.5, y + 0.5);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      if (!m(x, y)) { if (g[y][x] && (m(x - 1, y) || m(x, y - 1))) g[y][x] = K; continue; }   // a part's shadow line on what it crosses
      const up = !m(x - 1, y) || !m(x, y - 1), down = !m(x + 1, y) || !m(x, y + 1);
      const grain = mat === 'oak' && (x * 3 + y * 5) % 11 === 0;
      g[y][x] = up && down ? lit : up ? top : down ? dark : grain ? dark : m(x - 2, y) && m(x, y - 2) ? mid : lit;
    }
  }
  const out = g.map((r) => r.slice());
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    if (!g[y][x] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy] && g[y + dy][x + dx] && g[y + dy][x + dx] !== K)) out[y][x] = K;
  }
  return out;
}

/** id -> () => the icon's grid. */
export const DRAW = Object.freeze(Object.fromEntries(Object.keys(SHAPES).map((id) => [id, () => drawGrid(id)])));

if (isMain(import.meta.url)) {
  const i = process.argv.indexOf('--out'), dir = i > 0 ? process.argv[i + 1] : DEFAULT_DIR;
  mkdirSync(dir, { recursive: true });
  for (const [id, fn] of Object.entries(DRAW)) writeFileSync(join(dir, id + '.png'), encodePNG(toImage(fn())));
  console.log('tool-icons: wrote ' + Object.keys(DRAW).length + ' icons to ' + dir);
}
