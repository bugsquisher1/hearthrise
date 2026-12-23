#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/greenfire-smelter-2026-12-23.mjs — THE GREENFIRE SMELTER'S BODIES, ICONS AND SLAG, RE-POURED FROM SHIPPED ART (no generation).
//
//   node tools/world-art/greenfire-smelter-2026-12-23.mjs [--check]
//
// Copper makes a fire burn green, so every ember, coal and torch pixel of the sources turns to one green fire ramp (GREENFIRE) and the metal round it
// to copper. Every sheet keeps its frames, clips, anchor and class; only colours change (tools/world-art/repour.mjs).
//   slagling          kiln_mote (kilnfolk)           its orange cracks to green fire, its stone to copper slag: black glass, blue-green where the light falls
//   crucible          pan_fire (saltfolk)            the pan to copper, its coals to green fire
//   the_old_furnace   chalk_golem (kilnfolk)         the chalk to copper with verdigris in its shade, the fire in its belly to green
//   goblin_coaler     goblin_scavenger (warren)      the pot on its head to iron, its sack to coal
//   turncoat_smelter  stoker (pyrefolk)              red wool to verdigris
//   gs_furnace        lk_draw_kiln (kilns)           the chalk tower sooted, green fire in its mouth
//   gs_copper_crane   lk_chalk_crane (kilns)         its load to copper blocks
//   gs_fire_grate     tower_ember_grate (tower)      the embers to green fire
//   gs_scorch_mark    ty_scorch (yard)               a pour of copper burnt into the floor: soot, scorched brown, verdigris specks
// `slagFill` and `clinkerFill` are the Charwood's cracked ember ground and the Fell's rock: zone-grounds-2026-12-14.mjs paints the slag runs and heaps with them.
// Every colour written is a palette colour. Then: build.mjs --set smeltfolk, --set smelter, anim-audit --check, tests/world-assets.mjs, tests/pixel-icons.mjs.
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { R, INK, lum, hueSat, at, same, pour, readArt, repours, runRepour, facingOf, topOf } from './repour.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const SET = 'smeltfolk';
/* the fire of burning copper, its dark edge to its core */
const GREENFIRE = Object.freeze([R.leaf[3], R.leaf[4], R.venom[0], R.venom[0], R.venom[0], R.venom[0], R.venom[0], R.mithril[3]]);
const COPPER = Object.freeze([R.bronze[0], R.bronze[0], R.bronze[1], R.bronze[2], R.bronze[3], R.torch[1]]);
const VERDIGRIS = Object.freeze([R.mithril[0], R.mithril[0], R.mithril[1], R.mithril[1], R.mithril[2]]);
/* a hot pixel: a saturated red to yellow (every fire in the sources) */
const hot = (c, s0 = 0.55) => { const [h, s] = hueSat(c); return s > s0 && (h < 0.16 || h > 0.95) && lum(c) > 0.13; };
const fire = (c) => at(GREENFIRE, (lum(c) - 0.12) / 0.66);
const slag = (c) => (hot(c, 0.6) ? fire(c) : lum(c) < 0.05 ? INK : at([R.shadow[1], R.stone[0], R.stone[0], R.stone[1], R.stone[2]], (lum(c) - 0.05) / 0.45));

/* a slagling's body: on the paving it was the same gray as the floor and only its cracks showed (2026-12-23, seen in play), so it is darker than
   every floor here, with a lit side that shows on a dark window too */
const slagBody = (c) => { const l = lum(c); return hot(c, 0.6) ? fire(c) : l < 0.12 ? INK : l < 0.27 ? R.shadow[1] : l < 0.36 ? R.mithril[0] : R.mithril[1]; };

const POURS = Object.freeze({
  slagling: slagBody,
  crucible: (c) => { const l = lum(c); return hot(c, 0.6) ? fire(c) : l < 0.06 ? INK : at(COPPER.slice(1, 5), (l - 0.06) / 0.5); },
  the_old_furnace: (c) => { const [h, s] = hueSat(c), l = lum(c); return hot(c, 0.45) && l > 0.2 && !(h > 0.1 && s < 0.5) ? fire(c) : l < 0.06 ? INK : l > 0.36 && l < 0.48 ? R.mithril[1] : at([R.bronze[0], R.bronze[0], R.bronze[1], R.bronze[1], R.bronze[2], R.skin[0]], (l - 0.06) / 0.88); },
  goblin_coaler: (c, x, y) => {
    const [h, s] = hueSat(c), l = lum(c);
    if (l < 0.05) return INK;
    if (s > 0.45 && h < 0.13) return at(R.iron, (l - 0.1) / 0.55);               // the copper pot it wears: an iron one, off the smelter's own shelf
    if (h > 0.05 && h < 0.13 && s > 0.2) return at([R.shadow[0], R.shadow[1], R.shadow[2], R.stone[0], R.stone[1]], l / 0.5);   // the sack and its wraps: coal
    return at([R.shadow[2], R.leaf[1], R.moss[0], R.moss[1], R.bone[0]], (l - 0.08) / 0.65);   // goblin hide
  },
  turncoat_smelter: (c) => { const [h, s] = hueSat(c), l = lum(c); return l < 0.05 ? INK : hot(c, 0.68) && l > 0.24 ? at(VERDIGRIS, (l - 0.2) / 0.3) : l > 0.5 ? R.skin[0] : at([R.shadow[1], R.shadow[2], R.shadow[3], R.earth[2], R.earth[3], R.earth[4]], (l - 0.05) / 0.42); },
});
const BODIES = Object.freeze({
  slagling: 'kilnfolk/kiln_mote', crucible: 'saltfolk/pan_fire', the_old_furnace: 'kilnfolk/chalk_golem', goblin_coaler: 'warren/goblin_scavenger', turncoat_smelter: 'pyrefolk/stoker',
});

/* two clips the sources draw unsteadily (tools/world-art/anim-audit.mjs, read frame by frame 2026-12-23) */
const STEADY = Object.freeze({
  /* standing north-east, the scavenger shuffles its feet twice a breath: every frame stands on the second one's legs */
  goblin_coaler: { steadied: 'the legs of its north-east idle, held on one frame', steady: (img, cell, side) => {
    const f = facingOf(img, cell, side, 'idle', 'ne');
    for (let i = 0; i < f.n; i++) if (i !== 1) for (let y = 31; y < cell; y++) for (let x = 0; x < (y < 37 ? 30 : cell); x++) f.put(i, x, y, f.rgba(1, x, y));
  } },
  /* walking north, the stoker's fork goes out of its hands after two steps: the first frame's body, arms and fork ride every step, over that step's own legs */
  turncoat_smelter: { steadied: 'its north walk, where the tongs stay in hand for all six steps', steady: (img, cell, side) => {
    const f = facingOf(img, cell, side, 'walk', 'n'), HIP = 50, top = topOf(f, 0), body = [];
    for (let y = 0; y <= HIP; y++) for (let x = 0; x < cell; x++) body.push([x, y, f.rgba(0, x, y)]);
    for (let i = 1; i < f.n; i++) { const dy = topOf(f, i) - top; for (let y = 0; y <= HIP + dy; y++) for (let x = 0; x < cell; x++) f.put(i, x, y, [0, 0, 0, 0]); for (const [x, y, c] of body) f.put(i, x, y + dy, c); }
  } },
});

/* a black body's edge catches blue-green light, not the kiln mote's gray: a gray ring drew a sticker */
const RIMS = Object.freeze({ slagling: { steps: 1, into: { shadow: ['mithril', 1] } } });

const metal = (ramp) => (c) => { const l = lum(c); return l < 0.06 ? INK : hot(c, 0.6) ? fire(c) : at(ramp, (l - 0.06) / 0.62); };
/* ── the icons: [the icon it is poured from, the pour] ── */
const ICONS = Object.freeze({
  slag_glass: ['slag_core', slag],
  crucible_handle: ['nose_ring', metal(COPPER)],
  smelters_tongs: ['coal_tongs', (c) => (hot(c, 0.5) ? R.venom[0] : c)],
  coalers_scarf: ['oilskin_scarf', (c) => { const l = lum(c); return l < 0.06 ? INK : at([R.cloth[0], R.cloth[1], R.blood[0], R.blood[0], R.blood[1]], (l - 0.06) / 0.5); }],
  furnace_hinge: ['kiln_door_hinge', (c) => { const [h, s] = hueSat(c), l = lum(c); return l < 0.06 ? INK : s > 0.4 && h < 0.14 ? R.mithril[1] : at([R.bronze[0], R.bronze[1], R.bronze[2], R.bronze[3]], (l - 0.06) / 0.4); }],
  greenfire_wand: ['hall_fire_wand', (c) => { const [h, s] = hueSat(c); return s > 0.6 && (h < 0.04 || h > 0.95) ? fire(c) : c; }],
  smelters_ring: ['stokers_ring', (c) => (hot(c, 0.5) ? fire(c) : c)],
});

/* ── the pieces that stand on the ground ── */
const PROPS = Object.freeze({
  gs_furnace: ['kilns/lk_draw_kiln', (c) => { const l = lum(c); return hot(c, 0.55) && l > 0.16 ? fire(c) : l < 0.06 ? INK : at([R.shadow[1], R.shadow[2], R.stone[0], R.stone[1], R.stone[2], R.stone[3]], (l - 0.06) / 0.86); }],
  gs_copper_crane: ['kilns/lk_chalk_crane', (c) => { const [, s] = hueSat(c), l = lum(c); return l > 0.45 && s < 0.35 ? at([R.bronze[0], R.bronze[1], R.bronze[2], R.skin[0]], (l - 0.45) / 0.5) : c; }],
  gs_fire_grate: ['tower/tower_ember_grate', (c) => (hot(c, 0.55) ? fire(c) : c)],
  gs_scorch_mark: ['yard/ty_scorch', (c) => { const l = lum(c); return l < 0.09 ? R.shadow[2] : l < 0.16 ? R.shadow[3] : l < 0.5 ? R.bronze[0] : R.mithril[1]; }],
});

/** The slag's surface, 32 x 32: the Charwood's cracked ground turned round, a black crust with green fire in every crack. */
export const slagFill = (emberTile) => pour(emberTile, (c) => (same(c, INK) ? R.leaf[4] : same(c, R.earth[0]) ? R.shadow[1] : same(c, R.earth[1]) ? R.leaf[0] : R.venom[0]), 32);
/** The heaps, 32 x 32: the Fell's bare rock burnt to clinker. */
export const clinkerFill = (rockTile) => pour(rockTile, (c) => { const l = lum(c); return l < 0.06 ? INK : at([R.shadow[1], R.shadow[2], R.stone[0], R.stone[0], R.stone[1]], (l - 0.06) / 0.62); }, 32);

/** Every file this writes: path -> bytes. */
export const outputs = () => repours({ set: SET, ground: 'The Greenfire Smelter', tool: 'tools/world-art/greenfire-smelter-2026-12-23.mjs', icons: ICONS, props: PROPS, propSet: 'smelter',
  bodies: Object.fromEntries(Object.entries(BODIES).map(([id, from]) => [id, { from, pour: POURS[id], rim: RIMS[id], ...STEADY[id] }])) });

if (isMain(import.meta.url)) process.exit(runRepour('greenfire-smelter', outputs()));
