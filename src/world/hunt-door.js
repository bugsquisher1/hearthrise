// ════════════════════════════════════════════════════════════════════════
// src/world/hunt-door.js — THE HUNTING GROUNDS' HALF OF THE WORLD, BEHIND THE TOWN (lane/town-perf-1217).
//
// The town draws three maps from twelve atlas sets. The hunting grounds are the other maps (./hunt-maps.js: every ground's map row with
// its dressing) and the other sets' manifests (atlas-sets.js HUNT_SETS), and the town waited for all of it. They come here instead:
//   at once       the hero is already in a fight when the World opens, or goes into one before they are in: the frame showing stays until
//                 they are (world-boot.js route), as for any scene still being made ready
//   else          once the town stands with all its sheets and the page is idle, so a hunt started later waits for nothing
// A LOST FILE IS ASKED FOR AGAIN every RETRY_MS until it comes: a moment offline never leaves a ground of stub boxes. A manifest the server
// answers with an error is left out, as any set is (atlas.js: its sprites draw as stubs).
// Held once per page: a pane opened again (another hero) finds them in. ./hunt-maps.js hands its rows over as it loads (openHunts), so a
// test that imports it has them too.
// ════════════════════════════════════════════════════════════════════════
import { HUNT_SETS } from '../data/world/atlas-sets.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { loadAtlasManifest } from './atlas.js';
import { lateImport, RETRY_MS } from '../utils/late-import.js';

/* at this module's own stamp; not a literal import(), so no preload names it (tests/module-preload.mjs) */
const MAPS_URL = new URL('./hunt-maps.js', import.meta.url).href + new URL(import.meta.url).search;

/** Every map the World can draw now, by id: the town's scenes (extras-door.js, in before the World opens), then the hunting grounds' once they
 * are in. @type {Record<string, any>} */
export const ROW_OF = {};
/** The town's scenes join it. */
export function openTown(maps) { for (const m of maps) ROW_OF[m.id] = m; }

/** The hunt a map renders first: { id, name, spawns } or null. */
export function huntOfMap(map) {
  const id = map && map.hunts && map.hunts[0];
  const h = id && HUNT_INDEX[id];
  return h ? { id, name: h.name || map.name, spawns: h.spawns || [] } : null;
}

let half = null;   // { index, open, looks, live } once ./hunt-maps.js has loaded
/** ./hunt-maps.js: its maps, its hunt -> map index and the hunt its first map renders. */
export function openHunts(maps, index, open, looks, live) {
  for (const m of maps) ROW_OF[m.id] = m;
  if (looks) Object.assign(ROW_OF, looks.rows);
  half = { index, open, looks, live };
}
/** The live hunt's scenes (src/hunt-view/scene.js), or null until the hunting grounds are in: no fight is drawn before. */
export const liveScenes = () => (half && half.live) || null;
/** The map each hunt and each hunt's monster is fought on ({} until the hunting grounds are in). */
export const huntIndex = () => (half ? half.index : {});
let here = null;   // the map last asked for, and the look it had then
/** The map to draw for `map` at server time `at`: some days a ground looks otherwise (src/data/world/ground-looks.js). It keeps the look it opened with until another map is asked for. */
export function lookOf(map, at) {
  if (!here || here.map !== map) here = { map, look: half && half.looks ? half.looks.of(map, at) : map };
  return here.look;
}
/** The hunt the first hunt map renders ({ id, name, spawns }), or null until the hunting grounds are in. */
export const openHunt = () => (half ? half.open : null);

/* the manifests, once per page: by set, null for one the server answered with an error */
const held = new Map();
const inNow = () => half !== null && HUNT_SETS.every((s) => held.has(s));

/** One ask for everything still missing; false when the line lost some of it. */
async function ask(o) {
  const got = await Promise.all([
    half ? true : lateImport(MAPS_URL).then(() => true, () => false),
    ...HUNT_SETS.filter((s) => !held.has(s)).map((set) => loadAtlasManifest(o, set).then((m) => { held.set(set, m); return true; }, (e) => {
      if (!e || !e.status) return false;
      console.warn('[world] atlas "' + set + '" did not load; its sprites draw as stubs', e.message);
      held.set(set, null);
      return true;
    })),
  ]);
  return got.every(Boolean);
}

/**
 * One pane's door.
 * @param {{win: Window, o: {doc: Document, version: string}, book: {add: (set: string, manifest: object) => void}, live: () => boolean, wake: () => void}} p
 *   live: the pane is still open (a closed one asks no more); wake: draw now, they are in
 */
export function createHuntDoor(p) {
  let loading = null, ready = false;
  function take() {
    for (const set of HUNT_SETS) if (held.get(set)) p.book.add(set, held.get(set));
    ready = true;
  }
  if (inNow()) take();
  /** Resolves once they are in (never for a pane closed first). */
  function load() {
    if (!loading) {
      loading = ready ? Promise.resolve() : (async () => {
        while (!(await ask(p.o))) {
          await new Promise((again) => p.win.setTimeout(() => { if (p.live()) again(null); }, RETRY_MS + 100));
        }
        take();
        p.wake();
      })();
    }
    return loading;
  }
  return {
    ready: () => ready,
    load,
    /** Load them when the page is next idle, once it has painted a frame: with its sheets held from last time the town is made before it is seen. */
    soon() {
      const idle = /** @type {any} */ (p.win).requestIdleCallback, go = () => { if (p.live()) load(); };
      if (ready) return;
      p.win.requestAnimationFrame(() => {
        if (typeof idle === 'function') idle.call(p.win, go, { timeout: 4000 }); else p.win.setTimeout(go, 1500);
      });
    },
  };
}
