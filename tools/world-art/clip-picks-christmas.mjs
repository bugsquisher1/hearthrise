// tools/world-art/clip-picks-christmas.mjs — WHICH DRAWN FRAMES THE CHRISTMAS LOOKS PLAY, read by eye off the contact sheets (import-christmas-heroes.mjs).
//
// A clip has nine frames, 0 the standing picture. An attack has six places and its damage shows on place 3, so the weapon's landing stands there.
// LAY is the order most facings play; PICKS overrides one: who -> version -> clip -> facing -> frames. `from` names another roll of a clip for a facing;
// `roof` cuts everything over a row of a clip's facing.
export const LAY = Object.freeze({
  walk: [1, 2, 4, 5, 7, 8], death: [0, 2, 3, 4, 6, 8], haul: [3, 5, 7],
  attack: { sword: [0, 2, 3, 5, 7, 8], twohand: [0, 2, 4, 6, 7, 0], bow: [0, 2, 5, 7, 8, 0], staff: [0, 2, 3, 4, 6, 8], javelin: [2, 4, 6, 8, 8, 0], grimoire: [1, 2, 4, 6, 7, 8], scythe: [0, 2, 3, 6, 7, 8] },
});
export const PICKS = {
  santa: {
    twohand: { attack: { e: [0, 1, 2, 6, 7, 8], n: [0, 1, 1, 6, 7, 0], ne: [0, 2, 3, 7, 6, 0], se: [0, 1, 2, 5, 6, 0], nw: [1, 2, 3, 5, 7, 0], w: [1, 2, 4, 5, 6, 8], sw: [1, 2, 4, 6, 7, 0] } },
    sword: {
      attack: { s: [0, 1, 3, 5, 6, 0], se: [1, 2, 2, 4, 6, 8], e: [0, 2, 3, 5, 6, 8], ne: [1, 2, 3, 5, 6, 8], n: [1, 2, 3, 6, 7, 8], w: [1, 2, 4, 5, 5, 8], sw: [1, 3, 4, 6, 7, 0], nw: [1, 2, 3, 4, 6, 0] },
      death: { n: [0, 2, 3, '@e/death/4', '@e/death/6', '@e/death/8'] },
      from: { 'attack/nw': 'attack-sword-52' },
    },
    bow: { attack: { s: [2, 5, 6, 7, 8, 0], e: [1, 3, 6, 7, 8, 0], n: [0, 2, 5, 6, 7, 0], ne: [1, 2, 5, 7, 8, 0], se: [1, 3, 5, 2, 8, 0], nw: [2, 3, 5, 7, 8, 0], w: [1, 3, 5, 7, 8, 0], sw: [1, 3, 5, 7, 8, 0] } },
    staff: { attack: { ne: [0, 2, 3, 4, 7, 8], se: [1, 2, 3, 5, 6, 8], nw: [1, 2, 3, 7, 7, 0], w: ['still', '~e/attack/2', '~e/attack/3', '~e/attack/4', '~e/attack/6', 'still'], sw: ['still', '~se/attack/2', '~se/attack/3', '~se/attack/5', '~se/attack/6', 'still'] } },
    grimoire: {
      roof: { 'walk/s': 14, 'walk/n': 14 },
      attack: { w: [1, 2, 5, 6, 7, 0] },
      death: { n: [0, '@e/death/2', '@e/death/3', '@e/death/4', '@e/death/6', '@e/death/8'] },
    },
    javelin: {
      attack: { s: [1, 3, 5, 8, 8, 0], e: [2, 4, 6, 7, 8, 0], se: [2, 4, 5, 7, 8, 0], nw: [2, 4, 5, 8, 8, 0], w: [2, 4, 5, 8, 8, 0], sw: [2, 3, 4, 8, 8, 0], ne: [2, 3, 5, 6, 8, 0] },
      death: { n: [0, 2, 3, '@e/death/4', '@e/death/6', '@e/death/8'] },
      from: { 'attack/ne': 'attack-javelin-52' },
    },
    scythe: {
      attack: { s: [1, 2, 3, 7, 6, 8], se: [1, 2, 2, 7, 6, 0], e: [1, 2, 2, 6, 7, 8], ne: [1, 2, 3, 6, 7, 8], n: [1, 2, 2, 7, 6, 8], nw: [1, 2, 3, 6, 7, 0], sw: [1, 2, 3, 7, 7, 8] },
      haul: { s: [5, 6, 7], se: [5, 6, 8], e: [5, 6, 7], ne: [4, 6, 7], nw: [5, 6, 7], sw: [5, 6, 7], n: [3, 5, 7] },
      from: { 'haul/n': 'haul-scythe-52' },
    },
  },
  krampus: {
    twohand: {
      attack: { s: [1, 2, 4, 7, 8, 0], se: [1, 2, 3, 5, 7, 8], e: [1, 2, 3, 6, 7, 8], ne: [1, 2, 2, 6, 7, 8], n: [1, 2, 2, 7, 7, 0], nw: [1, 2, 3, 5, 7, 0], w: [2, 3, 4, 7, 6, 8], sw: [1, 2, 5, 6, 7, 8] },
      death: { s: [0, 0, 3, 4, 6, 8] },
      from: { 'walk/e': 'walk-twohand-52', 'death/e': 'death-twohand-52' },
    },
    sword: {
      attack: { s: [1, 2, 3, 5, 6, 8], se: [1, 2, 3, 5, 6, 0], e: [1, 2, 3, 5, 6, 0], ne: [1, 2, 3, 5, 6, 8], n: [1, 2, 4, 5, 7, 8], nw: [1, 2, 4, 5, 6, 8], w: [1, 3, 4, 5, 7, 8], sw: [1, 2, 3, 6, 7, 8] },
      death: { n: [0, 2, 4, '@e/death/4', '@e/death/6', '@e/death/8'] },
      from: { 'walk/e': 'walk-sword-52', 'death/e': 'death-sword-52' },
    },
    bow: {
      attack: { s: [2, 5, 6, 7, 8, 0], e: [1, 2, 4, 7, 8, 0], ne: [1, 2, 3, 7, 8, 0], n: [1, 2, 2, 7, 8, 0], w: [1, 3, 4, 7, 8, 0], sw: [1, 3, 5, 7, 8, 0], se: ['still', '~sw/attack/3', '~sw/attack/5', '~sw/attack/7', '~sw/attack/8', 'still'], nw: ['still', '~ne/attack/2', '~ne/attack/3', '~ne/attack/7', '~ne/attack/8', 'still'] },
      death: { e: [0, 1, 3, '@s/death/4', '@s/death/6', '@s/death/8'] },
    },
    staff: { attack: { s: [1, 2, 3, 4, 6, 0], se: [1, 2, 3, 4, 7, 8], e: [1, 2, 3, 4, 7, 8], ne: [1, 2, 8, 7, 7, 0], n: [1, 2, 3, 4, 6, 8], nw: [1, 2, 3, 4, 4, 0], w: [1, 2, 2, 3, 3, 8], sw: ['still', '~se/attack/2', '~se/attack/3', '~se/attack/4', '~se/attack/7', 'still'] } },
    javelin: {
      attack: { se: [2, 4, 5, 7, 8, 0], e: [2, 4, 6, 7, 8, 0], ne: [2, 3, 4, 8, 8, 0], n: [2, 3, 4, 7, 7, 0], sw: [2, 3, 5, 8, 8, 0], s: [1, 2, 3, 7, 8, 0], nw: [3, 4, 5, 8, 8, 0], w: [1, 6, 7, 8, 6, 0] },
      from: { 'attack/s': 'attack-javelin-52', 'attack/nw': 'attack-javelin-52', 'attack/w': 'attack-javelin-52' },
      death: { e: [0, '@s/death/2', '@s/death/3', '@s/death/4', '@s/death/6', '@s/death/8'] },
    },
    grimoire: {
      attack: { s: [1, 2, 5, 7, 7, 8], se: [1, 2, 3, 5, 7, 8] },
      death: { e: [0, 2, 4, '@s/death/5', '@s/death/6', '@s/death/8'], n: [0, 2, 4, '@s/death/5', '@s/death/6', '@s/death/8'] },
      from: { 'walk/se': 'walk-grimoire-52' },
    },
    scythe: {
      attack: { s: [1, 2, 2, 6, 7, 8], se: [1, 2, 2, 6, 7, 8], ne: [1, 2, 2, 7, 7, 8], n: [1, 2, 7, 6, 7, 8], nw: [1, 2, 2, 7, 6, 0], sw: ['still', '~se/attack/2', '~se/attack/2', '~se/attack/6', '~se/attack/7', 'still'], e: [1, 2, 2, 5, 6, 8] },
      haul: { s: [4, 5, 6], se: [6, 7, 8], e: [5, 6, 7], ne: [5, 6, 7], nw: [4, 5, 6], sw: [5, 6, 7], n: [4, 5, 6] },
      from: { 'attack/e': 'attack-scythe-52', 'haul/n': 'haul-scythe-52' },
    },
  },
  snowman: {
    sword: { attack: { s: [1, 2, 3, 5, 7, 0], se: [1, 2, 3, 5, 7, 0], e: [1, 2, 3, 5, 7, 0], ne: [1, 2, 3, 5, 6, 0], n: [1, 2, 3, 5, 6, 0], nw: [1, 2, 3, 5, 6, 0], w: [1, 3, 4, 7, 8, 0], sw: [1, 2, 4, 6, 7, 0] } },
    twohand: {
      attack: { s: [1, 2, 3, 5, 6, 0], se: [1, 2, 3, 5, 6, 0], e: [1, 3, 5, 6, 7, 8], ne: [1, 2, 3, 7, 7, 0], n: [1, 2, 3, 6, 7, 0], nw: [1, 2, 3, 5, 6, 0], w: ['still', '~e/attack/3', '~e/attack/5', '~e/attack/6', '~e/attack/7', 'still'], sw: ['still', '~se/attack/2', '~se/attack/3', '~se/attack/5', '~se/attack/6', 'still'] },
      death: { e: [0, 0, 3, 6, 7, 8] },
    },
    bow: { attack: { s: [1, 2, 3, 4, 8, 0], se: [1, 2, 3, 4, 5, 0], e: [1, 2, 3, 4, 5, 0], ne: [1, 2, 3, 4, 8, 0], n: [1, 2, 3, 4, 7, 0], nw: [1, 2, 3, 4, 7, 0], w: [1, 2, 3, 4, 7, 0], sw: ['still', '~se/attack/2', '~se/attack/3', '~se/attack/4', '~se/attack/5', 'still'] } },
    staff: { attack: { s: [1, 2, 3, 4, 6, 0], se: [1, 2, 3, 4, 7, 0], e: [1, 2, 3, 4, 6, 0], ne: [1, 2, 2, 3, 3, 8], n: [1, 2, 3, 4, 4, 0], nw: [1, 2, 2, 3, 3, 8], w: ['still', '~e/attack/2', '~e/attack/3', '~e/attack/4', '~e/attack/6', 'still'], sw: ['still', '~se/attack/2', '~se/attack/3', '~se/attack/4', '~se/attack/7', 'still'] } },
    javelin: { attack: { s: [2, 3, 4, 8, 8, 0], se: [3, 4, 4, 7, 8, 0], e: [2, 3, 3, 8, 8, 0], ne: [2, 3, 3, 8, 8, 0], n: [1, 2, 3, 4, 8, 0], nw: [1, 3, 4, 8, 8, 0], w: [1, 3, 4, 8, 8, 0], sw: [2, 3, 3, 6, 7, 0] } },
    grimoire: {
      roof: { 'walk/s': 19 },
      attack: { s: [1, 4, 2, 2, 4, 0], se: [1, 2, 3, 4, 7, 0], e: [1, 3, 5, 6, 7, 0], ne: [1, 2, 3, 4, 6, 0], n: [1, 2, 3, 4, 7, 0], nw: [1, 2, 3, 4, 7, 0], w: [1, 2, 3, 4, 7, 0], sw: [1, 2, 3, 4, 6, 0] },
      death: { s: [0, 3, 3, 4, 6, 8], n: [0, '@e/death/3', '@e/death/4', '@e/death/5', '@e/death/6', '@e/death/8'] },
    },
    scythe: {
      attack: { s: [1, 1, 2, 6, 7, 0], e: [1, 2, 3, '@se/attack/6', '@se/attack/7', 8], se: [1, 2, 3, 6, 7, 0], ne: [1, 2, 3, 5, 6, 0], n: [1, 2, 2, 7, 6, 0], nw: [1, 2, 2, 6, 7, 0], sw: [1, 2, 3, 6, 7, 0] },
      haul: { s: [3, 5, 6], se: [3, 5, 6], e: [2, 5, 6], ne: [4, 6, 7], n: [3, 4, 5], nw: [3, 5, 6], sw: [5, 6, 7] },
    },
  },
};
