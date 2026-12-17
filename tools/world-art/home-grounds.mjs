#!/usr/bin/env node
// tools/world-art/home-grounds.mjs — THE BIGGER HOMES, GROWN FROM THE COTTAGE'S OWN PAINTED GROUND (lane/art-gen 2026-12-07).
//
//   node tools/world-art/home-grounds.mjs            write each tier's ground (art/world/homes/home_<tier>_ground.png + .json)
//   node tools/world-art/home-grounds.mjs --check    exit 1 when a written ground differs from what the cottage grows into
//
// Tyler 2026-12-07 ("are we planning to upgrade the visual of the house when people do upgrades?"): every property rung showed the
// cottage. Each rung's home is the cottage map d6574fe2 (cottage_ground) STRETCHED: whole 32 px columns and rows of its paint are
// repeated where the paint is the same along the stretch, so nothing is redrawn, scaled or recoloured and every seam is the cottage's
// own. Column 6 runs through the house's plank floor and its north and south walls, column 19 through the open grass and the yard's
// dirt, column 0 through the west grass, row 5 through the house's floor, the lane and the grass. Repeating them makes the house wider
// and deeper, the yard wider and the grounds bigger, one rung at a time. The map rows (src/data/world/maps/home_<tier>.js) and the
// room layouts (src/data/world/house-layouts.js) read the same stretch through `homeStretch` below.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePNG, encodePNG, createImage, blit } from './png.mjs';
import { HOME_STRETCH, stretchAxis } from '../../src/data/world/home-stretch.js';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const COTTAGE = join(ROOT, 'art', 'world', 'cottage');
const SET = join(ROOT, 'art', 'world', 'homes');   // a set of its own, fetched only when a bigger home is entered (atlas-sets.js PLACE_SETS)
const T = 32;
const SRC = join(ROOT, 'art', 'world-src', 'gen-2026-12-05', 'd7');

/* THE PAINTED HOMES (coordinator's visual gate 2026-12-07: a stretched cottage reads as a barn, not a manor or a keep). Each is its own
   PixelLab Map Workshop map on the cottage's tileset family (grass, the dark wall cap and its brick face, plank floor, grey flagstone,
   dirt path: the same tilesets, palette and 32 px grid), stitched from full-scale view_map renders. A doorway through a one-tile wall is
   a corner no tileset draws, so each door is the cottage's own doorway cells (cottage_ground column 8, rows 10-11: the wall's gap and
   the steps down its brick face) laid on the wall row and the face row below it, as the cottage's own were inpainted. */
export const HOME_PAINTED = Object.freeze([
  Object.freeze({ tier: 'manor', map: 'e62d3262-3e5e-4cd3-a6ca-2f417e5f72cc', size: [40, 22],
    crops: [[0, 0, 'manor/q00.png'], [20, 0, 'manor/q20.png'], [0, 11, 'manor/q011.png'], [20, 11, 'manor/q2011.png']], doors: [[8, 13], [19, 13]], edge: { top: 2, grass: [0, 0], foot: 1, dirt: [0, 21] } }),
  /* the Keep: a curtain wall two stones thick round a courtyard, the hall within it (a timber wing and a stone great hall); the gate
     through the curtain's south side is the Hold's gatehouse (kh_gatehouse, a placed sprite) */
  Object.freeze({ tier: 'keep', map: 'a5a814fd-ca06-4e45-85d4-58136e806950', size: [46, 28],
    crops: [[0, 0, 'keep/q00.png'], [23, 0, 'keep/q230.png'], [0, 15, 'keep/q015.png'], [23, 15, 'keep/q2315.png']], doors: [[10, 16], [22, 16]],
    /* the gate's three-cell passage: the courtyard's own grass cells laid through the curtain, so the open arch shows ground, not brick */
    patches: [[21, 18, 3, 2, 21, 21], [21, 18, 3, 2, 21, 23]], edge: { top: 0, foot: 1, dirt: [0, 27] } }),
]);

/** A painted home's ground: its renders stitched, the cottage's doorway laid on each door, its own cells laid on each patch [from x, y, w, h, to x, y]. */
export function paintGround(cottage, spec) {
  const [w, h] = spec.size, out = createImage(w * T, h * T);
  for (const [x, y, f] of spec.crops) { const im = decodePNG(readFileSync(join(SRC, f))); blit(out, im, 0, 0, im.width, im.height, x * T, y * T); }
  for (const [x, y] of spec.doors) blit(out, cottage, 8 * T, 10 * T, T, 2 * T, x * T, y * T);
  const own = createImage(out.width, out.height); own.data.set(out.data);
  for (const [sx, sy, pw, ph, dx, dy] of spec.patches || []) blit(out, own, sx * T, sy * T, pw * T, ph * T, dx * T, dy * T);
  /* open rows past its painted edges (`edge`: grass above, the road below), so the rows a taller window repeats hold no wall or verge */
  const { top, foot, grass, dirt } = spec.edge, H = h + top + foot, all = createImage(w * T, H * T);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < top; y++) blit(all, out, grass[0] * T, grass[1] * T, T, T, x * T, y * T);
    for (let y = H - foot; y < H; y++) blit(all, out, dirt[0] * T, dirt[1] * T, T, T, x * T, y * T);
  }
  blit(all, out, 0, 0, w * T, h * T, 0, top * T);
  return { img: all, w, h: H };
}

/* THE GROWN EDGES: row 0 carries the roof's outline and row 13 the verge's shadow, so their repeats past the cottage's own draw open
   ground instead: grass where the house's columns are, the lane as it runs, the road below. */
const HOUSE_COLS = [2, 13], GRASS = [0, 0], ROAD = [18, 12];
const cellOf = (c, rows, cy) => (rows[cy] === 0 && rows[cy + 1] === 0 && c >= HOUSE_COLS[0] && c <= HOUSE_COLS[1] ? GRASS : rows[cy] === 13 && rows[cy - 1] === 13 ? ROAD : [c, rows[cy]]);

/** The tier's ground: the cottage's cells laid out by the stretch. */
export function growGround(src, spec) {
  const cols = stretchAxis(src.width / T, spec.cols), rows = stretchAxis(src.height / T, spec.rows);
  const out = createImage(cols.length * T, rows.length * T);
  for (let cy = 0; cy < rows.length; cy++) for (let cx = 0; cx < cols.length; cx++) {
    const [fx, fy] = cellOf(cols[cx], rows, cy);
    for (let y = 0; y < T; y++) {
      const s = ((fy * T + y) * src.width + fx * T) * 4, d = ((cy * T + y) * out.width + cx * T) * 4;
      out.data.set(src.data.subarray(s, s + T * 4), d);
    }
  }
  return { img: out, w: cols.length, h: rows.length };
}

function sidecar(id, w, h, painted) {
  const tiles = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) tiles.push([x, y]);
  return { id, class: 'terrain', kind: 'fill', painted: true, style: 's1', material: 'terrain', source: id + '.png', lower: 'painted', upper: 'painted',
    tiles: { 1111: tiles }, cycle: [w, h],
    pixellab: painted ? { tool: 'view_map', map: painted.map, crops: painted.crops.map(([x, y]) => [x, y]) } : { tool: 'view_map', map: 'd6574fe2-984b-4a31-bcd1-3f61ac66441a', crops: [[0, 0]] },
    notes: painted ? 'PixelLab map ' + painted.map.slice(0, 8) + ' (the cottage tileset family) stitched from full-scale view_map renders by tools/world-art/home-grounds.mjs; its doors are the cottage doorway cells.'
      : 'The cottage ground (PixelLab map d6574fe2) stretched by tools/world-art/home-grounds.mjs: whole cells of its paint repeated, nothing redrawn.' };
}

if (isMain(import.meta.url)) {
  const check = process.argv.includes('--check');
  const src = decodePNG(readFileSync(join(COTTAGE, 'cottage_ground.png')));
  let bad = 0;
  for (const spec of [...HOME_STRETCH, ...HOME_PAINTED]) {
    const id = 'home_' + spec.tier + '_ground', painted = spec.crops ? spec : null;
    const { img, w, h } = painted ? paintGround(src, spec) : growGround(src, spec);
    const png = encodePNG(img), json = JSON.stringify(sidecar(id, w, h, painted), null, 2) + '\n';
    const pf = join(SET, id + '.png'), jf = join(SET, id + '.json');
    if (check) {
      const same = existsSync(pf) && existsSync(jf) && Buffer.from(decodePNG(readFileSync(pf)).data).equals(Buffer.from(img.data)) && readFileSync(jf, 'utf8').replace(/\r/g, '') === json;
      if (!same) { bad++; console.error('  ✗ ' + id + ' differs from the cottage stretched'); }
    } else { writeFileSync(pf, png); writeFileSync(jf, json); console.log('  ✓ ' + id + ' ' + w + 'x' + h); }
  }
  if (check) { if (bad) process.exit(1); console.log('home-grounds --check: ' + (HOME_STRETCH.length + HOME_PAINTED.length) + ' grounds match'); }
}
