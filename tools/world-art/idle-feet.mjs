#!/usr/bin/env node
// tools/world-art/idle-feet.mjs — A BODY AT REST KEEPS ITS FEET PLANTED (lane/run-in-place 2026-12-08, Tyler on v0.3.4: the town's
// carter "is just running in place").
//
// A PixelLab idle laid on its still can step: the carter's lifts one boot and then the other, so resting at his crates he marched on the
// spot, a walk cycle with no ground moving under it. Rule [step] (validate.mjs stepFindings, run by the build and tests/world-assets.mjs)
// names every upright unit whose idle moves one foot against the other. This holds such a sheet's legs on its still the way every hero's
// are held (idle-legs.mjs holdLegs: each idle frame takes the still's pixels from the knee down), so the body breathes from the waist up.
//
//   node tools/world-art/idle-feet.mjs     hold the legs of every source sheet [step] names, in every set; then node tools/world-art/build.mjs
// Idempotent: a held sheet steps no more, so a second run writes nothing. Mask and weapon-key sets are keys, never drawn: never read here.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { decodePNG, encodePNG } from './png.mjs';
import { ROOT, listSets, readSidecars, setGrid, framesOf } from './build.mjs';
import { stepFindings } from './validate.mjs';
import { holdLegs } from './idle-legs.mjs';
import { KEY_SETS } from '../../src/data/world/atlas-sets.js';
import { isMain } from '../../tests/_is-main.mjs';

/** Every source sheet whose idle steps: [{ set, file (the PNG), sc, grid, findings }]. */
export function steppingSheets(root = ROOT) {
  const out = [];
  for (const set of listSets(root)) {
    if (KEY_SETS[set]) continue;
    const grid = setGrid(root, set);
    for (const sc of readSidecars(root, set)) {
      if (!Array.isArray(sc.anims) || !sc.anims.some((a) => a.name === 'idle') || !sc.source) continue;
      const file = join(root, dirname(sc.file), sc.source);
      const { frames } = framesOf(sc, decodePNG(readFileSync(file)), grid);
      const findings = stepFindings({ id: sc.id, class: sc.class, anchor: sc.anchor_px, frames }, grid);
      if (findings.length) out.push({ set, file, sc, grid, findings });
    }
  }
  return out;
}

if (isMain(import.meta.url)) {
  let red = 0, wrote = 0;
  for (const { set, file, sc, grid, findings } of steppingSheets()) {
    /* holdLegs reads the base grid's knee (KNEE_ROWS art px): a sheet on another grid is held by hand, never guessed at */
    if (grid.scale !== 1) { red++; console.log(`  ✗ ${set}/${sc.id}: steps on the ${grid.id} grid; hold its legs by hand (${findings[0].detail})`); continue; }
    const cls = grid.classes[sc.class] || {};
    const [fw, fh] = sc.frame || cls.frame;
    const sheet = decodePNG(readFileSync(file));
    const moved = holdLegs(sheet, sc, fw, fh);
    writeFileSync(file, encodePNG(sheet));
    wrote++;
    console.log(`  ✓ ${set}/${sc.id}: ${moved} idle leg channel(s) held on the still (${findings.map((f) => f.detail.split(':')[0]).join(', ')})`);
  }
  console.log(red ? `idle-feet: ${red} sheet(s) to hold by hand` : `idle-feet: ${wrote} sheet(s) written; now node tools/world-art/build.mjs`);
  process.exit(red ? 1 : 0);
}
