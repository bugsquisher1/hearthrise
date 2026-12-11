// hero/plan.mjs (0 gens): lane/art-gen-1210. The five hero swing facings that fell back to a scripted pose because every roll grew a
// burst over the head (sweeps_coat n, flamebearer s n, emberkeeper s n). Rolled from the shipped idle frame 0, v3 text, then cleaned by
// gen-2026-12-09/morrow/clean.mjs (off-palette pixels and detached islands dropped). node plan.mjs > spec.json
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { decodePNG, encodePNG, crop } from '../../../../tools/world-art/png.mjs';
const R = new URL('../../../../', import.meta.url);
const NAME = { s: 'south', n: 'north' };
const WANT = [['heroes', 'outfit_sweeps_coat', 'n'], ['factionwear', 'outfit_flamebearer', 's'], ['factionwear', 'outfit_flamebearer', 'n'],
  ['factionwear', 'outfit_emberkeeper', 's'], ['factionwear', 'outfit_emberkeeper', 'n']];
const ACT = 'draws the right arm back in a clear windup, then punches hard straight forward at the target in front at full reach, then returns to its stance, both feet planted. It keeps facing exactly the same direction the whole time, it never turns. A plain body animation with no impact flash and no effects at all: no sparks, no fire, no glow, no burst over the head, no motion lines, nothing new appears in the frame. The same colours throughout.';
const jobs = {};
for (const [set, id, f] of WANT) {
  const sc = JSON.parse(readFileSync(new URL(`art/world/${set}/${id}.json`, R))), sheet = decodePNG(readFileSync(new URL(`art/world/${set}/${sc.source}`, R)));
  const maxF = Math.max(...sc.anims.flatMap((a) => Object.values(a.dirs))), cw = sheet.width / maxF;
  const rows = sc.anims.flatMap((a) => Object.keys(a.dirs).map((d) => [a.name, d])), ch = sheet.height / rows.length;
  const r = rows.findIndex(([a, d]) => a === 'idle' && d === f);
  mkdirSync(new URL(`stills/${id}/`, import.meta.url), { recursive: true });
  writeFileSync(new URL(`stills/${id}/${NAME[f]}.png`, import.meta.url), encodePNG(crop(sheet, 0, r * ch, cw, ch)));
  for (const k of [1, 2, 3]) jobs[`${id}-${NAME[f]}-r${k}`] = { path: '/animate-with-text-v3', max: 4, out: `${id}/attack/${NAME[f]}-r${k}`,
    body: { first_frame: { $file: `stills/${id}/${NAME[f]}.png` }, action: ACT, frame_count: 8, no_background: true } };
}
console.log(JSON.stringify({ conc: 12, jobs }, null, 1));
