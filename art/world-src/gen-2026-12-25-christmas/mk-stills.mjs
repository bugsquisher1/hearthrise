// writes plan-stills.json: the first standing pictures of the three outfits, three rolls each, before any full set is paid for
import { writeFileSync } from 'node:fs';
const STYLE = '/art/world-src/gen-2026-12-14/skins5/pyre_sworn/clean/twohand/idle/south/0.png';
const TAIL = ' Full body game hero sprite standing still, facing straight toward the viewer, feet at the bottom of the picture. The hero holds one two-handed war axe upright at the side, brown wooden shaft, one plain steel head. A grim fighter for a dark fantasy game, serious, weathered, never cute and never a toy. Crisp hard pixels, one dark outline, few flat shades, high contrast, a strong clear shape at tiny size. Plain empty background, no glow, no ground, no ground shadow.';
const WHO = {
  santa: 'An old winter warrior in a heavy long coat of dark blood red wool with thick dirty white fur at the hood, cuffs, front and hem. The deep red hood is up, edged in white fur, no hat. A big full white beard down to the chest, a hard weathered face, a dented iron plate on one shoulder, a wide black leather belt with an iron buckle, black boots, and a bulging brown leather sack slung on the back.',
  krampus: 'Krampus, the horned beast of Alpine winter tales: two very long pale curved goat horns rising above the head, a snarling dark face with small yellow eyes and a long red tongue hanging out, shaggy black-brown fur over a broad hunched body, thick rusty iron chains crossed over the chest with one brass bell, clawed hands, goat legs with split hooves.',
  snowman: 'A living snowman who fights as a warrior: a round packed snow head with black coal eyes, a jagged coal mouth and one long orange carrot nose, a dented iron pot helmet, a ragged dark red scarf, a broad heavy body of packed white and blue-grey snow strapped into a worn brown leather harness with iron plates on the shoulders, thick snow arms with iron gauntlets, short thick snow legs in heavy iron-shod boots.',
};
const plan = {};
for (const [who, words] of Object.entries(WHO)) {
  for (const seed of [11, 12, 13]) {
    plan[`${who}/still-a${seed}`] = { path: '/create-image-pro-flash', body: {
      description: words + TAIL, image_size: { width: 52, height: 52 }, no_background: true, seed,
      style_image: { image: { $file: STYLE }, size: { width: 48, height: 48 }, usage_description: 'Match only the pixel art style: the body size in pixels, chunky proportions, clean dark single outline, hard flat shades and camera angle. Do not copy the character, its clothes or its weapon.' },
      style_options: { color_palette: false, outline: true, detail: true, shading: true },
    } };
  }
}
writeFileSync(new URL('plan-stills.json', import.meta.url), JSON.stringify(plan, null, 1) + '\n');
