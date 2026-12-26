// ════════════════════════════════════════════════════════════════════════
// tools/world-art/wheat-field.mjs — WICKSTEAD'S STANDING WHEAT (Tyler 2026-12-25: a small section of unharvested wheat, gently swaying; a weathered scarecrow).
// One drawn clump (art/world-src/gen-2026-12-26-polish/wick/wheat.png) laid in rows, the far ones first, the scarecrow among them, as one piece of FRAMES frames:
// the wind runs across the whole field, each stalk leaning more the higher it stands. Frame 0 is the field at rest (what Idle animations off shows).
//   node tools/world-art/wheat-field.mjs [--check]     then: node tools/world-art/build.mjs --set stead
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodePNG, encodePNG } from './png.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { hash2 } from './ground-finish.mjs';
import { rgb } from './stonework.mjs';

const SRC = 'art/world-src/gen-2026-12-26-polish/wick/', ID = 'wk_wheat_field', W = 168, H = 158, FRAMES = 8;
const LEAN = 2.2, WAVE = 112;   // px the ears lean at most; px from one crest of the wind to the next
/* the far rows a shade down, and the ears never brighter than a hero's gold */
const DULL = { '#dcae86': '#cfa25c', '#cfa25c': '#c49a5c' }, FAR = { '#dcae86': '#a88457', '#cfa25c': '#a8743a', '#c49a5c': '#a8743a', '#a8743a': '#8a6440', '#a88457': '#8a6440' };
const ROWS = 8, STEP = 14, SCARECROW = { x: 100, row: 4 };

function cut(file) {
  const { width: w, height: h, data: d } = decodePNG(readFileSync(join(ROOT, SRC, file)));
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] >= 128) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { w: x1 - x0 + 1, h: y1 - y0 + 1, at: (x, y) => { const p = ((y0 + y) * w + x0 + x) * 4; return d[p + 3] >= 128 ? '#' + [0, 1, 2].map((k) => d[p + k].toString(16).padStart(2, '0')).join('') : null; } };
}

export function field() {
  const wheat = cut('wheat.png'), man = cut('scarecrow.png'), out = Buffer.alloc(W * FRAMES * H * 4);
  for (let f = 0; f < FRAMES; f++) {
    const put = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) out.set([...rgb(c), 255].slice(0, 4), (y * W * FRAMES + f * W + x) * 4); };
    for (let r = 0; r < ROWS; r++) {
      const foot = H - 1 - (ROWS - 1 - r) * STEP, shade = r < 5 ? FAR : DULL, left = 3 + hash2(r, 1, 74) * 12 + (r === 0 ? 14 : 0), right = W - 4 - hash2(r, 2, 74) * 12 - (r < 2 ? 12 : 0);
      for (let k = -1; k < 4; k++) {
        const x0 = Math.round(k * (wheat.w - 8) - (r % 3) * 27 + hash2(k, r, 71) * 6), low = Math.round(hash2(k, r, 72) * 4), turned = hash2(k, r, 73) > 0.5;
        for (let y = 0; y < wheat.h; y++) for (let x = 0; x < wheat.w; x++) {
          const c = wheat.at(turned ? wheat.w - 1 - x : x, y), X = x0 + x;
          if (!c || X < left || X > right) continue;
          const up = 1 - y / wheat.h, gust = f === 0 ? 0 : Math.sin(2 * Math.PI * (f / FRAMES - X / WAVE)) + Math.sin(2 * Math.PI * X / WAVE);
          put(X + Math.round((LEAN / 2) * gust * up), foot - wheat.h + 1 + y + low - 4, shade[c] || c);
        }
      }
      if (r === SCARECROW.row) for (let y = 0; y < man.h; y++) for (let x = 0; x < man.w; x++) { const c = man.at(x, y); if (c) put(SCARECROW.x - (man.w >> 1) + x, foot - man.h + 1 + y + 6, c); }
    }
  }
  return { width: W * FRAMES, height: H, data: out };
}

const sidecar = {
  id: ID, class: 'building', style: 's1', material: 'native', source: ID + '.png', frame: [W, H], anchor_px: [W / 2, H - 1], footprint: [5, 4],
  anims: [{ name: 'idle', fps: 4, loop: true, dirs: { s: FRAMES } }],
  pixellab: { tool: 'create-image-pro-flash', image: 'gen-2026-12-26-polish/wick/note.json wheat, scarecrow' },
  notes: 'Wickstead\'s standing wheat and its scarecrow, laid and swayed by tools/world-art/wheat-field.mjs; pixels unscaled.',
};
const dir = join(ROOT, ART_DIR, 'stead'), img = field();
if (process.argv.includes('--check')) {
  const same = Buffer.compare(Buffer.from(decodePNG(readFileSync(join(dir, ID + '.png'))).data), img.data) === 0;
  console.log((same ? '✓' : '✗') + ' wheat-field: ' + ID + (same ? ' is this file\'s' : ' is not what this file draws: run it, then build.mjs --set stead'));
  process.exit(same ? 0 : 1);
}
writeFileSync(join(dir, ID + '.png'), encodePNG(img));
writeFileSync(join(dir, ID + '.json'), JSON.stringify(sidecar, null, 2) + '\n');
console.log('wheat-field: ' + ID + ' ' + W + 'x' + H + ', ' + FRAMES + ' frames');
