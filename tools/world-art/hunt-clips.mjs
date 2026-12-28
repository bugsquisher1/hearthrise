// ════════════════════════════════════════════════════════════════════════
// tools/world-art/hunt-clips.mjs — WHICH REVIEWED CLIP FRAMES THE HUNT'S BODIES WEAR (data for import-clips.mjs).
//
// Only what the art director read and KEPT (art/briefs/gen-2026-11-07/13-next-batch.txt, both verdict rounds, and
// brief 13's own READY list; lane/a-hunt-clips 2026-11-10). Nothing here is generated: every row names raw frames
// already in art/world-src and the lay the verdict gave them. A facing a verdict refused or a batch still owes is simply
// ABSENT, and the hunt's hook plays nothing there that is not drawn (src/hunt-view/clip-hook.js H2).
//
// A row: { set, id, clips: { <clip>: { fps, hit?, replace?, dirs: { <facing>: SRC } } } }
//   SRC     { dir, still?, lay? }  `dir` the raw frames (0.png… or frame_000.png…), `still` the rotation they were drawn
//           from (the registration: its pixels are laid on the shipped idle frame 0 of the facing), `lay` the raw frame
//           indices in play order (default: every frame). Or { mirror: <facing> }: that facing's frames flipped, for a
//           one-way fall whose west the brief mirrors (brief 11 line 3), never a flinch or a swing.
//   replace  the clip's facings are exactly these (a scripted clip from derive-combat.mjs goes whole); without it,
//           the facings named replace or join the shipped ones and the rest stay.
// Deaths are SEATED by the import (the corpse's lowest row on the anchor row, the fall stepping down to it by whole
// pixels, never lifted), and each death facing gets its corpse frame (the fall's last frame, held).
// ════════════════════════════════════════════════════════════════════════
const B10 = 'art/world-src/gen-2026-11-08b';    // brief 10: the live 30's flinches (B3), the heroes' (H1)
const S11 = 'art/world-src/gen-2026-11-09';     // brief 11 samples: M1 first fights, M2 falls, M3 and H1d flinches
const B13 = 'art/world-src/gen-2026-11-09b';    // brief 13: Q1 sample, B3 first fights, Q4 sample, B6 falls
const SWEEP = 'art/world-src/gen-2026-11-16/05-keykeeper/r5-2abf0617';     // lane/a-tower-art-gen round 6: the Sweep's Coat's own flinch (the hooded keeper)
const FACTION = 'art/world-src/gen-2026-11-18/faction-outfits';
import { D6_HITS, GEN } from './hit-facings-2026-12-06.mjs';
const B40 = 'art/world-src/gen-2026-12-05/b40-batch';   // brief 40 (2026-12-05): the heroes' swing and fall, 9 raw frames a facing, s e n w             // lane/b-farm-house-faction-art: the Flamebearer's and Emberkeeper's flinches

export const NAME = Object.freeze({ s: 'south', e: 'east', n: 'north', w: 'west', se: 'south-east', sw: 'south-west', ne: 'north-east', nw: 'north-west' });
const ALL = [0, 1, 2, 3, 4, 5];
const POSE_SWING = [0, 1, 2, 4, 2, 1];          // a pose-route S attack: still to blow and back, the blow on index 3
const HIT5 = [0, 1, 2, 3, 4];                   // brief 10 B3: a flinch keeps frames 0-4, 5 frames at 12 fps

/* brief 10 B3 / H1: the kept roll of each facing, frames 0-4 */
const flinch = (id, facings) => Object.fromEntries(facings.map((f) => [f, { dir: `${B10}/${id}-hit/hit/${NAME[f]}`, still: `${B10}/${id}-hit/${NAME[f]}.png`, lay: HIT5 }]));
/* brief 11 M3 / H1d samples: one diagonal flinch, frames 0-4 */
const flinchDiag = (sample, id, f, roll) => ({ [f]: { dir: `${S11}/${sample}/${id}/${roll}/hit/${NAME[f]}`, still: `${S11}/${sample}/${id}/${NAME[f]}.png`, lay: HIT5 } });
/* brief 13 B3 / Q1: a first fight's swing (src: attack, attack-fixed or attackpose) with its lay */
const swing = (batch, id, src, f, lay) => ({ [f]: { dir: `${B13}/${batch}/${id}/${src}/${NAME[f]}`, still: `${B13}/${batch}/${id}/${NAME[f]}.png`, lay } });
/* a seated fall from brief 13 (death-seated or deathpose-seated), optionally re-laid */
const fall = (batch, id, src, f, lay) => ({ [f]: { dir: `${B13}/${batch}/${id}/${src}/${NAME[f]}`, still: `${B13}/${batch}/${id}/${NAME[f]}.png`, ...(lay ? { lay } : {}) } });
const mirror = (pairs) => Object.fromEntries(pairs.map(([f, from]) => [f, { mirror: from }]));
const WEST = [['w', 'e'], ['sw', 'se'], ['nw', 'ne']];
const DIAG_WEST = [['sw', 'se'], ['nw', 'ne']];
/* brief 13 B6: the 23 drawn bodies' diagonal falls, plain (death-seated) or by the pose route (deathpose-seated) */
const b6 = (id, plain, pose = []) => Object.assign({}, ...plain.map((f) => fall('b6-fall-diagonals', id, 'death-seated', f)), ...pose.map((f) => fall('b6-fall-diagonals', id, 'deathpose-seated', f)));
const CARD = ['s', 'e', 'n', 'w'], DIAGS = ['se', 'sw', 'ne', 'nw'];

/* the hits of the live 30 at 12 fps; `facings` less the four the verdict dropped (slime S, rat N, grayjaw S and N) */
const hits = (id, facings = CARD, extra = {}) => ({ hit: { fps: 12, dirs: Object.assign(flinch(id, facings), extra) } });
/* a drawn body's four diagonal falls join its shipped s, e, n, w (fps 10, the shipped deaths') */
const falls = (dirs) => ({ death: { fps: 10, dirs } });

/* brief 40: each hero swing's lay, measured on the raw frames (the blow is the frame furthest from frame 0) */
const HERO_SWING = Object.freeze({
  knight: { s: [0, 2, 3, 5, 6, 8], e: [0, 2, 3, 5, 6, 8], n: [0, 2, 4, 6, 7, 8], w: [0, 1, 3, 4, 6, 8] },
  ranger: { e: [0, 2, 3, 5, 6, 8], n: [0, 2, 4, 6, 7, 8] },
  sorcerer: { s: [0, 1, 2, 3, 6, 8], e: [0, 1, 3, 4, 6, 8], n: [0, 2, 3, 5, 6, 8] },
  witch: { s: [0, 1, 3, 4, 6, 8], n: [0, 2, 5, 7, 8, 8] },                             // e cut 12-11: sparks off the wand at f3 and f6
  brute: { s: [0, 1, 3, 4, 6, 8] },                                                    // e and n cut 12-11: e turns to three-quarter at f3, n draws dark strokes beside the boots
  berserker: { e: [0, 2, 3, 5, 6, 8], n: [0, 2, 4, 6, 7, 8] },
  dawnward: { s: [0, 1, 3, 4, 6, 8], n: [0, 1, 3, 4, 6, 8] },
  druid: { e: [0, 2, 3, 5, 6, 8], n: [0, 1, 3, 4, 6, 8], w: [0, 2, 4, 6, 7, 8] },
});
/* the tumble's frame 5 is in: without it the fall popped from upright to flat in play (first in-game watch, 2026-12-11) */
const HERO_FALL = [0, 2, 4, 5, 6, 8];
/* brief 40 day 2 (2026-12-06): the falls of the three outfits whose PixelLab objects are gone, rolled from their own stills on a 64 px canvas,
   the same lay. Their swings were refused on the read (the body turns to the viewer, empty hands, sparks), so they keep the engine's lunge. */
const B40_D2 = 'art/world-src/gen-2026-12-05/d2-b40';
const heroFall2 = (o) => ({ fps: 10, dirs: Object.fromEntries(['s', 'e', 'n', 'w'].map((f) => [f, { dir: `${B40_D2}/${o}-death/${NAME[f]}`, lay: HERO_FALL }])) });
/* brief 40 batch 3 (2026-12-06): the swing facings re-rolled to hold their facing (the first rolls turned to the viewer), and the three
   stills-only outfits' unarmed strikes. [try, lay], the blow on index 3. Refused again on the read: sorcerer w (paint off the staff, the body
   turns), dawnward e (turns); sweeps_coat n, flamebearer s n and emberkeeper s n grew a burst over the head on every try. */
const B40_D3 = 'art/world-src/gen-2026-12-05/d3-attacks';
const P4 = [0, 2, 3, 4, 6, 8];
const HERO_SWING3 = Object.freeze({
  ranger: { s: ['t1', [0, 2, 4, 5, 6, 8]], w: ['t1', [0, 1, 3, 5, 6, 8]] },
  witch: { w: ['t2', [0, 5, 6, 7, 8, 8]] },
  brute: { w: ['t1', P4] }, berserker: { w: ['t1', P4] }, dawnward: { w: ['t1', P4] },
  sweeps_coat: { s: ['t2', [0, 1, 2, 3, 6, 8]], e: ['t2', [0, 2, 4, 5, 7, 8]], w: ['t2', [0, 1, 2, 3, 6, 8]] },
  flamebearer: { e: ['t1', P4], w: ['t1', P4] },
  emberkeeper: { e: ['t2', [0, 2, 3, 4, 6, 7]], w: ['t1', P4] },
});
/* batch 4 (2026-12-06): four facings no roll held, laid by script from one drawn strike pose (still, pose x4, still). The three north facings of the
   stills-only outfits were refused here (the arm went out to the side). */
const B40_D4 = 'art/world-src/gen-2026-12-05/d4-attacks';
const POSE = [0, 2, 3, 4, 5, 8];
const HERO_SWING4 = Object.freeze({ dawnward: ['e'], sorcerer: ['w'], flamebearer: ['s'], emberkeeper: ['s'] });
/* batch 5: the three north facings again, the arm raised up the picture, away from the viewer */
const B40_D5 = 'art/world-src/gen-2026-12-05/d5-attacks';
const NORTH5 = ['sweeps_coat', 'flamebearer', 'emberkeeper'];
const heroSwing4 = (o) => Object.fromEntries([...(HERO_SWING4[o] || []).map((f) => [f, { dir: `${B40_D4}/${o}/${NAME[f]}/script`, lay: POSE }]),
  ...(NORTH5.includes(o) ? [['n', { dir: `${B40_D5}/${o}/north/script`, lay: POSE }]] : [])]);
const heroSwing3 = (o) => Object.fromEntries(Object.entries(HERO_SWING3[o] || {}).map(([f, [t, lay]]) => [f, { dir: `${B40_D3}/${o}/${NAME[f]}/${t}`, lay }]));
const FAR = ['ranger', 'sorcerer', 'witch', 'druid'];   // their sheets are in `farheroes` (src/data/world/atlas-sets.js)

const BASE_CLIPS = [
  /* ── THE FIRST FIGHTS (Mill Cellar, the Sewer's kobolds and the Hive): drawn swings and falls replace the derived ones ── */
  { set: 'hunt', id: 'rat', clips: {
    ...hits('rat', ['s', 'e', 'w'], flinchDiag('m3-flinch-diagonals-sample', 'rat', 'se', 'm3')),
    attack: { fps: 10, hit: 3, replace: true, dirs: Object.assign(
      swing('q1-first-fights-sample', 'rat', 'attackpose', 's', POSE_SWING), swing('q1-first-fights-sample', 'rat', 'attack', 'n', ALL),
      { e: { dir: `${S11}/m1-first-fights-sample/rat/m1atk/attack/east`, still: `${S11}/m1-first-fights-sample/rat/east.png`, lay: ALL } },
      swing('b3-first-fights', 'rat', 'attack', 'w', ALL), swing('b3-first-fights', 'rat', 'attack', 'ne', [0, 0, 1, 2, 3, 4]),
      swing('b3-first-fights', 'rat', 'attack-fixed', 'nw', [1, 2, 3, 4, 5, 4]), swing('b3-first-fights', 'rat', 'attack', 'se', ALL),
      swing('b3-first-fights', 'rat', 'attack', 'sw', ALL)) },
    death: { fps: 10, replace: true, dirs: Object.assign(
      { s: { dir: `${S11}/m1-first-fights-sample/rat/m1deathpose/death/south`, still: `${S11}/m1-first-fights-sample/rat/south.png` } },
      fall('q1-first-fights-sample', 'rat', 'deathpose-seated', 'e'),
      fall('b3-first-fights', 'rat', 'deathpose-seated', 'n'), fall('b3-first-fights', 'rat', 'deathpose-seated', 'se'), fall('b3-first-fights', 'rat', 'deathpose-seated', 'ne'),
      mirror(WEST)) },
  } },
  { set: 'hunt', id: 'cistern_spider', clips: {
    ...hits('cistern_spider'),
    attack: { fps: 10, hit: 3, replace: true, dirs: Object.assign(
      swing('b3-first-fights', 'cistern_spider', 'attackpose', 's', POSE_SWING), swing('q1-first-fights-sample', 'cistern_spider', 'attack', 'e', ALL),
      swing('b3-first-fights', 'cistern_spider', 'attack', 'n', ALL), swing('b3-first-fights', 'cistern_spider', 'attack', 'w', [0, 0, 0, 1, 2, 3]),
      swing('b3-first-fights', 'cistern_spider', 'attack', 'ne', ALL), swing('b3-first-fights', 'cistern_spider', 'attack', 'nw', [0, 0, 1, 2, 3, 4]),
      swing('b3-first-fights', 'cistern_spider', 'attack', 'se', [0, 0, 0, 1, 2, 3]), swing('b3-first-fights', 'cistern_spider', 'attack', 'sw', ALL)) },
    death: { fps: 10, replace: true, dirs: Object.assign(
      { s: { dir: `${S11}/m1-first-fights-sample/cistern_spider/m1deathpose/death/south` } },
      ...['e', 'n', 'ne'].map((f) => fall('b3-first-fights', 'cistern_spider', 'deathpose-seated', f)),
      /* se frame 1 splays its legs below the still's foot row while its body stands 6 px up: no whole-pixel seat meets
         validate.mjs [feet] and [below-anchor] both, so the import lays it 0 2 3 4 5 6 (the flip goes on) */
      fall('b3-first-fights', 'cistern_spider', 'deathpose-seated', 'se', [0, 2, 3, 4, 5, 6]), mirror(WEST)) },
  } },
  { set: 'hunt', id: 'culvert_bat', clips: {
    ...hits('culvert_bat'),
    attack: { fps: 10, hit: 3, replace: true, dirs: Object.assign(
      swing('b3-first-fights', 'culvert_bat', 'attack-fixed', 'e', [0, 0, 1, 2, 3, 4]), swing('b3-first-fights', 'culvert_bat', 'attack-fixed', 'w', ALL),
      swing('b3-first-fights', 'culvert_bat', 'attack', 's', [0, 0, 1, 2, 3, 4]), swing('b3-first-fights', 'culvert_bat', 'attack', 'n', ALL),
      swing('b3-first-fights', 'culvert_bat', 'attack', 'se', [0, 0, 1, 2, 3, 4]), swing('b3-first-fights', 'culvert_bat', 'attack', 'sw', ALL),
      swing('b3-first-fights', 'culvert_bat', 'attack', 'ne', ALL), swing('b3-first-fights', 'culvert_bat', 'attack', 'nw', ALL)) },
    death: { fps: 10, replace: true, dirs: Object.assign(
      fall('q1-first-fights-sample', 'culvert_bat', 'death-seated', 's'),
      ...['e', 'n', 'se'].map((f) => fall('b3-first-fights', 'culvert_bat', 'death-seated', f)),
      fall('b3-first-fights', 'culvert_bat', 'deathpose-seated', 'ne'), mirror(WEST)) },
  } },
  { set: 'mill', id: 'hive_wasp', clips: {
    ...hits('hive_wasp'),
    attack: { fps: 10, hit: 3, replace: true, dirs: Object.assign(
      swing('q1-first-fights-sample', 'hive_wasp', 'attack-fixed', 'e', ALL),
      swing('b3-first-fights', 'hive_wasp', 'attack-fixed', 'w', [0, 0, 1, 2, 3, 4]), swing('b3-first-fights', 'hive_wasp', 'attack-fixed', 's', [0, 0, 1, 2, 3, 4]),
      swing('b3-first-fights', 'hive_wasp', 'attack-fixed', 'n', [0, 0, 1, 2, 3, 4]), swing('b3-first-fights', 'hive_wasp', 'attack-fixed', 'se', ALL),
      swing('b3-first-fights', 'hive_wasp', 'attack-fixed', 'sw', ALL), swing('b3-first-fights', 'hive_wasp', 'attack-fixed', 'ne', ALL),
      swing('b3-first-fights', 'hive_wasp', 'attack-fixed', 'nw', ALL)) },
    death: { fps: 10, replace: true, dirs: Object.assign(
      fall('b3-first-fights', 'hive_wasp', 'death-seated', 's'),
      ...['e', 'n', 'se', 'ne'].map((f) => fall('b3-first-fights', 'hive_wasp', 'deathpose-seated', f)), mirror(WEST)) },
  } },
  { set: 'hunt', id: 'kobold_tosher', clips: {
    ...hits('kobold_tosher'),
    attack: { fps: 10, hit: 3, replace: true, dirs: Object.assign(
      swing('q1-first-fights-sample', 'kobold_tosher', 'attack', 'e', [3, 2, 1, 0, 1, 2]),
      swing('b3-first-fights', 'kobold_tosher', 'attackpose', 's', POSE_SWING),
      ...['n', 'nw', 'sw', 'w'].map((f) => swing('b3-first-fights', 'kobold_tosher', 'attack', f, [1, 2, 3, 4, 5, 4])),
      swing('b3-first-fights', 'kobold_tosher', 'attack', 'ne', ALL), swing('b3-first-fights', 'kobold_tosher', 'attack', 'se', ALL)) },
    death: { fps: 10, replace: true, dirs: Object.assign(
      fall('q1-first-fights-sample', 'kobold_tosher', 'death-seated', 's'),
      ...['e', 'n', 'w', 'se', 'sw', 'ne', 'nw'].map((f) => fall('b3-first-fights', 'kobold_tosher', 'death-seated', f))) },
  } },
  /* the rat king's S swing is owed (B3k, re-animated after the round 2 read): none is drawn there, so S and its
     diagonals' neighbours fall to the drawn SE and SW (one 45° step, clip-hook.js H2) */
  { set: 'hunt', id: 'rat_king', clips: {
    ...hits('rat_king'),
    attack: { fps: 10, hit: 3, replace: true, dirs: Object.assign(
      swing('b3-first-fights', 'rat_king', 'attack', 'e', [0, 1, 1, 4, 5, 5]), swing('b3-first-fights', 'rat_king', 'attack', 'se', [0, 1, 1, 3, 5, 5]),
      ...['n', 'w', 'ne', 'nw', 'sw'].map((f) => swing('b3-first-fights', 'rat_king', 'attack', f, ALL))) },
    death: { fps: 10, replace: true, dirs: Object.assign(
      fall('q1-first-fights-sample', 'rat_king', 'death-seated', 's'),
      ...['e', 'n', 'w', 'se', 'sw'].map((f) => fall('b3-first-fights', 'rat_king', 'death-seated', f)),
      fall('b3-first-fights', 'rat_king', 'deathpose-seated', 'ne'), fall('b3-first-fights', 'rat_king', 'deathpose-seated', 'nw')) },
  } },
  /* the slime's N swing is owed (B3n: its back grew a face); its S flinch was dropped (it stretches into a point) */
  { set: 'hunt', id: 'slime', clips: {
    ...hits('slime', ['e', 'n', 'w'], flinchDiag('m3-flinch-diagonals-sample', 'slime', 'ne', 'm3')),
    attack: { fps: 10, hit: 3, replace: true, dirs: Object.assign(
      ...[['e', [0, 0, 1, 2, 3, 4]], ['s', [0, 0, 1, 2, 3, 4]], ['sw', [0, 0, 1, 2, 3, 4]], ['w', ALL], ['ne', ALL], ['nw', ALL], ['se', ALL]]
        .map(([f, lay]) => swing('b3-first-fights', 'slime', 'attack', f, lay))) },
    death: { fps: 10, replace: true, dirs: Object.assign(
      fall('q1-first-fights-sample', 'slime', 'deathpose-seated', 's'),
      fall('b3-first-fights', 'slime', 'deathpose-seated', 'e', [0, 4, 5, 6]), fall('b3-first-fights', 'slime', 'deathpose-seated', 'n', [0, 1, 5, 6]),
      fall('b3-first-fights', 'slime', 'deathpose-seated', 'se'), fall('b3-first-fights', 'slime', 'deathpose-seated', 'ne'), mirror(WEST)) },
  } },

  /* ── THE SEWER AND WICKSTEAD: their west falls mirror the east (brief 11 line 3), so do the new diagonals ── */
  { set: 'sewer', id: 'drain_rat', clips: { ...hits('drain_rat'), ...falls(Object.assign(
    { se: { dir: `${S11}/m2-fall-diagonals-sample/drain_rat/m2pose/death/south-east`, still: `${S11}/m2-fall-diagonals-sample/drain_rat/south-east.png` } },
    b6('drain_rat', [], ['ne']), mirror(DIAG_WEST))) } },
  { set: 'sewer', id: 'sump_slime', clips: { ...hits('sump_slime'), ...falls(Object.assign(b6('sump_slime', [], ['se', 'ne']), mirror(DIAG_WEST))) } },
  { set: 'stead', id: 'barn_spider', clips: { ...hits('barn_spider'), ...falls(Object.assign(b6('barn_spider', [], ['se', 'ne']), mirror(DIAG_WEST))) } },
  { set: 'stead', id: 'barn_wasp', clips: { ...hits('barn_wasp'), ...falls(Object.assign(b6('barn_wasp', [], ['se', 'ne']), mirror(DIAG_WEST))) } },
  { set: 'stead', id: 'granary_rat', clips: { ...hits('granary_rat'), ...falls(Object.assign(b6('granary_rat', [], ['se', 'ne']), mirror(DIAG_WEST))) } },
  { set: 'stead', id: 'turncoat', clips: { ...hits('turncoat'), ...falls(b6('turncoat', DIAGS)) } },

  /* ── MEADOWBROOK THICKET ── */
  { set: 'forest', id: 'briarcoat_wolf', clips: { ...hits('briarcoat_wolf'), ...falls(b6('briarcoat_wolf', DIAGS)) } },
  { set: 'forest', id: 'dire_gray', clips: { ...hits('dire_gray'), ...falls(b6('dire_gray', DIAGS)) } },
  { set: 'forest', id: 'grayjaw', clips: { ...hits('grayjaw', ['e', 'w']), ...falls(b6('grayjaw', DIAGS)) } },
  { set: 'forest', id: 'gray_whelp', clips: { ...hits('gray_whelp'), ...falls(b6('gray_whelp', DIAGS)) } },
  { set: 'forest', id: 'gray_wolf', clips: { ...hits('gray_wolf', CARD, flinchDiag('m3-flinch-diagonals-sample', 'gray_wolf', 'sw', 'm3')), ...falls(Object.assign(
    b6('gray_wolf', ['nw', 'sw']),
    ...['se', 'ne'].map((f) => ({ [f]: { dir: `${S11}/m2-fall-diagonals-sample/gray_wolf/m2/death/${NAME[f]}`, still: `${S11}/m2-fall-diagonals-sample/gray_wolf/${NAME[f]}.png` } })))) } },
  { set: 'forest', id: 'orchard_boar', clips: { ...hits('orchard_boar'), ...falls(Object.assign(b6('orchard_boar', ['ne', 'nw', 'sw']),
    fall('q4-fall-diagonals-sample', 'orchard_boar', 'death-seated', 'se'))) } },

  /* ── MOSSLIGHT GLADE ── */
  { set: 'glade', id: 'brook_bear', clips: { ...hits('brook_bear'), ...falls(b6('brook_bear', ['se', 'sw'], ['ne', 'nw'])) } },
  { set: 'glade', id: 'carrion_crow', clips: { ...hits('carrion_crow'), ...falls(Object.assign(b6('carrion_crow', [], ['ne', 'nw', 'sw']),
    fall('q4-fall-diagonals-sample', 'carrion_crow', 'deathpose-seated', 'se'))) } },
  { set: 'glade', id: 'glade_poacher', clips: { ...hits('glade_poacher', CARD, flinchDiag('m3-flinch-diagonals-sample', 'glade_poacher', 'se', 'm3')), ...falls(Object.assign(
    b6('glade_poacher', ['ne', 'nw']),
    ...['se', 'sw'].map((f) => ({ [f]: { dir: `${S11}/m2-fall-diagonals-sample/glade_poacher/m2/death/${NAME[f]}`, still: `${S11}/m2-fall-diagonals-sample/glade_poacher/${NAME[f]}.png` } })))) } },
  { set: 'glade', id: 'goblin_sluicer', clips: { ...hits('goblin_sluicer'), ...falls(b6('goblin_sluicer', DIAGS)) } },
  { set: 'glade', id: 'rook_poacher', clips: { ...hits('rook_poacher'), ...falls(b6('rook_poacher', DIAGS)) } },
  { set: 'glade', id: 'walking_vine', clips: { ...hits('walking_vine'), ...falls(b6('walking_vine', ['ne', 'nw', 'sw'], ['se'])) } },

  /* ── THE WARRENS ── */
  { set: 'warren', id: 'chief_coppercap', clips: { ...hits('chief_coppercap'), ...falls(b6('chief_coppercap', DIAGS)) } },
  { set: 'warren', id: 'goblin_digger', clips: { ...hits('goblin_digger', CARD, flinchDiag('m3-flinch-diagonals-sample', 'goblin_digger', 'nw', 'm3')), ...falls(Object.assign(
    b6('goblin_digger', ['ne', 'nw', 'sw']), fall('q4-fall-diagonals-sample', 'goblin_digger', 'death-seated', 'se'))) } },
  { set: 'warren', id: 'goblin_scavenger', clips: { ...hits('goblin_scavenger'), ...falls(b6('goblin_scavenger', DIAGS)) } },
  { set: 'warren', id: 'goblin_skulker', clips: { ...hits('goblin_skulker'), ...falls(b6('goblin_skulker', DIAGS)) } },
  { set: 'warren', id: 'hobgoblin_foreman', clips: { ...hits('hobgoblin_foreman'), ...falls(b6('hobgoblin_foreman', DIAGS)) } },

  /* ── THE HEROES: H1's flinch in s, e, n, w (the druid has none east or north), H1d's three sampled diagonals ── */
  ...['knight', 'ranger', 'sorcerer', 'witch', 'brute', 'berserker', 'dawnward', 'druid'].map((o) => ({ set: FAR.includes(o) ? 'farheroes' : 'heroes', id: 'outfit_' + o, clips: {
    hit: { fps: 12, dirs: Object.assign(flinch('outfit_' + o, o === 'druid' ? ['s', 'w'] : CARD),
      o === 'knight' ? flinchDiag('h1d-hero-flinch-diagonals-sample', 'outfit_knight', 'se', 'h1d') : {},
      o === 'ranger' ? flinchDiag('h1d-hero-flinch-diagonals-sample', 'outfit_ranger', 'sw', 'h1d') : {},
      o === 'sorcerer' ? flinchDiag('h1d-hero-flinch-diagonals-sample', 'outfit_sorcerer', 'nw', 'h1d') : {}) },
    /* brief 40: six of the nine raw frames a facing, the blow on index 3 (HERO_SWING: the frame furthest from the stance); a facing the read
       refused is absent and keeps the engine's lunge: the berserker's and the druid's south (no swing, a green flash), and the eight where the
       body turned to the viewer mid-swing (ranger s w, sorcerer w, witch w, brute w, berserker w, dawnward e w). The fall plays every other frame to the dead pose, which is its corpse. */
    attack: { fps: 10, hit: 3, replace: true, dirs: { ...Object.fromEntries(Object.entries(HERO_SWING[o]).map(([f, lay]) => [f, { dir: `${B40}/${o}-attack/${NAME[f]}`, lay }])), ...heroSwing3(o), ...heroSwing4(o) } },
    death: { fps: 10, dirs: Object.fromEntries(CARD.map((f) => [f, { dir: `${B40}/deaths/${o}-death-${NAME[f]}/${NAME[f]}`, lay: HERO_FALL }])) },
  } })),
  /* the Sweep's Coat (the Hearth Chest's super-rare, lane/a-tower-art-gen 2026-11-16; round 6 redrew it as Tyler's hooded keeper): H1's recipe
     on its v3 character 2abf0617, one 6-frame roll a facing (south pushed from the front; east, north and west from the side faced), frames 0-4,
     the hands named down and empty (the first roll lifted the key and painted sparks). The frames sit on PixelLab's 76 px animation canvas, so
     each `still` is the facing's rotation on that canvas (6 px in), the drawing the roll started from. */
  { set: 'heroes', id: 'outfit_sweeps_coat', clips: {
    hit: { fps: 12, dirs: Object.fromEntries(CARD.map((f) => [f, { dir: `${SWEEP}/hit/${NAME[f]}`, still: `${SWEEP}/hit/${NAME[f]}.png`, lay: HIT5 }])) },
    attack: { fps: 10, hit: 3, dirs: { ...heroSwing3('sweeps_coat'), ...heroSwing4('sweeps_coat') } },
    death: heroFall2('sweeps_coat'),
  } },
  /* the faction outfits (lane/b-farm-house-faction-art 2026-11-18): the Sweep's Coat's recipe on their v3 characters, frames 0-4 of a 6-frame
     roll, each cleaned by its rule (art/world-src/gen-2026-11-18/faction-outfits/note.json). South, east and west only: every north roll grew
     the helm or the hood over the head (five rolls in all), so from behind both take the engine's 1 px recoil, as the druid does in e and n. */
  ...[['outfit_flamebearer', 'flamebearer-b79926f4'], ['outfit_emberkeeper', 'emberkeeper-3c9e676d']].map(([id, src]) => ({ set: 'factionwear', id, clips: {
    hit: { fps: 12, dirs: Object.fromEntries(['s', 'e', 'w'].map((f) => [f, { dir: `${FACTION}/${src}/hit/${NAME[f]}`, still: `${FACTION}/${src}/hit/${NAME[f]}.png`, lay: HIT5 }])) },
    attack: { fps: 10, hit: 3, dirs: { ...heroSwing3(id.slice(7)), ...heroSwing4(id.slice(7)) } },
    death: heroFall2(id.slice(7)),
  } })),
];
/* lane/combat-anim-art (2026-12-07, Tyler: the tank raises his shield, the archer aims at the shoulder, each weapon's skill its own motion):
   v3 rolls on each outfit's own PixelLab object (art/world-src/gen-2026-12-07/combat-anim, sheets cut by slice.mjs). A lay keeps only the
   frames before the body turns to the viewer (the read's refusal), the blow on index 3. `guard` is the shield raise, its last frame held
   while engaged (scene.js S13); `skill` plays in place of the swing on a skill blow (clip-hook.js H5). */
const CA = 'art/world-src/gen-2026-12-07/combat-anim';
/* lane/swing-diagonals (2026-12-11): the two diagonals the hero attacks lacked, pixminimax takes on each outfit's own object. A lay keeps the
   frames before the body turns to the viewer, the blow on index 3: berserker sw (F1 stance, F3 raise, F5 over the head, F2 the chop out low-left,
   hold, F1), dawnward se (F1, F2, F4 mace raised, F5 chopped down low-right, F7, F9). dawnward-attack-se-pm1 swings away from the foe: refused. */
const G11 = 'art/world-src/gen-2026-12-11';
const diagClip = (take, f, lay) => ({ [f]: { dir: `${G11}/${take}/${NAME[f]}`, lay } });
const caClip = (clip, lays) => Object.fromEntries(Object.entries(lays).map(([f, lay]) => [f, { dir: `${CA}/${clip}/${NAME[f]}`, lay }]));
const ANIM_ART = Object.freeze({
  outfit_knight: {
    guard: { fps: 10, dirs: caClip('knight-guard', { s: [0, 1, 2, 3], e: [0, 2, 3, 4], n: [0, 1, 2, 3], w: [0, 1, 2] }) },
    /* east re-rolled 12-20 (Tyler: brief 40's east shoved the shield out and drew the sword back). Every take turned away mid-swing, so
       r1's first three frames only: the sword raised over the shoulder, then thrust out at the foe (blow on index 3), and back */
    attack: { fps: 10, hit: 3, dirs: { e: { dir: 'art/world-src/gen-2026-12-20/knight-east/clean/out/outfit_knight/attack/east-r1', lay: [0, 2, 2, 1, 1, 0] } } },
  },
  outfit_ranger: { attack: { fps: 10, hit: 3, dirs: caClip('ranger-aim2', { s: [0, 2, 3, 5, 6, 8], n: [0, 2, 4, 5, 6, 8] }) } },
  outfit_berserker: {
    /* north from the first skill roll (lane/anim-audit 2026-12-07, anim-audit [pop]): both hatchets up overhead and chopped down in front.
       brief 40's north spread both arms out level and held them there for four frames, the "axes flung wide" Tyler saw on every swing */
    attack: { fps: 10, hit: 3, dirs: Object.assign(caClip('berserker-attack', { s: [0, 2, 3, 6, 7, 8] }), caClip('berserker-skill', { n: [0, 3, 4, 5, 6, 8] }), diagClip('berserker-attack-sw-pm1', 'sw', [0, 2, 4, 1, 1, 0])) },
    skill: { fps: 10, hit: 3, dirs: Object.assign(caClip('berserker-skill-r1', { s: [0, 2, 3, 4, 5, 8] }),
      /* north from r1: overhead, then the X crossing down in front (lane/archer-ns-aim: the first roll's north spread both arms wide twice) */
      caClip('berserker-skill-r1', { n: [0, 1, 3, 4, 5, 8] }), caClip('berserker-skill', { w: [0, 2, 3, 4, 2, 0] })) },
  },
  outfit_dawnward: { attack: { fps: 10, hit: 3, dirs: diagClip('dawnward-attack-se-pm2', 'se', [0, 1, 3, 4, 6, 8]) } },
  outfit_druid: {
    skill: { fps: 10, hit: 3, dirs: caClip('druid-skill', { s: [0, 1, 2, 4, 2, 0], e: [0, 1, 2, 3, 2, 0], n: [0, 1, 3, 4, 3, 0] }) },
    hit: { fps: 12, dirs: caClip('druid-hit', { e: HIT5, n: HIT5 }) },
  },
  outfit_witch: { skill: { fps: 10, hit: 3, dirs: caClip('witch-skill', { e: [0, 2, 3, 4, 3, 0], n: [0, 2, 3, 5, 3, 0], w: [0, 1, 2, 4, 3, 0] }) } },
  outfit_sorcerer: { skill: { fps: 10, hit: 3, dirs: caClip('sorcerer-skill', { s: [0, 1, 2, 4, 5, 0], e: [0, 1, 2, 4, 5, 0], n: [0, 1, 3, 4, 5, 0] }) } },
});
for (const row of BASE_CLIPS) {
  const add = ANIM_ART[row.id];
  if (!add) continue;
  for (const [name, clip] of Object.entries(add)) {
    const had = row.clips[name];
    row.clips[name] = had ? { ...had, dirs: { ...had.dirs, ...clip.dirs } } : clip;
  }
}
/* the 2026-12-06 flinch facings (hit-facings-2026-12-06.mjs) join each body's row: frames 0-4 at 12 fps as every flinch; a facing the row
   already draws keeps its shipped clip, and a body with no row here gets one */
const HIT_CUTS = [['forest', 'orchard_boar'], ['glade', 'glade_poacher'], ['glade', 'goblin_sluicer']];
function withHits(base, hits) {
  const rows = base.map((r) => ({ ...r, clips: { ...r.clips } }));
  for (const [set, id, f, dir] of hits) {
    let row = rows.find((r) => r.set === set && r.id === id);
    if (!row) rows.push(row = { set, id, clips: {} });
    const hit = row.clips.hit ? { ...row.clips.hit, dirs: { ...row.clips.hit.dirs } } : { fps: 12, dirs: {} };
    if (!hit.dirs[f]) hit.dirs[f] = { dir: GEN + dir, lay: HIT5 };
    row.clips.hit = hit;
  }
  /* a body with a facing cut after it shipped is laid whole, so the cut facing leaves its sheet (every hit facing it keeps is listed here) */
  for (const [set, id] of HIT_CUTS) {
    const row = rows.find((r) => r.set === set && r.id === id);
    row.clips.hit = { ...row.clips.hit, replace: true };
  }
  return rows;
}
/* drawn again whole on 2026-12-25 (import-first-grounds-2026-12-25.mjs), under new ids or over their old sheets: nothing here is laid on them */
export const GONE = new Set(['hunt/rat', 'hunt/cistern_spider', 'hunt/culvert_bat', 'hunt/kobold_tosher', 'hunt/rat_king', 'sewer/drain_rat', 'sewer/sump_slime',
  ...['briarcoat_wolf', 'dire_gray', 'grayjaw', 'gray_whelp', 'gray_wolf', 'orchard_boar'].map((id) => 'forest/' + id), ...['barn_spider', 'barn_wasp', 'granary_rat', 'turncoat'].map((id) => 'stead/' + id),
  ...['carrion_crow', 'glade_poacher', 'walking_vine', 'goblin_sluicer', 'brook_bear', 'rook_poacher'].map((id) => 'glade/' + id),
  ...['lost_visitor', 'quickthorn', 'rosehip', 'topiary_bull', 'sir_yew'].map((id) => 'mazefolk/' + id),
  ...['pit_drowned', 'banded_deserter', 'cut_jackdaw', 'turncoat_bowman', 'sergeant_brill'].map((id) => 'bellstone/' + id),
  ...['goblin_scavenger', 'goblin_skulker', 'goblin_digger', 'hobgoblin_foreman', 'chief_coppercap'].map((id) => 'warren/' + id),
  ...['slagling', 'goblin_coaler', 'crucible', 'turncoat_smelter', 'the_old_furnace'].map((id) => 'smeltfolk/' + id),
  ...['banded_pikeman', 'fordsunk', 'wight', 'bannerman'].map((id) => 'march/' + id), ...['ice_block', 'ice_cutter', 'sleet_sprite', 'frozen_pikeman', 'coldwell'].map((id) => 'icefolk/' + id),
  ...['greened_pikeman', 'bargeman', 'mudlark', 'color_sergeant'].map((id) => 'slake/' + id), ...['barrow_pikeman', 'cairn_wight', 'barrow_knight', 'captain_hask'].map((id) => 'muster/' + id), ...['foreman_hobb', 'ogre_bucker', 'ogre_hurler', 'camp_boar', 'pitch_pine'].map((id) => 'fellfolk/' + id),
  ...['provost', 'charred_pikeman', 'stoker', 'lurcher', 'pyre_wraith'].map((id) => 'pyrefolk/' + id), ...['gatekeeper', 'pyre_priest', 'lord_krell'].map((id) => 'holdkeep/' + id),
  ...['farmhand', 'grave_guard', 'hasks_lookout'].map((id) => 'holdguard/' + id),
  ...['ash_briar', 'seed_spitter', 'ash_carrier', 'ash_sower', 'sister_marl'].map((id) => 'ashfolk/' + id), ...['pit_rat', 'tanyard_flesher', 'hide_slinger', 'yard_bull', 'mother_brannock'].map((id) => 'tanfolk/' + id),
  ...['kiln_mote', 'lime_burner', 'quicklime_wight', 'chalk_golem', 'the_burnmaster'].map((id) => 'kilnfolk/' + id)]);
export const HUNT_CLIPS = Object.freeze(withHits(BASE_CLIPS, D6_HITS).filter((r) => !GONE.has(r.set + '/' + r.id)));
