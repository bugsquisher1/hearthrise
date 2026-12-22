// knight-east/plan.mjs (0 gens): lane/knight-east-art. The base knight's east swing led with the shield (Tyler, 2026-12-20);
// four v3 text rolls of a sword strike from the shipped east idle frame 0, same recipe as gen-2026-12-10c/clips. node plan.mjs > a1.json
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { decodePNG, encodePNG, crop } from '../../../../tools/world-art/png.mjs';
const R = new URL('../../../../', import.meta.url);
const ACTION = 'raises the sword in the right hand and swings it down and forward in a clear slash at the target in front, then returns to its stance, both feet planted. The shield stays held still against the body on the far side and never pushes forward. It stands side-on in profile the whole time, never turning toward the viewer. It keeps facing exactly the same direction the whole time, it never turns. A plain body animation with no impact flash and no effects at all: no sparks, no fire, no glow, no burst over the head, no motion lines, nothing new appears in the frame. The same colours throughout.';
const id = 'outfit_knight', f = 'e';
const sc = JSON.parse(readFileSync(new URL(`art/world/heroes/${id}.json`, R))), sheet = decodePNG(readFileSync(new URL(`art/world/heroes/${sc.source}`, R)));
const maxF = Math.max(...sc.anims.flatMap((a) => Object.values(a.dirs))), cw = sheet.width / maxF;
const rows = sc.anims.flatMap((a) => Object.keys(a.dirs).map((d) => [a.name, d])), ch = sheet.height / rows.length;
const r = rows.findIndex(([a, d]) => a === 'idle' && d === f);
mkdirSync(new URL(`stills/${id}/`, import.meta.url), { recursive: true });
writeFileSync(new URL(`stills/${id}/east.png`, import.meta.url), encodePNG(crop(sheet, 0, r * ch, cw, ch)));
const jobs = {};
for (let k = 1; k <= 4; k++) jobs[`${id}-attack-east-r${k}`] = { path: '/animate-with-text-v3', max: 4, out: `${id}/attack/east-r${k}`,
  body: { first_frame: { $file: `stills/${id}/east.png` }, action: ACTION, frame_count: 8, no_background: true } };
console.log(JSON.stringify({ conc: 4, jobs }, null, 1));
