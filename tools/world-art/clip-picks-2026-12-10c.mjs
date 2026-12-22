// tools/world-art/clip-picks-2026-12-10c.mjs — the kept rolls of lane/art-gen-1210b's second wave (see clip-facings-2026-12-09.mjs).
// The heroes' diagonal flinches and swings the shipped sheets lacked (a hero facing a diagonal snapped to the nearest cardinal to
// flinch or swing), rolled from the shipped idle frame 0 by art/world-src/gen-2026-12-10c/clips/plan.mjs, cleaned by
// gen-2026-12-09/morrow/clean.mjs, read at x2 (sheet-<batch>-<outfit>.png). A lay that skips a frame skips the roll's burst there.
// [set, sprite id, clip, facing, frames folder relative to art/world-src/gen-2026-12-09/m-hits/, lay (raw frame indices in play order)].
const C = '../../gen-2026-12-10c/clips/clean/out/', C3 = '../../gen-2026-12-10c/clips/clean/out-h3/', A2 = '../../gen-2026-12-10c/clips/clean/out-a2/', A3 = '../../gen-2026-12-10c/clips/clean/out-a3/', A4 = '../../gen-2026-12-10c/clips/clean/out-a4/';
const row = (set, o, clip, f, roll, lay) => [set, 'outfit_' + o, clip, f, `${C}outfit_${o}/${clip}/${NAME[f]}-r${roll}`, lay];
const NAME = { s: 'south', e: 'east', n: 'north', w: 'west', se: 'south-east', sw: 'south-west', ne: 'north-east', nw: 'north-west' };
const L = [0, 1, 2, 3, 4], A5 = '../../gen-2026-12-10c/clips/clean/out-a5/';
/** Batch h1: flinch diagonals. Misses: the brute's south-west (both rolls ghosted), the druid's south-east (both grew green bursts). */
export const R10C_PICKS = Object.freeze([
  row('heroes', 'berserker', 'hit', 'ne', 1, L), row('heroes', 'berserker', 'hit', 'nw', 1, L),
  row('heroes', 'berserker', 'hit', 'se', 1, L), row('heroes', 'berserker', 'hit', 'sw', 1, L),
  row('heroes', 'brute', 'hit', 'ne', 2, L), row('heroes', 'brute', 'hit', 'nw', 2, [0, 1, 3, 4, 5]),
  row('heroes', 'brute', 'hit', 'se', 2, L),
  row('heroes', 'dawnward', 'hit', 'ne', 1, [0, 1, 3, 4, 5]), row('heroes', 'dawnward', 'hit', 'nw', 2, L),
  row('heroes', 'dawnward', 'hit', 'se', 1, L), row('heroes', 'dawnward', 'hit', 'sw', 1, [0, 2, 3, 4, 5]),
  row('heroes', 'knight', 'hit', 'ne', 1, [0, 3, 4, 5, 6]), row('heroes', 'knight', 'hit', 'nw', 2, [0, 1, 3, 4, 5]),
  row('heroes', 'knight', 'hit', 'sw', 2, [0, 2, 3, 4, 5]),
  row('heroes', 'sweeps_coat', 'hit', 'ne', 2, L), row('heroes', 'sweeps_coat', 'hit', 'nw', 2, L),
  row('heroes', 'sweeps_coat', 'hit', 'se', 2, L), row('heroes', 'sweeps_coat', 'hit', 'sw', 1, L),
  /* batch h2: the far heroes and the faction coats (and the coats' north). Miss: the ranger's north-east (both rolls turned or burst). */
  row('farheroes', 'druid', 'hit', 'ne', 1, [0, 3, 4, 5, 6]), row('farheroes', 'druid', 'hit', 'nw', 2, [0, 3, 4, 5, 6]),
  row('farheroes', 'druid', 'hit', 'sw', 2, [0, 2, 4, 5, 6]),
  row('farheroes', 'ranger', 'hit', 'nw', 1, [0, 3, 4, 5, 6]), row('farheroes', 'ranger', 'hit', 'se', 1, [0, 2, 3, 4, 5]),
  row('farheroes', 'sorcerer', 'hit', 'ne', 2, [0, 3, 4, 5, 6]), row('farheroes', 'sorcerer', 'hit', 'se', 2, [0, 1, 4, 5, 6]),
  row('farheroes', 'sorcerer', 'hit', 'sw', 1, [0, 2, 3, 4, 5]),
  row('farheroes', 'witch', 'hit', 'ne', 2, L), row('farheroes', 'witch', 'hit', 'nw', 2, L),
  row('farheroes', 'witch', 'hit', 'se', 2, L), row('farheroes', 'witch', 'hit', 'sw', 1, L),
  row('factionwear', 'emberkeeper', 'hit', 'n', 1, L), row('factionwear', 'emberkeeper', 'hit', 'ne', 1, L),
  row('factionwear', 'emberkeeper', 'hit', 'nw', 1, L), row('factionwear', 'emberkeeper', 'hit', 'se', 1, L),
  row('factionwear', 'emberkeeper', 'hit', 'sw', 2, [0, 1, 3, 4, 5]),
  row('factionwear', 'flamebearer', 'hit', 'n', 1, L), row('factionwear', 'flamebearer', 'hit', 'se', 1, L),
  /* batch h3 (three rolls, its own folder): the last flinch facings and the misses re-rolled, and the rat's north. Miss: the bone wall's
     north again (every roll grew a head or a halo). */
  ...[['heroes', 'brute', 'sw', 3, L], ['farheroes', 'druid', 'se', 1, [0, 1, 3, 4, 5]], ['farheroes', 'ranger', 'ne', 3, [0, 1, 3, 4, 5]],
    ['factionwear', 'flamebearer', 'ne', 1, L], ['factionwear', 'flamebearer', 'nw', 1, L], ['factionwear', 'flamebearer', 'sw', 1, [0, 2, 3, 4, 5]]]
    .map(([set, o, f, k, lay]) => [set, 'outfit_' + o, 'hit', f, `${C3}outfit_${o}/hit/${NAME[f]}-r${k}`, lay]),
  /* cut after the first in-game watch (2026-12-11): the brute's se (the maul head is cut off at the blow), the dawnward's sw (the shield grows) and ne (a painted swoosh) */
  /* batch a1: swing diagonals, six of the nine raw frames, the blow on index 3 (HERO_SWING). Misses: the dawnward's north-east (bursts); the berserker's ne, se, sw and the dawnward's se lose the weapon mid-swing (anim-audit [weapon]). */
  ...[['brute', 'ne', 2, [0, 2, 3, 5, 6, 8]], ['brute', 'nw', 2, [0, 1, 4, 5, 6, 8]], ['brute', 'sw', 1, [0, 2, 3, 4, 7, 8]],
    ['berserker', 'nw', 2, [0, 2, 4, 5, 6, 8]],
    /* dawnward nw cut 12-20 with the knight's: both rolls drop the shield and punch with the bare fist */
    /* knight 12-20 (Tyler: the shield, not the sword, struck on some facings): se and sw re-picked to r1's sword thrust (r2 punched and flung
       the shield), frames past its bursts; nw cut (r1 burst and paled, r2 punched with the empty hand), so a foe north-west swings through n or w */
    ['knight', 'ne', 2, [0, 1, 5, 6, 7, 8]], ['knight', 'se', 1, [0, 1, 2, 6, 7, 8]], ['knight', 'sw', 1, [0, 1, 1, 6, 7, 8]],
    ['sweeps_coat', 'ne', 2, [0, 2, 3, 4, 6, 8]], ['sweeps_coat', 'nw', 1, [0, 2, 3, 4, 6, 8]], ['sweeps_coat', 'se', 1, [0, 2, 4, 5, 6, 8]], ['sweeps_coat', 'sw', 2, [0, 2, 3, 5, 6, 8]]]
    .map(([o, f, k, lay]) => row('heroes', o, 'attack', f, k, lay)),
  /* batch a2 (its own folder): the far heroes' and the emberkeeper's swing diagonals, and the druid's south at last.
     Misses: the sorcerer's south-west (burst, then turned), the witch's south-east (grew a tail); the druid's se and the witch's nw, sw lose the weapon mid-swing. */
  ...[['farheroes', 'druid', 'ne', 1, [0, 2, 3, 5, 6, 8]], ['farheroes', 'druid', 'nw', 1, [0, 2, 3, 4, 6, 8]], 
    ['farheroes', 'druid', 's', 1, [0, 2, 4, 5, 6, 8]], ['farheroes', 'druid', 'sw', 1, [0, 2, 5, 6, 7, 8]],
    ['farheroes', 'ranger', 'ne', 2, [0, 2, 3, 5, 6, 8]], ['farheroes', 'ranger', 'nw', 2, [0, 2, 4, 5, 6, 8]], ['farheroes', 'ranger', 'se', 2, [0, 2, 3, 5, 6, 8]],
    ['farheroes', 'ranger', 'sw', 1, [0, 2, 3, 4, 6, 8]],
    ['farheroes', 'sorcerer', 'ne', 1, [0, 2, 3, 5, 6, 8]], ['farheroes', 'sorcerer', 'nw', 1, [0, 2, 5, 6, 7, 8]], ['farheroes', 'sorcerer', 'se', 2, [0, 2, 4, 5, 6, 8]],
    ['farheroes', 'witch', 'ne', 1, [0, 2, 3, 5, 6, 8]],
    ['factionwear', 'emberkeeper', 'ne', 1, [0, 2, 3, 5, 6, 8]], ['factionwear', 'emberkeeper', 'se', 2, [0, 2, 3, 5, 6, 8]], ['factionwear', 'emberkeeper', 'sw', 2, [0, 2, 3, 4, 6, 8]]]
    .map(([set, o, f, k, lay]) => [set, 'outfit_' + o, 'attack', f, `${A2}outfit_${o}/attack/${NAME[f]}-r${k}`, lay]),
  /* batch a3 (three rolls, its own folder): the flamebearer's four diagonals, the emberkeeper's nw, and a1's misses re-rolled. The berserker's ne and sw and the dawnward's se lost the weapon again: left to the nearest facing. */
  ...[['factionwear', 'flamebearer', 'ne', 2, [0, 2, 3, 4, 5, 8]], ['factionwear', 'flamebearer', 'nw', 2, [0, 2, 3, 4, 6, 8]],
    ['factionwear', 'flamebearer', 'se', 2, [0, 2, 3, 4, 6, 8]], ['factionwear', 'flamebearer', 'sw', 3, [0, 2, 3, 4, 5, 8]],
    ['factionwear', 'emberkeeper', 'nw', 1, [0, 2, 3, 4, 6, 8]],
    ['heroes', 'berserker', 'se', 3, [0, 2, 3, 4, 5, 8]]]
    .map(([set, o, f, k, lay]) => [set, 'outfit_' + o, 'attack', f, `${A3}outfit_${o}/attack/${NAME[f]}-r${k}`, lay]),
  /* batch a4 (three rolls): a2's misses re-rolled. Miss: the sorcerer's south-west a third time (the staff grows or bursts). */
  ...[['druid', 'se', 1], ['witch', 'nw', 1], ['witch', 'se', 1], ['witch', 'sw', 1]]
    .map(([o, f, k]) => ['farheroes', 'outfit_' + o, 'attack', f, `${A4}outfit_${o}/attack/${NAME[f]}-r${k}`, f === 'sw' ? [0, 3, 4, 5, 6, 8] : [0, 2, 4, 5, 6, 8]]),
  /* batch a5 (lane/art-gen-1210c, seven rolls, sheet-a5-*.png): the last misses. Misses again: the berserker's sw and dawnward's se swing (every kept roll punches with the weapon hidden) */
  ['vaultdead', 'bone_wall', 'hit', 'n', `${A5}bone_wall/hit/north-r3`, L],
  ...[['farheroes', 'sorcerer', 'sw', 7], ['heroes', 'berserker', 'ne', 4]]
    .map(([set, o, f, k]) => [set, 'outfit_' + o, 'attack', f, `${A5}outfit_${o}/attack/${NAME[f]}-r${k}`, [0, 2, 4, 5, 6, 8]]),
]);
