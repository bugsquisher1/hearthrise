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
//
// THE GROUND IS PAINTED HERE TOO, WHERE THE HEROES ARE: it is laid px by px (core/ground-paint.js), and painted after Play the player waited for it
// (2026-12-26: 1.1 s to the town's first picture where the tiled one took 0.3). The roster says who works where and who hunts: what fills the screen round
// each stand is painted once the textures are read. The World finds it kept (render/street-paint.js) and paints what is left: the World opening ends this.
// A hunting ground is one finished picture: its files are fetched, and nothing is painted for it.
// ════════════════════════════════════════════════════════════════════════
import { BUILD } from '../build-info.js';
import { SCENE_MAPS } from '../data/world/maps/town.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { trainingOf } from '../data/training.js';
import { loadExtras } from './extras-door.js';
import { createHuntDoor, huntIndex, ROW_OF } from './hunt-door.js';
import { compileMap } from './core/map-compile.js';
import { createBook } from './core/book.js';
import { loadManifests, loadAtlasImage, baseTables } from './atlas.js';
import { sceneSetsSliced, viewFirst } from './scene-sets.js';

const VIEW_ZOOM = 2, SLICE_MS = 8, CHUNK_TILES = 16, MOST_SQUARES = 16, AROUND = 8;   // a chunk as render/ground-chunks.js cuts them
const RUNS = new WeakMap();   // win -> { stopped, live(), sets (the town's, once made), done: Promise<string[]> }

/**
 * Fetch and decode the town's sheets, once per page and session. Resolves to the sets asked for ([] when none were).
 * @param {Window} win
 * @param {{alive?: () => boolean, heroes?: () => object[]}} [opt]  alive: the session this pass works for is still the page's (false: stop now);
 *   heroes: the roster's own answer for each hero (account-session.js rosterAnswers), read once the town's sheets are in
 * @returns {Promise<string[]>}
 */
export function prewarmTown(win, opt = {}) {
  const had = RUNS.get(win);
  if (had && (had.live() || had.sets)) return had.done;   // a pass stopped before its sets were made may run again (a second sign-in)
  const alive = typeof opt.alive === 'function' ? opt.alive : () => true;
  const run = { stopped: false, sets: null, done: null, taken: false, live: () => !run.stopped && alive() };
  const o = { doc: win.document, version: BUILD.cache };
  /* the World's own slicing (world-boot.js): the whole-map passes never hold the characters screen; a pass that is
     no longer live schedules nothing more (its promise is left unsettled and dropped with it) */
  const slices = { later: (fn) => { if (run.live()) win.setTimeout(() => { if (run.live()) fn(); }, 0); }, now: () => win.performance.now() };
  const heroes = () => (typeof opt.heroes === 'function' ? opt.heroes() : []);
  let town = null;
  run.done = Promise.all([loadManifests(o), loadExtras()]).then(([manifests, late]) => {
    if (!run.live()) return [];
    const row = late.TOWN_MAPS.find((m) => m.id === SCENE_MAPS.town);
    const book = createBook(manifests), tables = baseTables(book), map = compileMap(row, tables);
    town = { late, book, tables, map };
    return sceneSetsSliced(map, row, book, tables, slices);
  }).then(async (sets) => {
    if (!run.live()) return [];
    run.sets = sets;
    /* what the town opens on comes first: the view round where a hero stands, about as the World zooms it */
    const { map, book, tables, late } = town, at = placesOf(heroes(), late.standFor).stands[0] || late.standFor(null);
    const images = await sheetsOf(run, o, viewFirst(sets, map, book, tables, at, win.innerWidth / VIEW_ZOOM, win.innerHeight / VIEW_ZOOM));
    if (run.live()) paintPlaces(run, o, win, slices, town, images, heroes());
    return sets;
  }, () => []);
  RUNS.set(win, run);
  return run.done;
}

/* each sheet fetched and decoded, one at a time: the session may end (or the World take over) after any of them */
async function sheetsOf(run, o, sets) {
  const images = {};
  for (const set of sets) {
    if (!run.live()) break;
    const img = await loadAtlasImage(o, set).catch(() => null);
    if (img) images[set] = img;
  }
  return images;
}

/** Where the roster's heroes are: the hunts they are on, and the town tiles the others stand at (the Hearth with no hero known). Pure. */
export function placesOf(answers, standOf) {
  const hunts = new Set(), stands = new Map();
  for (const a of answers) {
    const st = (a && a.state) || {}, train = st.active_kind === 'combat' ? trainingOf(st.active_id) : null, job = a && a.trade_jobs && a.trade_jobs.job;
    if (st.active_kind === 'combat' && !train) { if (HUNT_INDEX[st.active_id]) hunts.add(st.active_id); continue; }
    const at = standOf(train ? { kind: 'training', skill: train.skill } : job ? { kind: 'trade', trade: job.trade } : null);
    stands.set(at.join(), at);
  }
  if (!hunts.size && !stands.size) { const at = standOf(null); stands.set(at.join(), at); }
  return { hunts: Array.from(hunts), stands: Array.from(stands.values()) };
}

/* the ground of every place, in slices: each stop is asked between two of them. A stand's ground reaches AROUND tiles past the screen, for the camera's
   overscan and a hero its panels push off the middle */
function paintPlaces(run, o, win, slices, town, images, answers) {
  const { late, book, tables, map } = town, places = placesOf(answers, late.standFor), paint = late.createStreetPaint(o.doc);
  const steps = (it, then) => { const until = slices.now() + SLICE_MS; while (slices.now() < until) if (run.taken || it.next().done) return then(); slices.later(() => steps(it, then)); };
  const all = places.stands.flatMap((at) => squaresOf(map, at, win.innerWidth + AROUND * 32, win.innerHeight + AROUND * 32));
  steps(painted(paint, map, { book, images }, all), async () => {
    if (!places.hunts.length || run.taken) return;
    await createHuntDoor({ win, o, book, live: run.live, wake() {} }).load();   // never, for a pass that has ended
    for (const id of new Set(places.hunts.map((h) => huntIndex()[h]))) {
      if (!run.live() || !ROW_OF[id]) return;
      await sheetsOf(run, o, await sceneSetsSliced(compileMap(ROW_OF[id], tables), ROW_OF[id], book, tables, slices));
    }
  });
}
function* painted(paint, map, art, squares) {
  const T = map.T || 32, size = CHUNK_TILES * T, painter = yield* paint.painterOf(map, art, T);
  if (!painter || !painter.steps) return;
  const px = new Uint32Array(size * size);
  for (const [x, y] of squares) yield* painter.steps(x, y, size, px);
}
/* the corners of the chunks a `w` x `h` screen shows with the hero at tile `at`, the nearest first */
function squaresOf(map, [tx, ty], w, h) {
  const T = map.T || 32, size = CHUNK_TILES * T, hx = (tx + 0.5) * T, hy = (ty + 0.5) * T, out = /** @type {Array<[number, number]>} */ ([]);
  for (let y = 0; y < map.h * T; y += size) for (let x = 0; x < map.w * T; x += size) if (x < hx + w / 2 && x + size > hx - w / 2 && y < hy + h / 2 && y + size > hy - h / 2) out.push([x, y]);
  const far = ([x, y]) => Math.hypot(x + size / 2 - hx, y + size / 2 - hy);
  return out.sort((a, b) => far(a) - far(b)).slice(0, MOST_SQUARES);
}

/** The town's sets this page's pass has made for map `id` (a copy), or null: the World takes them instead of making them again. */
export function prewarmedSets(win, id) {
  const run = RUNS.get(win);
  if (!run || !run.sets || id !== SCENE_MAPS.town) return null;
  run.taken = true;   // the World is opening: it paints what is left
  return run.sets.slice();
}

/** Stop a pass still running (the World makes its own, or the session ended): no more slices, no sheet asked for. */
export function stopPrewarm(win) {
  const run = RUNS.get(win);
  if (run) run.stopped = true;
}
