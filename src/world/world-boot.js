// ════════════════════════════════════════════════════════════════════════
// src/world/world-boot.js — THE WORLD PANE'S RUNTIME (loaded on first open).
//
// src/app/world-pane.js boots this for ONE CharacterSession: every read goes through
// opts.view() (src/app/world-view.js), never a global, so two characters never share a scene.
//
// THE LOOP runs on requestAnimationFrame ONLY while #panel-world is active AND the page is
// visible (sync() cancels a pending frame at once); 30 fps under the mobile query, 60 elsewhere.
// Each frame reads the scene from server-held state (store.js), steps the roof fades, and
// hands the backend one state object.
//
// THE HUNT (lane W3): a fight a map renders with no live `hunt` section is staged by
// hunt-scene.js from the view's bare snapshot (the old client's swing observer is gone).
// THE LIVE HUNT: with a `hunt` section, src/hunt-view/scene.js plays the timeline instead. That
// scene is the CHARACTER'S (liveSceneOf), so a switch of the viewed character keeps its deaths.
//
// THE TOWN AND THE HOME (lane W4) otherwise: walk-scene.js draws them from one `env` per frame
// read from server copies. A tap walks the local hero or names what it hit for the pane
// (opts.emit); no tap sends an intent (steer-local.js). WASD / arrows walk 8 ways unless a
// text field has focus. opts.town (src/session/town-presence.js) gives the walkers and is the
// one record of where this body stands in town (placeOn: a switch is not a move).
// A fight on a hunt no map renders shows town or home with a slim banner offering the mapped hunt; a training session's says
// where the hero trains and opens the Training window (idle-banner.js).
// THE 64 PX SANDBOX: another art grid, loaded on first entry; its presence rule is sandbox-scene.js.
// THE GREAT HEARTH (hearth-burn.js): a town frame's named-fuel throw and flame colour, from server answers.
// THE ART BY SCENE (atlas.js, scene-sets.js): every manifest on the first open, but a sheet only when a
// scene drawing from it shows; a worn set (the faction looks), manifest and sheet, only with the first hero in view who wears one (worn-sets.js). The first scene opens whole; a later one (a ground entered, the town after
// a hunt) switches once its sheets have arrived, the last frame holding meanwhile.
// ════════════════════════════════════════════════════════════════════════
import { BUILD } from '../build-info.js';
import { OPEN_CLASSES } from '../data/world/drawn.js';
import { SCENE_MAPS } from '../data/world/maps/town.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { MONSTERS } from '../data/monsters.js';
import { compileMap } from './core/map-compile.js';
import { createBook } from './core/book.js';
import { fpsFor } from './core/camera.js';
import { DRAWN, frameGap } from '../render/device-prefs.js';
import { MOBILE_QUERY } from '../render/mobile-query.js';
import { uiIron } from '../render/ui-skin.js';
import { heroBuilding, roofTargets, stepAlpha } from './core/roofs.js';
import { createSeeThrough } from './core/see-through.js';
import { readScene, activityOf, setChoice, heroPosOn, notePos, forgetPos } from './store.js';
import { createSceneTurn } from './scene-turn.js';
import { loadManifests, loadAtlasManifest, createSceneImages, loadAtlasSet, baseTables } from './atlas.js';
import { sceneSetsSliced } from './scene-sets.js';
import { createTownSeason } from './town-season.js';
import { townHour } from './core/town-hour.js';
import { decorOf } from '../session/live-event-sections.js';
import { createWornSets } from './worn-sets.js';
import { entrySetsOf } from '../data/world/atlas-sets.js';
import { prewarmedSets, stopPrewarm } from './prewarm.js';
import { createViewSheets } from './view-sheets.js';
import { createGridArt, sandboxExtras, presenceFor } from './sandbox-scene.js';
import { folkExtras } from './town-folk.js';
import { createCanvasBackend } from './render/canvas-backend.js';
import { createGlowDoor, devGlowOf } from './weapon-glow-door.js';
import { createHuntDoor, huntIndex, huntOfMap, liveScenes, lookOf, openHunt, ROW_OF } from './hunt-door.js';
import { createNextGround } from './next-ground.js';
import { loadLiveEngine } from '../session/live-link.js';
import { unmappedBanner, bannerFoot } from './idle-banner.js';
import { createHuntScene } from './hunt-scene.js';
import { noteHuntFrame, fallHoldLeft } from '../session/fall-hold.js';
import { noteBossFell, bossHoldLeft } from '../session/boss-hold.js';
import { noteFinds } from '../session/find-hold.js';
import { huntOf, serverNowOf } from '../session/hunt-sections.js';
import { levelOf } from '../session/character-sections.js';
import { openJobOf } from '../session/trade-sections.js';
import { createWalkScene } from './walk-scene.js';
import { nameOf } from '../session/item-sections.js';
import { createTownZoom } from './town-zoom.js';
import { createIdleMotion } from './idle-motion.js';
import { extras, loadExtras } from './extras-door.js';
import { createHeroEdges } from './hero-edges.js';
import { connection } from '../net/connection.js';
import { homeMapFor, homeEnv } from './home-scene.js';
import { runAction } from './steer-local.js';
import { heroSprite, heroDye, heroGlow, heroMount, heroPup } from '../session/hero-look.js';
import { heroDyeOf } from './hero-dye.js';
import { keyBelongsToField } from '../utils/dom.js';
import { homeOf, chestsOf } from '../session/home-sections.js';
import { trainingOf } from '../session/training-sections.js';
import { hallWorksOf } from '../session/hall-works-sections.js';
import { createHearthView } from './hearth-burn.js';
import { townWorksSwap } from './town-works.js';
import { farmCropProps, farmRipe, FARM_MARK } from './town-farm.js';
import { farmFieldOf } from '../session/farm-sections.js';
import { createTownShows } from './town-shows.js';
import { monsterPourOf } from './monster-pour.js';
import { towerOf } from '../session/tower-sections.js';
import { CHEST_LAYERS } from '../data/world/hearth-moods.js';
import { bumpSeedOf } from './core/ambient.js';
/* the town's ambient rows left out while the Tower is hidden: the Hearth Chest, its light and its smoke */
const HIDE_CHEST = Object.freeze(Object.fromEntries(CHEST_LAYERS.map((id) => [id, true])));

/* THE KEYS (desktop): WASD and the arrows, by physical key (e.code, so a
   non-QWERTY layout walks with the same hand). Two held at once walk the
   diagonal. They drive the same feet a tap does (walk-scene drive). */
const WALK_KEYS = Object.freeze({
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
});
/* THE INPUT RULES (Tyler 10-18). Keys: the World's unless a text field has them (dom.js
   keyBelongsToField). Presses: the shell's windows sit inside the stage, so the World
   acts only on a press whose target IS its canvas, never one on a window or widget. */
const LONG_PRESS_MS = 500;
/* made out here: a live scene outlives the pane that opened it (live-scene.js), and an arrow made in the pane keeps the whole pane, shell and all */
const fallsOn = (doc) => () => uiIron(doc);
const onWorld = (e) => !!(e && e.target && e.target.classList && e.target.classList.contains('world-canvas'));

/** The fight as the view holds it, for a fight with no live `hunt` section (no swing beats arrive). */
function bareSnapshot(G) {
  const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  return { foe: G.activeMonster || null, foeHp: n(G.monsterHp), foeMaxHp: n(G.monsterMaxHp), heroHp: n(G.playerHp),
    heroMaxHp: n(G.playerMaxHp), kills: n(G.combatKillsThisFoe), tickMs: 0, down: null };
}

const standKeyOf = (town) => {
  const me = town && typeof town.me === 'function' ? town.me() : null;
  return me ? me.station + ':' + me.stand + ':' + me.since : null;
};

/** The account's home: its `home` section, the chests of `depot`, the dummy of `training` and the works of `hall_works`, re-parsed only when an envelope replaces one. */
function createHomeReader(character) {
  let raw = [], env = homeEnv(null);
  return function homeNow() {
    const read = (k) => (character && typeof character.read === 'function' ? character.read(k) : undefined);
    const now = [read('home'), read('depot'), read('training'), read('hall_works')];
    if (now.some((v, i) => v !== raw[i]) || raw.length === 0) { raw = now; env = homeEnv(homeOf(character), chestsOf(character), trainingOf(character), hallWorksOf(character)); }
    return env;
  };
}

/** What the town or home reads this frame (fails safe: no rooms, nobody; trophies unknown → an empty-wall caption). */
function createEnvReader(homeNow, town, character) {
  return function readEnv(kind) {
    if (kind !== 'home') return town ? { walkers: town.walkers(), me: town.me(), clock: serverNowOf(character) } : { walkers: [] };
    const h = homeNow();
    return { rooms: h.rooms, trophies: null, roomName: h.roomName, bought: h.bought };
  };
}

/**
 * Load the art, then mount the world into `panel` (#panel-world). Resolves to the runtime:
 *   sync()     start or stop the loop to match the panel and the page
 *   step()     paint one frame now
 *   stats()    { running, frames, scene, kind, hunt, walk, ...backend.snapshot() } for tests
 *   screenOf(x, y)  the client point over tile (x, y) of the scene showing, for a test's tap
 *   setInset({left, right, top, bottom})  CSS px of the stage a docked window covers
 *   destroy()
 * @param {HTMLElement} panel
 * @param {object} opts
 * @param {() => object} opts.view  the ONE character's view this pane shows, read every frame
 *        (src/app/world-view.js): the server's fight pointer and Analyzer plus the
 *        character's own `_world` display scratch. There is no global state to fall back to.
 * @param {object} [opts.character]  that CharacterSession: its sections and timeline drive the live hunt
 * @param {object} [opts.town]  that character's TownPresence (account.townOf(slot)): the town's people
 * @param {() => object[]} [opts.peers]  the account's open CharacterSessions (your other heroes' looks in a hunt)
 * @param {(kind: string, detail: object) => boolean} [opts.emit]  what a tap names: 'entrance' {hunt},
 *        'station' {skill}, 'room' {room}, 'house' {room}; true when the pane opened something
 * @param {(pick: object) => object|null} [opts.personOf]  the other player's hero a plain press on this pick opens ('person' is then emitted with it), or null: it walks
 * @param {() => (string|null)} [opts.next]  the hunt this pane's hero would enter, or null (next-ground.js: its files are fetched behind the town)
 * @param {(choice: string) => void} [opts.onChoice]  the viewer picked Town or Home (the pane's party walks with it)
 * @param {() => void} [opts.onScene]  the page turns with the World's picture (scene-turn.js): called as a new scene's first frame is about to be drawn
 * @param {(() => void)|null} [opts.onFirst]  the first frame was just drawn (src/app/boot.js: the sign-in picture goes)
 * @param {(mark: {unit: number, n: number, left: number, top: number, width: number, height: number}|null) => void} [opts.onMark]  the Bleed or danger mark under the pointer, null as it goes
 * @param {object|null} [opts.held]  a switch of the hero on screen: the town view the last one's World stood on (its runtime's viewNow)
 * @param {(stage: HTMLElement, cast?: any) => {zoom: number, x: number, y: number}} [opts.frame]  a still picture in place of the hero's and the viewer's zoom (an arena's film shows the whole pit; `cast`: what stands on it this frame): the tile in the middle, CSS px per art px
 * @param {HTMLElement} [opts.chrome]  the pane's place name and Town / Home switch, where it stands (else the panel's own)
 */
export async function bootWorld(panel, opts) {
  const win = window, doc = document;
  if (!opts || typeof opts.view !== 'function') throw new TypeError('bootWorld needs opts.view: the character this pane shows');
  const view = () => opts.view() || {};
  const moved = (choice) => { if (typeof opts.onChoice === 'function') opts.onChoice(choice); };   // Town or Home: the party walks with it (src/app/party-move.js)
  const stage = panel.querySelector('.world-stage');
  /* the place's name and its Town / Home switch: the pane's, wherever it stands (src/app/world-pane.js puts it in the top bar) */
  const chrome = opts.chrome || panel.querySelector('.world-chrome');
  const styles = win.getComputedStyle(doc.body);
  /* THE WORLD'S TOKENS, READ ONCE (a read per colour re-ran style dozens of times a frame), until an <html>/<body> attribute or a resize can change them. */
  const tokens = new Map();
  const css = (name) => { let v = tokens.get(name); if (v === undefined) tokens.set(name, v = styles.getPropertyValue(name).trim()); return v; };
  /* ...and a changed token is the one change a draw list cannot show: the next frame paints whatever it holds */
  let tokensChanged = null;
  const forgetTokens = () => { tokens.clear(); if (tokensChanged) tokensChanged(); };
  const tokenWatch = typeof win.MutationObserver === 'function' ? new win.MutationObserver(forgetTokens) : null;
  if (tokenWatch) { tokenWatch.observe(doc.documentElement, { attributes: true }); tokenWatch.observe(doc.body, { attributes: true }); }
  win.addEventListener('resize', forgetTokens);
  let gone = false, wakeWorn = null;   // gone: destroyed
  /* The town's manifests (the book), the hunting grounds' half behind them, or beside them in a fight. An image only when a scene shows it. */
  const art = { doc, version: BUILD.cache }, book = createBook({});
  const hunts = createHuntDoor({ win, o: art, book, live: () => !gone, wake: () => { if (wakeWorn) wakeWorn(); } });
  if (activityOf(view())) hunts.load();
  for (const [set, m] of Object.entries((await Promise.all([loadManifests(art), loadExtras()]))[0])) book.add(set, m);
  /* A sprite no loaded atlas carries compiles as a one-tile stub, never a crash. */
  const tables = baseTables(book);
  /* A SHEET THAT FAILED IS ASKED AGAIN (atlas.js, audit 2026-12-17 client #2): backed off, and at once when the network is back; one that
     lands late is painted over its stubs (backend.landed, set once the backend exists) */
  let onLanded = null;
  const sheets = createSceneImages({ doc, version: BUILD.cache, landed: (set) => { if (onLanded) onLanded(set); } });
  const askAgain = () => sheets.retry();
  const offNet = connection.subscribe((s) => { if (s === 'ok') askAgain(); });
  win.addEventListener('online', askAgain);
  /* A WORN SET (worn-sets.js: the faction looks) comes with the first hero in view who wears one, never with a scene; landing, it wakes
     the pane (wakeWorn, set once the loop's state exists: the first scene can wait on your own look before it does) */
  const worn = createWornSets({ book, sheets, manifest: (set) => loadAtlasManifest({ doc, version: BUILD.cache }, set), wake: () => { if (wakeWorn) wakeWorn(); } });
  /* HEROES IN THEIR COLORS: the masks load on the first dyed hero in view, and at most 24 looks stay in memory (hero-dye.js) */
  const dyes = heroDyeOf({ doc, version: BUILD.cache });
  const backend = createCanvasBackend({ win, doc, book, images: sheets.images, tables, css, arrived: (set) => sheets.ready([set]), dyes, pours: monsterPourOf({ doc }),
    glow: createGlowDoor({ doc, version: BUILD.cache }) }); // WEAPON GLOWS (GL-3): drawn for every hero whose shown tier the server sent; the glow's code loads on the first one in view
  const devGlow = devGlowOf(win.location.search, win.location.hostname); // the GL-1 sample's flag, ?glow=<tier> on a local host only, stands in for your hero's own when the server says none
  tokensChanged = () => backend.invalidate();
  onLanded = (set) => { if (gone) return; backend.landed(set); if (!running) sync(); };
  const gridArt = createGridArt({ doc, version: BUILD.cache, tables, loadSet: loadAtlasSet });
  const artOf = (id) => gridArt.art(ROW_OF[id].grid);
  const character = opts.character || null;
  const compiled = new Map();
  const mapOf = (id) => {
    if (!compiled.has(id)) compiled.set(id, compileMap(ROW_OF[id], (artOf(id) || { tables }).tables));
    return compiled.get(id);
  };
  /* EVERY HEAVY STEP OF A SCENE runs in slices, each a task of its own (compose.js sliced); a pane closed stops them */
  const slices = { later: (fn) => win.setTimeout(() => { if (!gone) fn(); }, 0), now: () => win.performance.now() };
  /* A PLACE SET (atlas-sets.js entrySetsOf: the bigger homes' art, the Keep's gatehouse) joins the book when a map that draws from it is first made ready, before
     that map compiles; one that fails draws as stubs and is asked for again the next time the World opens */
  const placed = new Map();
  const placeSets = (id) => Promise.all(entrySetsOf(id).map((set) => {
    if (!placed.has(set)) {
      placed.set(set, loadAtlasManifest(art, set).then((m) => book.add(set, m),
        (e) => console.warn('[world] atlas "' + set + '" did not load; its sprites draw as stubs', e && e.message)));
    }
    return placed.get(set);
  }));
  /* THE SHEETS A BASE-GRID SCENE DRAWS FROM (scene-sets.js; its ground first), once per map; another grid's art is gridArt's. */
  const needs = new Map();
  const setsOf = async (id) => {
    const grid = ROW_OF[id].grid;
    /* the town's sets made at sign-in (prewarm.js) are taken as they are; else that pass stops and this one makes them (one pass at a time) */
    const pre = grid && grid !== 'base' ? null : prewarmedSets(win, id);
    if (!pre) stopPrewarm(win);
    if (!needs.has(id)) await placeSets(id);
    if (!needs.has(id)) needs.set(id, grid && grid !== 'base' ? [] : pre || await sceneSetsSliced(mapOf(id), ROW_OF[id], book, tables, slices));
    return needs.get(id);
  };
  /* THE TOWN OPENS ON ITS VIEW, its other sheets behind it (view-sheets.js) */
  const viewSheets = createViewSheets({ win, sheets, needs, town: opts.town || null, missing: (cast) => backend.missing(cast), wake: () => { if (!running) sync(); }, whole: () => hunts.soon() });
  /* THE GROUND THE PLAYER IS ABOUT TO ENTER, fetched behind the town (next-ground.js) */
  const nextGround = createNextGround({ next: () => (typeof opts.next === 'function' ? opts.next() : null), now: () => win.performance.now(),
    whole: () => opened && needs.has(SCENE_MAPS.town) && sheets.ready(needs.get(SCENE_MAPS.town)),
    bring: async (hunt, still) => {
      await hunts.load();
      const id = huntIndex()[hunt];
      if (gone || !still() || !ROW_OF[id]) return;
      const sets = await setsOf(id);
      if (!gone && still()) await Promise.all([sheets.ensure(sets), loadLiveEngine()]);
    } });
  /* A SCENE MADE READY: its sheets (the town's, as its frames name them), those sheets loaded, its ground binned for the chunks (tests/perf-budget.mjs PB-HELD) */
  const prepareScene = async (id) => {
    /* your own look's worn set (worn-sets.js), asked for beside the scene's sheets: a first frame never stands your hero in another look */
    const own = worn.ensure([heroSprite(character)]);
    const sets = await setsOf(id);
    if (!viewSheets.opensOnView(id)) await sheets.ensure(sets);
    await own;
    if (gone) return;   // a sheet landing after the pane closed ends here; sync() checks again
    await backend.prepare(mapOf(id), artOf(id) || undefined, slices);
  };
  /* A ground left behind lets its sheets go: the town, the map on screen and the one before keep theirs. A worn set is in no map's needs, so it stays. */
  let mapWas = null, mapNow = null;
  function keepSheets(id) {
    [mapWas, mapNow] = [mapNow, id];
    const stay = new Set([SCENE_MAPS.town, mapWas, mapNow].flatMap((m) => needs.get(m) || []));
    sheets.only(stay, new Set(Array.from(needs.values()).flat()));
  }
  const homeNow = createHomeReader(character);
  /* THE FIRST SCENE OPENS WHOLE: made ready before the first frame (another grid's scene opens on the Common
     while its own art loads, route below). */
  if (activityOf(view())) await hunts.load();   // its ground is known once they are in
  const first = readScene(view(), homeMapFor(homeNow().tier)).map;
  await prepareScene((await setsOf(first)).length ? first : SCENE_MAPS.town);
  backend.mount(stage);
  /* the loading line stays over the empty canvas until the first view's sheets are in (the end of this function) */
  stage.querySelectorAll('.world-status').forEach((el) => stage.appendChild(el));

  let hunt = null, huntMap = null, lastHunt = null;
  /* the live hunt of `character`, while it hunts: ended here only when its hunt is over (S5) */
  function endLive() { const live = liveScenes(); if (character && live) live.endLiveScene(character); }
  const idle = doc.createElement('div');
  idle.className = 'world-idle';
  idle.setAttribute('role', 'status');
  idle.hidden = true;
  stage.appendChild(idle);

  const mq = typeof win.matchMedia === 'function' ? win.matchMedia(MOBILE_QUERY) : null;
  /* THE TOWN ZOOM (town-zoom.js): the viewer's pick over the town, the screen class's anywhere else */
  const townZoom = createTownZoom({ win, doc, stage, character, peers: opts.peers, mq, wide: () => backend.wideStep(), onChange: () => { if (!running) sync(); } });
  const zoom = opts.frame ? { ...townZoom, zoomOf: () => opts.frame(stage).zoom, own: () => true } : townZoom;
  const edges = createHeroEdges({ character, peers: opts.peers });   // whose edge stands out, and how strongly
  const idleMotion = createIdleMotion({ win, character, peers: opts.peers });   // the player's Idle animations switch, read each frame
  let building = false;   // a hero's whole screen is being built in this frame, and this World's loop follows it (sync)
  let running = false, raf = 0, last = 0, frames = 0, scene = null, roofAlpha = {};
  wakeWorn = () => { if (!running) sync(); };
  let walk = null, lastWalk = null;
  const seeThrough = createSeeThrough(), season = createTownSeason({ sprites: book.sprites, landed: worn.landed });
  let opened = false;   // the first view is on screen: the season's sheet is asked for behind it (landing earlier would start the frame loop on frames that cannot show)
  const { createPartyFollow, createPups, followInto, partyFollowKeys } = extras(), pups = createPups({ landed: worn.landed }), follow = createPartyFollow({ apart: () => uiIron(doc) });
  let walkPlaced = true, walkStand = null;   // the town walk began on the server's place; the stand key (station:stand:since) it last walked to
  const town = opts.town || null;
  const readEnv = createEnvReader(homeNow, town, character);
  let hearthView = null, hearthMap = null, showsView = null;

  function hearthState(map, f, now) {
    if (hearthMap !== map) { hearthMap = map; hearthView = createHearthView(map, { sprites: book.sprites }); showsView = createTownShows(map, { sprites: book.sprites }); }
    return hearthView.frame({ place: f.place, me: town.me(), hero: f.hero, burn: town.lastBurn(), flame: town.hearth() }, now);
  }

  function paintChrome(sc) {
    stage.classList.remove('is-hot');
    /* The scene on screen, for the pane's CSS (app.css): the title row gives way to the hunt bar in a hunt scene and in no other. */
    panel.setAttribute('data-scene', sc.kind);
    const title = chrome.querySelector('.world-title');
    if (title) title.textContent = ROW_OF[sc.map].name;
    chrome.querySelectorAll('[data-world-choice]').forEach((b) => {
      const on = b.getAttribute('data-world-choice') === sc.kind;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
      b.hidden = sc.kind === 'hunt';
    });
  }

  function liveState(sc) {
    const tl = character.timeline;
    const session = (huntOf(character) || {}).sessionId || null; // one scene per session: unit ids restart (timeline.js T10)
    const scene = liveScenes().liveSceneOf(character, { key: sc.map + '|' + session, book, wear: worn.ready, peers: opts.peers, falls: fallsOn(doc) });
    const now = character.now();
    /* the live view's engine runs to now first (src/session/live-link.js) */
    if (typeof character.liveAdvance === 'function') character.liveAdvance(now);
    /* A CATCH-UP STILL RUNNING IN SLICES (live-link.js advance): the last frame stays until it lands, or the skipped span replays its deaths (LV-29). */
    if (character.liveLink && character.liveLink.catchingUp()) return null;
    const back = typeof character.takeReseeded === 'function' ? character.takeReseeded() : null;
    if (back) scene.revive(back, now);
    /* what the live view did (verdicts, restarts), readable from the page for a live check: data-live */
    const ls = typeof character.liveStats === 'function' ? character.liveStats() : null;
    const key = ls ? Object.entries(ls).map(([k, v]) => k + '=' + v).join(' ') : '';
    if (stage && stage.dataset.live !== key) stage.dataset.live = key;
    tl.advance(now);
    const f = scene.frame(now);
    noteHuntFrame(character, Date.now(), f.fall);   // fall-hold.js: the hero's fall plays before the town (F1, F2)
    if (f.bossFell) { const h = huntOf(character); if (h && !h.ended) noteBossFell(character, h.sessionId, Date.now(), f.bossLate); }   // boss-hold.js: his loot falls before the town
    noteFinds(f.finds, Date.now());   // find-hold.js: the alert, the chat and the feed tell a find as it falls
    /* A unit whose sheet has not landed is asked for and drawn when it lands, never a stub box (the Tower's rooms name monsters its scene's sheets lack). */
    const units = f.units.filter((u) => {
      if (!worn.ready(u.id)) return false;   // a seat in a faction look: drawn once its worn set lands (worn-sets.js)
      const set = book.has(u.id) ? book.frame(u.id).set : '';
      if (!set || sheets.ready([set])) return true;
      sheets.ensure([set]).then(() => { if (!running) sync(); });
      return false;
    });
    if (character.stands) units.unshift(...character.stands(now, [f.hero, ...units].filter(Boolean)));   // an arena's flags (hunt-view/arena-film.js)
    lastHunt = { live: true, units: units.map((u) => ({ id: u.id, unit: u.unit, x: u.x, y: u.y, anim: u.anim, frame: u.frame, dir: u.dir, diag: u.diag })),
      hero: f.hero, floats: f.floats.length, fx: f.fx.map((e) => e.id), marks: f.marks.map((m) => m.kind + ':' + m.fill), stats: scene.stats() };
    return { hero: f.hero, units, fight: f.fight, foes: f.foes.map((p) => Object.assign(p, { tall: book.sprite(p.id).height })), mates: f.mates, way: f.way, floats: f.floats, fx: f.fx, marks: f.marks, kick: f.kick, bits: f.bits };
  }

  function huntState(G, sc, map, name, now) {
    if (character && huntOf(character)) return liveState(sc);
    endLive();
    if (!hunt || huntMap !== sc.map) {
      const h = huntOfMap(ROW_OF[sc.map]);
      const a = G._huntAnalyzer;
      hunt = createHuntScene(map, {
        huntId: h ? h.id : sc.map, since: (a && a.started_at) || '', spawns: h ? h.spawns : [],
        nameOf: (id) => (MONSTERS[id] && MONSTERS[id].name) || id,
      });
      huntMap = sc.map;
    }
    const snap = bareSnapshot(G);
    const hs = hunt.state(snap, now, name);
    lastHunt = { foe: hs.foe, down: hs.down, floats: hs.floats.length, units: hs.units.map((u) => u.id), hero: hs.hero };
    return { hero: hs.hero && Object.assign({}, hs.hero, { id: worn.hero(heroSprite(character)) }), units: hs.units, floats: hs.floats };
  }

  function walkState(G, map, now) {
    /* ONE POSITION SOURCE: in town the body's place is the TownPresence's (where everyone else sees it
       stand, kept across a switch of the viewed character); at home it is the character's scratch */
    const held = !!town && map.kind === 'town';
    /* a town walk begun before the server named this hero's place starts again ON it (no client-chosen tile, §6) */
    if (!walk || walk.map !== map || (held && !walkPlaced && town.placeOn(map.id))) {
      const at = held ? town.placeOn(map.id) : heroPosOn(G, map.id);
      walkPlaced = !held || !!at;
      walkStand = held ? standKeyOf(town) : null;
      /* set down by the server mid-walk (back from a hunt into a resumed activity): it walks on to its stand */
      const me = held && typeof town.me === 'function' ? town.me() : null;
      if (me && at && at[0] === me.x && at[1] === me.y && (me.x !== me.at[0] || me.y !== me.at[1])) walkStand = null;
      if (me && at && me.work && (at[0] !== me.at[0] || at[1] !== me.at[1])) walkStand = null;   // at work, off its stand: back to it
      const mapSprites = (artOf(map.id) || { tables }).tables.sprites;
      walk = createWalkScene(map, Object.assign({ at, sprites: mapSprites, openClasses: OPEN_CLASSES, maps: ROW_OF, heroSprite: () => worn.hero(heroSprite(character)), ready: worn.ready, heroDye: () => heroDye(character), heroGlow: () => heroGlow(character) || devGlow, heroMount: () => heroMount(character), held: held && leftView && leftView.map === map.id ? leftView : null, front: () => uiIron(doc) },
        /* the townsfolk at their work (town-folk.js, display only), then the sandbox's signs */
        folkExtras(map, mapSprites), sandboxExtras(map, mapSprites)));
      if (walkPlaced) leftView = null;   // the first town this hero is shown in, never one it comes back to
      if (keys.size) walk.drive(keyVector(), now);   // keys still held across a scene change keep walking
    }
    /* THE SERVER MOVED ITS STAND (an activity, a hunt's end, a counter): it walks there, display only (town-stands) */
    if (held && walkPlaced) {
      const k = standKeyOf(town);
      if (k && k !== walkStand) { walkStand = k; walk.goTo(town.me().at, now); }
    }
    const f = walk.frame(Object.assign(readEnv(map.kind), { calm: idleMotion.still(), apart: partyFollowKeys(character) }), now);
    /* THE PARTY WALKS AS ONE: this account's other party heroes in formation behind the hero (party-follow.js, display only) */
    followInto(follow, { map, f, character, peers: opts.peers, sprites: (artOf(map.id) || { tables }).tables.sprites, now, nameOf,
      look: (o) => ({ id: worn.hero(heroSprite(o)), dye: heroDye(o), glow: heroGlow(o), pup: heroPup(o) }), hunting: (o) => { const h = huntOf(o); return !!h && !h.ended; },
      early: uiIron(doc), busy: (o) => !!openJobOf(o), levelOf: (o) => { const l = levelOf(o); return l && Number.isInteger(l.level) ? l.level : null; } });
    /* a walker in a faction look joins the frame once its worn set lands (worn-sets.js), never as a stub box */
    f.hero.pup = heroPup(character);
    f.units = worn.keep(f.units).concat(pups.frame(map, f.hero, f.units, book.sprites, now));   // the wolf pups (pups.js, display only)
    worn.ride(f.hero);
    f.units.forEach(worn.ride);
    if (map.kind === 'town') panel.toggleAttribute('data-night', (f.hour = townHour(serverNowOf(character))) >= 1.5);   // the sky every player in town stands under (core/town-hour.js)
    if (held && map.kind === 'town') {
      Object.assign(f, hearthState(map, f, now));
      /* THE HEARTH CHEST stands on the ledge only while the server sends the Burning Tower's section (src/data/world/town/sites.js AMBIENT) */
      if (!towerOf(character)) f.ambientHide = HIDE_CHEST;
      /* THE CHEST'S BUMPS (core/ambient.js bumpAt) fall on the viewer's own seed, a hash of the hero's name: two players' chests never jolt together */
      f.bumpSeed = bumpSeedOf(G.playerName);
      /* THE TOWN WORKS (town-works.js): a lot's art by the stage the server said */
      f.objectSwap = townWorksSwap(map, town.extras());
      /* THE FARM (town-farm.js): every planted plot's crop at the stage the server's plot data names */
      const field = farmFieldOf(character), crops = farmCropProps(field);
      if (farmRipe(field)) f.bubbles = f.bubbles.concat(FARM_MARK);   // ...and a ! over the farm's crate while one is ready to harvest
      if (crops.length) f.props = (f.props || []).concat(crops);
      /* THE SEASON'S DECORATION (town-season.js): the Christmas tree by the Hearth and the snow, between its dates or while a live event has them */
      const decor = opened ? decorOf(character) : null, tree = opened ? season.frame(map, f.hero, now, decor) : [];
      if (tree.length) f.props = (f.props || []).concat(tree);
      if (opened) f.snow = season.snow(now, decor);
      /* A ROUND'S FIREWORKS over Hearth Square (town-shows.js), from the server's answer */
      const round = showsView.frame(town.round(), now);
      if (round.length) f.fx = (f.fx || []).concat(round);
    }
    if (!held) notePos(G, map.id, f.hero.x, f.hero.y);
    presenceFor(town, map, f.place);
    lastWalk = f;
    return f;
  }

  /** The last walk frame, as a test reads it. */
  function walkStats() {
    const f = lastWalk;
    return f && { hero: f.hero, cell: walk.cell(), mark: f.mark, bubbles: f.bubbles.map((b) => b.text), stations: walk.map.stations,
      units: f.units.map((u) => ({ id: u.id, x: u.x, y: u.y, plate: u.plate ? u.plate.text : null, alpha: u.alpha, anim: u.anim, age: u.age, dir: u.dir,
        player: u.ref && u.ref.player ? u.ref.player.id : null })),
      place: f.place,
      props: f.props.map((p) => ({ id: p.id, x: p.x, y: p.y, ref: p.ref })),
      /* the Great Hearth's effects this frame (hearth-burn.js), for a test or a look */
      hearth: { fx: (f.fx || []).map((e) => e.id), swap: f.ambientSwap || null, floats: (f.floats || []).map((x) => x.text) },
      works: f.objectSwap || null };
  }

  /* ROUTE: which scene, and the HTML around it (title, picks, the unmapped-fight
     banner). NOT a side effect of the frame loop (live 2026-10-14: a pane opened
     with no frame ever running — a background tab — kept a 300x150 canvas and no
     word on screen): sync() steps once on every open, tab switch and visibility
     change, and every frame routes again, so the banner follows the activity. */
  let lastBanner = null;
  const turn = createSceneTurn({ panel, name: paintChrome, onScene: opts.onScene });
  const waiting = new Set();   // the maps whose sheets are being asked for
  const monsterName = (id) => (MONSTERS[id] && MONSTERS[id].name) || id;
  const sceneNow = () => { const sc = readScene(view(), homeMapFor(homeNow().tier)), at = character && serverNowOf(character); return { map: lookOf(sc.map, at || Date.now()), kind: sc.kind }; };
  function route() {
    const G = view();
    if (!hunts.ready() && activityOf(G)) { hunts.load(); turn.aim('hunt'); return null; }   // a fight's ground: the frame showing stays until the hunting grounds are in
    let sc = sceneNow();
    /* THE FALL IS SEEN (fall-hold.js): a hunt that ended `died` stays on screen until the hero's fall has played */
    if (scene && scene.kind === 'hunt' && sc.kind !== 'hunt' && character) {
      const h = huntOf(character);
      if (h && h.ended && h.endReason === 'died' && fallHoldLeft(character, h.sessionId, Date.now()) > 0) sc = scene;
      if (bossHoldLeft(character, Date.now()) > 0) sc = scene;
    }
    turn.aim(sc.kind);
    const grid = ROW_OF[sc.map].grid;
    if (grid && grid !== 'base' && !artOf(sc.map)) {
      /* ANOTHER GRID'S ART IS STILL LOADING: the Common stays on screen; a failed load sends the viewer back to it */
      gridArt.ensure(grid).then((ok) => { if (!ok) setChoice(view(), 'town'); if (!running) sync(); });
      sc = { map: SCENE_MAPS.town, kind: 'town' };
    }
    if (!needs.has(sc.map) || !(viewSheets.opensOnView(sc.map) || sheets.ready(needs.get(sc.map))) || waiting.has(sc.map)) {
      /* A SCENE NOT YET SHOWN (a ground entered, the town after a hunt): the frame showing stays until it is
         ready, then the scene switches whole: no stub boxes, and never one map's units on another. Each heavy
         step is a task of its own, never a frame's (tests/perf-budget.mjs PB-HELD): its ground (made once,
         compose.js groundOf), the sheets it draws from, those sheets loaded, then its ground binned. */
      if (!waiting.has(sc.map)) {
        waiting.add(sc.map);
        const id = sc.map;
        new Promise((done) => win.setTimeout(done, 0)).then(() => (gone ? null : prepareScene(id)))
          .then(() => { waiting.delete(id); if (!running) sync(); },
            (e) => console.error('[world] the scene "' + id + '" could not be prepared', e));
      }
      return null;
    }
    if (!scene || sc.map !== scene.map || sc.kind !== scene.kind) {
      if (!scene || sc.map !== scene.map) { backend.setMap(mapOf(sc.map), artOf(sc.map) || undefined); roofAlpha = {}; keepSheets(sc.map); }
      scene = sc;
      turn.route(sc);
    }
    const banner = unmappedBanner(G, sc, monsterName);
    if (banner !== lastBanner) { lastBanner = banner; idle.innerHTML = banner || ''; idle.hidden = !banner; }   // never per frame: `hidden`, even unchanged, restyled the page
    return sc;
  }

  let heroNow = null, leftView = opts.held || null;   // leftView: the view the hero shown before this one left (camera.js heldAt)
  /* THE QA CAMERA (lane/hunt-polish 12-06): on a local world only (127.0.0.1 or localhost, with ?qa-camera in the URL),
     win.__hrQaFrame([x, y]) frames that tile and win.__hrQaFrame(null) lets go. A player's page never has it. */
  let qaAt = null;
  const loc = /** @type {{hostname?: string, search?: string}} */ (win.location || {});
  if (/^(127\.0\.0\.1|localhost)$/.test(loc.hostname || '') && /[?&]qa-camera\b/.test(loc.search || '')) {
    win.__hrQaFrame = (at) => { qaAt = Array.isArray(at) && at.every(Number.isFinite) ? { x: at[0], y: at[1] } : null; if (!running) sync(); };
  }
  function step(dt) {
    const G = view();
    const sc = route();
    if (!sc) return;   // the next scene's sheets are loading: the last frame stays on screen
    backend.setZoom(zoom.zoomOf(sc.kind), zoom.own());
    zoom.show(sc.kind);
    const map = mapOf(sc.map);
    const name = G.playerName || null;
    const now = Date.now();
    let cast;
    if (sc.kind === 'hunt') {
      cast = huntState(G, sc, map, name, now);
      if (!cast) return;   // a live catch-up still running in slices: the last frame stays on screen
      walk = null; lastWalk = null; keys.clear(); forgetPos(G);   // back in town: on the stand the server gives it
      leftView = null;
      if (town) town.show(null);
    } else {
      hunt = null; huntMap = null; lastHunt = null; endLive();
      cast = walkState(G, map, now);
      nextGround.look();
    }
    heroNow = cast.hero;
    const still = qaAt || (opts.frame ? opts.frame(stage, cast) : null);
    if (still) cast = Object.assign({}, cast, { camera: { x: still.x, y: still.y }, framed: true });   // the QA camera (local world only), or this pane's own still picture
    const targets = roofTargets(map.buildings, heroBuilding(map.buildings, cast.hero));
    for (const id of Object.keys(targets)) roofAlpha[id] = id in roofAlpha ? stepAlpha(roofAlpha[id], targets[id], dt) : targets[id];
    cast.seeThrough = seeThrough.step(map, cast.hero, dt);
    if (viewSheets.held(sc.map, cast)) return;   // a sheet this frame draws is on its way: the last frame stays on screen
    /* a new map's (or zoom's) first view bakes its ground a slice a frame first: the last frame stays meanwhile */
    if (!backend.ready(cast, building)) return;
    turn.drawing(scene);
    /* the hero's own label in town reads as a stranger's does: "Marlow", "the Wolfer" under it */
    backend.sync(Object.assign({ name: sc.kind === 'hunt' ? null : name, title: sc.kind === 'hunt' ? null : G.playerTitle, roofAlpha, t: now, edges: edges.now(), stillIdle: idleMotion.still() }, cast));
    if (pointer || marked) readMark();
    if (frames++ === 0 && typeof opts.onFirst === 'function') opts.onFirst();
  }

  /* The World knows no window: it names what was tapped and the pane opens one. */
  const emit = (kind, detail) => (typeof opts.emit === 'function' ? opts.emit(kind, detail) === true : false);

  /* Where a tap goes: the hero's feet, the scene picker, or a named thing for the pane. */
  const nav = {
    walk: () => true,
    hunt: (id) => emit('entrance', { hunt: id }),
    skill: (id) => emit('station', { skill: id }),
    window: (id, tab) => emit('keeper', tab ? { window: id, tab } : { window: id }),
    room: (id) => emit('room', { room: id }),
    house: (id) => emit('house', { room: id }),
    scene(choice) { setChoice(view(), choice); moved(choice); if (running) step(0); return true; },
  };

  /* THE ENTITY CONTEXT: a right-click (or a long press) on the canvas names what is under it to the
     pane as ONE 'entity' event {hits, x, y}; the pane's menu decides, the World never walks on it. */
  let press = 0, pressAt = null, swallowUntil = 0;
  function context(x, y) { const pick = backend.pick(x, y); edges.chose(pick); if (pick) emit('entity', { hits: pick.hits, x, y }); }
  function onContext(e) { if (!onWorld(e)) return; e.preventDefault(); context(e.clientX, e.clientY); }
  const offWorld = () => edges.over(null);
  function onPressDown(e) {
    if (onWorld(e)) edges.chose(null);   // the press that follows names the next one, or nobody
    if (!onWorld(e) || !e.pointerType || e.pointerType === 'mouse') return;
    pressAt = [e.clientX, e.clientY];
    win.clearTimeout(press);
    press = win.setTimeout(() => { swallowUntil = Date.now() + 800; context(pressAt[0], pressAt[1]); }, LONG_PRESS_MS);
  }
  function onPressEnd() { win.clearTimeout(press); }
  function onPressMove(e) { if (pressAt && Math.hypot(e.clientX - pressAt[0], e.clientY - pressAt[1]) > 8) win.clearTimeout(press); }

  /* ANOTHER PLAYER'S HERO UNDER A PLAIN PRESS (Tyler 2026-12-17: people in town can see what others wear): the pane says who; a station,
     a keeper or an exit under the same press keeps it, so a crowd never walls a counter off. */
  const personAt = (pick) => { const act = walk.peek(pick); return act && act.kind === 'walk' && typeof opts.personOf === 'function' ? opts.personOf(pick) : null; };
  function onTap(e) {
    if (Date.now() < swallowUntil) { swallowUntil = 0; return; }   // the click a long press leaves behind
    if (!walk || !scene || scene.kind === 'hunt' || !onWorld(e)) return;
    const pick = backend.pick(e.clientX, e.clientY);
    edges.chose(pick);
    if (!pick) return;
    const who = personAt(pick);
    if (who && emit('person', who)) return;
    runAction(walk.tap(pick, Date.now()), nav);
  }
  /* THE BLEED MARK UNDER THE POINTER in a hunt (backend.markAt): `opts.onMark(mark or null)` as it comes under it, changes or goes; asked again each
     frame, for the creature walks and dies under a still pointer. */
  let pointer = null, marked = null;
  function readMark() {
    const m = pointer && scene && scene.kind === 'hunt' ? backend.markAt(pointer.x, pointer.y) : null, key = m ? m.unit + ':' + m.kind + ':' + m.n : null;
    if (key !== marked) { marked = key; opts.onMark(m); }
  }
  function onHover(e) {
    if (opts.onMark && e.pointerType !== 'touch') { pointer = onWorld(e) ? { x: e.clientX, y: e.clientY } : null; readMark(); }
    if (!scene || e.pointerType === 'touch') return;
    const pick = onWorld(e) ? backend.pick(e.clientX, e.clientY) : null;
    edges.over(pick);
    if (!walk || scene.kind === 'hunt') return;
    if (!onWorld(e)) { stage.classList.remove('is-hot'); return; }
    const act = pick && walk.peek(pick);
    stage.classList.toggle('is-hot', !!act && (act.kind !== 'walk' || !!personAt(pick)));
  }

  /* Held walk keys (e.code), and the direction they add up to. */
  const keys = new Set();
  function keyVector() {
    let x = 0, y = 0;
    for (const k of keys) { x += WALK_KEYS[k][0]; y += WALK_KEYS[k][1]; }
    return [Math.sign(x), Math.sign(y)];
  }
  function steerKeys() { if (walk) walk.drive(keyVector(), Date.now()); }
  /** Let go of every walk key (focus left, the pane closed, a field or dialog took the keys). */
  function letGo() { if (!keys.size) return; keys.clear(); steerKeys(); }
  function onKeyDown(e) {
    if (!WALK_KEYS[e.code] || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!live() || !walk || !scene || scene.kind === 'hunt') return;
    const t = e.target;
    if (keyBelongsToField(t, e.code)) { letGo(); return; }
    e.preventDefault();   // the arrows would scroll the page
    if (keys.has(e.code)) return;   // auto-repeat
    keys.add(e.code);
    steerKeys();
  }
  function onKeyUp(e) { if (keys.delete(e.code)) steerKeys(); }
  function onFocusIn(e) { if (keyBelongsToField(e.target, '')) letGo(); }

  const live = () => panel.classList.contains('active') && !doc.hidden;
  /* A FRAME THAT THROWS never stops the loop (the next frame is asked for before the step runs) and is
     said ONCE per error, not 60 times a second (Sentry JAVASCRIPT-4C). */
  const said = new Set();
  function failedFrame(e) {
    const key = String((e && e.message) || e);
    if (said.has(key) || said.size >= 20) return;
    said.add(key);
    console.error('[world] a frame failed', e);
  }
  function frame(t) {
    raf = 0;
    if (!live()) { running = false; return; }
    raf = win.requestAnimationFrame(frame);
    if (last && t - last < frameGap(fpsFor(!!(mq && mq.matches)))) return;   // Settings, Frame Rate Limit
    const dt = last ? t - last : 0;
    last = t; DRAWN.frames++;
    try { step(dt); } catch (e) { failedFrame(e); }
  }
  function sync() {
    /* One frame NOW whenever the pane is in front and its loop is not already
       running, so the canvas is sized and the scene, card and overlay are
       painted before (and without) any requestAnimationFrame. A running loop
       paints the change on its next frame: a second draw in the same frame was
       the whole cost of every server answer (tests/perf-budget.mjs). A throw
       here must not leave the loop state wrong, so it is reported and the loop
       decision still runs. A sheet or grid art landing after destroy() draws nothing (the presence stays parked). */
    if (gone) return;
    if (running) turn.aim(hunts.ready() ? sceneNow().kind : activityOf(view()) ? 'hunt' : 'town');   // a hunt just begun, before this answer paints its panels; training is in town
    if (panel.classList.contains('active') && !(running && live())) {
      building = !frames && live();
      try { step(0); } catch (e) { failedFrame(e); }
      building = false;
    }
    if (live()) {
      if (!running) {
        running = true; last = 0;
        /* a hero just switched to: the page that mounts round this World is shown in a frame of its own, and the first picture is drawn in the next (both in one held it 130 ms) */
        raf = win.requestAnimationFrame(frames ? frame : () => { raf = win.requestAnimationFrame(frame); });
      }
    } else {
      if (raf) win.cancelAnimationFrame(raf);
      raf = 0; running = false;
      letGo();
    }
  }
  function onGo(e) {
    const go = e.target && e.target.closest ? e.target.closest('[data-world-go]') : null;
    if (go && go.getAttribute('data-world-go') === 'training') emit('keeper', { window: 'training' });
    else if (go && openHunt()) emit('entrance', { hunt: openHunt().id });
  }
  function onChoice(e) {
    const b = e.target && e.target.closest && e.target.closest('[data-world-choice]');
    if (!b) return;
    setChoice(view(), b.getAttribute('data-world-choice'));
    moved(b.getAttribute('data-world-choice'));
    if (running) step(0);
  }
  chrome.addEventListener('click', onChoice);
  stage.addEventListener('click', onTap);
  stage.addEventListener('contextmenu', onContext);
  stage.addEventListener('pointerdown', onPressDown);
  stage.addEventListener('pointerup', onPressEnd);
  stage.addEventListener('pointercancel', onPressEnd);
  stage.addEventListener('pointermove', onPressMove);
  stage.addEventListener('pointermove', onHover);
  stage.addEventListener('pointerleave', offWorld);
  idle.addEventListener('click', onGo);
  doc.addEventListener('visibilitychange', sync);
  doc.addEventListener('keydown', onKeyDown);
  doc.addEventListener('keyup', onKeyUp);
  doc.addEventListener('focusin', onFocusIn);
  win.addEventListener('blur', letGo);   // a key let go in another window never sends its keyup here

  /* THE PANE OPENS WITH ITS FIRST VIEW'S SHEETS IN */
  await viewSheets.open(() => {
    const sc = route();
    if (!sc || !viewSheets.opensOnView(sc.map)) return null;
    backend.setZoom(zoom.zoomOf(sc.kind));
    return { id: sc.map, cast: walkState(view(), mapOf(sc.map), Date.now()) };
  });
  opened = true;
  stage.querySelectorAll('.world-status').forEach((el) => el.remove());
  if (needs.has(first) && sheets.ready(needs.get(first))) hunts.soon();   // the scene's own sheets go first: a town opened on its view has them behind it (view-sheets.js whole)

  return {
    sync,
    /** Paint one frame now, loop or not (a test reads the frame it just caused). */
    step: () => step(0),
    stats: () => Object.assign({ running, frames, scene: scene && scene.map, kind: scene && scene.kind, hunt: lastHunt, walk: walkStats() }, backend.snapshot()),
    screenOf: (x, y) => backend.screenOf(x, y),
    viewNow: () => (scene && scene.kind === 'town' ? backend.viewNow() : null),   // the town view on screen, for the hero picked next (opts.held); null in a hunt or at home
    /** The client point over the viewed hero as it is drawn, or null before the first frame. */
    heroAt: () => (heroNow ? backend.screenOf(heroNow.x, heroNow.y) : null),
    /**
     * The shell's docked windows: the strips of the stage they cover, in CSS px
     * ({left, right, top, bottom}; null when none). The camera frames the rest
     * from the next frame on, so a window never covers the hero: drawn now only
     * when the loop is not running (sync's rule; the shell hands a new pane its inset at once).
     */
    setInset(o) {
      if (gone) return;
      backend.setInset(o);
      /* the World's one line stands above the HUD along the foot (the action bar), never under it (idle-banner.js bannerFoot) */
      const foot = bannerFoot(o) + 'px';
      if (idle.style.bottom !== foot) idle.style.bottom = foot;
      /* the zoom control stands just inside the uncovered World's right edge (in a hunt, clear of the analyzer) */
      zoom.place(Math.max(0, Number(o && o.right) || 0));
      if (panel.classList.contains('active') && !(running && live())) step(0);
    },
    destroy() {
      gone = true;
      sheets.stop();
      offNet();
      win.removeEventListener('online', askAgain);
      if (tokenWatch) tokenWatch.disconnect();
      win.removeEventListener('resize', forgetTokens);
      if (raf) win.cancelAnimationFrame(raf);
      raf = 0; running = false;
      /* the live scene stays the character's (S5): shown again, it still knows every death it played */
      if (town) town.park();   // another character is viewed: this one stays in town
      chrome.removeEventListener('click', onChoice);
      stage.removeEventListener('click', onTap);
      stage.removeEventListener('contextmenu', onContext);
      stage.removeEventListener('pointerdown', onPressDown);
      stage.removeEventListener('pointerup', onPressEnd);
      stage.removeEventListener('pointercancel', onPressEnd);
      stage.removeEventListener('pointermove', onPressMove);
      win.clearTimeout(press);
      stage.removeEventListener('pointermove', onHover);
      stage.removeEventListener('pointerleave', offWorld);
      idle.removeEventListener('click', onGo);
      doc.removeEventListener('visibilitychange', sync);
      doc.removeEventListener('keydown', onKeyDown);
      doc.removeEventListener('keyup', onKeyUp);
      doc.removeEventListener('focusin', onFocusIn);
      win.removeEventListener('blur', letGo);
      idle.remove();
      zoom.destroy();
      backend.destroy();
    },
  };
}
