#!/usr/bin/env node
// tools/world-art/home-grounds.mjs — THE BIGGER HOMES, GROWN FROM THE COTTAGE'S OWN PAINTED GROUND (lane/art-gen 2026-12-07).
//
//   node tools/world-art/home-grounds.mjs            write each tier's ground (art/world/cottage/home_<tier>_ground.png + .json)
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
import { decodePNG, encodePNG, createImage } from './png.mjs';
import { HOME_STRETCH, stretchAxis } from '../../src/data/world/home-stretch.js';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SET = join(ROOT, 'art', 'world', 'cottage');
const T = 32;

/** The tier's ground: the cottage's cells laid out by the stretch. */
export function growGround(src, spec) {
  const cols = stretchAxis(src.width / T, spec.cols), rows = stretchAxis(src.height / T, spec.rows);
  const out = createImage(cols.length * T, rows.length * T);
  for (let cy = 0; cy < rows.length; cy++) for (let cx = 0; cx < cols.length; cx++) {
    for (let y = 0; y < T; y++) {
      const s = ((rows[cy] * T + y) * src.width + cols[cx] * T) * 4, d = ((cy * T + y) * out.width + cx * T) * 4;
      out.data.set(src.data.subarray(s, s + T * 4), d);
    }
  }
  return { img: out, w: cols.length, h: rows.length };
}

function sidecar(id, w, h) {
  const tiles = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) tiles.push([x, y]);
  return { id, class: 'terrain', kind: 'fill', painted: true, style: 's1', material: 'terrain', source: id + '.png', lower: 'painted', upper: 'painted',
    tiles: { 1111: tiles }, cycle: [w, h],
    pixellab: { tool: 'view_map', map: 'd6574fe2-984b-4a31-bcd1-3f61ac66441a', crops: [[0, 0]] },
    notes: 'The cottage ground (PixelLab map d6574fe2) stretched by tools/world-art/home-grounds.mjs: whole cells of its paint repeated, nothing redrawn.' };
}

if (isMain(import.meta.url)) {
  const check = process.argv.includes('--check');
  const src = decodePNG(readFileSync(join(SET, 'cottage_ground.png')));
  let bad = 0;
  for (const spec of HOME_STRETCH) {
    const id = 'home_' + spec.tier + '_ground';
    const { img, w, h } = growGround(src, spec);
    const png = encodePNG(img), json = JSON.stringify(sidecar(id, w, h), null, 2) + '\n';
    const pf = join(SET, id + '.png'), jf = join(SET, id + '.json');
    if (check) {
      const same = existsSync(pf) && existsSync(jf) && Buffer.from(decodePNG(readFileSync(pf)).data).equals(Buffer.from(img.data)) && readFileSync(jf, 'utf8').replace(/\r/g, '') === json;
      if (!same) { bad++; console.error('  ✗ ' + id + ' differs from the cottage stretched'); }
    } else { writeFileSync(pf, png); writeFileSync(jf, json); console.log('  ✓ ' + id + ' ' + w + 'x' + h); }
  }
  if (check) { if (bad) process.exit(1); console.log('home-grounds --check: ' + HOME_STRETCH.length + ' grounds match'); }
}
