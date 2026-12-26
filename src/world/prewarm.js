// ════════════════════════════════════════════════════════════════════════
// src/world/prewarm.js — THE TOWN'S ART, FETCHED WHILE THE PLAYER PICKS A HERO.
//
// Every release changes the ?v= on every sheet, so a returning player's first Play
// after a release is a cold one: it waited for the town's six sheets (2.5 MB) after
// the press (perf lane 2026-10-29: Play to the first town frame 1.56 s cold vs 0.40 s
// warm, at 20 Mbps and 40 ms). The boot asks for them once an account is known
// (src/app/boot.js, beside the icon atlas), so they arrive while the roster is read
// and the hero picked: the sets the World itself derives for the town (scene-sets.js),
// loaded into the page's one held copy of each sheet (src/render/images.js), which the
// World's first open then finds decoded. Display art only; a sheet that fails here is
// fetched again by the World, which logs it.
//
// ONE PASS AT A TIME, ONE SESSION (client-boot B-10/B-15): the World takes the sets made here when
// they are done (prewarmedSets) and stops a pass still running (stopPrewarm). The pass belongs to the
// account that started it (o.alive, src/app/boot.js): asked before every slice and before EACH sheet,
// one sheet at a time, so a session that ends (signed out, refused) asks for no sheet afterwards,
// whatever the pass was doing (release/v0.2.73 run 41045835796: a stop sent as a message missed
// the pass on CI and all six sheets were fetched for a signed-out account).
// ════════════════════════════════════════════════════════════════════════
import { BUILD } from '../build-info.js';
import { SCENE_MAPS } from '../data/world/maps/town.js';
import { loadExtras } from './extras-door.js';
import { compileMap } from './core/map-compile.js';
import { createBook } from './core/book.js';
import { loadManifests, loadAtlasImage, baseTables } from './atlas.js';
import { sceneSetsSliced } from './scene-sets.js';

const SLICE_MS = 8;
const RUNS = new WeakMap();   // win -> { stopped, live(), sets (the town's, once made), done: Promise<string[]> }

/**
 * Fetch and decode the town's sheets, once per page and session. Resolves to the sets asked for ([] when none were).
 * @param {Window} win
 * @param {{alive?: () => boolean}} [opt]  the session this pass works for is still the page's (false: stop now)
 * @returns {Promise<string[]>}
 */
export function prewarmTown(win, opt = {}) {
  const had = RUNS.get(win);
  if (had && (had.live() || had.sets)) return had.done;   // a pass stopped before its sets were made may run again (a second sign-in)
  const alive = typeof opt.alive === 'function' ? opt.alive : () => true;
  const run = { stopped: false, sets: null, done: null, paint: null, ground: null, live: () => !run.stopped && alive() };
  const o = { doc: win.document, version: BUILD.cache };
  /* the World's own slicing (world-boot.js): the whole-map passes never hold the characters screen; a pass that is
     no longer live schedules nothing more (its promise is left unsettled and dropped with it) */
  const slices = { later: (fn) => { if (run.live()) win.setTimeout(() => { if (run.live()) fn(); }, 0); }, now: () => win.performance.now() };
  run.done = Promise.all([loadManifests(o), loadExtras()]).then(([manifests, late]) => {
    if (!run.live()) return [];
    const row = late.TOWN_MAPS.find((m) => m.id === SCENE_MAPS.town);
    const book = createBook(manifests), tables = baseTables(book), map = compileMap(row, tables);
    run.paint = (images) => late.createStreetPaint(o.doc).painterOf(map, { book, images }, map.T || 32);
    run.ground = map.streets ? book.terrains[map.streets.textures[0]].set : null;
    return sceneSetsSliced(map, row, book, tables, slices);
  }).then(async (sets) => {
    if (!run.live()) return [];
    run.sets = sets;
    for (const set of sets) {
      if (!run.live()) break;   // the session ended (or the World took over) since the last sheet
      const img = await loadAtlasImage(o, set).catch(() => null);
      if (img && set === run.ground) readGround(run, { [set]: img }, slices);
    }
    return sets;
  }, () => []);
  RUNS.set(win, run);
  return run.done;
}

/* The painted ground's textures read off their sheet now, a slice at a time, so the World's first frame waits only for the paint (render/street-paint.js
   keeps them). It stops with its pass: the World then reads what is left. */
function readGround(run, images, slices) {
  const it = run.paint(images), step = () => { const until = slices.now() + SLICE_MS; while (slices.now() < until) if (it.next().done) return; slices.later(step); };
  step();
}

/** The town's sets this page's pass has made for map `id` (a copy), or null: the World takes them instead of making them again. */
export function prewarmedSets(win, id) {
  const run = RUNS.get(win);
  return run && run.sets && id === SCENE_MAPS.town ? run.sets.slice() : null;
}

/** Stop a pass still running (the World makes its own, or the session ended): no more slices, no sheet asked for. */
export function stopPrewarm(win) {
  const run = RUNS.get(win);
  if (run) run.stopped = true;
}
