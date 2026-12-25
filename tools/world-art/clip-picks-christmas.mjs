// tools/world-art/clip-picks-christmas.mjs — WHICH DRAWN FRAMES THE CHRISTMAS LOOKS PLAY, read by eye off the contact sheets (import-christmas-heroes.mjs).
//
// A clip has nine frames, 0 the standing picture. An attack has six places and its damage shows on place 3, so the weapon's landing stands there.
// LAY is the order most facings play; PICKS overrides one: who -> version -> clip -> facing -> frames. `from` names another roll of a clip for a facing;
// `roof` cuts everything over a row of a clip's facing.
export const LAY = Object.freeze({
  walk: [1, 2, 4, 5, 7, 8], death: [0, 2, 4, 5, 6, 8], haul: [3, 5, 7],
  attack: { sword: [0, 2, 3, 5, 7, 8], twohand: [0, 2, 4, 6, 7, 0], bow: [0, 2, 5, 7, 8, 0], staff: [0, 2, 3, 4, 6, 8], javelin: [2, 4, 6, 8, 8, 0], grimoire: [1, 2, 4, 6, 7, 8], scythe: [0, 2, 3, 6, 7, 8] },
});
export const PICKS = {
  santa: {
    twohand: { attack: { e: [0, 1, 2, 6, 7, 8], n: [0, 1, 1, 6, 7, 0], ne: [0, 2, 3, 7, 6, 0] } },
    bow: { attack: { s: [2, 5, 6, 7, 8, 0], e: [1, 3, 6, 7, 8, 0], n: [0, 2, 5, 6, 7, 0], ne: [1, 2, 5, 7, 8, 0] } },
    staff: { attack: { ne: [0, 2, 3, 4, 7, 8] } },
    grimoire: { roof: { 'walk/s': 14, 'walk/n': 14 } },
    javelin: { attack: { s: [1, 3, 5, 8, 8, 0], e: [2, 4, 6, 7, 8, 0] } },
  },
  krampus: {},
  snowman: {},
};
