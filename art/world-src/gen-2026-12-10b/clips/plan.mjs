// clips/plan.mjs (0 gens): lane/art-gen-1210b. The swing and flinch facings the shipped sheets still lack (measured from art/world/*.json:
// a facing with no drawn clip plays the engine's 1 px recoil or the nearest facing): rolled from the shipped idle frame 0, v3 text, then
// cleaned by gen-2026-12-09/morrow/clean.mjs. node plan.mjs > spec.json
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { decodePNG, encodePNG, crop } from '../../../../tools/world-art/png.mjs';
const R = new URL('../../../../', import.meta.url);
const NAME = { s: 'south', e: 'east', n: 'north', w: 'west', se: 'south-east', sw: 'south-west', ne: 'north-east', nw: 'north-west' };
const SIDE = ' It stands side-on in profile the whole time, never turning toward the viewer.';
const STILL = ' It keeps facing exactly the same direction the whole time, it never turns. A plain body animation with no impact flash and no effects at all: no sparks, no glow, no burst, no motion lines, nothing new appears in the frame. The same colours throughout.';
const HIT = 'flinches from a blow: the whole body jolts back one pixel and dips, then settles back into its stance. Feet stay planted, hands and anything held stay where they are.';
const SWING = {
  lurcher: 'the lean hound crouches back, then lunges forward and snaps its jaws at the target in front, then recovers to its stance.',
  stoker: 'raises the heavy iron poker back over the shoulder in a clear windup, then swings it hard down and forward at the target in front, then returns to its stance, feet planted.',
  outfit_druid: 'draws the staff back in a clear windup, then thrusts it hard straight forward at the target in front at full reach, then returns to its stance, both feet planted.',
  outfit_sweeps_coat: 'draws the right arm back in a clear windup, then punches hard straight forward at the target in front at full reach, then returns to its stance, both feet planted.',
};
/* [set, id, clip, facing] */
export const WANT = [
  ['hunt', 'kobold_tosher', 'hit', 'ne'], ['vaultdead', 'keeper_dunn', 'hit', 'ne'], ['vaultliving', 'vault_leech', 'hit', 'ne'],
  ['vaultdead', 'bone_wall', 'hit', 'n'], ['pyrefolk', 'lurcher', 'attack', 'se'], ['pyrefolk', 'stoker', 'attack', 'w'],
  ['farheroes', 'outfit_druid', 'attack', 's'], ['heroes', 'outfit_sweeps_coat', 'attack', 'n'],
  ...['s', 'e', 'n', 'w', 'se', 'sw', 'ne', 'nw'].map((f) => ['holdkeep', 'lord_krell', 'hit', f]),
];
const ROLLS = Number(process.argv[2] || 2);
const jobs = {};
for (const [set, id, clip, f] of WANT) {
  const sc = JSON.parse(readFileSync(new URL(`art/world/${set}/${id}.json`, R))), sheet = decodePNG(readFileSync(new URL(`art/world/${set}/${sc.source}`, R)));
  const maxF = Math.max(...sc.anims.flatMap((a) => Object.values(a.dirs))), cw = sheet.width / maxF;
  const rows = sc.anims.flatMap((a) => Object.keys(a.dirs).map((d) => [a.name, d])), ch = sheet.height / rows.length;
  const r = rows.findIndex(([a, d]) => a === 'idle' && d === f);
  mkdirSync(new URL(`stills/${id}/`, import.meta.url), { recursive: true });
  writeFileSync(new URL(`stills/${id}/${NAME[f]}.png`, import.meta.url), encodePNG(crop(sheet, 0, r * ch, cw, ch)));
  const action = (clip === 'hit' ? HIT : SWING[id]) + (f === 'e' || f === 'w' ? SIDE : '') + STILL;
  for (let k = 1; k <= ROLLS; k++) jobs[`${id}-${clip}-${NAME[f]}-r${k}`] = { path: '/animate-with-text-v3', max: 4, out: `${id}/${clip}/${NAME[f]}-r${k}`,
    body: { first_frame: { $file: `stills/${id}/${NAME[f]}.png` }, action, frame_count: clip === 'hit' ? 6 : 8, no_background: true } };
}
console.log(JSON.stringify({ conc: 12, jobs }, null, 1));
