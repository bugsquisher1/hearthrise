// clips/plan.mjs (0 gens): lane/art-gen-1210b, second wave. The swing, flinch and fall facings the shipped sheets still lack
// (measured from assets/world/atlas-*.json: a facing with no drawn clip plays the nearest facing or the engine's recoil), rolled from
// the shipped idle frame 0, v3 text, then cleaned by gen-2026-12-09/morrow/clean.mjs. node plan.mjs <batch> [rolls] > <batch>.json
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { decodePNG, encodePNG, crop } from '../../../../tools/world-art/png.mjs';
const R = new URL('../../../../', import.meta.url);
const NAME = { s: 'south', e: 'east', n: 'north', w: 'west', se: 'south-east', sw: 'south-west', ne: 'north-east', nw: 'north-west' };
const SIDE = ' It stands side-on in profile the whole time, never turning toward the viewer.';
const STILL = ' It keeps facing exactly the same direction the whole time, it never turns. A plain body animation with no impact flash and no effects at all: no sparks, no fire, no glow, no burst over the head, no motion lines, nothing new appears in the frame. The same colours throughout.';
const ACT = {
  hit: 'flinches from a blow: the whole body jolts back one pixel and dips, then settles back into its stance. Feet stay planted, hands and anything held stay where they are.',
  attack: 'draws the right arm back in a clear windup, then punches hard straight forward at the target in front at full reach, then returns to its stance, both feet planted.',
  death: 'staggers, drops to one knee, then falls over onto its back and lies flat and still on the ground.',
};
const FRAMES = { hit: 6, attack: 8, death: 8 };
const H = ['heroes', 'farheroes', 'factionwear'];
const OUT = { heroes: ['berserker', 'brute', 'dawnward', 'knight', 'sweeps_coat'], farheroes: ['druid', 'ranger', 'sorcerer', 'witch'], factionwear: ['emberkeeper', 'flamebearer'] };
const F8 = ['s', 'e', 'n', 'w', 'se', 'sw', 'ne', 'nw'];
/** Every outfit facing the shipped atlas lacks for one clip. */
function missing(clip) {
  const rows = [];
  for (const set of H) {
    const a = JSON.parse(readFileSync(new URL(`assets/world/atlas-${set}.json`, R)));
    for (const o of OUT[set]) { const d = a.sprites['outfit_' + o].anims[clip]?.dirs || {}; for (const f of F8) if (!d[f]) rows.push([set, 'outfit_' + o, clip, f]); }
  }
  return rows;
}
export const BATCHES = {
  h1: missing('hit').slice(0, 20),
  h2: missing('hit').slice(20, 40),
  h3: missing('hit').slice(40),
  a1: missing('attack').slice(0, 20),
  a2: missing('attack').slice(20, 40),
  /* the faction coats' last swing facings, and a1's misses re-rolled (the berserker's and dawnward's lost the weapon or burst) */
  a3: [...[['factionwear', 'emberkeeper', 'nw'], ['factionwear', 'flamebearer', 'se'], ['factionwear', 'flamebearer', 'sw'], ['factionwear', 'flamebearer', 'ne'],
    ['factionwear', 'flamebearer', 'nw'], ['heroes', 'berserker', 'ne'], ['heroes', 'berserker', 'se'], ['heroes', 'berserker', 'sw'],
    ['heroes', 'dawnward', 'ne'], ['heroes', 'dawnward', 'se']].map(([set, o, f]) => [set, 'outfit_' + o, 'attack', f])],
  /* a2's misses re-rolled */
  a4: [['farheroes', 'sorcerer', 'sw'], ['farheroes', 'witch', 'se'], ['farheroes', 'druid', 'se'], ['farheroes', 'witch', 'nw'], ['farheroes', 'witch', 'sw']]
    .map(([set, o, f]) => [set, 'outfit_' + o, 'attack', f]),
  /* after h1 and h2 landed: the flinches still missing (misses re-rolled), plus the two monsters' refused north flinches */
  h3: [...missing('hit'), ['hunt', 'rat', 'hit', 'n'], ['vaultdead', 'bone_wall', 'hit', 'n']],
  /* lane/art-gen-1210c: the last five misses, rolled deep with the last subscription generations */
  a5: [['vaultdead', 'bone_wall', 'hit', 'n'], ['farheroes', 'outfit_sorcerer', 'attack', 'sw'], ['heroes', 'outfit_berserker', 'attack', 'ne'],
    ['heroes', 'outfit_berserker', 'attack', 'sw'], ['heroes', 'outfit_dawnward', 'attack', 'se']],
};
const [batch, rolls = '2'] = process.argv.slice(2);
if (batch) {
  const jobs = {};
  for (const [set, id, clip, f] of BATCHES[batch]) {
    const sc = JSON.parse(readFileSync(new URL(`art/world/${set}/${id}.json`, R))), sheet = decodePNG(readFileSync(new URL(`art/world/${set}/${sc.source}`, R)));
    const maxF = Math.max(...sc.anims.flatMap((a) => Object.values(a.dirs))), cw = sheet.width / maxF;
    const rows = sc.anims.flatMap((a) => Object.keys(a.dirs).map((d) => [a.name, d])), ch = sheet.height / rows.length;
    const r = rows.findIndex(([a, d]) => a === 'idle' && d === f);
    mkdirSync(new URL(`stills/${id}/`, import.meta.url), { recursive: true });
    writeFileSync(new URL(`stills/${id}/${NAME[f]}.png`, import.meta.url), encodePNG(crop(sheet, 0, r * ch, cw, ch)));
    const action = ACT[clip] + (f === 'e' || f === 'w' ? SIDE : '') + STILL;
    for (let k = 1; k <= Number(rolls); k++) jobs[`${id}-${clip}-${NAME[f]}-r${k}`] = { path: '/animate-with-text-v3', max: 4, out: `${id}/${clip}/${NAME[f]}-r${k}`,
      body: { first_frame: { $file: `stills/${id}/${NAME[f]}.png` }, action, frame_count: FRAMES[clip], no_background: true } };
  }
  console.log(JSON.stringify({ conc: 12, jobs }, null, 1));
}
