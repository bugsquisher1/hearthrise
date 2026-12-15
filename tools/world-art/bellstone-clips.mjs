// ════════════════════════════════════════════════════════════════════════
// tools/world-art/bellstone-clips.mjs — BELLSTONE CUT'S COMBAT CLIPS (data for import-clips.mjs, beside catacomb-clips.mjs).
//
// The swings, falls and flinches of the Cut's five bodies (lane/art-gen-2026-12-14 at 3bf12ee). Only what the generation's
// import list KEPT (art/world-src/gen-2026-12-14/import-list.json): a roll it refused is replaced by the second roll or the
// scripted lay it names, never by the refused frames. Row shape: hunt-clips.mjs. Raw layout: <clip>/<facing>/0.png … 8.png,
// 0 the still the clip started from (so it registers itself).
// ════════════════════════════════════════════════════════════════════════
import { NAME } from './hunt-clips.mjs';

const G = 'art/world-src/gen-2026-12-14';
const ALL8 = ['s', 'e', 'n', 'w', 'se', 'sw', 'ne', 'nw'];
const SWING = [1, 2, 3, 4, 6, 8];       // a 9-frame v3 swing less its still: the blow (the frame furthest from the still) on index 3
const LATE = [1, 2, 4, 5, 6, 8];        // the same, a blow that lands on raw frame 5
const POSE = [0, 1, 2, 3, 6, 7];        // a scripted swing: the still, the edited pose held over the blow, the still
const FALL = [1, 2, 4, 5, 7, 8];        // a 9-frame fall to the body's own dead pose
const FLINCH = [0, 1, 2, 3, 4];         // the still and four frames, 12 fps, home by the engine

const clean = (id, clip, facings, lay = SWING) => Object.fromEntries(facings.map((f) => [f, { dir: `${G}/bellstone-clean/${id}/${clip}/${NAME[f]}`, lay }]));
const from = (dir, f, lay) => ({ [f]: { dir: `${G}/${dir}`, lay } });
const script = (id, clip, facings, lay) => Object.assign({}, ...facings.map((f) => from(`bellstone-script/${id}/${clip}/${NAME[f]}`, f, lay)));
const r2 = (root, id, facings, lay = SWING) => Object.assign({}, ...facings.map((f) => from(`${root}/${id}/attack-r2/${NAME[f]}`, f, lay)));
const less = (facings, ...cut) => facings.filter((f) => !cut.includes(f));
const swing = (...parts) => ({ attack: { fps: 10, hit: 3, dirs: Object.assign({}, ...parts) } });
const fall = (id) => ({ death: { fps: 10, dirs: Object.fromEntries(ALL8.map((f) => [f, { dir: `${G}/bellstone-deaths/${id}/death/${NAME[f]}`, lay: FALL }])) } });
const flinch = (...parts) => ({ hit: { fps: 12, dirs: Object.assign({}, ...parts) } });

export const BELLSTONE_CLIPS = Object.freeze([
  /* the Banded Deserter: the sword cut in seven facings; W turned to the viewer in both rolls, so it is the scripted pose.
     E's blow lands late (raw 6) and SE, NW peak early (raw 3) */
  { set: 'bellstone', id: 'banded_deserter', clips: {
    ...swing(clean('banded_deserter', 'attack', ['s', 'n', 'ne']), clean('banded_deserter', 'attack', ['sw'], LATE),
      clean('banded_deserter', 'attack', ['e'], [1, 3, 4, 6, 7, 8]), clean('banded_deserter', 'attack', ['se', 'nw'], [1, 2, 2, 3, 6, 8]),
      script('banded_deserter', 'attack', ['w'], POSE)),
    ...fall('banded_deserter'), ...flinch(clean('banded_deserter', 'hit', ALL8, FLINCH)) } },
  /* the Cut Jackdaw: the peck in eight; SW is the second roll (the first threw a white and gold spark) */
  { set: 'bellstone', id: 'cut_jackdaw', clips: {
    ...swing(clean('cut_jackdaw', 'attack', ['s', 'e', 'n', 'w', 'se', 'nw']), clean('cut_jackdaw', 'attack', ['ne'], LATE), r2('bellstone-r2', 'cut_jackdaw', ['sw'])),
    ...fall('cut_jackdaw'), ...flinch(clean('cut_jackdaw', 'hit', ALL8, FLINCH)) } },
  /* the Turncoat Bowman: the draw and loose; E is the second roll (an arrow flew off the first). SW looses on raw 7.
     His NE flinch drew an arrow pointing up, so it is the scripted one */
  { set: 'bellstone', id: 'turncoat_bowman', clips: {
    ...swing(clean('turncoat_bowman', 'attack', ['s', 'ne', 'nw']), clean('turncoat_bowman', 'attack', ['n', 'w'], LATE),
      clean('turncoat_bowman', 'attack', ['se'], [1, 2, 2, 3, 6, 8]), clean('turncoat_bowman', 'attack', ['sw'], [1, 3, 5, 7, 8, 8]),
      r2('bellstone-r2c', 'turncoat_bowman', ['e'], LATE)),
    ...fall('turncoat_bowman'), ...flinch(clean('turncoat_bowman', 'hit', less(ALL8, 'ne'), FLINCH), script('turncoat_bowman', 'hit', ['ne'], FLINCH)) } },
  /* the Pit Drowned: every drawn swing but N and W grew a weapon or threw a cloud, so six facings are scripted (the still and
     an edited pose, nothing redrawn); E is batch 2's lay (fist raised, the punch thrown forward, the still) */
  { set: 'bellstone', id: 'pit_drowned', clips: {
    ...swing(clean('pit_drowned', 'attack', ['n', 'w'], LATE), script('pit_drowned', 'attack', ['s', 'se', 'sw', 'ne', 'nw'], [1, 2, 3, 4, 6, 8]),
      from('b2-final2/pit_drowned/attack/east', 'e', [0, 1, 2, 3, 5, 6])),
    ...fall('pit_drowned'), ...flinch(clean('pit_drowned', 'hit', ALL8, FLINCH)) } },
  /* Sergeant Brill: the crossbow butt and bolt; S, N, W are the second roll (white slash arcs on the first) */
  { set: 'bellstone', id: 'sergeant_brill', clips: {
    ...swing(clean('sergeant_brill', 'attack', ['se', 'sw', 'nw']), clean('sergeant_brill', 'attack', ['e'], LATE),
      clean('sergeant_brill', 'attack', ['ne'], [0, 1, 2, 2, 5, 8]), r2('bellstone-r2c', 'sergeant_brill', ['s', 'w']), r2('bellstone-r2c', 'sergeant_brill', ['n'], [1, 2, 2, 3, 6, 8])),
    ...fall('sergeant_brill'), ...flinch(clean('sergeant_brill', 'hit', ALL8, FLINCH)) } },
]);
