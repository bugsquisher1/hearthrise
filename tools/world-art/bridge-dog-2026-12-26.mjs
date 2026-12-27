#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/bridge-dog-2026-12-26.mjs — THE TOWN DOG AT THE GREAT BRIDGE → art/world/townsfolk/folk_dog.
//
//   node tools/world-art/bridge-dog-2026-12-26.mjs      then build.mjs --set townsfolk, tests/world-assets.mjs, tests/town-moments.mjs
//
// Tyler 2026-12-26: "what would be funny is if sometimes they tripped over a dog and fell into the river". A town dog, never an enemy
// (his ruling of 12-15 keeps dogs out of the hunts). No generation: the hound drawn on 2026-11-09 and never used since, its charcoal coat
// repainted a warm brown, its collar, tag and tongue kept. Its walk and its panting idle only: it is never struck and never falls.
// Repeatable: every pixel is a function of art/world-src/gen-2026-11-09b/b7-pyre-bodies/lurcher.
// ════════════════════════════════════════════════════════════════════════
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { ROOT } from './build.mjs';
import { decodePNG, encodePNG } from './png.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const SRC = join(ROOT, 'art/world-src/gen-2026-11-09b/b7-pyre-bodies/lurcher');
const FACING = ['south', 'east', 'north', 'west', 'south-east', 'south-west', 'north-east', 'north-west'];
/* the coat by how light the charcoal was: up to this brightness, this brown */
const COAT = [[22, '#0b0a0c'], [46, '#2a1c14'], [62, '#553a26'], [74, '#6e4c30'], [88, '#8a6440'], [104, '#a88457'], [256, '#c49a5c']];
const RAMPS = 'shadow,earth,blood,torch,gold,skin,bone';

/** A frame with its gray coat repainted; what has a color of its own (the collar, the tag, the tongue, the eyes) stays. */
function brown(file) {
  const im = decodePNG(readFileSync(file)), d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const hi = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2]);
    if (hi - lo > 34) continue;
    const to = COAT.find(([up]) => (hi + lo) / 2 < up)[1];
    for (let k = 0; k < 3; k++) d[i + k] = parseInt(to.slice(1 + k * 2, 3 + k * 2), 16);
  }
  return encodePNG(im);
}

function run(argv) {
  const r = spawnSync(process.execPath, [join(ROOT, 'tools/world-art/port-pixellab.mjs'), ...argv], { cwd: ROOT, encoding: 'utf8' });
  process.stdout.write(r.stdout || '');
  if (r.status !== 0) throw new Error(argv[0] + ': ' + (r.stderr || 'exit ' + r.status));
}

if (isMain(import.meta.url)) {
  const stage = mkdtempSync(join(tmpdir(), 'hr-dog-'));
  try {
    for (const f of FACING) {
      writeFileSync(join(stage, f + '.png'), brown(join(SRC, f + '.png')));
      for (const clip of ['walk', 'idle']) {
        mkdirSync(join(stage, clip, f), { recursive: true });
        readdirSync(join(SRC, clip, f)).filter((n) => n.endsWith('.png')).sort().forEach((n, i) => writeFileSync(join(stage, clip, f, clip === 'walk' ? i + '.png' : n), brown(join(SRC, clip, f, n))));
      }
    }
    run(['unit', '--set', 'townsfolk', '--id', 'folk_dog', '--class', 'hound', '--dir', stage, '--object', '997e815e-6954-401c-8fc9-7e677848023a', '--name', 'the town dog', '--ramps', RAMPS,
      '--note', 'The hound of gen-2026-11-09b, its coat repainted brown (tools/world-art/bridge-dog-2026-12-26.mjs). No generation.']);
    run(['idle', '--set', 'townsfolk', '--id', 'folk_dog', '--clip', join(stage, 'idle')]);
  } finally { rmSync(stage, { recursive: true, force: true }); }
}
