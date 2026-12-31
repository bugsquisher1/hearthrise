// ════════════════════════════════════════════════════════════════════════
// src/world/scene-sets.js — WHICH ATLAS SETS A SCENE DRAWS FROM.
//
// The World pane loads a set's image only when a scene that draws from it is
// about to show (src/world/atlas.js createSceneImages): the town never pulls a
// hunting ground's sheet, and a ground pulls its own on entry (10-23 measure:
// every set on Play was 2.32 MB of PNG and ~45 MB decoded). What a scene needs
// is DERIVED, never authored, so a new map, ground, monster or effect is one
// data row and nothing here changes:
//   placed   what the renderer itself places on the map: compose.js's own
//            ground (groundOf, shared with the renderer) + composeFrame over the WHOLE map, once with no hero
//            and once with the hero inside each walk-in building (its inside
//            walls), every frame lookup recorded. No second copy of the
//            placement rules.
//   actors   what walks or plays over it (actorIds): every hero outfit (yours
//            and everyone else's) but a worn set's (src/data/world/atlas-sets.js
//            WORN_SETS: fetched when a hero in view wears one, src/world/worn-sets.js); on a hunt map every monster its grounds and
//            hunts spawn and every hunt effect; at home
//            every piece of furniture, its signposts, the trophy mounts and the hall's works; in
//            the Common the sandbox's entry sign and its townsfolk (town/folk.js).
// tests/world-core.mjs (family A) proves it covers what each shipped scene draws, and no more.
// THE ORDER is the order to fetch them in (fetchOrder): the prewarm takes them one at a time, while a hero is picked (prewarm.js).
// PURE: no DOM, no window, no G.
// ════════════════════════════════════════════════════════════════════════
import { groundOf, groundOfSliced, composeFrame, sliced } from './core/compose.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { HUNT_GROUNDS, HALL_GROUNDS, WORLD_BOSS_GROUNDS } from '../data/hunt-grounds.js';
import { HUNT_ART_ALIAS } from '../data/monster-art.js';
import { OUTFITS } from '../data/hunt-outfits.js';
import { wornSetOf } from '../data/world/atlas-sets.js';
import { effectIds } from '../data/hunt-vfx.js';
import { ROOM_LAYOUTS, TROPHY_MOUNT_SPRITES } from '../data/world/house-layouts.js';
import { SANDBOX } from '../data/world/sandbox.js';
import { FOLK } from '../data/world/town/folk.js';
import { furnish } from './home-scene.js';

/* THE OUTFITS A SCENE LOADS WITH ITSELF: every one but a worn set's (the faction looks), which no scene fetches until a hero in view
   wears one (src/world/worn-sets.js), so an account that never meets one downloads none of it. */
const SCENE_OUTFITS = Object.freeze(Object.values(OUTFITS).filter((id) => !wornSetOf(id)));
/* ground tiles read per step of a sliced pass (the town's 22k: one 8.5 ms step cold on a desktop, read whole) */
const TILE_STEP = 4096;

/* WHAT TO FETCH FIRST (phone, first visit: about 6 s for the town's six sheets): what nearly every first view draws, the hero's own
   sheet and the one most of the ground comes from, then small before big, so the heaviest is the last thing anything waits for. */
function fetchOrder(sets, groundTiles, book) {
  const heroes = new Set(SCENE_OUTFITS.map((id) => book.frame(id).set));
  let ground = null;
  for (const [s, n] of groundTiles) if (ground === null || n > groundTiles.get(ground)) ground = s;
  const rank = (s) => (heroes.has(s) ? 0 : s === ground ? 1 : 2);
  return Array.from(sets).sort((a, b) => rank(a) - rank(b) || book.area(a) - book.area(b) || (a < b ? -1 : a > b ? 1 : 0));
}

/** The monsters of every ground drawn on map `row` and every hunt it renders: the hunting grounds, and the boss halls
    that stand on the same map (Krell's Hall: its boss and the wave he calls, `adds`; the world boss's room), so their bodies are in the scene's sets. */
function groundIds(row, ids) {
  const hunts = new Set(row.hunts || []);
  for (const h of hunts) for (const s of (HUNT_INDEX[h] || {}).spawns || []) ids.add(HUNT_ART_ALIAS[s.monster] || s.monster);
  for (const g of [...Object.values(HUNT_GROUNDS), ...Object.values(HALL_GROUNDS), ...Object.values(WORLD_BOSS_GROUNDS)]) {
    if (g.map !== row.id && !hunts.has(g.hunt)) continue;
    for (const p of g.pockets) for (const s of [...p.spawns, ...(p.pack || []), ...(p.adds || [])]) ids.add(HUNT_ART_ALIAS[s.monster] || s.monster);
  }
}

/** Every sprite id a scene on map row `row` may draw that the map itself does not place. */
function actorIds(row) {
  const ids = new Set(SCENE_OUTFITS);
  if (row.kind === 'hunt') {
    groundIds(row, ids);
    for (const id of effectIds()) ids.add(id);
  }
  const layout = ROOM_LAYOUTS[row.id];
  if (layout) {
    for (const def of Object.values(layout.rooms)) for (const rung of def.rungs) for (const piece of rung) ids.add(piece.id);
    for (const sign of furnish(row.id, {}, null)) ids.add(sign.id);
    for (const id of Object.values(TROPHY_MOUNT_SPRITES)) ids.add(id);
    /* the hall's works the account may own (house-layouts.js bought.works) */
    if (layout.bought) for (const w of layout.bought.works || []) for (const piece of w.pieces) ids.add(piece.id);
  }
  if (SANDBOX.open && SANDBOX.entry.map === row.id) ids.add(SANDBOX.entry.sprite);
  for (const p of FOLK[row.id] || []) ids.add(p.body);
  return ids;
}

/**
 * The sets a scene on `map` (compileMap output of row `row`, base grid) draws from, in the order to fetch them (fetchOrder).
 * @param {object} map
 * @param {object} row  the map's row (src/data/world/maps)
 * @param {object} book  createBook() over every manifest (the sprite → set index)
 * @param {{materials: object}} tables
 */
export function sceneSets(map, row, book, tables) {
  const it = sceneSetsSteps(map, row, book, tables);
  let r = it.next();
  while (!r.done) r = it.next();
  return r.value;
}

/** sceneSets in slices (compose.js sliced): the town's whole-map passes were one 12-28 ms task (perf lane 10-28). */
export function sceneSetsSliced(map, row, book, tables, o) {
  return groundOfSliced(map, book, tables, map.T || 32, o).then(() => sliced(sceneSetsSteps(map, row, book, tables), o));
}

/* sceneSets as STEPS: the ground's tiles, each whole-map compose, the actors; the same sets whichever way it runs */
function* sceneSetsSteps(map, row, book, tables) {
  const sets = new Set();
  const note = (s) => { if (s) sets.add(s); return s; };
  const rec = Object.assign({}, book, {
    frame: (...a) => { const f = book.frame(...a); note(f.set); return f; },
    tile: (...a) => { const t = book.tile(...a); if (t) note(t.set); return t; },
  });
  const T = map.T || 32;
  const whole = { ox: 0, oy: 0, w: map.w * T, h: map.h * T };
  /* the ground's sheets are its tiles' (every terrain lookup that draws is a tile): the one shared ground, not a second pass */
  const groundTiles = new Map();
  const ground = groundOf(map, book, tables, T).tiles;
  for (let i = 0; i < ground.length; i++) {
    const t = ground[i];
    note(t.set); groundTiles.set(t.set, (groundTiles.get(t.set) || 0) + 1);
    if ((i + 1) % TILE_STEP === 0) yield;
  }
  if (map.streets) for (const id of map.streets.textures) rec.tile(id, '1111', 0);   // the painter's textures (render/ground-chunks.js)
  yield;
  composeFrame(map, rec, { hero: null }, whole, tables, T);
  yield;
  /* inside a walk-in building its inside walls show (compose.js: the hero's own building) */
  for (const b of map.buildings) {
    if (b.closed || b.painted) continue;
    composeFrame(map, rec, { hero: { x: b.rect.x + 1, y: b.rect.y + 1 } }, whole, tables, T);
    yield;
  }
  for (const id of actorIds(row)) note(book.frame(id).set);
  return fetchOrder(sets, groundTiles, book);
}

/**
 * `sets` with those a `w` x `h` view (art px) round tile `at` draws ahead of the rest, each half in the order it had: the sheets of a corner of town
 * nobody is looking at stood ahead of the largest the first view needs (phone line, 2026-12-27: 0.8 s of the wait for the town). Pure.
 */
export function viewFirst(sets, map, book, tables, at, w, h) {
  const T = map.T || 32, view = { ox: (at[0] + 0.5) * T - w / 2, oy: (at[1] + 0.5) * T - h / 2, w, h }, seen = new Set();
  const meets = (d) => d.x < view.ox + w && d.x + d.w > view.ox && d.y < view.oy + h && d.y + d.h > view.oy;
  const f = composeFrame(map, book, { hero: { x: at[0], y: at[1] } }, view, tables, T);
  for (const l of [f.decals, f.sprites, f.raised]) for (const d of l) if (d.set && meets(d)) seen.add(d.set);
  if (map.streets) for (const id of map.streets.textures) { const t = book.tile(id, '1111', 0); if (t) seen.add(t.set); }
  for (const id of [...SCENE_OUTFITS, ...(FOLK[map.id] || []).map((p) => p.body)]) seen.add(book.frame(id).set);
  return sets.filter((s) => seen.has(s)).concat(sets.filter((s) => !seen.has(s)));
}
