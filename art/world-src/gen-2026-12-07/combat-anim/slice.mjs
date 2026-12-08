// art/world-src/gen-2026-12-07/combat-anim/slice.mjs — cuts the PixelLab review sheets (sheets/A-D.png, one clip facing a row,
// 48 px cells, joined by pixelart_workbench) into raw frame folders <clip>/<facing>/<i>.png for tools/world-art/hunt-clips.mjs.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePNG, encodePNG, crop } from '../../../../tools/world-art/png.mjs';
const R = dirname(fileURLToPath(import.meta.url));
const plan = {
  A: [['knight-guard', 'south', 7], ['ranger-aim', 'south', 9], ['berserker-skill-r1', 'south', 9]],
  B: [['knight-guard', 'east', 7], ['knight-guard', 'north', 7], ['knight-guard', 'west', 7], ['ranger-aim', 'north', 9], ['ranger-aim', 'east', 9], ['ranger-aim', 'west', 9],
    ['berserker-skill-r1', 'east', 9], ['berserker-skill-r1', 'north', 9], ['berserker-skill-r1', 'west', 9], ['berserker-attack-r1', 'south', 9]],
  C: [['berserker-skill', 'east', 9], ['berserker-skill', 'north', 9], ['berserker-skill', 'west', 9], ['berserker-attack', 'south', 9],
    ['druid-skill', 'south', 9], ['druid-skill', 'east', 9], ['druid-skill', 'north', 9], ['druid-skill', 'west', 9], ['druid-hit', 'east', 7], ['druid-hit', 'north', 7]],
  D: [['witch-skill', 'south', 9], ['witch-skill', 'east', 9], ['witch-skill', 'north', 9], ['witch-skill', 'west', 9],
    ['sorcerer-skill', 'south', 9], ['sorcerer-skill', 'east', 9], ['sorcerer-skill', 'north', 9], ['sorcerer-skill', 'west', 9]],
  E: [['ranger-aim2', 'south', 9], ['ranger-aim2', 'north', 9]],
};
for (const [s, rows] of Object.entries(plan)) {
  const im = decodePNG(readFileSync(join(R, 'sheets', s + '.png')));
  rows.forEach(([clip, dir, n], r) => {
    const d = join(R, clip, dir); mkdirSync(d, { recursive: true });
    for (let i = 0; i < n; i++) writeFileSync(join(d, i + '.png'), encodePNG(crop(im, i * 48, r * 48, 48, 48)));
  });
}
