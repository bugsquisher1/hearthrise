#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/cache-icons.mjs — THE GROUND CACHES' ICONS, CUT FROM THE WORLD'S OWN CONTAINERS (lane/hunt-drops-3, 2026-12-20).
//
// Each open ground's sealed cache (src/data/ground-caches.js) is a container that already stands in the world: the art picks of art/world-src,
// the same paint the scenes use. This cuts one out of its pick (`cut`: x, y, w, h, the ground it stands on left behind), fits it into 32x32
// (each kept pixel the source pixel that fills most of it, so no color is ever mixed), snaps it to the locked palette and, for a chest two
// grounds share, dyes it into a ramp of that palette (step-tier-icons.mjs RAMPS).
// pixel-icons.mjs's `drawn` rule holds each file to what this draws: edit this script and rerun it, never the PNG.
//
//   node tools/world-art/cache-icons.mjs     write its PNGs into assets/icons-bundle/pixel/items/
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from '../../tests/_is-main.mjs';
import { decodePNG, encodePNG, createImage } from './png.mjs';
import { lock } from './lock.mjs';
import { RAMPS } from './step-tier-icons.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = join(ROOT, 'art', 'world-src');
const DIR = join(ROOT, 'assets', 'icons-bundle', 'pixel', 'items');
const N = 32;
const CHEST = 'gen-2026-12-05/d3/picks/hf_toll_chest.png', CHEST_CUT = [17, 13, 32, 33];

/* `ramp` dyes the wood and leaves the iron; a cut that stands on drawn ground loses it (bare: from the cut's edge up to the thing's own outline) */
const row = (file, cut = null, ramp = null) => Object.freeze({ file, cut, ramp });
const ROWS = Object.freeze({
  mill_cellar: row('gen-2026-12-05/d6-props/picks/mc_cracked_jar.png'),
  millrace_sewer: row(CHEST, CHEST_CUT, 'eelskin'),
  meadowbrook_thicket: row('gen-2026-12-05/d3/picks/hf_looted_trunk.png'),
  coppercap_warrens: row('gen-2026-12-05/d7/batch2/picks/cw_dice_crate.png'),
  mosslight_glade: row('gen-2026-12-14/ash_gardens/picks/props/ag_seed_sacks.png'),
  wickstead: row('gen-2026-12-05/d6-props/picks/mc_flour_barrel.png'),
  ash_gardens: row('gen-2026-12-14/ash_gardens/picks/props/ag_broken_urn.png'),
  bellstone_cut: row('gen-2026-12-14/bellstone/props/picks/bc_arms_crate.png'),
  charwood: row('gen-2026-12-14/charwood/picks/props/cw_coal_sacks.png'),
  cobalt_delvings: row('gen-2026-12-14/cobalt_delvings/picks/props/cd_powder_keg.png'),
  gallowgate: row('gen-2026-12-14/gallowgate/picks/props/gg_broken_coffin.png'),
  hasks_ford: row(CHEST, CHEST_CUT),
  krells_hold: row(CHEST, CHEST_CUT, 'cobalt'),
  lime_kilns: row('gen-2026-12-14/lime_kilns/picks/props/lk_quench_barrel.png'),
  muster_barrows: row('gen-2026-12-05/d3/picks/mb_grave_urn.png'),
  pyre_field: row(CHEST, CHEST_CUT, 'ember'),
  sallow_moss: row('gen-2026-12-14/sallow_moss/picks/props/sm_willow_basket.png'),
  the_icehouse: row('gen-2026-12-14/the_icehouse/picks/props/ih_frozen_barrel.png'),
  the_slake: row('gen-2026-12-05/d7/batch1/picks/sw_smuggler_crates.png'),
  the_tanyards: row(CHEST, CHEST_CUT, 'cerecloth'),
});

/* the opaque box of `img` inside `cut` */
function boxOf(img, cut) {
  const [cx, cy, cw, ch] = cut || [0, 0, img.width, img.height];
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (let y = cy; y < Math.min(img.height, cy + ch); y++) for (let x = cx; x < Math.min(img.width, cx + cw); x++) {
    if (img.data[(y * img.width + x) * 4 + 3] < 128) continue;
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  return [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
}

/* clear the ground a cut stands on: each column from the foot up and each row from its two ends in, as far as the dark outline */
function bare(img, [cx, cy, cw, ch]) {
  const at = (x, y) => (y * img.width + x) * 4, dark = (i) => img.data[i + 3] && img.data[i] + img.data[i + 1] + img.data[i + 2] < 100;
  const gone = new Set();
  const walk = (list) => { for (const i of list) { if (dark(i)) return; gone.add(i); } };
  for (let x = cx; x < cx + cw; x++) walk(Array.from({ length: ch }, (_, k) => at(x, cy + ch - 1 - k)));
  for (let y = cy; y < cy + ch; y++) { const r = Array.from({ length: cw }, (_, k) => at(cx + k, y)); walk(r); walk(r.slice().reverse()); }
  for (const i of gone) img.data[i + 3] = 0;
  /* what is left loose on the ground (a coin, a pebble) goes too: only the largest joined shape stays */
  const shapes = [], been = new Set();
  for (let y = cy; y < cy + ch; y++) for (let x = cx; x < cx + cw; x++) {
    const shape = [], todo = [[x, y]];
    while (todo.length) {
      const [px, py] = todo.pop(), i = at(px, py);
      if (px < cx || py < cy || px >= cx + cw || py >= cy + ch || been.has(i) || !img.data[i + 3]) continue;
      been.add(i); shape.push(i);
      todo.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
    }
    if (shape.length) shapes.push(shape);
  }
  for (const s of shapes.sort((a, b) => b.length - a.length).slice(1)) for (const i of s) img.data[i + 3] = 0;
}

/** One cache's 32x32 icon. */
export function draw({ file, cut, ramp }) {
  const img = lock(decodePNG(readFileSync(join(SRC, file))), 'native');
  if (cut) bare(img, cut);
  const [bx, by, bw, bh] = boxOf(img, cut), k = Math.max(1, Math.max(bw, bh) / N);
  const w = Math.min(N, Math.round(bw / k)), h = Math.min(N, Math.round(bh / k)), ox = Math.floor((N - w) / 2), oy = Math.floor((N - h) / 2);
  const out = createImage(N, N);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    /* the source pixels this one covers, each by its share of it; the largest share of one color wins, empty among them */
    const share = new Map();
    const xa = bx + x * k, xb = Math.min(bx + bw, xa + k), ya = by + y * k, yb = Math.min(by + bh, ya + k);
    for (let sy = Math.floor(ya); sy < Math.ceil(yb); sy++) for (let sx = Math.floor(xa); sx < Math.ceil(xb); sx++) {
      const at = (sy * img.width + sx) * 4, a = (Math.min(xb, sx + 1) - Math.max(xa, sx)) * (Math.min(yb, sy + 1) - Math.max(ya, sy));
      if (!(a > 0)) continue;
      const key = img.data[at + 3] < 128 ? '' : [img.data[at], img.data[at + 1], img.data[at + 2]].join();
      share.set(key, (share.get(key) || 0) + a);
    }
    const best = [...share.entries()].sort((p, q) => q[1] - p[1] || (p[0] < q[0] ? -1 : 1))[0];
    if (!best || best[0] === '') continue;
    const at = ((oy + y) * N + ox + x) * 4, rgb = best[0].split(',').map(Number);
    for (let c = 0; c < 3; c++) out.data[at + c] = rgb[c];
    out.data[at + 3] = 255;
  }
  return ramp ? dyed(out, RAMPS[ramp]) : out;
}

/* the wood's colors (warm: red well over blue) take the ramp's color of the same rank, dark to light; iron and outline stay */
function dyed(img, ramp) {
  const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
  const seen = new Map();
  const wood = (i) => img.data[i + 3] && img.data[i] - img.data[i + 2] > 18;
  for (let i = 0; i < img.data.length; i += 4) if (wood(i)) seen.set([img.data[i], img.data[i + 1], img.data[i + 2]].join(), lum(img.data[i], img.data[i + 1], img.data[i + 2]));
  const rank = [...seen.entries()].sort((a, b) => a[1] - b[1]).map(([c]) => c);
  const to = ramp.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
  for (let i = 0; i < img.data.length; i += 4) {
    if (!wood(i)) continue;
    const n = rank.indexOf([img.data[i], img.data[i + 1], img.data[i + 2]].join());
    const c = to[Math.round((n / Math.max(1, rank.length - 1)) * (to.length - 1))];
    for (let k = 0; k < 3; k++) img.data[i + k] = c[k];
  }
  return img;
}

/** id -> () => the icon. */
export const DRAW = Object.freeze(Object.fromEntries(Object.entries(ROWS).map(([g, r]) => ['cache_' + g, () => draw(r)])));

if (isMain(import.meta.url)) {
  for (const [id, fn] of Object.entries(DRAW)) writeFileSync(join(DIR, id + '.png'), encodePNG(fn()));
  console.log('cache-icons: wrote ' + Object.keys(DRAW).length + ' icons');
}
