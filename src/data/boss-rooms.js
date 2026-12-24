// ════════════════════════════════════════════════════════════════════════
// src/data/boss-rooms.js — THE THREE BOSS ROOMS OVER CALL OUT AND BOSS HALL (?ui=iron; the owner-approved prototype, 2026-12-23): the sizes a
// room is drawn at, who stands where in it, and its lights.
//
// tools/make-depth-scenes.mjs saves each room in full light as assets/ui/iron/depth/boss-<ground>-<size>.png, and its --check holds every row here
// to the drawing (art/ui-concepts/2026-12-23/boss-fights/room.js). src/shell/windows/boss-room.js lights it and stands the figures in it.
// A share is of the room's width, `up` is art px over the floor, `top` art px over the room's top edge.
// ════════════════════════════════════════════════════════════════════════
const all = (o) => { for (const v of Object.values(o)) if (v && typeof v === 'object') all(v); return Object.freeze(o); };

/** Each size in art px, two screen px each, from the lowest to the highest. */
export const ROOM_SIZES = all({ s: { w: 188, h: 58 }, m: { w: 220, h: 72 }, l: { w: 220, h: 96 }, b: { w: 311, h: 112 } });

/** The floor's line in a room `h` art px high. Pure. */
export const floorAt = (h) => h - Math.round(h * 0.24);

/** ground -> { dark, tint: the light everywhere; lamps: a share, a height, a reach and what it adds to red, green and blue; fires: a share, px beside it, a
    height and the flame's own; boss, adds: where they stand; gloom: how much light finds an add; rim: the fire caught on an add's edge (0xRRGGBB) }. */
export const BOSS_ROOMS = all({
  millrace_sewer: {
    dark: 0.42, tint: [0.92, 1.05, 1], boss: 0.62, adds: [0.80, 0.925, 0.985], gloom: 0.26, rim: 0x4c662e,
    lamps: [{ x: 0.17, top: 6, r: 78, c: [0.86, 0.88, 0.80] }, { x: 0.65, up: 22, r: 58, c: [0.46, 0.78, 0.26] }, { x: 0.46, up: 26, r: 30, c: [0.62, 0.42, 0.18] }, { x: 0.93, up: 22, r: 36, c: [0.34, 0.56, 0.18] }],
    fires: [{ x: 0.46, dx: 0.5, up: 26, h: 7 }],
  },
  coppercap_warrens: {
    dark: 0.38, tint: [1.06, 0.94, 0.84], boss: 0.61, adds: [0.755, 0.88, 0.975], gloom: 0.42, rim: 0x8a4a20,
    lamps: [{ x: 0.03, up: 24, r: 46, c: [0.66, 0.70, 0.66] }, { x: 0.25, up: 28, r: 42, c: [0.92, 0.62, 0.30] }, { x: 0.75, up: 12, r: 66, c: [1.05, 0.58, 0.22] }, { x: 0.55, up: 28, r: 26, c: [0.62, 0.40, 0.18] }],
    fires: [{ x: 0.25, dx: 0.5, up: 28, h: 8 }, { x: 0.75, dx: -9, up: 1, h: 11 }, { x: 0.75, dx: 0, up: 1, h: 15 }, { x: 0.75, dx: 9, up: 1, h: 11 }],
  },
  krells_hold: {
    dark: 0.40, tint: [1, 0.92, 0.98], boss: 0.63, adds: [0.80, 0.90, 0.98], gloom: 0.26, rim: 0x7e2620,
    lamps: [{ x: 0.10, up: 30, r: 44, c: [0.52, 0.60, 0.78] }, { x: 0.43, up: 22, r: 50, c: [0.98, 0.52, 0.24] }, { x: 0.565, up: 22, r: 40, c: [0.80, 0.42, 0.20] }, { x: 0.77, up: 10, r: 58, c: [1.05, 0.42, 0.20] }],
    fires: [{ x: 0.43, dx: 0, up: 15, h: 13 }, { x: 0.565, dx: 0, up: 15, h: 13 }],
  },
});

/** What wins in a hall, measured (BOSS_HALLS `bars`, whose lines hold the same numbers: tests/boss-iron.mjs): eat under this share of health, cast the group heal
    with this many heroes under a share, the single heal under a share, and whether its four are named. In percent. */
export const HALL_ADVICE = all({ krells_hold: { eat: 75, circle: { heroes: 2, under: 80 }, mend: 85, party: true } });

/** Where the party stands, the tank ahead of the rest: [a share of the width, how far down the floor]. */
export const PARTY_SPOTS = all([[0.355, 0.62], [0.265, 0.98], [0.175, 0.55], [0.085, 0.92]]);

/** A flame from its rim to its heart (0xRRGGBB). */
export const FLAME = all([0x9a2e14, 0xe0622a, 0xffc45a, 0xfff0c4]);
