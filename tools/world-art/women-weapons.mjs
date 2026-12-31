// ════════════════════════════════════════════════════════════════════════
// tools/world-art/women-weapons.mjs — WHAT THE FOUR WOMEN HOLD, 2026-12-31 (read through weapon-masks.mjs WEAPON_MASKS; the looks are import-heroes-2026-12-31.mjs).
//
// The same spec shape as the shipped heroes' (weapon-masks.mjs). Where a weapon's color is nowhere else on the figure's edge, one box a facing answers every clip. The
// druid's staff is her hair's own brown, so it is followed: `staff(tip, end, …)` is its shaft and, round its first point, the ring and leaves of its head. Its lines were
// fitted to the drawn staff frame by frame and read over the art at x3; a frame within 2 px of its facing's own line has no key.
// ════════════════════════════════════════════════════════════════════════
const OUTLINE = (v) => ['outline', { v: [0, v] }], BOX = (x0, y0, x1, y1) => ['box', x0, y0, x1, y1], SEG = (x0, y0, x1, y1, r) => ['seg', x0, y0, x1, y1, r];
const EIGHT = ['s', 'e', 'n', 'w', 'se', 'sw', 'ne', 'nw'], NONE = Object.fromEntries(['death', 'corpse'].flatMap((a) => ['s', 'e', 'n', 'w'].map((d) => [a + '.' + d, null])));
const at = (keys, shapes) => Object.fromEntries(keys.map((k) => [k, shapes]));
/** The same boxes on a frame laid the other way round. */
const flip = (boxes) => boxes.map(([k, x0, y0, x1, y1]) => [k, 63 - x1, y0, 63 - x0, y1]);
const both = (boxes) => boxes.concat(flip(boxes));
/** A staff from its tip to its end, then any line of it past the hand; its head is 9 px long and 5 wide on either side. */
const staff = (x0, y0, x1, y1, ...more) => {
  const len = Math.hypot(x1 - x0, y1 - y0), k = Math.min(1, 7 / len), out = [SEG(x0, y0, x1, y1, 2), SEG(x0, y0, x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, 5)];
  for (let i = 0; i < more.length; i += 4) out.push(SEG(more[i], more[i + 1], more[i + 2], more[i + 3], 2));
  return out;
};
/** All that shows of the staff's head behind her hair. */
const leaves = (x, y) => [SEG(x, y - 1, x, y, 3)];

export const WOMEN_WEAPONS = Object.freeze({
  /* an axe in each hand: steel at arm's length, over her head and beside her knees. Her fur has its grays, at the shoulders, where no box is */
  wolfmane: (() => {
    const rest = both([BOX(0, 0, 31, 16), BOX(0, 14, 19, 39), BOX(0, 40, 25, 57)]), front = [...rest, BOX(24, 46, 40, 58)];
    return {
      materials: [OUTLINE(0.14), ['steel', { s: [0, 0.2], v: [0.2, 1] }]], use: ['steel'],
      rects: {
        ...at(EIGHT, rest), e: [...rest, BOX(36, 42, 46, 53)], w: [...rest, BOX(19, 42, 34, 54)], ...NONE,
        ...at(['attack.s.3', 'attack.s.4', 'skill.s.3', 'skill.s.4'], front), 'attack.w.3': [...rest, BOX(14, 27, 23, 40)], 'attack.e.3': flip([...rest, BOX(14, 27, 23, 40)]),
        'attack.sw.3': [...rest, BOX(15, 28, 23, 41)], 'attack.se.3': flip([...rest, BOX(15, 28, 23, 41)]), 'attack.nw.3': [...rest, BOX(15, 20, 23, 34)], 'attack.ne.3': flip([...rest, BOX(15, 20, 23, 34)]),
        ...at(['skill.w.0', 'skill.w.3'], [...rest, BOX(13, 13, 24, 32)]), ...at(['skill.e.0', 'skill.e.3'], flip([...rest, BOX(13, 13, 24, 32)])),
      },
    };
  })(),
  /* the longbow, on the outside of her on every side but the west, where it stands before her */
  wayfarer: (() => {
    const drawn = [BOX(0, 0, 25, 52)], up = [BOX(20, 6, 28, 57)];
    const shots = (dirs, turn) => Object.fromEntries(dirs.flatMap((d) => [0, 1, 2, 3, 4, 5].map((i) => ['attack.' + d + '.' + i, turn(i === 5 ? [BOX(34, 12, 41, 57)] : i % 4 ? drawn : up)])));
    return {
      materials: [OUTLINE(0.12), ['wood', { h: [22, 48], s: [0.45, 1], v: [0.4, 1] }]], use: ['wood'],
      rects: {
        ...at(['s', 'se', 'sw'], [BOX(38, 8, 52, 56)]), e: [BOX(38, 8, 52, 57)], ...at(['n', 'ne', 'nw'], [BOX(12, 6, 26, 57)]), w: [BOX(31, 10, 35, 57)], ...NONE,
        ...shots(['s', 'n', 'w', 'sw', 'nw'], (b) => b), ...shots(['e', 'se', 'ne'], flip),
      },
    };
  })(),
  /* the staff and its crystal: her belt is its brown, inside her, and so are her boots, under row 51; from the front the lock beside her face has the crystal's blue */
  stargazer: (() => {
    const all = BOX(0, 0, 63, 51), front = [BOX(0, 0, 23, 51), BOX(24, 0, 34, 20), BOX(35, 0, 63, 51), BOX(24, 37, 34, 51)];
    return {
      materials: [OUTLINE(0.1), ['crystal', { h: [165, 206], s: [0.13, 1], v: [0.68, 1] }], ['wood', { h: [20, 40], s: [0.5, 1] }]], use: ['crystal', 'wood'],
      rects: { ...at(['s', 'sw', 'se'], [...front, BOX(38, 50, 46, 59)]), ...at(['attack.sw.1', 'attack.sw.2'], [BOX(0, 0, 22, 51), BOX(23, 0, 63, 20), BOX(29, 21, 63, 51)]), e: [all, BOX(37, 50, 43, 59)], ...at(['n', 'ne', 'nw'], [all, BOX(16, 50, 26, 59)]), w: [all, BOX(30, 50, 37, 59)], ...NONE },
    };
  })(),
  wildwood: {
    materials: [OUTLINE(0.11), ['skin', { h: [22, 32], s: [0.3, 0.5], v: [0.7, 1] }]], skip: ['skin'],
    rects: {
      ...at(['s', 'e', 'n', 'w'].flatMap((d) => ['death.' + d, 'corpse.' + d]), null),   // in her hand until she lies
      s: staff(18, 17.5, 21.5, 57.5), e: staff(35.5, 18.5, 37, 58.5), n: staff(44, 17.5, 41.5, 57.5), w: staff(26.5, 16.5, 26, 55.5), se: staff(25, 16.5, 27, 57.5),
      sw: staff(18.5, 15, 20.5, 56), ne: staff(43, 18, 43, 57), nw: leaves(35, 16.5), 'walk.s.0': staff(19, 13.5, 22.5, 54.5), 'walk.s.1': staff(19, 14.5, 23.5, 56.5),
      'walk.s.2': staff(22, 15.5, 24, 57.5), 'walk.s.3': staff(23, 14, 23.5, 58), 'walk.s.4': staff(19.5, 14.5, 21.5, 56.5), 'walk.s.5': staff(18, 15, 21, 56.5),
      'walk.e.0': staff(38.5, 17, 38.5, 50), 'walk.e.1': staff(38.5, 17.5, 40, 58.5), 'walk.e.2': staff(40.5, 17.5, 34.5, 58), 'walk.e.3': staff(40, 17.5, 32, 56.5),
      'walk.e.4': staff(33, 17.5, 33.5, 58.5), 'walk.e.5': staff(32.5, 17.5, 35.5, 58.5), 'walk.n.0': staff(44, 15.5, 44, 55.5), 'walk.n.1': staff(44, 14.5, 44, 54.5),
      'walk.n.2': staff(44, 14.5, 42.5, 54.5), 'walk.n.3': staff(43, 15.5, 40.5, 55.5), 'walk.n.4': staff(43, 14.5, 41.5, 54.5), 'walk.n.5': staff(44, 13.5, 42.5, 53.5),
      'walk.w.0': staff(27, 14.5, 26, 54), 'walk.w.1': staff(25.5, 17, 25, 49), 'walk.w.2': staff(24.5, 16, 24, 56), 'walk.w.3': staff(23.5, 16, 23, 55),
      'walk.w.4': staff(24.5, 16, 24, 55), 'walk.se.0': staff(25, 14.5, 27, 57.5), 'walk.se.2': staff(21, 15.5, 24, 58.5), 'walk.se.3': staff(21, 15.5, 23, 58.5),
      'walk.sw.0': staff(19, 14.5, 22.5, 55.5), 'walk.sw.1': staff(19, 14.5, 22.5, 49.5), 'walk.sw.3': staff(16, 13.5, 19.5, 54.5), 'walk.sw.4': staff(16, 16.5, 19.5, 57.5),
      'walk.ne.0': staff(44, 14, 44, 55), 'walk.ne.1': staff(44, 13, 44, 54), ...at(['walk.ne.2', 'walk.ne.4'], staff(43, 15, 43, 56)), 'walk.ne.5': staff(43, 14, 43, 55),
      'walk.nw.0': leaves(37, 15), 'walk.nw.1': leaves(37, 16), 'walk.nw.2': staff(40.5, 16, 39, 46), 'walk.nw.3': staff(42, 18, 42.5, 26), 'walk.nw.4': leaves(40, 15.5),
      'walk.nw.5': leaves(37.5, 14.5), ...at(['hit.s.1', 'hit.s.3'], staff(20, 18.5, 21.5, 57.5)), 'hit.s.2': staff(21, 18.5, 22.5, 51.5),
      'hit.s.4': staff(19, 17.5, 22.5, 51.5), ...at(['hit.e.1', 'hit.e.3'], staff(33.5, 19.5, 36, 58.5)), 'hit.e.2': staff(32.5, 19.5, 36.5, 58.5),
      ...at(['hit.n.1', 'hit.n.3'], staff(46, 18.5, 42.5, 57.5)), 'hit.n.2': staff(47, 18.5, 43, 57.5), ...at(['hit.w.1', 'hit.w.3'], staff(28.5, 17.5, 26, 55.5)),
      'hit.w.2': staff(29.5, 17.5, 27, 50.5), 'hit.w.4': staff(27.5, 16.5, 27, 50.5), ...at(['hit.se.1', 'hit.se.3'], staff(23, 17.5, 27.5, 58.5)),
      'hit.se.2': staff(22, 17.5, 26.5, 58.5), 'hit.sw.2': staff(21, 16.5, 22.5, 49.5), 'hit.sw.4': staff(19, 15.5, 22.5, 49.5),
      ...at(['hit.ne.1', 'hit.ne.3'], staff(41, 19, 42, 56.5)), 'hit.ne.2': staff(40, 19, 42, 56.5), ...at(['hit.nw.1', 'hit.nw.3'], leaves(37, 17.5)),
      'hit.nw.2': leaves(38, 17.5), 'attack.s.0': staff(19, 13.5, 21, 55.5), 'attack.s.1': staff(21, 4, 22, 46), 'attack.s.2': staff(27.5, 4.5, 24, 47.5),
      'attack.s.3': staff(49, 22.5, 15, 43.5), 'attack.s.4': staff(50, 18.5, 17, 41), 'attack.s.5': staff(18.5, 15, 21, 58), 'attack.e.0': staff(39, 12, 40.5, 52),
      'attack.e.1': staff(39, 5, 42.5, 27, 43, 27, 44, 42), 'attack.e.2': staff(42, 10, 37, 48.5),
      ...at(['attack.e.3', 'attack.se.3'], staff(49, 21.5, 36.5, 32, 36.5, 32, 14.5, 44.5)), ...at(['attack.e.4', 'attack.se.4'], staff(49, 19.5, 35, 31, 37, 31, 16.5, 41)),
      'attack.e.5': staff(40, 8.5, 40, 51), 'attack.n.0': staff(41.5, 12, 41, 29), 'attack.n.1': staff(40, 10.5, 40, 45.5),
      'attack.n.2': staff(41, 8, 39.5, 27, 40, 27, 39.5, 50), 'attack.n.3': staff(35.5, 6, 36.5, 24), 'attack.n.4': staff(38, 6, 39, 24),
      'attack.n.5': staff(42.5, 12, 42.5, 54), 'attack.w.0': staff(24.5, 6.5, 24, 47.5), 'attack.w.1': staff(31, 6, 27.5, 20, 28, 20, 22.5, 43.5),
      'attack.w.2': staff(27, 4, 25.5, 19, 25.5, 19, 23.5, 38), ...at(['attack.w.3', 'attack.sw.3'], staff(14, 21.5, 26.5, 32, 26.5, 32, 48.5, 44.5)),
      ...at(['attack.w.4', 'attack.sw.4'], staff(14, 19.5, 28, 31, 26, 31, 46.5, 41)), 'attack.se.0': staff(22, 6.5, 25.5, 50.5), 'attack.se.1': staff(24.5, 2.5, 25.5, 43.5),
      'attack.se.2': staff(29, 2.5, 24.5, 46.5), 'attack.sw.0': staff(18, 12.5, 22, 54.5), 'attack.sw.1': staff(21.5, 3, 21, 45), 'attack.sw.2': staff(30, 2, 25, 29.5),
      'attack.ne.0': staff(43.5, 10, 43.5, 51), ...at(['attack.ne.1', 'attack.ne.4'], staff(42, 5, 43, 44)), 'attack.ne.2': staff(40, 4.5, 41, 23.5, 42, 22, 42, 41.5),
      'attack.ne.3': staff(42.5, 4, 40.5, 20, 41.5, 20, 41.5, 38.5), 'attack.ne.5': staff(42.5, 11.5, 41, 53.5), 'attack.nw.0': staff(36, 10, 35.5, 20),
      'attack.nw.1': staff(36, 4, 34.5, 13.5), 'attack.nw.2': staff(31, 2.5, 31, 12.5), 'attack.nw.3': staff(32.5, 3, 31.5, 13), 'attack.nw.4': staff(37, 5, 35, 15),
      'attack.nw.5': leaves(35, 13.5), 'death.s.0': staff(19, 15.5, 22, 57.5), 'death.s.1': staff(22, 15.5, 20.5, 51.5), 'death.s.2': staff(32, 21, 11.5, 55),
      'death.e.0': staff(39.5, 17.5, 37.5, 58.5), 'death.e.1': staff(43.5, 18.5, 36.5, 57.5), 'death.e.2': staff(54, 28, 40, 41), 'death.n.0': staff(43, 15.5, 42, 32),
      'death.n.1': staff(46, 15.5, 43.5, 24.5), 'death.n.2': staff(53, 27, 46, 36), 'death.w.0': staff(24.5, 16, 20.5, 56), 'death.w.1': staff(27, 15.5, 18.5, 55.5),
      'death.w.2': [SEG(39, 27, 44, 27, 2), SEG(33, 35, 8, 53.5, 2)], 'skill.s.0': staff(19, 12.5, 21, 54.5),
      ...at(['skill.s.1', 'skill.s.2', 'skill.s.3'], staff(20, 3.5, 21.5, 16.5, 20.5, 18, 21, 41)), 'skill.s.4': staff(18, 8.5, 20, 50.5),
      'skill.s.5': staff(18, 15.5, 21, 57.5), 'skill.e.0': staff(40.5, 12, 38.5, 52), 'skill.e.1': staff(35.5, 3, 35, 20.5), 'skill.e.2': staff(31.5, 3.5, 31.5, 16.5),
      'skill.e.3': staff(33.5, 3.5, 33.5, 24.5), 'skill.e.4': staff(37, 6, 37.5, 45), 'skill.e.5': staff(40, 11.5, 40, 51), 'skill.n.0': staff(44, 9.5, 42.5, 49.5),
      'skill.n.1': staff(44, 3.5, 42.5, 43.5), 'skill.n.2': staff(43, 3.5, 41, 40.5), 'skill.n.3': staff(43, 3.5, 41, 39.5), 'skill.n.4': staff(43.5, 6.5, 43, 47.5),
      'skill.n.5': staff(43.5, 14, 43, 55), 'skill.w.0': staff(24, 7, 24, 48), 'skill.w.1': staff(27, 3, 25.5, 32), 'skill.w.2': staff(30.5, 3, 30.5, 27),
      'skill.w.3': staff(32, 3, 30.5, 19), 'skill.w.4': staff(24.5, 15, 27.5, 55),
    },
  },
});
