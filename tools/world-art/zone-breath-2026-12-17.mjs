#!/usr/bin/env node
// tools/world-art/zone-breath-2026-12-17.mjs — a standing monster of the six grounds (and of Bellstone Cut, 2026-12-18) that drew fewer than three poses on a facing breathes.
// holdLegs (idle-legs.mjs) keeps the legs on the still, so a clip that only moved the legs came out as one or two drawings
// (tests/world-assets.mjs [live]). Such a row becomes [still, a, b, a]: a its own second pose (or the still with its chest a pixel
// down), b the pose with everything above the waist a pixel down. Whole pixels of the drawing only: no colour and no generation.
//   node tools/world-art/zone-breath-2026-12-17.mjs   (then build.mjs --set <set>; a second run changes nothing)
// mutant-anchors: none — a one-shot importer; tests/world-assets.mjs [live] judges its sheets
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePNG, encodePNG, crop, blit } from './png.mjs';
import { openManifest } from '../../src/data/world/art-budget.js';

const SETS = { tanfolk: 'pit_rat tanyard_flesher hide_slinger yard_bull mother_brannock', kilnfolk: 'kiln_mote lime_burner chalk_golem quicklime_wight the_burnmaster',
  mossfolk: 'turf_imp bog_soldier marsh_light moss_hag peat_brute old_sallow', delvefolk: 'kobold_delver kobold_lamper blue_cap cobalt_beetle vein_creeper gaffer_nibb',
  charfolk: 'soot_devil dead_collier reek char_oak smolder', gallowfolk: 'gibbet_crow resurrection_woman hangman_crale',
  bellstone: 'cut_jackdaw turncoat_bowman' };
const POSES = 3;

/** `img` with rows `top`..`low` moved a pixel down (row `low` is covered). */
function settle(img, low) {
  const out = { width: img.width, height: img.height, data: Buffer.from(img.data) }, w = img.width * 4;
  for (let y = low; y >= 0; y--) for (let i = 0; i < w; i++) out.data[y * w + i] = y ? img.data[(y - 1) * w + i] : 0;
  return out;
}
const key = (im) => Buffer.from(im.data).toString('latin1');

for (const [set, ids] of Object.entries(SETS)) {
  const atlas = openManifest(JSON.parse(readFileSync(`assets/world/atlas-${set}.json`, 'utf8')));
  for (const id of ids.split(' ')) {
    const sc = JSON.parse(readFileSync(`art/world/${set}/${id}.json`, 'utf8')), file = `art/world/${set}/${sc.source}`;
    const sheet = decodePNG(readFileSync(file)), [fw, fh] = atlas.sprites[id].frame, idle = sc.anims[0], done = [];
    if (idle.name !== 'idle') throw new Error(id + ': its first clip is not the idle');
    Object.entries(idle.dirs).forEach(([d, n], row) => {
      const f = Array.from({ length: n }, (_, i) => crop(sheet, i * fw, row * fh, fw, fh));
      if (n !== 4 || new Set(f.map(key)).size >= POSES) return;
      const rows = Array.from({ length: fh }, (_, y) => y).filter((y) => { for (let x = 0; x < fw; x++) if (f[0].data[(y * fw + x) * 4 + 3] >= 128) return true; return false; });
      const top = rows[0], tall = rows.length, waist = top + Math.round(tall * 0.55), neck = top + Math.round(tall * 0.3);
      const own = f.find((x) => key(x) !== key(f[0]));
      const a = own || settle(f[0], neck), b = settle(own || f[0], waist);
      [f[0], a, b, a].forEach((im, i) => blit(sheet, im, 0, 0, fw, fh, i * fw, row * fh));
      done.push(d);
    });
    if (done.length) { writeFileSync(file, encodePNG(sheet)); console.log(`  ✓ ${set}/${id}: breathes facing ${done.join(', ')}`); }
  }
}
