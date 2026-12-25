// writes plan-<who>-rot[-tag].json: eight standing pictures of each weapon version from its south one.   node mk-rot.mjs <who> [seed] [version,...] [tag]
import { readFileSync, writeFileSync } from 'node:fs';
const BODY = {
  santa: 'an old winter warrior with a big white beard, a deep dark red hood edged in dirty white fur, a long dark red wool coat with white fur at the cuffs, front and hem, an iron plate on one shoulder, a wide black belt, black boots, and a bulging brown leather sack slung on the back that covers the back when seen from behind',
  krampus: 'the horned beast Krampus with two long pale curved goat horns, a pale snarling goat face with yellow eyes and a long red tongue, shaggy black-brown fur with paler tufts, two crossed grey iron chains over the chest and back with a brass bell in front, claws and goat legs with split hooves; from behind only the horns, the shaggy fur and the crossed chains show',
  snowman: 'a living snowman warrior: a packed snow head with a carrot nose and coal eyes under a dented iron pot helmet, a dark red scarf, a broad round body of white snow in a brown leather harness, iron shoulder plates and gauntlets, brown boots; from behind the helmet, the scarf, the white snow back and the crossed leather straps show and no face',
};
const HOLD = {
  twohand: 'holding one two-handed axe with a brown wooden shaft upright at the side', sword: 'holding one steel longsword upright in one hand and a round wooden shield with an iron rim on the other arm',
  bow: 'holding one tall wooden longbow upright at the side, a quiver of arrows behind the shoulder', staff: 'holding one tall gnarled wooden staff with a pale blue crystal at its top upright at the side',
  scythe: 'holding upright one tall harvest scythe with a brown wooden pole and a huge wide curved steel blade above the head, a pale chain hanging from the pole to the other hand',
  javelin: 'holding one long javelin with a steel tip upright in one hand and a round wooden shield with an iron rim on the other arm', grimoire: 'holding a very large open spell book with cream pages in both hands in front of the chest',
};
const [who, seed = '41', only, tag = ''] = process.argv.slice(2), pal = JSON.parse(readFileSync(new URL('palettes.json', import.meta.url)))[who], plan = {};
for (const [v, hold] of Object.entries(HOLD)) if (!only || only.split(',').includes(v)) plan[`${who}/rot-${v}-${seed}`] = { path: '/create-object-pro-flash', body: {
  first_frame: { $file: v === 'twohand' ? `south/${who}.png` : `south/${who}-${v}.png` }, description: `${BODY[who]}, ${hold}`, name: `gift ${who} ${v} ${seed}`, view: 'high top-down', first_frame_direction: 'south', seed: +seed, target_palette: { colors: pal }, n_directions: 8 } };
writeFileSync(new URL(`plan-${who}-rot${tag}.json`, import.meta.url), JSON.stringify(plan, null, 1) + '\n');
