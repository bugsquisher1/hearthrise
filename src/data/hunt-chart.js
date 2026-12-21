// ════════════════════════════════════════════════════════════════════════
// src/data/hunt-chart.js — THE HUNTS MAP (UI overhaul, ?ui=iron): the surveyor's chart of each region.
//
// One row a region: its drawn chart (assets/ui/iron/map/<art>.png, ink on transparent, drawn at 2 px a chart
// unit on a 520 x 430 unit sheet: ported from the prototype's R-map charts, tools/ui-proto/r_map_chart.py on
// claude/project-thread-f5rq57) and its ground pins. A pin is where a ground sits on the chart (x, y in chart
// units), which side its name stands (anchor: middle under the seal, start to the right, end to the left), the
// ink seal drawn from one of its creatures (assets/ui/iron/map/seal-<head>.png), and where its name wraps (wrap:
// the word count on the first line). A ground with no pin is shown in the list only.
// Data only: the chart's states (picked, in range, above, outgrown) are the window's (src/shell/windows/hunt-chart.js).
// ════════════════════════════════════════════════════════════════════════

/** The chart sheet in chart units (one art px each). */
export const CHART = Object.freeze({ w: 520, h: 430 });

export const HUNT_CHART = Object.freeze([
  Object.freeze({ region: 'greenhaven', art: 'greenhaven', pins: Object.freeze([
    { hunt: 'mill_cellar', x: 110, y: 318, head: 'rat' },
    { hunt: 'millrace_sewer', x: 226, y: 330, head: 'drain_rat' },
    { hunt: 'meadowbrook_thicket', x: 300, y: 158, head: 'gray_wolf', wrap: 1 },
    { hunt: 'wickstead', x: 372, y: 294, head: 'granary_rat' },
    { hunt: 'mosslight_glade', x: 452, y: 92, head: 'carrion_crow', wrap: 1 },
    { hunt: 'coppercap_warrens', x: 474, y: 34, head: 'goblin_scavenger', anchor: 'end' },
    { hunt: 'bellstone_cut', x: 86, y: 118, head: 'banded_deserter' },
    { hunt: 'gallowgate', x: 200, y: 170, head: 'body_taker', anchor: 'start' },
  ].map((p) => Object.freeze(p))) }),
  Object.freeze({ region: 'barrow_march', art: 'barrow-march', pins: Object.freeze([
    { hunt: 'hasks_ford', x: 196, y: 110, head: 'banded_pikeman', anchor: 'end' },
    { hunt: 'the_icehouse', x: 292, y: 80, head: 'ice_block', anchor: 'start' },
    { hunt: 'the_slake', x: 372, y: 256, head: 'greened_pikeman', anchor: 'start' },
    { hunt: 'muster_barrows', x: 128, y: 242, head: 'barrow_pikeman', anchor: 'start' },
    { hunt: 'pyre_field', x: 236, y: 316, head: 'charred_pikeman', anchor: 'start' },
    { hunt: 'krells_hold', x: 402, y: 140, head: 'farmhand', anchor: 'end' },
    { hunt: 'ash_gardens', x: 496, y: 222, head: 'ash_briar', anchor: 'end' },
    { hunt: 'the_tanyards', x: 294, y: 176, head: 'pit_rat', anchor: 'start' },
    { hunt: 'lime_kilns', x: 470, y: 330, head: 'kiln_mote', anchor: 'end' },
    { hunt: 'sallow_moss', x: 440, y: 380, head: 'turf_imp', anchor: 'end' },
  ].map((p) => Object.freeze(p))) }),
]);

/** The chart row and pin a ground stands on, or null (a ground with no pin is in the list only). Pure. */
export function chartPinOf(hunt) {
  for (const c of HUNT_CHART) { const p = c.pins.find((x) => x.hunt === hunt); if (p) return { chart: c, pin: p }; }
  return null;
}
