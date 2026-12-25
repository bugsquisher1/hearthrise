// ════════════════════════════════════════════════════════════════════════
// src/data/hunt-chart.js — THE HUNTS MAP (UI overhaul, ?ui=iron): the drawn map of each region (owner-approved, 2026-12-22).
//
// One row a region. Its land is drawn afresh for each of SHEETS' sizes (assets/ui/iron/map/<region>-<size>.png), never one sheet scaled, and
// a place is a spot in chart units (520 x 430) that every size reads the same way (src/shell/windows/hunt-map.js). `pins` are the
// hunting grounds: where each stands, and its drawing in places.png (`art`: x, y, w, h; the same drawing in the pen alone lies INK_ROW
// lower). `still` are the other spots the land was drawn around at one size on every sheet (the town, a clearing), so distances
// stretch around them and not through them. `names` are set in type along a path, so they read in the player's language: land, water, way
// (a road out) or town, `side` the end they start from; a path runs longer than its English name,
// so a translation has room. A ground with no pin is shown in the list only.
// The sheets are drawn by art/ui-concepts/2026-12-22/map/draw (regions.py, places.py); SHEETS, EDGE and BLEED are that tool's own.
// The Quickthorn Maze and the Greenfire Smelter are drawn into places.png by art/ui-concepts/2026-12-22/map/art/two-places.py.
// Data only: a ground's state (picked, above, hunted, Depth 20) is the window's (src/shell/windows/hunt-chart.js).
// ════════════════════════════════════════════════════════════════════════

/** The chart in chart units. */
export const CHART = Object.freeze({ w: 520, h: 430 });

/** Each drawn size in px, largest first, inside BLEED px of land that runs on past it; the chart stands EDGE px in from the size's own edge. */
export const SHEETS = Object.freeze({ l: [976, 968], n: [752, 688], m: [692, 593], t: [564, 590], s: [564, 456] });
export const EDGE = 24;
export const BLEED = 64;

/** How far under a ground's drawing in color the same one stands in the pen alone (places.png). */
export const INK_ROW = 220;

export const HUNT_CHART = Object.freeze([
  Object.freeze({ region: 'greenhaven', still: [[172, 250], [284, 338]], pins: Object.freeze([
    { hunt: 'mill_cellar', x: 110, y: 318, art: [280, 55, 49, 51] },
    { hunt: 'millrace_sewer', x: 226, y: 330, art: [336, 55, 50, 43] },
    { hunt: 'meadowbrook_thicket', x: 300, y: 158, art: [224, 55, 55, 52] },
    { hunt: 'wickstead', x: 372, y: 294, art: [168, 165, 53, 49] },
    { hunt: 'mosslight_glade', x: 452, y: 92, art: [0, 110, 53, 53] },
    { hunt: 'quickthorn_maze', x: 36, y: 200, art: [280, 165, 53, 49] },
    { hunt: 'coppercap_warrens', x: 474, y: 34, art: [280, 0, 55, 43] },
    { hunt: 'bellstone_cut', x: 86, y: 118, art: [56, 0, 55, 54] },
    { hunt: 'greenfire_smelter', x: 440, y: 208, art: [336, 165, 53, 52] },
    { hunt: 'gallowgate', x: 200, y: 170, art: [336, 0, 53, 46] },
  ].map((p) => Object.freeze(p))), names: Object.freeze([
    { key: 'bellstone_ridge', kind: 'land', path: [[150, 74], [230, 70], [320, 74]] },
    { key: 'copper_hill', kind: 'land', path: [[380, -2], [526, -2]], side: 'end' },
    { key: 'meadowbrook', kind: 'water', path: [[296, 268], [330, 252], [352, 236], [368, 210], [398, 190], [420, 152]] },
    { key: 'to_barrow_march', kind: 'way', path: [[330, 251], [528, 251]], side: 'end' },
    { key: 'south_road', kind: 'way', path: [[200, 428], [360, 428]], side: 'start' },
    { key: 'havora', kind: 'town', path: [[-20, 244], [146, 244]], side: 'end' },
  ].map((n) => Object.freeze(n))) }),
  Object.freeze({ region: 'barrow_march', still: [[48, 196], [420, 198]], pins: Object.freeze([
    { hunt: 'hasks_ford', x: 196, y: 110, art: [0, 55, 49, 44] },
    { hunt: 'the_icehouse', x: 292, y: 80, art: [280, 110, 50, 44] },
    { hunt: 'the_slake', x: 372, y: 256, art: [0, 165, 55, 42] },
    { hunt: 'muster_barrows', x: 128, y: 242, art: [56, 110, 53, 48] },
    { hunt: 'pyre_field', x: 236, y: 316, art: [168, 110, 52, 42] },
    { hunt: 'krells_hold', x: 402, y: 140, art: [112, 55, 50, 50] },
    { hunt: 'ash_gardens', x: 496, y: 222, art: [0, 0, 55, 37] },
    { hunt: 'the_tanyards', x: 294, y: 176, art: [56, 165, 49, 36] },
    { hunt: 'lime_kilns', x: 470, y: 330, art: [168, 55, 53, 43] },
    { hunt: 'sallow_moss', x: 440, y: 380, art: [224, 110, 48, 43] },
    { hunt: 'hobbs_fell', x: 48, y: 196, art: [56, 55, 54, 52] },
  ].map((p) => Object.freeze(p))), names: Object.freeze([
    { key: 'hasks_river', kind: 'water', path: [[218, 76], [226, 44], [236, 6]] },
    { key: 'from_havora', kind: 'way', path: [[-6, 132], [70, 128], [150, 124]], side: 'start' },
    { key: 'pine_slope', kind: 'land', path: [[-10, 146], [164, 146]] },
  ].map((n) => Object.freeze(n))) }),
  Object.freeze({ region: 'morrow_hills', still: [[92, 326], [232, 296], [330, 170]], pins: Object.freeze([
    { hunt: 'cobalt_delvings', x: 176, y: 170, art: [224, 0, 49, 51] },
    { hunt: 'charwood', x: 438, y: 268, art: [168, 0, 52, 43] },
  ].map((p) => Object.freeze(p))), names: Object.freeze([
    { key: 'to_morrow', kind: 'way', path: [[410, 6], [524, 6]], side: 'start' },
    { key: 'from_krells_hold', kind: 'way', path: [[-4, 372], [190, 372]], side: 'start' },
  ].map((n) => Object.freeze(n))) }),
]);

/** The chart row and pin a ground stands on, or null (a ground with no pin is in the list only). Pure. */
export function chartPinOf(hunt) {
  for (const c of HUNT_CHART) { const p = c.pins.find((x) => x.hunt === hunt); if (p) return { chart: c, pin: p }; }
  return null;
}
