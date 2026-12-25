// writes plan-<who>-souths.json: one outfit's six other weapon versions, each an edit of its picked standing picture (south/<who>.png, which holds the two-handed axe).
//   node mk-versions.mjs <who> [seed]        and `node mk-versions.mjs face` for Krampus's face
import { writeFileSync } from 'node:fs';
const WHO = {
  santa: { is: 'old winter warrior in a fur-edged dark red hooded coat with a big white beard and a brown sack on the back', keep: 'the red hood and coat with white fur, the white beard, the iron shoulder plate, the belt, the boots and the brown sack' },
  krampus: { is: 'horned beast Krampus with shaggy dark fur, crossed iron chains with a brass bell and a long red tongue', keep: 'the long pale horns, the face with its red tongue, the dark fur, the crossed chains, the brass bell and the hooves' },
  snowman: { is: 'living snowman warrior with a carrot nose, an iron pot helmet, a red scarf and a leather harness', keep: 'the snow body, the carrot nose, the coal eyes, the iron pot helmet, the red scarf, the leather harness, the iron shoulder plates, the gauntlets and the boots' },
};
const END = ' The big axe is gone completely. The figure keeps facing straight toward the viewer and keeps the same colours, pixel size, body size and feet position. One dark outline, crisp hard pixels, no glow, no motion lines, nothing else in the picture.';
const HOLDS = {
  sword: 'one straight steel longsword with a plain iron guard held upright in the hand on the left of the picture, and a round wooden shield with an iron rim and an iron boss on the arm on the right of the picture, held in front of that side of the body',
  bow: 'one tall wooden longbow with a pale string, as tall as the body, held upright in the hand on the left of the picture, and a leather quiver with a few arrows showing over the shoulder. The other hand is empty',
  staff: 'one tall gnarled wooden wizard staff, a little taller than the body, held upright in the hand on the left of the picture, its top holding one pale blue crystal in a twist of wood. The other hand is empty',
  scythe: 'one great harvest scythe, as tall as one and a quarter bodies, held upright in the hand on the left of the picture: a straight brown wooden pole standing beside the body from the ground to above the head, and a huge wide curved steel blade at its top arching over the head to the RIGHT. A pale iron chain hangs in a loop from the pole to the other hand',
  javelin: 'one long slim javelin with a bright leaf-shaped steel tip held upright in the hand on the left of the picture, its tip above the head, and a round wooden shield with an iron rim and an iron boss on the arm on the right of the picture, held in front of that side of the body',
  grimoire: 'one very large open spell book held open in front of the chest in both hands, as wide as the shoulders: two bright cream pages with a dark line down the middle and small lines of writing, dark red leather covers with brass corners. No other weapon',
};
const [who, seed = '21'] = process.argv.slice(2), plan = {};
const edit = (file, description, s) => ({ path: '/edit-image-pro-flash', body: { image: { $file: file }, method: 'text', no_background: true, seed: +s, description } });
if (who === 'face') {
  for (const s of [31, 32, 33]) plan[`krampus/face-${s}`] = edit('south/krampus.png', 'Make the face of this pixel art horned beast Krampus read clearly at tiny size: a pale grey-brown snarling goat muzzle with bared white teeth, two bright yellow eyes under a heavy brow, and a long bright red tongue hanging down to the chest. The two crossed bands on the chest are thick grey iron chains with visible links, meeting at the brass bell. Add a few lighter grey-brown tufts of fur on the shoulders and thighs so the dark body does not melt into one shape. Keep the same long pale horns, the same axe, claws, hooves, pose, size, position and dark outline. Crisp hard pixels, no glow, nothing else in the picture.', s);
} else {
  const w = WHO[who];
  for (const [v, holds] of Object.entries(HOLDS)) plan[`${who}/south-${v}-${seed}`] = edit(`south/${who}.png`, `Replace the axe of this pixel art ${w.is}. The hero now holds ${holds}. Keep ${w.keep} exactly the same.` + END, seed);
}
writeFileSync(new URL(who === 'face' ? 'plan-krampus-face.json' : `plan-${who}-souths.json`, import.meta.url), JSON.stringify(plan, null, 1) + '\n');
