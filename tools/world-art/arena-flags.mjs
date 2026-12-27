// ════════════════════════════════════════════════════════════════════════
// tools/world-art/arena-flags.mjs — THE TWO FLAGS OF CAPTURE THE FLAG (2026-12-26): a pole and a waving cloth, green for the party on screen
// and red for the other (the colors of their names: src/hunt-view/scene.js), a flame sewn on each. Seen the same at a stand, on a back and on the sand.
//
// Every pixel by rule on hr-world-56-v2, nothing generated and nothing scaled.
//   node tools/world-art/arena-flags.mjs           writes art/world/arena/arena_flag_*.png and their sidecars (then build.mjs --set arena)
//   node tools/world-art/arena-flags.mjs --check   the committed art is this file's
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { isMain } from '../../tests/_is-main.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodePNG, encodePNG } from './png.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { rgb, VOID } from './stonework.mjs';

const W = 36, H = 54, FRAMES = 6, FPS = 7;
/* the pole's column, its foot, the cloth's top, length and depth */
const POLE = 7, FOOT = 52, TOP = 5, LONG = 25, DEEP = 17;
/* each cloth from its folds to its light, and the flame on it */
export const FLAGS = Object.freeze({
  arena_flag_green: Object.freeze({ cloth: ['#2c4a2c', '#3d6234', '#557a3e', '#73944c'], mark: '#e8c547' }),
  arena_flag_red: Object.freeze({ cloth: ['#5e1a1f', '#8e1f1f', '#8e1f1f', '#c23a2a'], mark: '#e8c547' }),
});
/* the flame, sewn in the middle of the cloth */
const FLAME = Object.freeze(['..#..', '..##.', '.###.', '##.##', '##.##', '.###.']);

/** One flag's sheet: its frames side by side, one wave of the cloth. */
export function paintFlag(id) {
  const { cloth, mark } = FLAGS[id], data = Buffer.alloc(W * FRAMES * H * 4);
  for (let f = 0; f < FRAMES; f++) {
    const px = Array.from({ length: H }, () => Array(W).fill(null)), put = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < H) px[y][x] = c; };
    for (let x = 0; x < LONG; x++) {
      /* the wave runs out along the cloth and grows on its way; what leans to the light is bright, what leans off it dark */
      const at = x / 4.4 - (f / FRAMES) * Math.PI * 2, reach = 0.4 + (x / LONG) * 1.9, lift = Math.round(Math.sin(at) * reach), lean = Math.cos(at) * Math.min(1, 0.35 + x / 12);
      const tail = Math.max(0, x - (LONG - 6)), tone = lean < -0.62 ? 3 : lean < 0.1 ? 2 : lean < 0.7 ? 1 : 0;
      for (let y = 0; y < DEEP; y++) {
        if (Math.abs(y - (DEEP - 1) / 2) < tail * 0.9) continue;           // the swallow tail
        const mx = x - 8, my = y - 5, sewn = my >= 0 && my < FLAME.length && FLAME[my][mx] === '#';
        put(POLE + 2 + x, TOP + y + lift, sewn ? mark : cloth[y === DEEP - 1 ? Math.max(0, tone - 1) : tone]);
      }
    }
    for (let y = TOP - 2; y <= FOOT; y++) { put(POLE, y, y % 9 === 4 ? '#6e4c30' : '#8a6440'); put(POLE + 1, y, '#3d2a1d'); }
    for (const [x, y, c] of [[POLE, TOP - 4, '#e8c547'], [POLE + 1, TOP - 4, '#a8743a'], [POLE, TOP - 3, '#cfa25c'], [POLE + 1, TOP - 3, '#7a4f26']]) put(x, y, c);
    /* the outline: every empty pixel beside a painted one */
    const own = px.map((r) => r.slice());
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!own[y][x] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => own[y + b] && own[y + b][x + a])) px[y][x] = VOID;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (px[y][x]) data.set([...rgb(px[y][x]).slice(0, 3), 255], (y * W * FRAMES + f * W + x) * 4);
  }
  return { width: W * FRAMES, height: H, data };
}

const sidecar = (id) => ({ id, class: 'part', style: 's1', material: 'native', source: id + '.png', frame: [W, H], anchor_px: [POLE + 1, FOOT + 1], footprint: [1, 1],
  anims: [{ name: 'idle', fps: FPS, loop: true, dirs: { s: FRAMES } }], drawn: 'tools/world-art/arena-flags.mjs', notes: 'A flag of Capture the Flag, painted by rule by tools/world-art/arena-flags.mjs: a waving swallow-tailed cloth with a flame sewn on it.' });

if (isMain(import.meta.url)) {
  const dir = join(ROOT, ART_DIR, 'arena'), check = process.argv.includes('--check'); let bad = 0;
  for (const id of Object.keys(FLAGS)) {
    const file = join(dir, id + '.png'), img = paintFlag(id);
    if (!check) { writeFileSync(file, encodePNG(img)); writeFileSync(join(dir, id + '.json'), JSON.stringify(sidecar(id), null, 2) + '\n'); console.log('arena-flags: ' + id + ' painted'); continue; }
    const same = Buffer.compare(Buffer.from(decodePNG(readFileSync(file)).data), img.data) === 0;
    if (!same) bad = 1;
    console.log(same ? '✓ arena-flags: ' + id + ' is this file\'s paint' : '✗ arena-flags: ' + id + '.png is not what this file paints: run it, then build.mjs --set arena');
  }
  process.exit(bad);
}
