#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/import-vfx-2026-12-06.mjs — THROWN SHOTS, ELEMENT HIT SPARKS AND DEATH BURSTS (art generation 2026-12-05, day 3).
//
//   node tools/world-art/import-vfx-2026-12-06.mjs           write art/world/vfx/<id>.{png,json} for every row of VFX_IMPORT
//   node tools/world-art/import-vfx-2026-12-06.mjs --check   exit 1 when a written source differs from a fresh one; write nothing
// Then: node tools/world-art/build.mjs --set vfx (the lock grades and snaps them onto the palette, the pack places them).
//
// Each row is PixelLab picks (art/world-src/gen-2026-12-05/d3/picks.json: the pick name -> its crop), one per frame, laid left to right
// on the frames' shared box (the union of their opaque pixels, so a burst never jumps between frames), anchored at its middle. Only
// what the hunt plays is imported (src/data/hunt-vfx.js names each id); a pick with no consumer stays in art/world-src.
// Left out on review (lane/hunt-atmosphere 12-06): hit_arcane (its last frame is empty, and nothing deals arcane), hit_holy and
// hit_water (no element), hit_crit (its burst frame kept its black box), death_bones (a skull-and-crossbones icon, not a burst),
// the death stills (one frame each), web_glob and ice_shard (no monster throws them). The near-empty last frames of dust and bones
// are dropped: a two-frame burst.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createImage, decodePNG, encodePNG, blit } from './png.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = join(ROOT, 'art', 'world-src', 'gen-2026-12-05');
const DIR = join(ROOT, 'art', 'world', 'vfx');

const shot = (pick) => ({ frames: [pick], fps: 12, loop: true, note: 'A thrown shot, flown from the thrower to its target (hunt-vfx.js PROJECTILE).' });
const burst = (pick, n, fps) => ({ frames: Array.from({ length: n }, (_, i) => pick + '_f' + (i + 1)), fps, loop: false });

/** sprite id -> its picks (frames in order), clip fps and loop. */
export const VFX_IMPORT = Object.freeze({
  fx_thrown_spear: shot('thrown_spear'), fx_thrown_spear_kobold: shot('thrown_spear_kobold'), fx_thrown_rock: shot('thrown_rock'),
  fx_bone_dart: shot('bone_dart'), fx_sling_stone: shot('sling_stone'), fx_thrown_hatchet: shot('thrown_hatchet'), fx_fire_pot: shot('fire_pot'),
  fx_throwing_knife: shot('throwing_knife'), fx_rusty_javelin: shot('rusty_javelin'), fx_slime_glob: shot('slime_glob'),
  fx_poison_spit: shot('poison_spit'), fx_bone_spear: shot('bone_spear'), fx_ember_bolt: shot('ember_bolt'),
  fx_hit_physical: burst('hit_physical', 3, 20), fx_hit_fire: burst('hit_fire', 3, 20), fx_hit_frost: burst('hit_frost', 3, 20), fx_hit_poison: burst('hit_poison', 3, 20),
  fx_death_dust: burst('death_dust', 2, 10), fx_death_slime: burst('death_slime', 3, 10), fx_death_ember: burst('death_ember', 3, 10), fx_death_wisp: burst('death_wisp', 3, 10),
});

/** One sprite's sheet and sidecar, from its picks. */
export function made(id, row) {
  const picks = JSON.parse(readFileSync(join(SRC, 'd3', 'picks.json'), 'utf8'));
  const ims = row.frames.map((p) => { if (!picks[p]) throw new Error(id + ': no pick ' + p); return decodePNG(readFileSync(join(SRC, picks[p]))); });
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (const im of ims) for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) {
    if (im.data[(y * im.width + x) * 4 + 3] < 128) continue;
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  if (x1 < 0) throw new Error(id + ': every frame is empty');
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  const sheet = createImage(w * ims.length, h);
  ims.forEach((im, i) => blit(sheet, im, x0, y0, w, h, i * w, 0));
  const side = {
    id, class: 'vfx', style: 's1', drawn: 'tools/world-art/import-vfx-2026-12-06.mjs', material: 'light', source: id + '.png',
    frame: [w, h], anchor_px: [Math.floor(w / 2), Math.floor(h / 2)], footprint: [1, 1],
    anims: [{ name: 'play', fps: row.fps, loop: row.loop, dirs: { s: ims.length } }],
    notes: (row.note ? row.note + ' ' : '') + 'PixelLab picks ' + row.frames.join(', ') + ' (art/world-src/gen-2026-12-05/d3/picks.json), imported by tools/world-art/import-vfx-2026-12-06.mjs.',
  };
  return { png: encodePNG(sheet), json: JSON.stringify(side, null, 2) + '\n' };
}

if (isMain(import.meta.url)) {
  const check = process.argv.includes('--check');
  const drift = [];
  for (const [id, row] of Object.entries(VFX_IMPORT)) {
    const m = made(id, row);
    const png = join(DIR, id + '.png'), json = join(DIR, id + '.json');
    if (check) {
      let same = false;
      try { same = readFileSync(json, 'utf8').replace(/\r\n/g, '\n') === m.json && Buffer.compare(readFileSync(png), m.png) === 0; } catch { same = false; }
      if (!same) drift.push(id);
    } else { writeFileSync(png, m.png); writeFileSync(json, m.json); }
  }
  if (check && drift.length) { console.error('import-vfx: differs from a fresh import: ' + drift.join(', ')); process.exit(1); }
  console.log('import-vfx: ' + Object.keys(VFX_IMPORT).length + ' sprites ' + (check ? 'match' : 'written'));
}
