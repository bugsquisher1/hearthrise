// writes a plan of eight-frame movements, one a facing, each from its standing picture (turn/<who>-<version>/<facing>.png).
//   node mk-clips.mjs <plan.json> <who>:<version>:<clip>:<facings|all|fall>:<seed> ...      facings: s,se,e,ne,n,nw,w,sw (fall = s,e,n). Several versions, clips: a+b
import { writeFileSync } from 'node:fs';
const NAME = { s: 'south', se: 'south-east', e: 'east', ne: 'north-east', n: 'north', nw: 'north-west', w: 'west', sw: 'south-west' };
const WHO = { santa: 'The red hood, the long red coat with its white fur, the white beard and the brown sack', krampus: 'The pale horns, always the same curved shape and length, the shaggy dark fur, the crossed chains and the hooves', snowman: 'The round snow body, the iron helmet, the carrot nose, the red scarf and the leather harness' };
const HELD = { twohand: 'the two-handed axe', sword: 'the sword and the round shield', bow: 'the longbow', staff: 'the staff with its pale crystal', scythe: 'the scythe', javelin: 'the javelin and the round shield', grimoire: 'the open book' };
const WALK = { twohand: 'the axe carried upright in the same hand', sword: 'the sword carried upright in the same hand and the shield at its side', bow: 'the bow carried upright in the same hand', staff: 'the staff carried upright in the same hand', scythe: 'the scythe carried upright in the same hand', javelin: 'the javelin carried upright in the same hand and the shield at its side', grimoire: 'the open book held steady in front of the chest' };
const ATTACK = {
  twohand: 'swings the axe with both hands: lifts it back over the shoulder, then sweeps the axe head down and across in front of the body, the axe head always solid grey steel and fully in view, then returns to its stance',
  sword: 'cuts with the sword: raises the sword up and back over the shoulder, then brings the blade down and forward in one clear cut, the blade always solid grey steel and fully in view, then returns to its stance. The shield stays held still',
  bow: 'shoots the bow: lifts the longbow in front of the body, draws the string back to the cheek with an arrow, holds that pose, then lets the string go, then lowers the bow back to its stance',
  staff: 'casts with the staff: draws the staff back, then thrusts its crystal end forward toward the target with the arm stretched out, holds that pose, then returns to its stance',
  scythe: 'swings the great scythe with both hands: pulls it back over the shoulder, then sweeps the one huge curved steel blade down and across in a wide reaping cut in front, then returns to its stance. The blade stays solid steel',
  javelin: 'throws the javelin: draws the arm far back behind the head with the javelin level, holds that pose, then throws it forward so it leaves the hand and flies out of the picture, the empty hand following through',
  grimoire: 'casts from the book: holds the open book out in one hand and raises the other hand high above the pages with the fingers spread, then pushes the raised hand forward toward the target, then brings it back to the book',
};
const FALL = { santa: 'the white beard and red coat spread out', krampus: 'the horns and dark fur lying low', snowman: 'the round snow body tipped over on its side, the helmet still on' };
const LOOK = { s: 'It faces the viewer the whole time.', se: 'It faces down and to the right the whole time.', sw: 'It faces down and to the left the whole time.', e: 'It is seen from the side, facing right the whole time.', w: 'It is seen from the side, facing left the whole time.',
  n: 'It is seen from behind the whole time: its back stays toward the viewer and the face is never seen.', ne: 'It is seen from behind at an angle, facing up and to the right the whole time.', nw: 'It is seen from behind at an angle, facing up and to the left the whole time.' };
const KEEP = 'It keeps facing exactly the same direction and never turns. The feet stay on the same ground line. No glow, no sparks, no white arc, no motion lines, no trail, no blur, no effects, nothing new appears in the picture. The same colours and the same size throughout.';
const act = (who, v, c) => c === 'walk' ? `walks in place at a steady pace, the left and right legs stepping one after the other, each foot lifting in turn, ${WALK[v]}, a seamless loop.`
  : c === 'attack' ? ATTACK[v] + '.'
  : c === 'haul' ? "grips the bare wooden pole in both hands, thrusts it hard forward at arm's length toward the target, then digs in its heels and leans far back, hauling the pole back against a heavy weight with both arms straining. The pole stays a plain stick with nothing on its end."
  : `is slain: drops to the knees, falls over and lies flat and low on the ground, limp, ${FALL[who]}, ${HELD[v]} fallen flat on the ground beside it, and lies completely still.`;
const [file, ...asks] = process.argv.slice(2), plan = {};
for (const a of asks) {
  const [who, vs, cs, fs, seed] = a.split(':');
  for (const v of vs === 'all' ? Object.keys(HELD) : vs.split('+')) for (const c of cs.split('+')) for (const f of fs === 'all' ? Object.keys(NAME) : fs === 'fall' ? ['s', 'e', 'n'] : fs.split(','))
    plan[`${who}/${c}-${v}-${seed}/${f}`] = { path: '/animate-with-text-v3', body: { first_frame: { $file: `turn/${who}-${v}${c === 'haul' ? '-pole' : ''}/${NAME[f]}.png` },
      action: `${act(who, v, c)} ${LOOK[f]} ${WHO[who]}${c === 'death' ? '' : ' and ' + (c === 'haul' ? 'the bare pole' : HELD[v])} stay the same. ${KEEP}`, frame_count: 8, no_background: true, seed: +seed } };
}
writeFileSync(new URL(file, import.meta.url), JSON.stringify(plan, null, 1) + '\n');
console.log(file, Object.keys(plan).length, 'movements, about $' + (Object.keys(plan).length * 0.0147).toFixed(2));
