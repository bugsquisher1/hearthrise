// src/data/world/art-budget.js — the scale budget of the pixel world, and the
// atlas manifest every world renderer reads.
//
// One grid: T = 32 art px per tile, drawn at an integer zoom (×2, ×3 only above 2400 CSS px).
// Every sprite belongs to a CLASS; the class fixes its body size (±TOLERANCE), its
// frame, how it touches the ground (contact), its shadow and its draw layer.
// tests/world-assets.mjs enforces this table on every committed atlas, so relative
// scale (a hero ~1.2 tiles, a door 1.5, a tree 3-4, a chest below the hip) is a
// rule, not a habit. Add a row here before adding a new kind of sprite.
//
// body    [min, max] art px of the measured MASS: the opaque shape with every
//         feature thinner than 3 px removed (a sword blade, a tail, an antenna).
// raw     measure the whole opaque box, not the mass (line art: webs, cracks, decals)
// measure 'h' height · 'w' width · 'max' the larger of the two · 'min' the smaller
//         (a flier: spread wings are its sword, the body is the narrower extent).
// contact how the sprite meets the floor at its anchor (the contact row):
//         unit   frames share the class anchor; feet stand on it
//         solid  ≥ 40% of the width rests within 2 px of the anchor; no iso corner
//         legged ≥ 2 contact spans covering ≥ 60% of the width (tables, chairs,
//                stations: waist-high counters, desks, workbenches, grindstones)
//         post   one trunk or post centred on its footprint (trees, lamps)
//         touch  something reaches the anchor (small clutter)
//         flier  the lowest pixel hovers hover_px above the anchor
//         wall   ≥ 90% of the width on the anchor row
//         flat   lies on the floor (rugs, decals, terrain)
//         raised drawn at height, never touches the floor (wall caps, roofs)
// shadow  'ellipse' (runtime, one alpha) · 'cast' (down-right, by height) · null.
//         Shadows are NEVER drawn into the art: no pixel may sit below the anchor
//         except a declared overhang.

export const T = 32;
export const TOLERANCE = 0.10;
export const ATLAS_MAX = 2048;
export const DIRS = Object.freeze(['s', 'e', 'n', 'w']);
// Every facing a clip may carry: the four cardinals every unit has (DIRS), then the
// four diagonals an 8-way walk adds. A source sheet lays its rows in THIS order,
// skipping the facings a sidecar does not declare, so a four-facing sheet is unchanged.
export const FACINGS = Object.freeze(['s', 'e', 'n', 'w', 'se', 'sw', 'ne', 'nw']);

// Runtime ellipse: w = min(0.8 × footprint width × T, 1.1 × mass width), h = 0.35 w,
// offset (+2, +2), all composited once at --world-shadow-alpha. Fliers' shadows sit
// on the ground at the anchor, not under the sprite.
export const SHADOW = Object.freeze({ footprintK: 0.8, massK: 1.1, aspect: 0.35, dx: 2, dy: 2 });

const row = (o) => Object.freeze(o);
export const CLASSES = Object.freeze({
  character: row({ frame: [64, 64], anchor: [32, 58], body: [36, 40], measure: 'h', contact: 'unit', shadow: 'ellipse', layer: 'unit' }),
  critter: row({ frame: [48, 48], anchor: [24, 40], body: [12, 20], measure: 'max', contact: 'unit', shadow: 'ellipse', layer: 'unit' }),
  flier: row({ frame: [48, 48], anchor: [24, 44], body: [12, 20], measure: 'min', contact: 'flier', hover: [6, 16], shadow: 'ellipse', layer: 'unit' }),
  // The Sewer's full-size 48 px monsters (a drain rat, a sump slime, a cistern spider; the bat is a flier of the same frame): bigger than a cellar critter, smaller than a hero.
  vermin: row({ frame: [48, 48], anchor: [24, 40], body: [28, 40], measure: 'max', contact: 'unit', shadow: 'ellipse', layer: 'unit' }),
  vermin_flier: row({ frame: [48, 48], anchor: [24, 44], body: [20, 32], measure: 'min', contact: 'flier', hover: [6, 16], shadow: 'ellipse', layer: 'unit' }),
  // A humanoid boss a head taller than a hero (Chief Coppercap): the character frame and anchor, a bigger body.
  brute: row({ frame: [64, 64], anchor: [32, 58], body: [41, 52], measure: 'h', contact: 'unit', shadow: 'ellipse', layer: 'unit' }),
  // A brute whose blow and fall outgrow the brute frame (the Landlord, Carter's Rest's cellar elite: a keg swung over his head, a body that
  // falls its whole length): the brute's body in a frame 96 wide and 72 tall, the anchor 66, so the raised keg and the corpse are never cut.
  brute_wide: row({ frame: [96, 72], anchor: [48, 66], body: [41, 52], measure: 'h', contact: 'unit', shadow: 'ellipse', layer: 'unit' }),
  beast: row({ frame: [64, 64], anchor: [32, 56], body: [40, 48], measure: 'w', contact: 'unit', shadow: 'ellipse', layer: 'unit' }),
  // A beast as long as a draught animal (the Ox Road's Yoke Ox: 55 px nose to tail in profile, a charge that runs through a line, a fall
  // its whole length): the beast's body, measured as beasts are over its eight facings, in brute_wide's frame so the charge and the corpse
  // are never cut.
  beast_wide: row({ frame: [96, 72], anchor: [48, 66], body: [40, 48], measure: 'w', contact: 'unit', shadow: 'ellipse', layer: 'unit' }),
  // A lean hound as long as a wolf (the Pyre Field's Lurcher): head-on it stands taller than the 48 px vermin frame holds, so it
  // takes the beast's frame and anchor and is measured as vermin are, by its longer side.
  hound: row({ frame: [64, 64], anchor: [32, 56], body: [34, 44], measure: 'max', contact: 'unit', shadow: 'ellipse', layer: 'unit' }),
  // The first grounds drawn again (tools/world-art/import-first-grounds-2026-12-25.mjs), sizes the owner approved 2026-12-25: a rat or a beetle
  // stands to a hero's knee, a giant rat or a spider (a `hound`) to the waist, a miniboss as tall as he is and twice as wide, a boss far over his
  // head. A boss's frame holds his weapon raised and his body fallen its whole length.
  small_vermin: row({ frame: [48, 48], anchor: [24, 40], body: [18, 28], measure: 'max', contact: 'unit', shadow: 'ellipse', layer: 'unit' }),
  // A hero-high body with a pole longer than itself (the Sewer's kobold and his lantern hook): the character's body in a frame its swing fits.
  poled: row({ frame: [80, 80], anchor: [40, 72], body: [36, 44], measure: 'h', contact: 'unit', shadow: 'ellipse', layer: 'unit' }),
  // The Sewer's bat drawn again at the new monsters' size (sewerfolk 2026-12-25): its wings spread past the 48 px flier's frame.
  great_flier: row({ frame: [64, 64], anchor: [32, 60], body: [32, 48], measure: 'min', contact: 'flier', hover: [6, 16], shadow: 'ellipse', layer: 'unit' }),
  miniboss: row({ frame: [112, 96], anchor: [56, 90], body: [54, 70], measure: 'w', contact: 'unit', shadow: 'ellipse', layer: 'unit' }),
  // A ground's leader on two legs whose weapon outreaches him (Sir Yew's greatsword, Sergeant Brill's halberd, Rook's bow): half again a hero's height.
  champion: row({ frame: [112, 104], anchor: [56, 100], body: [60, 84], measure: 'h', contact: 'unit', shadow: 'ellipse', layer: 'unit' }),
  boss: row({ frame: [128, 120], anchor: [64, 117], body: [80, 96], measure: 'h', contact: 'unit', shadow: 'ellipse', layer: 'unit' }),
  // A town mount (tools/world-art/import-mounts-2026-12-22.mjs): a saddled animal walking under its rider in a town, never a hunt. Its frames
  // share one baseline a facing (a lifted hoof leaves the floor), so it is held to that by tests/mounts-draw.mjs, not frame by frame.
  // Its front is the neck and head drawn over the rider: nothing to stand on, no shadow, blank where nothing is in front.
  mount: row({ frame: [72, 72], anchor: [36, 68], body: [44, 66], measure: 'h', contact: 'raised', shadow: 'ellipse', layer: 'unit' }),
  mount_front: row({ frame: [72, 72], anchor: [36, 68], body: [8, 66], measure: 'h', contact: 'raised', shadow: null, layer: 'unit' }),
  box: row({ body: [12, 20], measure: 'h', maxW: 28, contact: 'solid', shadow: 'ellipse', layer: 'prop' }),
  clutter: row({ body: [12, 22], measure: 'h', maxW: 28, contact: 'solid', shadow: 'ellipse', layer: 'prop' }),
  bed: row({ body: [40, 60], measure: 'h', contact: 'legged', shadow: 'ellipse', layer: 'prop' }),
  table: row({ body: [20, 24], measure: 'h', contact: 'legged', shadow: 'ellipse', layer: 'prop' }),
  station: row({ body: [22, 32], measure: 'h', contact: 'legged', shadow: 'ellipse', layer: 'prop' }),
  // A market stall: a trestle under an awning on posts (Hearth Square's east edge), taller than a table.
  stall: row({ body: [48, 72], measure: 'h', contact: 'legged', shadow: 'ellipse', layer: 'prop' }),
  bench: row({ body: [12, 20], measure: 'h', contact: 'legged', shadow: 'ellipse', layer: 'prop' }),
  // Hearth Square's curved benches (2026-12-25): one long seat bent round the fire, seen from its middle or from its end.
  curved_bench: row({ body: [36, 104], measure: 'h', contact: 'touch', shadow: 'ellipse', layer: 'prop' }),
  seat: row({ body: [24, 28], measure: 'h', contact: 'legged', shadow: 'ellipse', layer: 'prop' }),
  bulky: row({ body: [20, 32], measure: 'h', maxW: 40, contact: 'solid', shadow: 'ellipse', layer: 'prop' }),
  // THE HEARTH CHEST, and nothing else (Tyler 2026-11-17, "it's a big deal to open it ... bigger as well"): the Burning Tower's one chest on
  // the Great Hearth, the town's relic. A chest a head over a hero's waist and wider than any bulky prop, so it reads as THE chest from across
  // the square; not a loosening of `bulky` (a crate, a barrel and every other chest stay in theirs). Its loot is the server's.
  relic: row({ body: [40, 48], measure: 'h', maxW: 56, contact: 'solid', shadow: 'ellipse', layer: 'prop' }),
  barrel: row({ body: [24, 28], measure: 'h', contact: 'solid', shadow: 'ellipse', layer: 'prop' }),
  small: row({ body: [4, 12], measure: 'max', contact: 'touch', shadow: null, layer: 'prop' }),
  loot: row({ body: [8, 14], measure: 'max', contact: 'touch', shadow: 'ellipse', layer: 'prop' }),
  bush: row({ body: [12, 28], measure: 'h', contact: 'solid', shadow: 'ellipse', layer: 'prop' }),
  fixture: row({ body: [16, 72], measure: 'h', contact: 'post', shadow: 'cast', layer: 'prop' }),
  // Hearth Square's standing braziers (2026-12-25): a fire bowl on a tall foot, its flames over a hero's head.
  standing_fire: row({ body: [72, 92], measure: 'h', contact: 'post', shadow: 'cast', layer: 'prop' }),
  tree: row({ body: [96, 128], measure: 'h', canopy: [64, 96], contact: 'post', shadow: 'cast', layer: 'unit' }),
  sapling: row({ body: [60, 100], measure: 'h', contact: 'post', shadow: 'cast', layer: 'unit' }),
  // The town's trees drawn again (2026-12-25, art/world-src/gen-2026-12-25-town/greens.py): full-grown, a young spruce to an oak three heroes high
  // and eight tiles across; they stand on their trunk, wherever the crown leans.
  crown: row({ body: [90, 248], measure: 'h', raw: true, contact: 'touch', shadow: 'cast', layer: 'unit' }),
  // What grows and lies about the town (the same sheets at half size: shrubs, flowers, reeds, stones, a bench, a handcart, a rowboat, a lamp):
  // it never blocks a step (terrain.js OPEN_CLASSES), so what a player can walk is the plan's.
  green: row({ body: [8, 100], measure: 'max', raw: true, contact: 'touch', shadow: 'ellipse', layer: 'prop' }),
  // A whole building drawn as one style-1 sprite, roof and front wall (a closed facade: the
  // smithy, the mill, a neighbour's cottage). Its footprint is the ground it covers.
  building: row({ body: [80, 160], measure: 'h', contact: 'touch', shadow: null, layer: 'unit' }),
  // A gatehouse the road runs through (Krell's Hold's cart gate): drawn like a building, but its anchor tile is the gate's
  // passage, so it never blocks a step (terrain.js OPEN_CLASSES); its towers stand on the map's own rock either side.
  gate: row({ body: [80, 160], measure: 'h', contact: 'touch', shadow: null, layer: 'unit' }),
  // A town's one monument, larger than any building (the Great Hearth of Hearth Square: footprint
  // 11 x 4, art 11 x 11 tiles). Drawn like a building: one closed sprite, its anchor bottom-centre.
  // A big town hall-sized building round a plaza (Hearth Square's general store, depot, bank, guild
  // hall: 10-14 tiles wide). Drawn like a building; the monument (landmark) stays taller.
  hall: row({ body: [200, 320], measure: 'h', contact: 'touch', shadow: null, layer: 'unit' }),
  // The Great Hearth redrawn (2026-12-25: a flame banner on a tall stack, its stair a sprite of its own) stands 416 px: the band's top rose 360 -> 420.
  landmark: row({ body: [240, 420], measure: 'h', contact: 'touch', shadow: null, layer: 'unit' }),
  // A whole town LOT drawn as one sprite: a building with its yard, fence, wall or towers (Havora's gatehouse,
  // tavern, guilds, harbour office and homes P01-P15). Its footprint is the lot; a deep lot's art stands taller
  // than a hall (footprint depth plus the facade), so its own row. Drawn like a building.
  lot: row({ body: [160, 480], measure: 'h', contact: 'touch', shadow: null, layer: 'unit' }),
  // A town palisade (Havora's wall): an east-west run is one 32 px slice of a log strip per column (footprint 1 x 2,
  // the band's two rows), a north-south run one 32 px row of the same stakes stood one behind the other, each rising 96 px
  // over its foot (footprint 2 x 1, raw: one perspective for the whole wall, lane/a-havora-seams-2, tools/world-art/palisade-art.mjs).
  palisade: row({ body: [56, 96], measure: 'h', contact: 'solid', shadow: null, layer: 'unit' }),
  palisade_v: row({ body: [96, 128], measure: 'h', raw: true, contact: 'touch', shadow: null, layer: 'unit' }),
  // A bridge laid over a river (Havora's river crossing): a span wider than the Sewer's grate, walked on.
  bridge: row({ body: [128, 416], measure: 'max', raw: true, contact: 'flat', shadow: null, layer: 'decal' }),
  door: row({ body: [48, 48], measure: 'h', contact: 'solid', shadow: null, layer: 'wall' }),
  wall: row({ frame: [32, 60], anchor: [16, 59], body: [56, 60], measure: 'h', face: 48, cap: [8, 12], contact: 'wall', shadow: 'cast', layer: 'wall' }),
  wallend: row({ frame: [12, 60], anchor: [6, 59], body: [56, 60], measure: 'h', contact: 'wall', shadow: 'cast', layer: 'wall' }),
  stub: row({ frame: [32, 24], anchor: [16, 23], body: [20, 24], measure: 'h', contact: 'wall', shadow: null, layer: 'wall' }),
  wallcap: row({ body: [8, 32], measure: 'max', contact: 'raised', shadow: null, layer: 'wall' }),
  roof: row({ body: [16, 256], measure: 'h', contact: 'raised', shadow: null, layer: 'roof' }),
  decal: row({ body: [2, 64], measure: 'max', raw: true, contact: 'flat', shadow: null, layer: 'decal' }),
  // Broad steps laid flat before a building and walked on (the Great Hearth's lower stair, 2026-12-25).
  stair: row({ body: [128, 192], measure: 'max', raw: true, contact: 'flat', shadow: null, layer: 'decal' }),
  // A span laid flat over water or a gap (the Sewer's iron grate bridge): a decal several tiles long.
  span: row({ body: [64, 160], measure: 'max', raw: true, contact: 'flat', shadow: null, layer: 'decal' }),
  // Wreckage wider than a crate (the Sewer's collapsed cart): something of it reaches the floor.
  wreck: row({ body: [28, 44], measure: 'h', maxW: 64, contact: 'touch', shadow: 'ellipse', layer: 'prop' }),
  // The presents under the square's Christmas tree (src/data/world/season.js): a row of wrapped boxes two tiles wide, resting on the paving.
  gifts: row({ body: [24, 36], measure: 'h', maxW: 72, contact: 'touch', shadow: 'ellipse', layer: 'prop' }),
  // A wagon of the Ox Road's ore train seen whole in high top-down, slewed across the way or dead in its yoke (lane/b-morrow-kit
  // 2026-11-19): it lies across both ruts, so a turned bed or a team with its stiff legs in the air stands taller than a wreck.
  wagon: row({ body: [36, 60], measure: 'h', maxW: 72, contact: 'touch', shadow: 'ellipse', layer: 'prop' }),
  // A yoked TEAM of two dead oxen at beast size, fallen the same way in the yoke with their stiff legs out along the ground and across
  // the tongue (lane/b-morrow-kit 2026-11-19, the Ox Road's lead team): two beasts lying side by side are deeper than one wagon.
  team: row({ body: [48, 76], measure: 'h', maxW: 84, contact: 'touch', shadow: 'ellipse', layer: 'prop' }),
  // A bar counter run along a wall north-south (Carter's Rest's taproom, lane/b-morrow-kit 2026-11-20): seen from the south it is a long
  // top and a short front, so it stands as tall as the tiles it runs down; narrow, solid to the floor along its whole foot.
  counter: row({ body: [60, 112], measure: 'h', maxW: 40, contact: 'solid', shadow: 'ellipse', layer: 'prop' }),
  // A brewhouse copper on its firebox (Carter's Rest's brewhouse focal, lane/b-morrow-kit 2026-11-20): a domed vessel about a tile and a
  // half across on a brick plinth, its flue rising off the dome, taller than any bulky prop; solid on its plinth.
  copper: row({ body: [48, 80], measure: 'h', maxW: 64, contact: 'solid', shadow: 'ellipse', layer: 'prop' }),
  // A long floor hearth (Krell's Hall Fire): a low stone trough of logs and flame four tiles wide, resting along its whole length.
  // It is fire, so it casts no shadow. Its flicker and its flare are clips of the one sprite.
  hallfire: row({ body: [20, 40], measure: 'h', maxW: 128, contact: 'solid', shadow: null, layer: 'prop' }),
  // A heap thrown up against a wall (the Mill Cellar's den, 2026-12-25): sacks and staves nearly three tiles across, higher than a hero's waist.
  heap: row({ body: [48, 76], measure: 'h', maxW: 96, contact: 'touch', shadow: 'ellipse', layer: 'prop' }),
  // A trunk lying on the ground (the Meadowbrook's fallen log): long and low, it rests along its length.
  log: row({ body: [14, 24], measure: 'h', maxW: 64, contact: 'solid', shadow: 'ellipse', layer: 'prop' }),
  // A LAYER of a composite prop drawn over its base at the base's anchor (the house training dummy's plates, arms and target):
  // it hangs on the base, so it never meets the floor itself, casts no shadow of its own and may be any size the base is.
  part: row({ body: [4, 72], measure: 'max', raw: true, contact: 'raised', shadow: null, layer: 'prop' }),
  // Hung on a wall's face, up to the whole face and its beam (the Mill Cellar's stair and grain chute, 2026-12-25: 84 px).
  hanging: row({ body: [6, 84], measure: 'h', raw: true, contact: 'raised', shadow: null, layer: 'wall' }),
  // A combat effect (a slash, a heal, a cast): one non-directional clip in its own cropped
  // frame (the sidecar's `frame`), its anchor the point it centres on (the target's chest,
  // a projectile's tip). It never touches the floor and casts no shadow; frames may be
  // blank (an effect fades in and out). `blend` 'add' draws it additively (light), else over.
  vfx: row({ body: [2, 72], measure: 'max', raw: true, contact: 'raised', shadow: null, layer: 'fx', blank: true }),
  // The Great Hearth's own fire and flare: an effect as wide as its mouth (2026-12-25), larger than any spell.
  blaze: row({ body: [64, 96], measure: 'max', raw: true, contact: 'raised', shadow: null, layer: 'fx' }),
  // AMBIENT LIFE (src/data/world/ambient-life.js, tools/world-art/town-life.mjs): a column of smoke over a chimney or the
  // Great Hearth's flue, its anchor the mouth it leaves, drawn in the AIR (over the roofs, under the light and the vignette, as
  // the world is); measured by how tall it climbs.
  plume: row({ body: [24, 96], measure: 'h', raw: true, contact: 'raised', shadow: null, layer: 'air', blank: true }),
  // ...and daylight caught on a wave: a few pixels lying flat on the water, under everything standing; between flashes blank.
  glint: row({ body: [1, 12], measure: 'max', raw: true, contact: 'flat', shadow: null, layer: 'decal', blank: true }),
  // ...and the water's ripples: one or two cells square of wave marks laid on the water in step (its anchor the corner), under everything standing.
  ripple: row({ anchor: [0, 0], body: [8, 64], measure: 'max', raw: true, contact: 'raised', shadow: null, layer: 'decal' }),
  // A moving piece of a building, laid over it at its own pixels and drawn in the air after it (the mill's waterwheel turning): its
  // anchor the piece's corner, its frames the building's own pixels moved inside the piece's outline (town-life.mjs wheel).
  turning: row({ anchor: [0, 0], body: [16, 72], measure: 'max', raw: true, contact: 'raised', shadow: null, layer: 'air' }),
  // An animal painted into a building's art come alive (a hen pecking in a yard): its own pixels cut from a still twin of the
  // building and drawn over it, its head moved a pixel or two (town-life.mjs stir); drawn in the air after the building.
  stir: row({ anchor: [0, 0], body: [8, 48], measure: 'max', raw: true, contact: 'raised', shadow: null, layer: 'air' }),
});

// Terrain is T×T, fully opaque. kind 'wang16': corner tiles keyed NW NE SW SE,
// '1' = the upper material, all 16 keys present. kind 'fill': one material, key
// '1111' only, its variants laid as a cycle [cols, rows] (variant index =
// (y mod rows)·cols + (x mod cols)) so a pattern wider than a tile repeats seamlessly.
// kind 'variety': one floor tile's variants (tools/world-art/variety.mjs), key '1111' only,
// picked per cell by src/world/core/ground-variety.js; `of` the terrain whose tile it varies,
// `key` (a wang interior) or `at` [x, y] (a painted ground's cell), `seed`.
export const WANG_KEYS = Object.freeze(Array.from({ length: 16 }, (_, i) => i.toString(2).padStart(4, '0')));

// ── GRID PROFILES (one row per art grid) ─────────────────────────────────────
// ONE TILE SIZE PER SCREEN CLASS: a tile is 64 CSS px on the desktop and the phone and 96 above
// WIDE_CSS (src/world/core/camera.js), whatever its art grid. `base` is the world's grid (T 32 at
// x2 / x3). `hd64` is the 64 px sandbox grid (T 64 at x1; 96 / 64 is not whole, so above WIDE_CSS it
// stays x1 and shows more world). `scale` = T / 32: every art-px rule of a grid is the base rule
// times it (class sizes, shadow offsets, measuring bands). A map names its grid (`grid: 'hd64'`);
// an atlas set names its grid in art/world/<set>/_set.json. Nothing here changes the base grid.
/* the class fields measured in art px (everything else is a name or a rule) */
const PX_FIELDS = Object.freeze(['frame', 'body', 'hover', 'canopy', 'cap', 'maxW', 'face']);
const px2 = (k) => (v) => (Array.isArray(v) ? Object.freeze(v.map((n) => n * k)) : typeof v === 'number' ? v * k : v);
/** CLASSES scaled by k: sizes x k; an anchor's contact row is the scaled row's lowest pixel (k*y + k-1). */
function scaleClasses(classes, k) {
  const out = {};
  for (const [name, c] of Object.entries(classes)) {
    const r = {};
    for (const [f, v] of Object.entries(c)) {
      if (f === 'anchor') r[f] = Object.freeze([v[0] * k, v[1] * k + (k - 1)]);
      else if (PX_FIELDS.includes(f)) r[f] = px2(k)(v);
      else r[f] = v;
    }
    out[name] = Object.freeze(r);
  }
  return Object.freeze(out);
}
const gridRow = (id, T, density, wideDensity) => {
  const scale = T / 32;
  return Object.freeze({ id, T, scale, density, wideDensity,
    classes: scale === 1 ? CLASSES : scaleClasses(CLASSES, scale),
    shadow: scale === 1 ? SHADOW : Object.freeze(Object.assign({}, SHADOW, { dx: SHADOW.dx * scale, dy: SHADOW.dy * scale })) });
};
export const GRIDS = Object.freeze({
  base: gridRow('base', T, 2, 3),
  hd64: gridRow('hd64', 64, 1, 1),
});
/** The grid profile named `id` (missing or unknown: the base grid). */
export const gridOf = (id) => GRIDS[id] || GRIDS.base;

// ── READABILITY (ART_DIRECTION section 4, law for new art) ─────────────────
// A live monster's ring (the body pixels just inside its outline, median luminance) reads at least `ring`:1 against the floor
// it stands on (the painted ground's median under its map's spawn tiles), in its four cardinal idle stills. Held by
// tests/world-assets.mjs rule [ring] on the grounds of these region kits: the shipped grounds before them fail it today (the
// Giant Rat 2.36:1), and are held when their art is redone. Pass with a body's `lift` or a floor's `shade` (build.mjs lockOf).
export const READABLE = Object.freeze({ ring: 3, kits: Object.freeze(['barrow_march', 'morrow_hills']) });

// ── THE ATLAS MANIFEST (assets/world/atlas-<set>.json) ──────────────────────
// The contract between tools/world-art/build.mjs and the world renderer.
//   version  MANIFEST_VERSION
//   set      the set name; image is atlasPaths(set).image, loaded with ?v=BUILD.cache
//   palette  PALETTE_ID the atlas was locked to
//   A list of rects is WRITTEN IN RUNS (half these files was one tile or one step said again): [x, y, n] is that rect n times over, [x, y, n, d]
//   n rects each d px right of the last. openManifest() below reads them out; everything after it sees plain [x, y] rects. Every reader of
//   a manifest file goes through it (tests/manifest-runs.mjs).
//   T, size [w, h], pixels (sha256 of the decoded RGBA, the drift identity)
//   sprites  { id: { class, layer, frame:[w,h], anchor:[x,y], footprint:[w,h],
//                    overhang:[t,r,b,l], hover, height, contact:[x0,x1],
//                    shadow: null | {kind:'ellipse', w, h, dx, dy}
//                                 | {kind:'cast', height, base:[x0,x1]},
//                    blend?: 'add' (vfx class: drawn additively),
//                    anims: { name: { fps, loop, hit?, dirs: { s|e|n|w|se|sw|ne|nw: [[x,y], …] } } } } }
//            Frame rects are [x, y] + the sprite's frame size. A non-directional
//            sprite has only 's'; a renderer falls back to 's' for a missing dir.
//            The anchor is the contact point: draw the frame at
//            (tileX·T + T·fw/2 − anchor.x, tileY·T + T·fh − 1 − anchor.y) and the
//            contact row lands on the footprint's south pixel row. Placement is
//            whole tiles; there is no per-sprite offset.
//            Wall slices (classes wall, stub) carry their frames as a horizontal
//            CYCLE: the slice at tile column x uses frame (x mod frames), so a
//            128 px stone pattern repeats without a seam every 32 px.
//   terrain  { id: { kind, lower, upper, cycle?, of?, key?, at?, seed?, tiles: { NWNESWSE: [[x,y], …] } } }
//   pages    (only on a set that outgrew one sheet) [{ image, size, pixels }]: its sheets after the first, page 2 onward. `image`,
//            `size` and `pixels` above are page 1. A set's art spills onto pages a whole sprite or terrain at a time
//            (tools/world-art/pack.mjs packPages), never onto a sheet over ATLAS_MAX, so any ground can grow.
//   A sprite or terrain on page n ≥ 2 carries `page: n`; its rects are on that page's sheet. A renderer
//   draws it from the SHEET sheetOf(set, page): the set's own name for page 1, `<set>.<n>` after it, and
//   atlasPaths(sheet).image is that sheet's file (assets/world/atlas-glade.2.png). The manifest stays one
//   file per set, read on the first open as before; a page's image loads only when a scene draws from it.
export const MANIFEST_VERSION = 2;
const plainRects = (list) => (list.some((r) => r.length > 2)
  ? list.flatMap(([x, y, n = 1, d = 0]) => Array.from({ length: n }, (_, i) => [x + d * i, y])) : list);
const OPENED = new WeakSet();
/** A manifest file's object with every run read out into its rects, in place, once: what every reader works on. */
export function openManifest(m) {
  if (!m || typeof m !== 'object' || OPENED.has(m)) return m;
  for (const s of Object.values(m.sprites || {})) for (const a of Object.values(s.anims || {})) for (const d of Object.keys(a.dirs || {})) a.dirs[d] = plainRects(a.dirs[d]);
  for (const t of Object.values(m.terrain || {})) for (const k of Object.keys(t.tiles || {})) t.tiles[k] = plainRects(t.tiles[k]);
  OPENED.add(m);
  return m;
}
export const atlasPaths = (set) => Object.freeze({
  image: `assets/world/atlas-${set}.png`,
  manifest: `assets/world/atlas-${set}.json`,
});
/** The sheet a set's page `page` (counted from 1) is drawn from: the set itself, or `<set>.<page>`. */
export const sheetOf = (set, page) => (page > 1 ? set + '.' + page : set);
/** Every sheet of a set's manifest, page 1 first. */

/* A SHEET'S IMAGE IS KEYED BY ITS OWN PIXELS (lane/portrait-facing 2026-12-06): an art import that lands without a version bump
   ships a new manifest and a new sheet under the same ?v=, and the service worker and browser cache keep whichever they saw
   first, so new rects were read off an old sheet (portraits drew fall frames, backs and empty cells). The image URL carries
   the drift identity of the sheet its manifest describes, so a sheet always matches the rects that read it. */
/** The set a sheet (`<set>` or `<set>.<n>`) belongs to, and its page counted from 1. */
export const sheetSet = (sheet) => { const m = /^(.*)\.(\d+)$/.exec(sheet); return m ? { set: m[1], page: Number(m[2]) } : { set: sheet, page: 1 }; };
/** The `pixels` hash of sheet `sheet` in its set's `manifest` ('' when the manifest has none for it). */
export function sheetPixels(manifest, sheet) {
  const { page } = sheetSet(sheet);
  const meta = page > 1 ? ((manifest && manifest.pages) || [])[page - 2] : manifest;
  return meta && typeof meta.pixels === 'string' ? meta.pixels : '';
}
/** The query a sheet's image is fetched with: the build's cache-buster and, when known, the first 16 hex of its pixel hash. */
export const sheetQuery = (version, pixels) => '?v=' + version + (pixels ? '&px=' + pixels.slice(0, 16) : '');
