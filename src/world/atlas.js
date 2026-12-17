// ════════════════════════════════════════════════════════════════════════
// src/world/atlas.js — LOAD THE SHIPPED WORLD ART.
//
// A set (src/data/world/atlas-sets.js) is its manifest, a JSON module, and its
// atlas image, both with the build's cache-buster (paths: atlasPaths() in
// src/data/world/art-budget.js). The World pane reads EVERY manifest but the worn
// sets' on its first open (small JSON: the book, core/book.js, must know every sprite's
// footprint and set before any map compiles; a worn set joins the book when a hero
// in view wears one of its looks, src/world/worn-sets.js) but an image only when a scene
// that draws from it is about to show (createSceneImages, the sets
// src/world/scene-sets.js derives): the town never downloads a hunting
// ground's sheet. A manifest or an image that fails is logged and left out —
// its sprites draw as stubs — so a slow or broken asset never blanks the pane.
// The one exception is the town's own sets, asked for once an account is known
// (src/world/prewarm.js), so the first Play after a release does not wait for them.
//
// A FAILURE IS NOT FOR THE PAGE'S LIFE (audit 2026-12-17 client #2). A failed import() stays failed in the page's module map for its
// URL (src/utils/late-import.js), so a manifest asked again is asked under a new one (`&try=N`: a JSON module has no imports of its
// own, so a new URL is all it needs). Each is asked MANIFEST_TRIES times (backed off), and one that still fails is forgotten, so the
// next ask (a pane mounted again) asks again. A scene's sheet that failed
// is forgotten the same way: asked again after each of SHEET_RETRY_MS, and at once by retry() (src/world/world-boot.js calls it when
// the network comes back); one that lands late says so (`landed`), and the pane paints it over its stubs. A real 404 is asked
// SHEET_RETRY_MS.length more times, each LOAD_TRIES requests (src/render/images.js), then only by retry(): never a loop.
// ════════════════════════════════════════════════════════════════════════
import { FIRST_OPEN_SETS } from '../data/world/atlas-sets.js';
import { atlasPaths, sheetSet, sheetPixels, sheetQuery } from '../data/world/art-budget.js';
import { MATERIALS, OPEN_CLASSES, LIGHTS } from '../data/world/terrain.js';
import { createBook, STUB_SPRITE } from './core/book.js';
/* Each atlas image loads once per page (src/render/images.js): a remounted pane and the Character
   window's outfit preview reuse the decoded image instead of fetching it again. */
import { heldImage } from '../render/images.js';

/* A module specifier resolves against THIS module's URL, an image against the
   document: both are made absolute from the document so assets/ is the site's. */
const urlOf = (o, path) => new URL(path + '?v=' + o.version, o.doc.baseURI).href;

export const MANIFEST_TRIES = 3;
const MANIFEST_WAIT_MS = 1000;
/** A scene sheet that failed is asked again after each of these (ms), then only by retry(). */
export const SHEET_RETRY_MS = Object.freeze([5000, 20000, 60000]);
const MANIFESTS = new Map();   // absolute URL -> Promise<object>: one read per page, a failed one dropped
let manifestTries = 0;         // every retry's URL is new to the page's module map

const MANIFESTS_FAILED = new Set();   // URLs whose first import failed: never asked under that URL again
let importJson = null;
/** Tests only: how a manifest's JSON module is imported. */
export function setManifestImport(fn) { importJson = fn; }
/** One set's manifest, read once per page; a failure is asked again MANIFEST_TRIES times, then dropped. @param {{doc: Document, version: string}} o */
export function loadAtlasManifest(o, set) {
  const url = urlOf(o, atlasPaths(set).manifest);
  let p = MANIFESTS.get(url);
  if (p) return p;
  const win = o.doc.defaultView;
  const ask = (again) => (importJson || ((u) => import(u, { with: { type: 'json' } })))(again ? url + '&try=' + (++manifestTries) : url);
  const get = (n, again) => ask(again).then((mod) => mod.default)
    .catch((e) => (n < MANIFEST_TRIES && win ? new Promise((k) => win.setTimeout(k, MANIFEST_WAIT_MS * n)).then(() => get(n + 1, true)) : Promise.reject(e)));
  p = get(1, MANIFESTS_FAILED.has(url));
  p.catch(() => MANIFESTS_FAILED.add(url));
  p.catch(() => { if (MANIFESTS.get(url) === p) MANIFESTS.delete(url); });
  MANIFESTS.set(url, p);
  return p;
}

/** One sheet's image URL, keyed by the pixel hash its set's manifest names (art-budget.js sheetQuery), so a sheet is never read
    with another build's rects. A manifest that fails leaves the plain ?v= URL. @param {{doc: Document, version: string}} o */
export function atlasImageUrl(o, sheet) {
  return loadAtlasManifest(o, sheetSet(sheet).set).then((m) => sheetPixels(m, sheet), () => '')
    .then((px) => new URL(atlasPaths(sheet).image + sheetQuery(o.version, px), o.doc.baseURI).href);
}

/** One sheet's decoded image, once per page. @param {{doc: Document, version: string}} o */
export function loadAtlasImage(o, set) {
  return atlasImageUrl(o, set).then((url) => heldImage(o.doc, url));
}

/**
 * ONE set: its manifest and decoded image (the Character window's outfit
 * preview reads the `hunt` set this way). Rejects when either fails.
 * @param {{doc: Document, version: number|string}} o
 * @param {string} set
 * @returns {Promise<{manifest: object, image: HTMLImageElement}>}
 */
export async function loadAtlasSet(o, set) {
  const [manifest, image] = await Promise.all([loadAtlasManifest(o, set), loadAtlasImage(o, set)]);
  return { manifest, image };
}

/** The tables a base-grid map compiles and draws with: the terrain rows and the book's sprites (one missing compiles as a stub). */
export function baseTables(book) {
  return { materials: MATERIALS, sprites: new Proxy(book.sprites, { get: (t, k) => t[k] || STUB_SPRITE }), openClasses: OPEN_CLASSES, lights: LIGHTS };
}

/** Every base-grid manifest a first open reads (all but the worn sets: src/world/worn-sets.js fetches those on need) that arrived, by
    set; a set that failed is logged and left out. */
export async function loadManifests(o) {
  const manifests = {};
  await Promise.all(FIRST_OPEN_SETS.map((set) => loadAtlasManifest(o, set).then((m) => { manifests[set] = m; },
    (e) => console.warn('[world] atlas "' + set + '" did not load; its sprites draw as stubs', e && e.message))));
  return manifests;
}

/**
 * THE IMAGES ONE PANE DRAWS FROM, loaded set by set as its scenes need them.
 *   images        { set: image }: the object the backend reads; a set appears once decoded
 *   ready(sets)   every set has settled: loaded, or failed (a failed set draws stubs until it lands)
 *   ensure(sets)  Promise<boolean>: resolves once ready(sets); true when every set loaded. A failed set is asked again.
 *   retry()       ask every failed set again now (the network is back), its backoff started over
 *   stop()        the pane is gone: nothing more is asked
 * @param {{doc: Document, version: string, landed?: (set: string) => void}} o   landed: a set that had failed has arrived
 */
export function createSceneImages(o) {
  const images = {}, settled = new Set(), loading = new Map(), failed = new Map();   // failed: set -> retries spent
  const win = o.doc.defaultView;
  let gone = false;
  function load(set) {
    if (!loading.has(set)) {
      const p = loadAtlasImage(o, set).then((img) => {
        images[set] = img;
        const late = failed.delete(set);
        if (late && !gone && o.landed) o.landed(set);
        return true;
      }, (e) => {
        console.warn('[world] atlas "' + set + '" did not load; its sprites draw as stubs', e && e.message);
        const spent = failed.get(set) || 0;
        failed.set(set, spent + 1);
        if (loading.get(set) === p) loading.delete(set);   // forgotten: the next ask asks again
        if (win && spent < SHEET_RETRY_MS.length) win.setTimeout(() => { if (!gone && failed.has(set) && !loading.has(set)) load(set); }, SHEET_RETRY_MS[spent]);
        return false;
      }).then((ok) => { settled.add(set); return ok; });
      loading.set(set, p);
    }
    return loading.get(set);
  }
  return {
    images,
    ready: (sets) => sets.every((s) => settled.has(s)),
    ensure: (sets) => Promise.all(sets.map(load)).then((r) => r.every(Boolean)),
    retry() { if (gone) return; for (const set of Array.from(failed.keys())) { failed.set(set, 0); if (!loading.has(set)) load(set); } },
    stop() { gone = true; },
  };
}

/**
 * EVERY set at once: { book, images } (a tool or test that draws anything; the pane loads by scene).
 * @param {{doc: Document, version: number|string}} o
 */
export async function loadAtlases(o) {
  const manifests = await loadManifests(o);
  const art = createSceneImages(o);
  await art.ensure(Object.keys(manifests));
  return { book: createBook(manifests), images: art.images };
}
