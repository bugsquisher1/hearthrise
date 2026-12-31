#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/pup-art.mjs — THE WOLF PUP'S THREE SIZES, CUT FROM THE THICKET'S WOLVES (no generation, $0).
//
// The pup of the daily reward (src/data/pup.js) is the Gray Whelp, then the Gray Wolf, then the Dire Gray, standing and walking in all eight
// facings and nothing else. A set of its own, because a town with one pup in it would otherwise decode the Thicket's three 2048 px sheets.
//
//   node tools/world-art/pup-art.mjs           write art/world/pup/<id>.{png,json}
//   node tools/world-art/pup-art.mjs --check   exit 1 when a written source differs from this script (the Thicket's wolf was redrawn: run it)
// Then: node tools/world-art/build.mjs --set pup
// ════════════════════════════════════════════════════════════════════════
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crop, decodePNG, encodePNG, pixelHash } from './png.mjs';
import { CLASSES, FACINGS } from '../../src/data/world/art-budget.js';
import { isMain } from '../../tests/_is-main.mjs';

const ART = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'art', 'world');
const FROM = Object.freeze({ pup_1: 'gray_whelp', pup_2: 'gray_wolf', pup_3: 'dire_gray' }), CLIPS = Object.freeze(['idle', 'walk']);

/** Every file this tool writes, by name: an image, or a sidecar's text. */
export function outputs() {
  const out = {};
  for (const [id, wolf] of Object.entries(FROM)) {
    const s = JSON.parse(readFileSync(join(ART, 'forest', wolf + '.json'), 'utf8')), sheet = decodePNG(readFileSync(join(ART, 'forest', wolf + '.png')));
    const anims = s.anims.slice(0, CLIPS.length), [w, h] = CLASSES[s.class].frame;
    if (anims.map((a) => a.name).join() !== CLIPS.join()) throw new Error(wolf + ' no longer starts with its ' + CLIPS.join(' and '));
    const wide = Math.max(...anims.flatMap((a) => Object.values(a.dirs)));
    out[id + '.png'] = crop(sheet, 0, 0, w * wide, h * CLIPS.length * FACINGS.length);
    out[id + '.json'] = JSON.stringify({ ...s, id, source: id + '.png', anims, notes: `forest/${wolf}, standing and walking only; cut by tools/world-art/pup-art.mjs.` }, null, 2) + '\n';
  }
  return out;
}

if (isMain(import.meta.url)) {
  const check = process.argv.includes('--check'), stale = [];
  for (const [name, want] of Object.entries(outputs())) {
    const path = join(ART, 'pup', name), text = typeof want === 'string';
    if (existsSync(path) && (text ? readFileSync(path, 'utf8').replace(/\r\n/g, '\n') === want : pixelHash(decodePNG(readFileSync(path))) === pixelHash(want))) continue;
    stale.push(name);
    if (!check) { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, text ? want : encodePNG(want)); }
  }
  console.log(stale.length ? `${check ? 'stale' : 'wrote'}: ${stale.join(', ')}` : 'the pup matches the wolves it is cut from');
  process.exit(check && stale.length ? 1 : 0);
}
