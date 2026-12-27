// tools/world-art/style1.mjs — ONE STYLE IN THE WORLD (Tyler 2026-10-18: never mix the old
// art with the style-1 art). Read by tests/world-assets.mjs.
//
// Style 1 is the PixelLab "classic MMORPG readability" kit (docs/design/PIXELLAB_STYLE1_KIT.md).
// A world asset is style 1 when its sidecar says `style: 's1'` AND names where it came from:
// a PixelLab object, image, map or tileset id (tools/world-art/port-pixellab.mjs), or the hunt
// sim's style-1 assets (tools/world-art/port-hunt-sim.mjs), or for a combat effect only, a script
// here that draws it by rule (`drawn`), or a ground's floor painted by its own named script (PAINTED_GROUNDS). A floor VARIETY (kind 'variety', tools/world-art/variety.mjs) draws no pixel of its
// own: it is style 1 when the terrain it varies (`of`) and every decal it lays (`detail`) are. Everything else is old art.
//
//   [s1-retired]  a retired pre-style-1 set (hero, cellar, town, home) is loaded, or its art or
//                 atlas is still in the tree
//   [s1-orphan]   an art/world/<set> or assets/world atlas the renderer does not load (old art
//                 parked where a later row could load it again); a region-mask set (atlas-sets.js
//                 MASK_SETS) counts as loaded while the set it masks is: the dye code loads it on need
//   [s1-source]   a sidecar of a loaded set that is not style 1, or names no style-1 source
//   [s1-ref]      something a player can reach names a sprite or terrain no loaded set carries
//                 (it would draw as a stub, or as whatever old art is put back under that id)
//   [s1-code]     client code names an atlas set the renderer does not load (`atlasPaths('hero')`,
//                 a literal `atlas-hero.json`): a screen of its own drawing old art (the Gear doll did)
//
// What a player can reach (reachableRefs): every map row's ground, objects, faces and the wall
// kit, floor and roof of every building that is not painted; every house-layout piece, trophy
// mount and room signpost; the town's peer looks and crier; every hero outfit; every monster of
// every hunt a map renders (the sprite id is the monster id) and of its ground's pockets; and the
// sprite ids the scenes name in code (the loot bag).
// PURE: data in, findings out; the test does the reading.

export const RETIRED_SETS = Object.freeze(['hero', 'cellar', 'town', 'home']);
/* sprite ids the world scenes name in code rather than in data (src/world/hunt-scene.js, home-scene.js) */
const CODE_SPRITES = Object.freeze(['loot_bag', 'signpost']);

/** Is this sidecar style 1, with a style-1 source? (`find`: 'set/id' -> that sidecar, for a variety's sources) */
/* the classes a drawing script may make: nothing in them stands in the world (art-budget.js CLASSES) */
const DRAWN_CLASSES = Object.freeze(['vfx', 'blaze', 'plume', 'glint', 'ripple', 'turning', 'stir']);
/* THE SEASON'S TWO (Tyler 2026-12-23, the Christmas tree by the Hearth; no generation before January 14): the one standing art drawn by hand here, by
   name and by its own script (season-art.mjs, in the kit's pine's manner), up for ten days (src/data/world/season.js). Nothing else that stands may be. */
const SEASON_DRAWN = Object.freeze({ script: 'tools/world-art/season-art.mjs', ids: Object.freeze(['season_tree', 'season_gifts', 'season_snow']) });
/* THE ARENA'S TWO FLAGS (2026-12-26, Capture the Flag; no generation left before January 14): markers of the fight, never placed on a map, by name and by
   their own script. The owner has seen them on film; drawn ones may take their place. */
const FLAG_DRAWN = Object.freeze({ script: 'tools/world-art/arena-flags.mjs', ids: Object.freeze(['arena_flag_green', 'arena_flag_red']) });
/* THE TOOLS OF THE TOWN'S TRADES (Tyler 2026-12-27: "just the animations for idle gathering / crafting", "just do all of them"): what a hero holds
   at a job and what it pulls out of the river, drawn by rule in the locked palette. Named one by one, so nothing else passes by it. */
const WORK_DRAWN = Object.freeze({ script: 'tools/world-art/work-tools-2026-12-27.mjs',
  ids: Object.freeze(['axe', 'catch_boot', 'catch_fish', 'hammer', 'hoe', 'knife', 'ladle', 'mallet', 'peel', 'pick', 'rod'].map((k) => 'work_' + k)) });
/* FLOORS PAINTED BY RULE (Tyler 2026-12-26, on the Mill Cellar's: "Yes, do those four" to grounds drawn "like this Mill Cellar", told the yes lets
   code paint a floor): a ground's own floor and walls, each by name and by its own script, on the palette. Only a floor: what stands on it comes from the kit. */
export const PAINTED_GROUNDS = Object.freeze({ cellar_ground: 'tools/world-art/cellar-ground.mjs', sewer_ground: 'tools/world-art/sewer-ground.mjs', wickstead_ground: 'tools/world-art/stead-ground.mjs', meadowbrook_ground: 'tools/world-art/thicket-ground.mjs', mosslight_ground: 'tools/world-art/glade-ground.mjs',
  arena_ground: 'tools/world-art/arena-ground.mjs', arena_great_ground: 'tools/world-art/arena-ground.mjs', arena_flags_ground: 'tools/world-art/arena-ground.mjs' });   // the arena's two pits and its flag yard (Tyler 2026-12-26), no generation spent
/** Is this terrain sidecar one of them, by the script that is its own? */
export const isPaintedGround = (sc) => !!sc && Object.hasOwn(PAINTED_GROUNDS, sc.id) && sc.class === 'terrain' && sc.painted === true && sc.drawn === PAINTED_GROUNDS[sc.id];
function isStyle1(sc, scripts = [], find = () => null) {
  if (!sc || sc.style !== 's1') return false;
  if (sc.class === 'terrain' && sc.kind === 'variety') {
    return [sc.of].concat(sc.detail || []).every((ref) => { const o = find(ref); return !!o && o.kind !== 'variety' && isStyle1(o, scripts, find); });
  }
  const pl = sc.pixellab || {};
  const fromLab = !!(pl.object || pl.image || pl.map || pl.tileset || pl.id);
  const fromSim = typeof sc.notes === 'string' && sc.notes.includes('prototypes/hunt-sim-assets');
  /* An effect drawn by rule (`drawn`: a script here that exists, tools/world-art/glance-spark.mjs): hard pixels in palette
     colours. Effects only, and the air and the water are effects too (a plume of smoke, a glint, a ripple: town-life.mjs; a turning piece is a
     building's own locked pixels moved inside their outline,
     Art Director 2026-11-16): anything that stands in the world comes from the kit. */
  const fromScript = DRAWN_CLASSES.includes(sc.class) && typeof sc.drawn === 'string' && scripts.includes(sc.drawn);
  const fromSeason = [SEASON_DRAWN, FLAG_DRAWN, WORK_DRAWN].some((k) => k.ids.includes(sc.id) && sc.drawn === k.script && scripts.includes(sc.drawn));
  /* A TWIN of style-1 art drawn by a script here (`of`: set/id, town-life.mjs sway: its locked pixels with the cloth moved) */
  const fromTwin = typeof sc.of === 'string' && typeof sc.drawn === 'string' && scripts.includes(sc.drawn) && sc.class !== 'terrain'
    && (() => { const o = find(sc.of); return !!o && !o.of && isStyle1(o, scripts, find); })();
  return fromLab || fromSim || fromScript || fromSeason || fromTwin || (isPaintedGround(sc) && scripts.includes(sc.drawn));
}

/**
 * @param {{maps: object[], layouts: object, trophySprites: object, peerLooks: string[], crier: string,
 *          outfits: string[], huntIndex: object, grounds: object}} d
 * @returns {{what: string, id: string, kind: 'sprite'|'terrain'}[]}
 */
export function reachableRefs(d) {
  const out = [];
  const spr = (what, id) => out.push({ what, id, kind: 'sprite' });
  const ter = (what, id) => out.push({ what, id, kind: 'terrain' });
  for (const m of d.maps) {
    /* a null ground is no art at all (a town drawn in placeholder tones, map-compile.js L-KIND): nothing old can show */
    if (m.ground !== null) ter(m.id + ' ground', m.ground);
    for (const p of m.patches || []) ter(m.id + ' patch', p.terrain);
    for (const a of m.ambient || []) spr(m.id + ' ambient at ' + a.x + ',' + a.y, a.id);
    for (const o of m.objects || []) spr(m.id + ' object at ' + o.x + ',' + o.y, o.id);
    for (const f of m.faces || []) spr(m.id + ' face at ' + f.x + ',' + f.y, f.id);
    for (const b of m.buildings || []) {
      if (b.painted) continue;
      for (const k of ['_wall', '_wall_door'].concat(b.windows && b.windows.length ? ['_wall_window'] : [], b.closed ? [] : ['_cap', '_cap_h', '_cap_w', '_stub', '_end'])) spr(m.id + ' building ' + b.id, b.wall + k);
      spr(m.id + ' building ' + b.id + ' roof', b.roof && b.roof.kind);
      spr(m.id + ' building ' + b.id + ' door', 'door');
      if (b.chimney != null) spr(m.id + ' building ' + b.id + ' chimney', 'chimney');
      if (!b.closed) ter(m.id + ' building ' + b.id + ' floor', b.floor);
    }
    for (const h of m.hunts || []) {
      const hunt = d.huntIndex[h];
      /* a called boss wears his own art (monster-art.js HUNT_ART_ALIAS): the sprite his alias names must exist */
      for (const s of (hunt && hunt.spawns) || []) spr(m.id + ' hunt ' + h + ' monster', (d.artAlias && d.artAlias[s.monster]) || s.monster);
      const g = d.grounds[h];
      for (const p of (g && g.pockets) || []) for (const s of p.spawns) spr(m.id + ' ground ' + h + ' pocket monster', (d.artAlias && d.artAlias[s.monster]) || s.monster);
    }
  }
  for (const [map, L] of Object.entries(d.layouts)) {
    for (const [room, def] of Object.entries(L.rooms)) for (const rung of def.rungs) for (const p of rung) spr(map + ' room ' + room, p.id);
  }
  for (const id of Object.values(d.trophySprites)) spr('trophy mount', id);
  for (const id of d.peerLooks) spr('town peer look', id);
  spr('town crier', d.crier);
  for (const id of d.outfits) spr('hero outfit', id);
  for (const id of CODE_SPRITES) spr('a scene names it in code', id);
  return out;
}

/** Atlas sets a source file names: atlasPaths('<set>') and literal atlas-<set>.json/.png paths. */
export function codeSets(src) {
  const out = new Set();
  for (const m of src.matchAll(/atlasPaths\(\s*['"]([a-z0-9_-]+)['"]\s*\)/g)) out.add(m[1]);
  for (const m of src.matchAll(/atlas-([a-z0-9_-]+)\.(?:json|png)/g)) out.add(m[1]);
  return [...out];
}

/**
 * @param {{atlasSets: string[], artSets: string[], builtSets: string[], maskSets?: {[set: string]: string},
 *          sidecars: {[set: string]: object[]}, refs: object[], code?: {file: string, sets: string[]}[], scripts?: string[]}} d
 *   atlasSets: ATLAS_SETS (what the renderer loads); artSets: art/world/* dirs; builtSets: assets/world atlas names;
 *   maskSets: MASK_SETS (mask set -> the set it masks);
 *   scripts: the tools/world-art/* files in the tree, the only thing a sidecar's `drawn` may name
 * @returns {{rule: string, detail: string}[]}
 */
export function style1Findings(d) {
  const out = [];
  const bad = (rule, detail) => out.push({ rule, detail });
  for (const s of RETIRED_SETS) {
    if (d.atlasSets.includes(s)) bad('s1-retired', 'the renderer loads the retired pre-style-1 set "' + s + '"');
    if (d.artSets.includes(s)) bad('s1-retired', 'art/world/' + s + ' (retired pre-style-1 art) is still in the tree');
    if (d.builtSets.includes(s)) bad('s1-retired', 'assets/world/atlas-' + s + ' (retired pre-style-1 atlas) is still in the tree');
  }
  const masks = d.maskSets || {};
  const loads = (s) => d.atlasSets.includes(s) || (!!masks[s] && d.atlasSets.includes(masks[s]));
  for (const s of d.artSets) if (!loads(s) && !RETIRED_SETS.includes(s)) bad('s1-orphan', 'art/world/' + s + ' is not a set the renderer loads (src/data/world/atlas-sets.js)');
  for (const s of d.builtSets) if (!loads(s) && !RETIRED_SETS.includes(s)) bad('s1-orphan', 'assets/world/atlas-' + s + ' is not a set the renderer loads');
  const sprites = new Map(), terrains = new Map();
  const find = (ref) => { const [set, id] = String(ref || '').split('/'); return (d.sidecars[set] || []).find((x) => x.id === id) || null; };
  for (const set of d.atlasSets) {
    for (const sc of d.sidecars[set] || []) {
      if (!isStyle1(sc, d.scripts, find)) bad('s1-source', set + '/' + sc.id + ' is not style-1 art (no `style: "s1"` with a PixelLab or hunt-sim source, an effect\'s drawing script, or a variety of style-1 art)');
      (sc.class === 'terrain' ? terrains : sprites).set(sc.id, set);
    }
  }
  for (const c of d.code || []) for (const s of c.sets) if (!loads(s)) bad('s1-code', c.file + ' names atlas set "' + s + '", which the renderer does not load');
  for (const r of d.refs) {
    const have = r.kind === 'terrain' ? terrains : sprites;
    if (!r.id || !have.has(r.id)) bad('s1-ref', r.what + ' names ' + r.kind + ' "' + r.id + '", which no loaded style-1 set carries');
  }
  return out;
}
