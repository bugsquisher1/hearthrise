// ════════════════════════════════════════════════════════════════════════
// src/data/world/town/work-bodies.js — THE BODY OF EVERY HERO LOOK AT A JOB (display only; src/world/render/bare-hands.js draws it).
//
// Tyler 2026-12-27: "The arms look fake af hahaha", then "All look good!" of this one. A hero at a job is its own attack clip, seen from the
// side: the frame with its arms up and the frame with its arms down, the weapon rubbed out and the tool put in the same hand. So shoulders,
// sleeves and cape are the look's own, and nothing is drawn onto a body.
//   of      the look the frames come from, where another version of the same outfit has the better swing (else its own)
//   up, hit   frame     the frame of its attack, facing east
//             hand      where the hand that holds the tool is
//             cut       boxes of weapon rubbed out, [x0, y0, x1, y1], and the outline closed where they were; `keep`: boxes inside them left alone
//             cutLine   the same along a slanted blade, [x0, y0, x1, y1, half its width]
//             mend      a weapon in front of the body: these pixels take the color of the one [dx, dy] away, [x0, y0, x1, y1, dx, dy]; mendLine: slanted
// All in the frame's own pixels: 64 x 64, the feet at FEET. A new hero look needs a row here (tests/at-work.mjs AW-10).
// PURE ESM DATA.
// ════════════════════════════════════════════════════════════════════════
const VERSION = /_(bow|staff|twohand|scythe|grimoire|javelin)$/;

export const FEET = Object.freeze([32, 58]);
const BODIES = {
  bargeman_oilskins: {
    up: { frame: 3, hand: [38, 42], cut: [[40, 37, 49, 45], [17, 42, 24, 48]] },
    hit: { frame: 2, hand: [37, 43], cut: [[39, 39, 48, 47], [15, 41, 23, 47]] } },
  barrow_graveknight: {
    up: { frame: 0, hand: [34, 45], cut: [[37, 35, 41, 46], [36, 48, 42, 54]], cutLine: [[36, 46, 50, 58, 3.6]] },
    hit: { frame: 0, hand: [34, 45], cut: [[37, 35, 41, 46], [36, 48, 42, 54]], cutLine: [[36, 46, 50, 58, 3.6]] } },
  barrow_king: { of: 'barrow_king_twohand',
    up: { frame: 2, hand: [38, 38], cut: [[37, 24, 48, 34], [35, 29, 38, 32]] },
    hit: { frame: 0, hand: [37, 42], cut: [[39, 36, 50, 49]] } },
  bellfounder: {
    up: { frame: 2, hand: [36, 39], cut: [[21, 37, 24, 41], [38, 37, 45, 41]], mend: [[31, 37, 38, 40, 0, -3]] },
    hit: { frame: 2, hand: [36, 39], cut: [[21, 37, 24, 41], [38, 37, 45, 41]], mend: [[31, 37, 38, 40, 0, -3]] } },
  bellfounder_bow: {
    up: { frame: 1, hand: [38, 38], cut: [[37, 24, 43, 35], [40, 34, 43, 42], [37, 41, 43, 48]], mend: [[35, 29, 35, 34, -2, 0]] },
    hit: { frame: 3, hand: [43, 31], cut: [[36, 15, 47, 28], [45, 28, 47, 34], [36, 34, 47, 44]] } },
  bellfounder_staff: {
    up: { frame: 1, hand: [34, 42], cut: [[36, 19, 41, 29], [36, 29, 38, 37]] },
    hit: { frame: 3, hand: [37, 40], cut: [[6, 34, 20, 40], [39, 40, 53, 47]] } },
  bellfounder_twohand: {
    up: { frame: 2, hand: [37, 45], cut: [[39, 41, 50, 51]] },
    hit: { frame: 3, hand: [36, 43], cut: [[38, 40, 50, 50]] } },
  bellstone_champion: {
    up: { frame: 3, hand: [38, 41], cut: [[40, 39, 46, 43], [19, 42, 23, 46]], mend: [[30, 41, 37, 43, 0, -3]] },
    hit: { frame: 4, hand: [37, 43], cut: [[39, 44, 49, 48], [22, 42, 24, 46]], mend: [[31, 45, 38, 47, 0, -4]] } },
  bellstone_quarryman: {
    up: { frame: 2, hand: [32, 34], cut: [[15, 29, 24, 42]] },
    hit: { frame: 4, hand: [29, 43], cut: [[37, 41, 46, 56], [34, 44, 37, 47]] } },
  berserker: {
    up: { frame: 3, hand: [38, 42], cut: [[40, 41, 48, 49]] },
    hit: { frame: 4, hand: [38, 42], cut: [[40, 41, 48, 49]] } },
  /* its hands are empty in every frame: nothing to rub out */
  bladecaller: {
    up: { frame: 3, hand: [42, 37] },
    hit: { frame: 1, hand: [40, 38] } },
  brute: {
    up: { frame: 3, hand: [34, 40], cut: [[36, 42, 45, 50], [34, 46, 36, 51]] },
    hit: { frame: 4, hand: [33, 41], cut: [[35, 43, 44, 52]] } },
  copper_delver: {
    up: { frame: 2, hand: [32, 46], cut: [[14, 26, 25, 37]] },
    hit: { frame: 3, hand: [29, 45], cut: [[37, 37, 47, 49]], mend: [[31, 43, 36, 44, 0, -2]] } },
  dawnward: {
    up: { frame: 2, hand: [40, 25], cut: [[30, 10, 38, 19], [36, 20, 37, 21]] },
    hit: { frame: 4, hand: [41, 42], cut: [[43, 41, 52, 49]] } },
  druid: {
    up: { frame: 1, hand: [39, 40], cut: [[41, 26, 50, 39], [40, 33, 41, 37]] },
    hit: { frame: 3, hand: [38, 44], cut: [[40, 40, 50, 48], [20, 42, 25, 46]], mend: [[26, 43, 36, 45, 0, -3]] } },
  emberkeeper: {
    up: { frame: 3, hand: [49, 37] },
    hit: { frame: 5, hand: [40, 43] } },
  flamebearer: {
    up: { frame: 3, hand: [51, 36] },
    hit: { frame: 1, hand: [39, 43] } },
  frost_reaver: {
    up: { frame: 1, hand: [38, 33], cut: [[35, 15, 39, 29], [33, 8, 39, 19]] },
    hit: { frame: 3, hand: [38, 40], cut: [[40, 29, 50, 43]] } },
  glade_staghunter: {
    up: { frame: 1, hand: [39, 33], cut: [[36, 13, 42, 29], [35, 28, 37, 31]] },
    hit: { frame: 3, hand: [40, 28], cut: [[36, 6, 43, 25], [42, 24, 43, 31], [37, 31, 43, 47]] } },
  grave_warden: {
    up: { frame: 1, hand: [37, 42], cut: [[41, 30, 47, 44], [38, 30, 41, 39]] },
    hit: { frame: 3, hand: [35, 44], cut: [[40, 37, 47, 52], [37, 38, 40, 43]] } },
  grimoire: {
    up: { frame: 1, hand: [38, 21], cut: [[37, 27, 44, 35], [41, 27, 45, 38]] },
    hit: { frame: 0, hand: [40, 36], cut: [[37, 26, 44, 34]] } },
  harvest_reeve: {
    up: { frame: 1, hand: [34, 40], cut: [[38, 26, 47, 34], [36, 31, 38, 41]] },
    hit: { frame: 3, hand: [32, 43], cut: [[36, 42, 45, 53]] } },
  hearth_flamewarden: {
    up: { frame: 1, hand: [37, 35], cut: [[14, 22, 24, 32], [37, 40, 46, 47]] },
    hit: { frame: 3, hand: [36, 45], cut: [[16, 34, 20, 39], [38, 46, 49, 56]] } },
  hold_captain: {
    up: { frame: 1, hand: [41, 41], cut: [[40, 43, 47, 57]] },
    hit: { frame: 5, hand: [35, 43], cut: [[37, 40, 53, 48]] } },
  javelin: {
    up: { frame: 2, hand: [11, 24], cut: [[33, 15, 49, 21], [0, 18, 8, 28], [14, 20, 23, 23]] },
    hit: { frame: 3, hand: [46, 31] } },
  knight: {
    up: { frame: 1, hand: [41, 35], cut: [[40, 18, 50, 33], [38, 37, 45, 47]] },
    hit: { frame: 3, hand: [38, 45], cut: [[40, 40, 63, 50], [37, 34, 46, 42]] } },
  krampus: { of: 'krampus_twohand',
    up: { frame: 5, hand: [40, 38], cut: [[40, 23, 55, 36], [43, 23, 55, 38], [18, 47, 24, 53]], mendLine: [[24, 51, 35, 39, 1.8, 4, 3]] },
    hit: { frame: 3, hand: [41, 43], cut: [[7, 38, 21, 42], [44, 39, 56, 48]], mend: [[22, 40, 43, 42, 0, -3]] } },
  mosslight_stalker: {
    up: { frame: 4, hand: [39, 33] },
    hit: { frame: 2, hand: [35, 43], cut: [[37, 41, 45, 47]] } },
  muster_warlord: {
    up: { frame: 5, hand: [37, 47], cut: [[14, 47, 23, 52], [39, 42, 50, 53]] },
    hit: { frame: 3, hand: [37, 49], cut: [[14, 45, 23, 50], [39, 45, 48, 56]] } },
  pine_feller: {
    up: { frame: 1, hand: [34, 36], cut: [[17, 21, 26, 31], [26, 26, 28, 31], [37, 35, 39, 41]] },
    hit: { frame: 4, hand: [28, 44], cut: [[35, 41, 46, 52]] } },
  pyre_stoker: {
    up: { frame: 5, hand: [37, 43], cut: [[14, 38, 23, 46], [38, 43, 48, 47]] },
    hit: { frame: 4, hand: [37, 44], cut: [[14, 34, 24, 44], [38, 44, 48, 49]] } },
  pyre_sworn: { of: 'pyre_sworn_twohand',
    up: { frame: 1, hand: [39, 35], cut: [[39, 26, 49, 32], [41, 33, 49, 41]] },
    hit: { frame: 4, hand: [35, 43], cut: [[37, 39, 47, 54]] } },
  ranger: {
    up: { frame: 1, hand: [41, 35], cut: [[40, 28, 50, 42]], keep: [[39, 33, 43, 37]] },
    hit: { frame: 3, hand: [42, 36], cut: [[41, 20, 55, 48]], keep: [[40, 34, 43, 38]] } },
  reaper: {
    up: { frame: 1, hand: [37, 34], cut: [[13, 0, 63, 15], [13, 15, 25, 25], [38, 36, 49, 45]] },
    hit: { frame: 3, hand: [41, 36], cut: [[9, 33, 20, 38], [43, 32, 63, 49], [41, 50, 63, 60], [39, 56, 44, 60]], mend: [[21, 35, 39, 37, 0, 3]] } },
  roost_drakehide: {
    up: { frame: 2, hand: [42, 38], cut: [[38, 22, 43, 35]] },
    hit: { frame: 4, hand: [40, 45], mendLine: [[24, 46, 41, 52, 2.6, 0, -6]] } },
  salt_boiler_garb: {
    up: { frame: 2, hand: [36, 38], cut: [[36, 25, 42, 36]] },
    hit: { frame: 3, hand: [38, 43], cut: [[13, 36, 21, 42], [40, 41, 49, 50], [38, 45, 40, 49]] } },
  santa: { of: 'santa_twohand',
    up: { frame: 5, hand: [40, 39], cut: [[41, 26, 57, 36], [44, 26, 57, 39], [16, 44, 21, 48]] },
    hit: { frame: 3, hand: [41, 41], cut: [[8, 34, 11, 39], [39, 43, 55, 53]], mend: [[26, 41, 38, 43, 0, 3]] } },
  shieldmaiden: {
    up: { frame: 0, hand: [29, 44], cut: [[36, 31, 43, 47], [34, 47, 43, 53], [36, 53, 43, 56]] },
    hit: { frame: 0, hand: [29, 44], cut: [[36, 31, 43, 47], [34, 47, 43, 53], [36, 53, 43, 56]] } },
  slake_corsair: {
    up: { frame: 3, hand: [31, 42], cut: [[37, 36, 45, 42]], mend: [[35, 39, 36, 42, 0, 4]] },
    hit: { frame: 2, hand: [34, 43], cut: [[36, 41, 48, 47]] } },
  snowman: { of: 'snowman_twohand',
    up: { frame: 5, hand: [39, 36], cut: [[42, 25, 58, 40], [19, 48, 23, 55]], mendLine: [[24, 52, 34, 42, 3, 5, 4]] },
    hit: { frame: 3, hand: [31, 44], mend: [[33, 41, 43, 45, 0, 5]], cut: [[9, 38, 20, 43], [43, 40, 57, 53]] } },
  sorcerer: {
    up: { frame: 5, hand: [43, 36], cut: [[44, 24, 56, 29], [45, 30, 56, 38]] },
    hit: { frame: 2, hand: [43, 45], cut: [[45, 30, 56, 55]] } },
  stargazer: {
    up: { frame: 1, hand: [40, 35], cut: [[37, 9, 43, 21], [39, 25, 43, 33], [39, 37, 42, 54]] },
    hit: { frame: 2, hand: [41, 42], cut: [[33, 0, 40, 18], [36, 18, 40, 20]] } },
  sweeps_coat: {
    up: { frame: 3, hand: [42, 37] },
    hit: { frame: 1, hand: [41, 38] } },
  veteran: {
    up: { frame: 0, hand: [36, 39], cut: [[38, 36, 58, 45]] },
    hit: { frame: 3, hand: [39, 41], cut: [[41, 42, 60, 58], [41, 37, 46, 42], [37, 43, 41, 46]] } },
  wayfarer: {
    up: { frame: 0, hand: [37, 32], cut: [[36, 6, 42, 16], [37, 17, 42, 29], [36, 35, 42, 54]] },
    hit: { frame: 4, hand: [37, 37], cut: [[36, 6, 43, 16], [37, 17, 43, 34], [38, 39, 43, 53], [40, 34, 43, 40]] } },
  wildwood: {
    up: { frame: 2, hand: [40, 29], cut: [[35, 6, 49, 27], [37, 42, 42, 51]] },
    hit: { frame: 3, hand: [37, 34], cut: [[39, 14, 54, 32], [12, 37, 24, 46]], mend: [[25, 32, 35, 38, 0, -3]] } },
  witch: {
    up: { frame: 3, hand: [35, 44], cut: [[38, 39, 50, 46]] },
    hit: { frame: 2, hand: [33, 44], cut: [[37, 41, 48, 48]] } },  wolfmane: {
    up: { frame: 3, hand: [38, 32], cut: [[40, 25, 50, 40], [36, 46, 41, 53]], mend: [[31, 47, 35, 52, 0, 5]] },
    hit: { frame: 3, hand: [38, 32], cut: [[40, 25, 50, 40], [36, 46, 41, 53]], mend: [[31, 47, 35, 52, 0, 5]] } },
};
for (const b of Object.values(BODIES)) { Object.freeze(b.up); Object.freeze(b.hit); Object.freeze(b); }
Object.freeze(BODIES);

/** The body of hero look `id` ('outfit_...') at a job, and the sprite its frames come from. Null for a look with no row. */
export function bodyOf(id) {
  const look = String(id).replace(/^outfit_/, ''), key = Object.hasOwn(BODIES, look) ? look : look.replace(VERSION, ''), body = Object.hasOwn(BODIES, key) ? BODIES[key] : null;
  return body && { id: 'outfit_' + (body.of || key), up: body.up, hit: body.hit };
}

/* A body leans from the waist: the rows over CHEST move by all of it, those down to WAIST by half, and the legs stand */
const CHEST = 36, WAIST = 46;
/** How far row `y` of a leaning body is moved: [across, down]. */
export const sway = (y, lean, down) => (y < CHEST ? [lean, down] : y < WAIST ? [Math.trunc(lean / 2), down] : [0, 0]);
