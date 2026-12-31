// ════════════════════════════════════════════════════════════════════════
// src/world/render/canvas-backend.js — THE WORLD ON A 2D CANVAS.
//
// Interface { mount, setMap, prepare, ready, setInset, sync, snapshot, destroy }, as null-backend.js: both draw composeFrame()'s list over
// one manifest book, so the node tests assert what this paints. The screen adds pick / screenOf (a tap ↔ the last frame's tiles and sprites).
//
// One frame:
//   1. compose at ART resolution (the map's T) offscreen: ground chunks (ground-chunks.js), decals, the ONE shadow
//      mask (--world-shadow-alpha; casts sheared by castMatrix), y-sorted sprites, the raised layer, then light:
//      the ground's sky and its stepped pools (light-paint.js), and a hunt's dark corners; masks redraw only on a changed signature;
//   2. copy it to the screen in ONE nearest-neighbour drawImage at zoom z, offset by the camera's remainder (camera.js);
//   3. draw nameplates, the walk mark and speech bubbles at SCREEN resolution so text stays crisp: words in the World's own pixel
//      type (render/world-type.js), one type px to one art px of the base grid, never under the 12 px floor.
// A FRAME IS PAINTED ONLY WHEN ITS DRAW LIST CHANGED (frame-sig.js, PB-IDLE). THE GROUND IS KEPT WHILE THE CAMERA STANDS (groundLayer).
// Colours: --world-* tokens via `css`. Tile, chunk, zoom: the map's grid (zs = z x T / 32).
// ════════════════════════════════════════════════════════════════════════
import { motionReduced } from '../../render/motion.js';
import { bytesOf, readsTrue } from '../../render/true-pixels.js';
import { zoomFor, isUltrawide, phoneZoom, frameView, viewAt, INSET_PARTS, cleanInset, sameInset, fightLook, autoHuntZoom, followCam } from '../core/camera.js';
import { GRIDS } from '../../data/world/art-budget.js';
import { MOBILE_QUERY } from '../../render/mobile-query.js';
import { phoneLook } from '../../render/phone-look.js';
import { sizeNow } from '../../render/device-px.js';
import { composeFrame, hitsUnder } from '../core/compose.js';
import { layPlates, stackFloats, budgetFloats, placeFloats, staysLit } from '../core/plates.js';
import { castBox } from '../core/shadows.js';
import { drawSpeech } from './speech.js';
import { extras } from '../extras-door.js';
import { ellipseRows, ellipseRing } from '../core/pixel-ellipse.js';
import { lightOf, rimSpans, veilDensity } from '../core/hunt-light.js';
import { EDGE_VEIL, HOME_VEIL, ROCK_VEIL, CORNERS } from '../../data/world/hunt-light.js';
import { createGroundChunks } from './ground-chunks.js';
import { createFrameSig } from './frame-sig.js';
import { paintStub } from '../stub-atlas.js';
import { HEAD_SIGNS, HIT_WEIGHT } from '../../data/hunt-vfx.js';
import { createWorldType } from '../../render/world-type.js';
import { say } from '../../data/lang.js';
import { createDropPaint } from './drop-paint.js';
import { createLightPaint } from './light-paint.js';
import { BOSS_FALL, BOSS_VEIL, RAGE_BLADE, RAGE_LOOK } from '../../data/boss-look.js';
import { bossLook } from '../boss-look-door.js';

const FLOATS_DIM = 0.75;
const BEHIND = 0.45;   // how much of a hero's edge shows through the monster in front of it (hero-rim.js behindFoes)
const CHUNK_KEEP = 24;   // baked ground chunks kept (LRU): a 192 x 116 town is 96 of ~1 MB each
const EDGE_BAND = 3, HOME_BAND = 2;   // the map's outer tiles the edge fill mirrors past a hunt, and past a home (its roof stands three rows in, home-stretch.js)
const EDGE_DARK = 60;  // edgeIn: r + g + b at or under this is the art's black margin
const EDGE_LIT = 0.35;  // edgeIn: an outer row of tiles with no more than this share lit is a room's black rock (the Cellar, the Sewer, the Warrens: 0 to 0.29; every open ground: 0.42 and up)
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const WARM_MS = 8;
const DARK_MS = 24;   // ...and with no frame drawn yet nothing on screen can stutter: the town opens sooner, each slice and the rest of its frame under a long task's 50
const ZOOM_HOLD_MS = 1500;   // the auto zoom takes a new step only once it has been wanted this long (autoZoom)
/* ...and the CLOSE-UP only after this long (Tyler 2026-12-23, "the camera jerking around"): on a 1920x1080 page a party whose shooters kite fitted the close-up between two pulls and not in them, and the World cut between x2 and x3 every 11 seconds in Bellstone Cut. */
const ZOOM_IN_HOLD_MS = 20000;
const ZOOM_FADE_MS = 140;    // the World fades out this long, takes the step, and fades back (world.css .is-zoom-cut)       // a new map's first view: ground baked per frame while the last frame stays
const AHEAD_MS = 6;      // the chunks just off screen: baked per idle slice, so walking onto one bakes nothing
const OPAQUE = Object.freeze({ alpha: false });   // a layer every frame covers whole: the browser copies it, never blends it
/* A held picture is painted again this often, whatever the list says: a canvas a browser blanked unannounced (no contextrestored) heals. */
const HEAL_MS = 5000;
/* A map's edge (edgeIn) and veil tiles (veilTile) follow from its art alone, so they outlive the pane a hero switch remounts (perf run 48700821277: a 110 ms switch frame) */
const VEIL_MAPS = 2;
const PAGE = new WeakMap();   // document -> { edges: Map(map key -> edges), veils: Map(map key -> Map(tile -> canvas)), least recent first }
function pageArt(doc) {
  let p = PAGE.get(doc);
  if (!p) PAGE.set(doc, (p = { edges: new Map(), veils: new Map() }));
  return p;
}
/** The veil tiles of map `key`, made the most recent; past VEIL_MAPS the least recent map's tiles give their pixels back. */
function veilsOf(page, key) {
  const tiles = page.veils.get(key) || new Map();
  page.veils.delete(key);
  page.veils.set(key, tiles);
  for (const [k, old] of page.veils) {
    if (page.veils.size <= VEIL_MAPS) break;
    for (const c of old.values()) { c.width = 0; c.height = 0; }
    page.veils.delete(k);
  }
  return tiles;
}

/**
 * @param {{win: Window, doc: Document, book: object, images: object, tables: object,
 *          css: (token: string) => string, arrived?: (set: string) => boolean, dyes?: object, pours?: object, glow?: object}} o   css('--world-void') → the token's value; arrived: this sheet has landed (or failed), when sheets may come behind the view (missing); dyes: heroes' colors (hero-dye.js createHeroDye); pours: sprites in a pour (monster-pour.js createMonsterPour: the Burning Tower's fire, the Great Hearth's smoke)
 */
export function createCanvasBackend(o) {
  const { win, doc, css, dyes, pours, glow } = o;
  let { book, images, tables } = o;
  const tone = (name) => css('--world-' + name);
  let edge = null;
  const heroRim = () => edge || (extras() ? edge = extras().createHeroRim({ doc, tone }) : null);
  let dark = null;   // the fallen, darker (corpse-shade.js)
  const corpseShade = () => dark || (extras() ? dark = extras().createCorpseShade({ doc, tone }) : null);
  let hands = null;   // heroes at a job with their weapons put away (bare-hands.js)
  const bareHands = () => hands || (extras() ? hands = extras().createBareHands({ doc }) : null);
  let looks = null;
  const boss = () => looks || (bossLook() ? looks = bossLook().createBossLook({ doc, tone, rows: { BOSS_FALL, RAGE_BLADE, RAGE_LOOK } }) : null);   // enraged, and Captain Hask's end (boss-look.js), fetched as the first boss is drawn
  const layer = (opts) => { const c = doc.createElement('canvas'); return { c, g: c.getContext('2d', opts) }; };
  const comp = layer(OPAQUE), floor = layer(OPAQUE), shade = layer(), casts = layer(), rim = layer();
  const paint = createLightPaint({ doc, tone, art: () => ({ images, tables }), restored: () => { litSig = null; repaint(); } });   // the ground's light and its pools
  /* THE MASKS ARE KEPT (tests/perf-budget.mjs): full-size raster passes most frames would repeat. */
  let castAt = null;   // where the kept shadows' layer lies: { x, y, w, h } on the map
  let shadeSig = null, castSig = null, litSig = null, rimSig = null;
  const masks = { shadow: 0, light: 0, vignette: 0, kept: 0 };
  /* THE FRAME AND THE GROUND ARE KEPT (frame-sig.js): what is on the canvas, and what the ground layer holds. */
  const frameSig = createFrameSig(), floorSig = createFrameSig();
  let floorGood = false, floorTurn = 0, paintedAt = -Infinity;
  const kept = { painted: 0, read: 0, held: 0, floorMade: 0, floorKept: 0 };
  const repaint = () => { frameSig.forget(); };
  /* THE GRAPHICS CARD STARTED AGAIN (a driver's crash or update, a computer waking; reports #81 and #82, "Black screened again while fishing"):
     every picture kept on a canvas is blank, and only one a frame draws on is told so. Each kept picture is made again, or the ground stays black until the hero walks off it. */
  function lost() {
    invalidate();
    ground.again(); hold = true; paintedAt = -Infinity;
    page.veils.clear(); variants.clear(); stubs.clear(); dithers.clear();
    drawDrops = dropPaint();
    if (edge) edge.forget();
    if (hands) hands.forget();
    if (dark) dark.forget();
    if (looks) looks.forget();
    if (glow) glow.forget();
  }
  function invalidate() { repaint(); floorGood = false; shadeSig = castSig = litSig = rimSig = null; paint.forget(); }
  for (const l of [comp, floor, shade, casts, rim]) l.c.addEventListener('contextrestored', lost);
  const stubs = new Map();
  let host = null, canvas = null, ctx = null, ro = null, onResize = null;
  let map = null, mapKey = '', veils = null;
  const page = pageArt(doc);
  const ground = createGroundChunks({ doc, tone, now: () => win.performance.now() });
  let lent = false, hold = true, ring = [], aheadId = 0;   // hold: a new view's ground is not baked yet (ready())
  let z = 2, dpr = 1, size = 1, W = 1, H = 1, dirty = true, inset = cleanInset(null);
  /* the viewer's zoom (camera.js zoomFor pick; null: the screen class's) */
  let zoomPick = null;
  /* the hunt's auto zoom (autoZoom): the step taken, the step wanted and since when, a fade under way; the eased follow's last frame */
  let autoPick = null, zoomWant = null, zoomWantAt = 0, zoomCut = false, followAt = 0, zoomSettled = true;
  const phoneList = win.matchMedia ? win.matchMedia(MOBILE_QUERY) : null, phoneMq = () => !!(phoneList && phoneList.matches);   // one list, asked every frame
  let zoomOwn = false, rise = 0;   // the viewer picked a step itself (setZoom `own`); the medallion's rise over the World's foot in a hunt, kept while a window hides it (setInset)
  const classStep = () => zoomFor(win.innerWidth * size, 1, GRIDS.base, null, win.innerHeight * size);   // the screen class's CSS px per art px
  const wideStep = () => (autoPick !== null && autoPick < classStep() ? autoPick : null);
  let T = 32, CHUNK = 16 * T, zs = z;
  let lastCam = null, camFrom = null, camSide = 0, camLead = null, leadOf = null, insetSince = -Infinity;
  /* THE CAMERA'S INSET, eased to (camera.js easedCam), the FIRST never (`fresh`: a hero switch). THE TOWN STANDS STILL (Tyler 2026-12-25: no window opened or closed in town moves the camera): `framed` is the inset the camera frames by. A hunt takes each new one at once; a walked
     map as the hero takes a step (three times slower, lost in the walk), or its view starts afresh (a map, a zoom, a window size). `stood`: the hero's place and the view's size last frame. */
  let framed = inset, stood = '';
  function frameBy(hunt, hero) {
    const was = stood, fresh = !lastCam || insetSince < 0;
    stood = [hero && hero.x, hero && hero.y, W, H, z].join();
    if (framed === inset || !(hunt || fresh || was !== stood)) return;
    camFrom = fresh || reduceMotion() ? null : lastCam;
    insetSince = win.performance.now();
    framed = inset;
  }
  const reduceMotion = () => motionReduced(win);
  let frames = 0, msAvg = 0, msLast = 0, last = null, lastView = null;
  /* The names drawn last frame that belong to someone, in canvas px: a press on a name picks its owner. */
  let plateHits = [], markHits = [];   // the names and the Bleed marks of the last frame, in canvas px

  const sizeTo = (c, w, h) => { if (c.width !== w) c.width = w; if (c.height !== h) c.height = h; };

  function measure() {
    dpr = win.devicePixelRatio || 1; size = sizeNow(win);
    z = zoomFor(win.innerWidth * size, dpr / size, map && map.grid, (map && map.kind === 'hunt' && autoPick) || zoomPick || (phoneLook(doc) ? phoneZoom(dpr / size) : null), win.innerHeight * size);
    zs = (z * T) / 32;
    /* THE BITMAP IS THE BOX IT IS SHOWN IN, device px for device px, so no browser resample ever touches the art: the canvas's
       own box (the stage's border is outside it: a bitmap 2 px over is squeezed back, dropping whole columns and rows), from its
       edges as the browser snaps them. Its size never moves the stage. MEASURED here, GIVEN to the bitmap only by a frame that
       paints (draw): a canvas given a new size is cleared, and this one is opaque, so a resize under a held frame shows BLACK. */
    const r = canvas.getBoundingClientRect();
    W = Math.max(1, Math.round((r.left + r.width) * dpr) - Math.round(r.left * dpr));
    H = Math.max(1, Math.round((r.top + r.height) * dpr) - Math.round(r.top * dpr));
    dirty = false;
  }

  /** The source to blit a draw-list entry from: its atlas image, or a stub box. */
  function source(d) {
    if (d.bare && images[d.set] && bareHands()) return bareHands().of(drawnFrom(d), d.w, d.h, d.bare, book.sprite(d.id).anchor);
    return drawnFrom(d);
  }
  function drawnFrom(d) {
    if (d.dye && dyes) { const dyed = dyes.source(d.id, d.dye, d.sx, d.sy); if (dyed) return dyed; }
    if (d.set && images[d.set]) return { img: images[d.set], sx: d.sx, sy: d.sy };
    let s = stubs.get(d.w + 'x' + d.h);
    if (!s) {
      s = doc.createElement('canvas');
      s.width = d.w; s.height = d.h;
      paintStub(s.getContext('2d'), d.w, d.h, tone);
      stubs.set(d.w + 'x' + d.h, s);
    }
    return { img: s, sx: 0, sy: 0 };
  }

  /* One frame of `img` at the entry's place. A seated rider's leaves out `cut` [row, rows]: what is under them moves up (core/riding.js RIDER_CUT). */
  function drawCut(g, img, sx, sy, d, view) {
    const x = d.x - view.ox, y = d.y - view.oy, k = d.k || 1;   // (k: two for one, compose.js `big`)
    if (!d.cut) { g.drawImage(img, sx, sy, d.w, d.h, x, y, d.w * k, d.h * k); return; }
    const [row, rows] = d.cut, rest = d.h - row - rows;
    g.drawImage(img, sx, sy, d.w, row, x, y, d.w, row);
    g.drawImage(img, sx, sy + row + rows, d.w, rest, x, y + row, d.w, rest);
  }

  /* The edge a hero stands out by (hero-rim.js), round the frame it is drawn from. */
  function drawEdge(g, d, view, s = source(d)) {
    if (!s || !d.rim || d.cut || !heroRim()) return;
    const r = heroRim().of(s.img, s.sx, s.sy, d.w, d.h, d.rim), k = d.k || 1;
    if (k === 1) g.drawImage(r, d.x - view.ox - 1, d.y - view.oy - 1); else g.drawImage(r, 0, 0, d.w + 2, d.h + 2, d.x - view.ox - k, d.y - view.oy - k, (d.w + 2) * k, (d.h + 2) * k);
  }

  function blit(g, d, view) {
    if (d.kind === 'void') { g.fillStyle = tone('void'); g.fillRect(d.x - view.ox, d.y - view.oy, d.w, d.h); return; }
    /* A UNIT IN A POUR (monster-pour.js) draws from its baked sheet, and not at all until it is baked: never its own colours for a flicker */
    const s = d.pour && pours ? pours.source(d.id, d.pour, d.sx, d.sy) : source(d);
    if (!s) return;
    const own = d.cls === 'boss' || d.rage || d.ash ? boss() : null;
    drawEdge(g, d, view, s);
    if (own && d.rage) own.under(g, d, s, view);
    if (own && d.ash) own.ash(g, d, s, view, 'body'); else drawCut(g, s.img, s.sx, s.sy, d, view);
    if (own && d.rage) own.over(g, d, s, view);
    if (d.glow && glow && !d.bare) { const r = glow.ring(d.id, book.sprite(d.id), images[d.set], d.sx, d.sy, d.w, d.h, d.glow); if (r) drawCut(g, r, 0, 0, d, view); } // A WEAPON GLOW (weapon-glow-door.js, GL-3): its rings over the frame, around the weapon its key sheet paints
  }

  /* THE CORPSE VARIANT of an atlas, built once per set on first use: each pixel's lightness laid onto the --world-corpse-0..4
     ramp (VW-05), colours from tokens, so the art never leaves the palette; never smoothed. */
  const variants = new Map();
  function corpseOf(set) {
    if (variants.has(set)) return variants.get(set);
    const img = images[set];
    let c = null;
    if (img && readsTrue(doc)) {   // else the fallen keep their colors
      c = doc.createElement('canvas');
      c.width = img.naturalWidth || img.width; c.height = img.naturalHeight || img.height;
      const v = c.getContext('2d');
      v.imageSmoothingEnabled = false;
      v.drawImage(img, 0, 0);
      const ramp = [0, 1, 2, 3, 4].map((i) => bytesOf(tone('corpse-' + i)));
      const px = v.getImageData(0, 0, c.width, c.height);
      const a = px.data;
      for (let i = 0; i < a.length; i += 4) {
        if (!a[i + 3]) continue;
        const L = (a[i] * 299 + a[i + 1] * 587 + a[i + 2] * 114) / 255000;
        const r = ramp[Math.min(ramp.length - 1, Math.floor(L * ramp.length))];
        a[i] = r[0]; a[i + 1] = r[1]; a[i + 2] = r[2];
      }
      v.putImageData(px, 0, 0);
    }
    variants.set(set, c);
    return c;
  }
  /* A unit: its colour frame, crossfaded to its corpse tone by `grey`. */
  function blitUnit(g, d, view) {
    const base = d.alpha == null ? 1 : d.alpha;
    const alt = d.set ? corpseOf(d.set) : null;
    if (!alt) { g.globalAlpha = base; blit(g, d, view); return; }
    if (d.grey < 1) { g.globalAlpha = base * (1 - d.grey); blit(g, d, view); }
    g.globalAlpha = base * d.grey;
    g.drawImage(alt, d.sx, d.sy, d.w, d.h, d.x - view.ox, d.y - view.oy, d.w, d.h);
  }

  /* A body on the ground: its own shape, dark, over it by `shade` */
  function shadeOver(g, d, view) {
    const s = corpseShade() && source(d);
    if (!s) return;
    g.globalAlpha = (d.alpha == null ? 1 : d.alpha) * d.shade;
    drawCut(g, corpseShade().of(s.img, s.sx, s.sy, d.w, d.h), 0, 0, d, view);
  }

  /* EFFECTS, after the light (a spell is its own light): at the anchor, rotated for a projectile, additively when the manifest says so. Art resolution, no smoothing. */
  function effects(g, list, view) {
    for (const e of list.fx || []) {
      if (!e.set || !images[e.set]) continue;
      if (e.shade) {
        /* a placed object standing on art (compose.js ambient `shade`): its ellipse at the floor mask's tone and alpha, just under it */
        g.globalCompositeOperation = 'source-over';
        g.globalAlpha = parseFloat(tone('shadow-alpha')) || 0;
        g.fillStyle = tone('shadow');
        for (const [x, y, w] of ellipseRows(e.shade.cx - view.ox, e.shade.cy - view.oy, e.shade.w / 2, e.shade.h / 2)) g.fillRect(x, y, w, 1);
      }
      g.globalCompositeOperation = e.blend === 'add' ? 'lighter' : 'source-over';
      g.globalAlpha = e.alpha == null ? 1 : e.alpha;   // its owner's Effects slider (src/hunt-view/fx-prefs.js)
      if (e.angle) {
        g.save();
        g.translate(e.cx - view.ox, e.cy - view.oy);
        g.rotate(e.angle);
        g.drawImage(images[e.set], e.sx, e.sy, e.w, e.h, -e.ax, -e.ay, e.w, e.h);
        g.restore();
      } else {
        g.drawImage(images[e.set], e.sx, e.sy, e.w, e.h, e.x - view.ox, e.y - view.oy, e.w, e.h);
      }
    }
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
  }

  /* DITHER (core/mark-shapes.js, core/hunt-atmos.js): a palette tone at n of 16 pixels in the 4 x 4 Bayer order, one 4 px pattern a
     tone and density, anchored to the world so it never swims as the camera walks. Whole pixels: translucent-looking with no alpha. */
  const dithers = new Map();
  function ditherOf(g, col, n, view) {
    const key = col + '|' + n;
    let p = dithers.get(key);
    if (p === undefined) {
      const c = doc.createElement('canvas');
      c.width = c.height = 4;
      const h = c.getContext('2d');
      h.fillStyle = col;
      for (let i = 0; i < 16; i++) if (BAYER4[i] < n) h.fillRect(i & 3, i >> 2, 1, 1);
      p = g.createPattern(c, 'repeat');
      dithers.set(key, p);
    }
    if (p && typeof p.setTransform === 'function' && typeof DOMMatrix === 'function') p.setTransform(new DOMMatrix([1, 0, 0, 1, -view.ox, -view.oy]));
    return p;
  }
  /* `soft` (the glow layer, Tyler 2026-12-18: a 2-of-16 dither halo read as dots): a thinner tone is the solid tone at n/16 opacity. */
  function pixels(g, rects, view, soft) {   // rects [{ x, y, w, h, tone, n }] in art px: a solid tone is a plain fill, a thinner one its dither
    for (const r of rects || []) {
      if (r.take) {   // the painted ground itself, from `take` px to the left (core/stir.js)
        const sx = r.x - r.take, cx = Math.floor(sx / CHUNK), cy = Math.floor(r.y / CHUNK);
        g.drawImage(ground.get(cx, cy), sx - cx * CHUNK, r.y - cy * CHUNK, r.w, r.h, r.x - view.ox, r.y - view.oy, r.w, r.h);
        continue;
      }
      const col = tone(r.tone);
      if ((soft || r.soft) && r.n < 16) {
        const was = g.globalAlpha;
        g.globalAlpha = was * (r.n / 16);
        g.fillStyle = col;
        g.fillRect(r.x - view.ox, r.y - view.oy, r.w, r.h);
        g.globalAlpha = was;
        continue;
      }
      g.fillStyle = r.n >= 16 ? col : ditherOf(g, col, r.n, view) || col;
      g.fillRect(r.x - view.ox, r.y - view.oy, r.w, r.h);
    }
  }

  /* LIGHTS THAT STAND AMONG THE BODIES (compose.js `stands`): each over the frame's dark, less what a body in front of it covers. */
  const behind = { c: /** @type {any} */ (null), g: /** @type {any} */ (null) }, HALF = 64;
  function standing(g, list, view) {
    for (const s of /** @type {any[]} */ (list.stands || [])) {
      const rects = s.pixels.map((c) => ({ x: c.x, y: c.y, w: 1, h: 1, tone: 'chip-' + c.tone, n: c.n })), x0 = s.x - HALF, y0 = s.y - HALF;
      const hid = list.sprites.filter((d) => d.row > s.row && d.set && !d.grey && d.x < x0 + 2 * HALF && d.x + d.w > x0 && d.y < y0 + 2 * HALF && d.y + d.h > y0);
      if (!hid.length) { pixels(g, rects, view); continue; }
      if (!behind.c) { behind.c = doc.createElement('canvas'); behind.c.width = behind.c.height = 2 * HALF; behind.g = behind.c.getContext('2d'); behind.g.imageSmoothingEnabled = false; }
      const own = { ox: x0, oy: y0, w: 2 * HALF, h: 2 * HALF }, b = behind.g;
      b.globalCompositeOperation = 'source-over'; b.clearRect(0, 0, 2 * HALF, 2 * HALF);
      pixels(b, rects, own);
      b.globalCompositeOperation = 'destination-out';
      for (const d of hid) { const q = d.pour && pours ? pours.source(d.id, d.pour, d.sx, d.sy) : source(d); if (q) drawCut(b, q.img, q.sx, q.sy, d, own); }
      g.drawImage(behind.c, x0 - view.ox, y0 - view.oy);
    }
  }

  /* DANGER MARKS (core/mark-shapes.js), on the ground under every actor: the shape's dither (its density the windup's), then its solid line. */
  function dangerMarks(g, list, view) {
    const fill = tone('mark-fill'), line = tone('mark-line');
    for (const m of list.marks || []) {
      for (const r of m.fill) { g.fillStyle = ditherOf(g, fill, r[4], view) || fill; g.fillRect(r[0] - view.ox, r[1] - view.oy, r[2], r[3]); }
      g.fillStyle = line;
      for (const r of m.line) g.fillRect(r[0] - view.ox, r[1] - view.oy, r[2], r[3]);
    }
  }

  /* an effect drawn pixel by pixel (reap-marks.js, big-move-marks.js): over the units (`chips`), or on the ground under them (`low`) */
  const chipsOf = (g, chips, view) => pixels(g, (/** @type {any[]} */ (chips || [])).map((c) => ({ x: c.x, y: c.y, w: 1, h: 1, tone: 'chip-' + c.tone, n: c.n || 16 })), view);

  function targetRing(g, list, view) {   // THE TARGET RING (ART_DIRECTION §11): 1 art px under the foe's feet, drawn beneath the sprite
    const t = list.target;
    if (!t) return;
    g.fillStyle = tone('target');
    for (let dy = -t.ry; dy <= t.ry; dy++) {
      const wo = Math.floor(t.rx * Math.sqrt(1 - (dy * dy) / (t.ry * t.ry))), wi = Math.abs(dy) < t.ry ? Math.floor((t.rx - 1) * Math.sqrt(Math.max(0, 1 - (dy * dy) / ((t.ry - 1) * (t.ry - 1))))) : -1;
      if (wi < 0 || Math.abs(dy) >= t.ry - 0) { g.fillRect(t.cx - wo - view.ox, t.cy + dy - view.oy, 2 * wo + 1, 1); continue; }
      g.fillRect(t.cx - wo - view.ox, t.cy + dy - view.oy, wo - wi, 1);
      g.fillRect(t.cx + wi + 1 - view.ox, t.cy + dy - view.oy, wo - wi, 1);
    }
  }

  const WALK_RING = ellipseRing(9, 4);   // the tap-to-walk mark's outline, in art px round its centre

  /* A MONSTER'S AIM: a 5 x 3 pixel pointer in its target's colour (yours or another hero's) with a dark rim, at screen resolution over
     its name when it shows one (so a name never hides it), leaning a pixel toward the hero it attacks */
  const lowered = new WeakMap();   // a float -> it began under the shell's top edge, and is drawn on its body instead
  /* WHAT A NUMBER WOULD RISE BEHIND: the hunt's own plate at the top (inset.top). A boss as tall as his room stood right under it, so not one of his numbers was ever
     seen (2026-12-31). Asked once a float, so none jumps as the camera moves. */
  const underHud = (f, y, tall) => { const key = f.id; if (key === null || typeof key !== 'object') return y - f.rest * z - tall < inset.top * dpr; if (!lowered.has(key)) lowered.set(key, y - f.rest * z - tall < inset.top * dpr); return lowered.get(key); };
  const ON_BODY = 40;      // art px: how much lower it starts there
  const UNDER_SIGN = 25;   // art px: a number's rise and its height, less the air under a sign
  const AIM_PX = [[-2, -1], [-1, -1], [0, -1], [1, -1], [2, -1], [-1, 0], [0, 0], [1, 0], [0, 1]];
  function aims(list, at, nameTop) {
    const p = Math.max(2, Math.round(z)), out = [];
    for (const a of list.aims || []) {
      let [x, y] = at(a.x + a.dx, a.y);
      const top = a.unit != null ? nameTop.get(a.unit) : undefined;
      if (top !== undefined) y = Math.min(y, top - 3 * p);
      ctx.fillStyle = tone('plate-line');
      for (const [i, j] of AIM_PX) ctx.fillRect(x + (i - 1) * p, y + (j - 1) * p, 3 * p, 3 * p);
      ctx.fillStyle = tone(a.self ? 'plate-self' : 'plate-peer');
      for (const [i, j] of AIM_PX) ctx.fillRect(x + i * p, y + j * p, p, p);
      out.push({ l: x - 3 * p, r: x + 4 * p, t: y - 2 * p, b: y + 3 * p });
    }
    return out;
  }

  /* A mask's signature: the view, its colour, and every shape (a cast by its frame and its sheet being in) or lamp (the hero's moves). */
  const maskOf = (view) => view.ox + ',' + view.oy + ',' + view.w + ',' + view.h + '|' + tone('shadow');
  function castSigOf(list, view) {
    let k = '';
    for (const sh of list.shadows) if (sh.type === 'cast') { const d = sh.sprite; k += '|c' + d.set + ',' + !!images[d.set] + ',' + d.sx + ',' + d.sy + ',' + d.w + ',' + d.h + ',' + d.x + ',' + d.y + ',' + sh.m.join(','); }
    return k && tone('shadow') + k;
  }
  function shadeSigOf(list, view, cast) {
    let k = maskOf(view) + cast;
    for (const sh of list.shadows) {
      if (sh.type === 'ellipse') k += '|e' + sh.cx + ',' + sh.cy + ',' + sh.w + ',' + sh.h;
      else if (sh.type !== 'cast') k += '|p' + sh.pts.join(';');
    }
    return k;
  }

  function shadows(g, list, view) {
    const cast = castSigOf(list, view), sig = shadeSigOf(list, view, cast);
    if (cast && (cast !== castSig || !castHolds(view))) drawCasts(list, view);
    castSig = cast;
    if (sig !== shadeSig) { shadeSig = sig; masks.shadow++; drawShadowMask(list, view, !!cast); } else masks.kept++;
    const lr = lightOf(map);   // a ground's own shadow strength (data/world/hunt-light.js), else the token's
    g.globalAlpha = lr && lr.shadow != null ? lr.shadow : parseFloat(tone('shadow-alpha')) || 0;
    g.drawImage(shade.c, 0, 0);
    g.globalAlpha = 1;
  }

  /* THE SHADOWS OF WHAT STANDS STILL (trees, walls), kept in a layer of their own: a fight under trees drew every trunk and crown again for each
     step a monster took and each px the camera moved (2026-12-26, Meadowbrook Thicket at 4x CPU: 26 frames a second for the last map's 40). The layer
     is CAST_PAD wider than the view on every side: a walking camera reads it from another corner, and a shadow that comes into the list draws it again. */
  const CAST_PAD = 64;
  const OFF_TIE = 1 / 256;   // a sheared px on the line between two of the art's went to either by the layer's own corner: nudged off it, the same one from every corner
  const castHolds = ({ ox, oy, w, h }) => !!castAt && ox >= castAt.x && oy >= castAt.y && ox + w <= castAt.x + castAt.w && oy + h <= castAt.y + castAt.h && Number.isInteger(ox - castAt.x) && Number.isInteger(oy - castAt.y);
  function drawCasts(list, view) {
    castAt = { x: view.ox - CAST_PAD, y: view.oy - CAST_PAD, w: view.w + 2 * CAST_PAD, h: view.h + 2 * CAST_PAD };
    sizeTo(casts.c, castAt.w, castAt.h);
    const s = casts.g;
    s.setTransform(1, 0, 0, 1, 0, 0);
    s.globalCompositeOperation = 'source-over';
    s.clearRect(0, 0, castAt.w, castAt.h);
    for (const sh of list.shadows) {
      if (sh.type !== 'cast') continue;
      const [a, b, c, d, e, f] = sh.m, src = source(sh.sprite);
      s.setTransform(a, b, c, d, e - castAt.x + OFF_TIE, f - castAt.y + OFF_TIE);
      s.drawImage(src.img, src.sx, src.sy, sh.sprite.w, sh.sprite.h, sh.sprite.x, sh.sprite.y, sh.sprite.w, sh.sprite.h);
    }
    s.setTransform(1, 0, 0, 1, 0, 0);
    /* Silhouettes arrive in their own colours: flatten them to one tone. */
    s.globalCompositeOperation = 'source-in';
    s.fillStyle = tone('shadow');
    s.fillRect(0, 0, castAt.w, castAt.h);
  }

  function drawShadowMask(list, view, cast) {
    sizeTo(shade.c, view.w, view.h);
    const s = shade.g;
    if (cast) {   // laid over whatever was there: a clear first was a second pass over the whole view (1.2 ms a frame at 4x CPU)
      s.globalCompositeOperation = 'copy';
      s.drawImage(casts.c, castAt.x - view.ox, castAt.y - view.oy);
      s.globalCompositeOperation = 'source-over';
    } else s.clearRect(0, 0, view.w, view.h);
    s.fillStyle = tone('shadow');
    for (const sh of list.shadows) {
      if (sh.type === 'cast') continue;
      if (sh.type === 'ellipse') {   // whole pixels (core/pixel-ellipse.js): an anti-aliased edge read as a soft blur under pixel feet
        for (const [x, y, w] of ellipseRows(sh.cx - view.ox, sh.cy - view.oy, sh.w / 2, sh.h / 2)) s.fillRect(x, y, w, 1);
        continue;
      }
      s.beginPath();
      sh.pts.forEach(([x, y], i) => (i ? s.lineTo(x - view.ox, y - view.oy) : s.moveTo(x - view.ox, y - view.oy)));
      s.fill();
    }
  }

  function light(g, list, view, fv) {
    const lr = lightOf(map), L = list.light;
    let sig = map.id + '|' + view.ox + ',' + view.oy + ',' + view.w + ',' + view.h;
    for (const p of L.pools) sig += '|' + p.x + ',' + p.y + ',' + p.r + ',' + p.tint + ',' + p.k;
    if (sig !== litSig) { litSig = sig; masks.light++; paint.mask(L, view, map, T); } else masks.kept++;
    paint.light(g, L, view);
    /* Stronger Hero Outlines, in the town's night: your own hero's edge is laid again over the dark, and over whoever stands in front */
    { const you = heroRim() && heroRim().overDark(list.sprites, L.dusk); if (you) { g.globalAlpha = L.dusk; drawEdge(g, you, view); g.globalAlpha = 1; } }
    if (map.kind !== 'hunt') return;
    /* the edge shade rings the uncovered World on the SCREEN: held on a whole art px, so its mask outlives the camera's walk */
    const vw = fv.open.w, vh = fv.open.h, own = lr && lr.rim;
    const cx = Math.round(fv.open.x - fv.cam.x + T + vw / 2), cy = Math.round(fv.open.y - fv.cam.y + T + vh / 2);
    const edgeSig = view.w + ',' + view.h + '|' + vw + ',' + vh + '|' + cx + ',' + cy + '|' + (own ? map.id : 'corners');
    if (edgeSig !== rimSig) { rimSig = edgeSig; masks.vignette++; drawRim(view, vw, vh, cx, cy, own || CORNERS, own ? 'void' : 'vignette'); } else masks.kept++;
    g.drawImage(rim.c, 0, 0);
  }

  /* A GROUND'S RIM (core/hunt-light.js rimSpans): nested flat bands of --world-void, stepped on whole art px, no gradient or blur */
  function drawRim(view, vw, vh, cx, cy, rimRow, toneName) {
    sizeTo(rim.c, view.w, view.h);
    const r = rim.g;
    r.setTransform(1, 0, 0, 1, 0, 0);
    r.clearRect(0, 0, view.w, view.h);
    r.fillStyle = tone(toneName);
    for (const [x, y, w, n] of rimSpans(view.w, view.h, cx, cy, vw / 2, vh / 2, rimRow)) {
      r.globalAlpha = n / 16;
      r.fillRect(x, y, w, 1);
    }
    r.globalAlpha = 1;
  }

  /* the order plates are laid in: yours, then every other hero's name, then the townsfolk's, then the monsters' names that give way in a crowd (core/plates.js) */
  const plateRank = (p) => (p.kind === 'self' ? 0 : p.yields ? 3 : p.kind === 'folk' ? 2 : 1);
  const floatSpots = new Map();    // the place each live float took (core/plates.js placeFloats)
  const plateWidths = new Map();   // font|text -> px wide (overlay's measure of a plate the type does not cover), cleared past 512
  const wt = createWorldType({ doc, dpr: () => dpr });   // the World's words, kept as painted lines (render/world-type.js)
  const dropPaint = () => createDropPaint({ doc, tone, dpr: () => dpr, landed: () => repaint() });   // items falling from a body (drop-paint.js)
  let drawDrops = dropPaint();
  const platesOf = (list) => list.plates.slice().sort((a, b) => plateRank(a) - plateRank(b));

  /* THE BLEED MARK (VW-08; owner 2026-12-23: "whatever this is x2? is hard to see. also idk what it means"): a drop of blood and the count of its stacks on one
     dark plate, after its owner's name on the name's own line (core/plates.js `tail`), or right of the bar of a creature with no name drawn; laid clear
     of every name and painted after them. The type's own px a dot, so the drop is never blurred. */
  const BLOOD = Object.freeze(['..#..', '..#..', '.###.', '.o##.', '#o###', '#####', '.###.']);
  /* ...and what a deep ground's monsters do (src/hunt-view/ground-marks.js), a sign alone: the arrow on the hero the archers picked, the shield of the monster that protects its pack */
  const SIGNS = Object.freeze({ picked: { ink: 'target', rows: ['#..#..#', '.#.#.#.', '..###..', '...#...', '.#.#.#.', '..###..', '...#...'] }, guard: { ink: 'float-supply', rows: ['#######', '#o###o#', '#######', '#######', '.#####.', '..###..', '...#...'] } });
  const signOf = (k) => { const dot = wt.scale('bold', zs), rows = SIGNS[k.kind].rows; return { k, dot, sign: SIGNS[k.kind], w: (rows[0].length + 4) * dot, h: (rows.length + 2) * dot }; };
  const paintDots = (rows, l, t, dot, of) => rows.forEach((row, j) => [...row].forEach((c, i) => { if (c !== '.') { ctx.fillStyle = tone(of(c)); ctx.fillRect(l + i * dot, t + j * dot, dot, dot); } }));
  const markOf = (k) => {
    if (k.kind) return signOf(k);
    const px = Math.max(Math.round(4.5 * zs), Math.round(12 * dpr)), text = String(k.n), typed = wt.covers(text, 'bold'), dot = wt.scale('bold', zs);
    if (!typed) ctx.font = '800 ' + px + 'px ' + (css('--f-ui') || 'sans-serif');
    const wide = typed ? wt.width(text, 'bold') * dot : Math.ceil(ctx.measureText(text).width), tall = Math.max(typed ? wt.height('bold') * dot : px, BLOOD.length * dot);
    return { k, text, typed, px, dot, wide, w: wide + (BLOOD[0].length + 5) * dot, h: tall + 2 * dot };
  };
  function drawMark({ text, typed, px, dot, wide, w, h, sign }, l, t) {
    ctx.fillStyle = tone(sign ? sign.ink : 'bleed-ink');
    ctx.fillRect(l - 1, t - 1, w + 2, h + 2);
    ctx.fillStyle = tone('bar-back');
    ctx.fillRect(l, t, w, h);
    if (sign) { paintDots(sign.rows, l + 2 * dot, t + dot, dot, (c) => (c === 'o' ? 'bar-back' : sign.ink)); return; }
    const y0 = t + Math.round((h - BLOOD.length * dot) / 2);
    paintDots(BLOOD, l + 2 * dot, y0, dot, (c) => (c === 'o' ? 'float-hurt' : 'bleed'));
    const x = l + w - dot - wide / 2, y = t + h / 2;
    if (typed) { wt.draw(ctx, text, x, y, { face: 'bold', fill: tone('bleed-ink'), z: zs, base: 'middle' }); return; }
    ctx.fillStyle = tone('bleed-ink');
    ctx.font = '800 ' + px + 'px ' + (css('--f-ui') || 'sans-serif');
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
    ctx.textBaseline = 'bottom';
  }

  /* Screen-resolution marks: the target square, HP bars, damage floats, then nameplates on top. Sizes scale with the zoom so they track the art. */
  function overlay(list, view, plan) {
    const at = (x, y) => [Math.round((x - view.ox) * z + plan.dx), Math.round((y - view.oy) * z + plan.dy)];
    drawDrops(ctx, list.drops || [], at, (g, x, y) => {
      g.setTransform(z, 0, 0, z, plan.dx - x, plan.dy - y);
      for (const d of list.sprites) if (d.kind === 'unit' && !d.grey) { const s = source(d); drawCut(g, s.img, s.sx, s.sy, d, view); }
    });
    const barBoxes = [];
    for (const b of list.bars || []) {
      const [x, y] = at(b.x - b.w / 2, b.y);
      const w = b.w * zs, h = Math.max(3, Math.round(1.5 * zs));
      const mh = b.mana == null ? 0 : Math.max(2, Math.round(0.75 * zs));
      barBoxes.push({ l: x - 1, r: x + w + 1, t: y - 1, b: y + h + 1 + (mh ? mh + 1 : 0), unit: b.unit });
      ctx.fillStyle = tone('bar-back');
      ctx.fillRect(x - 1, y - 1, w + 2, h + 2 + (mh ? mh + 1 : 0));
      ctx.fillStyle = tone(b.kind === 'hero' ? 'bar-hero' : b.kind === 'foe' ? 'bar-foe' : 'bar-' + b.kind);
      ctx.fillRect(x, y, b.pct > 0 ? Math.max(1, Math.round(w * b.pct)) : 0, h); // living = at least 1 px (timeline.js T13)
      if (mh) { ctx.fillStyle = tone('bar-mana'); ctx.fillRect(x, y + h + 1, Math.round(w * b.mana), mh); }
    }
    const font = (k) => Math.max(Math.round(k * zs), Math.round(12 * dpr));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.lineJoin = 'round';
    if (list.mark) {
      const [x, y] = at(list.mark.x, list.mark.y);
      const p = Math.max(2, Math.round(zs));   // a pixel ring in art px (core/pixel-ellipse.js), never a smooth stroke
      ctx.fillStyle = tone('walk-mark');
      for (const [i, j] of WALK_RING) ctx.fillRect(x + i * p, y + j * p, p, p);
    }
    /* Names never print over each other, and a title stands under its name (core/plates.js lays them out: yours first,
       each plate that would touch one already placed steps up a line until it is clear). */
    plateHits = [];
    /* A plate is in the World's type when the type has every letter of its lines (`typed`); one the type lacks a letter of keeps
       the web face, at the web face's size. Every typed line is one height: yours is told by its color, not its size. */
    const plateFont = (px) => '700 ' + px + 'px ' + (css('--f-ui') || 'sans-serif');
    const tp = wt.scale('plate', zs), marks = (list.badges || []).map(markOf), marksOn = (p) => (p.unit == null ? [] : marks.filter((m) => m.k.unit === p.unit)), gap = 2 * tp;
    const laid = layPlates(platesOf(list).map((p, n) => { const [x, y] = at(p.x, p.y - 3); return Object.assign({}, p, { x, y, n, typed: wt.covers(p.text, 'plate') && (!p.title || wt.covers(p.title, 'plate')) }); }), {
      measure: (s, px, p) => {
        if (p.typed) return wt.width(s, 'plate') * tp;
        /* a name's width at a size is kept: a hunt with Monster names on lays dozens of plates every painted frame */
        const f = plateFont(px), k = f + '|' + s;
        let w = plateWidths.get(k);
        if (w === undefined) { if (plateWidths.size >= 512) plateWidths.clear(); ctx.font = f; w = ctx.measureText(s).width; plateWidths.set(k, w); }
        return w;
      },
      px: (kind, p) => (p.typed ? wt.height('plate') * tp : font(kind === 'self' ? 5 : 4.5)), width: W, edge: 16 * zs, bars: barBoxes, tail: (p) => marksOn(p).reduce((n, m) => n + gap + m.w + 1, 0) });
    for (const { plate: p, x, px, lines, box } of laid) {
      ctx.globalAlpha = p.alpha == null ? 1 : p.alpha;
      if (p.ref) plateHits.push(Object.assign({ id: p.id, ref: p.ref, n: p.n }, box));   // n: its place in platesOf (a plate that gave way is not laid)
      const fill = tone('plate-' + (p.kind || 'self')), line = tone('plate-line');
      if (p.typed) { for (const l of lines) wt.draw(ctx, l.text, x, l.y, { face: 'plate', fill, line, z: zs }); continue; }
      ctx.font = plateFont(px);
      ctx.lineWidth = Math.max(2, Math.round(px / 6));
      ctx.strokeStyle = line;
      for (const l of lines) ctx.strokeText(l.text, x, l.y);
      ctx.fillStyle = fill;
      for (const l of lines) ctx.fillText(l.text, x, l.y);
    }
    ctx.globalAlpha = 1;
    /* the marks: on the name's line where the name is laid, else right of the bar, raised clear of every name and of each other */
    markHits = [];
    const put = (m, l, t) => { drawMark(m, l, t); markHits.push({ unit: m.k.unit, n: m.k.n, kind: m.k.kind || 'bleed', l: l - 1, r: l + m.w + 1, t: t - 1, b: t + m.h + 1 }); };
    for (const { plate: p, x, px, lines, box } of laid) { let r = box.r; for (const m of marksOn(p)) { m.laid = true; put(m, Math.round(r - m.w - 1), Math.round(lines[0].y - px / 2 - m.h / 2)); r -= m.w + 1 + gap; } }
    const loose = marks.filter((m) => !m.laid).map((m) => { const [x, y] = at(m.k.x, m.k.y); return { m, l: x, r: x + m.w + 2, t: y - m.h - 2, b: y }; });
    const rises = stackFloats(loose, laid.map(({ box }) => box).concat(markHits));
    loose.forEach((q, i) => put(q.m, q.l + 1, q.t + 1 - rises[i]));
    /* FLOATS, after the names: a float over a unit (compose.js `unit`, `base`) is lifted clear of that unit's laid name plate */
    const nameTop = new Map();
    for (const { plate: p, box } of laid) if (p.unit != null) nameTop.set(p.unit, box.t);
    const aimed = aims(list, at, nameTop), signs = (list.fx || []).filter((e) => HEAD_SIGNS.has(e.id) && e.alpha > 0).map((e) => { const [l, t] = at(e.x, e.y), [r, b] = at(e.x + e.w, e.y + (HEAD_SIGNS.get(e.id) || e.h)); return { l, r, t, b }; }); const step = Number(tone('float-step')) || 0;   // Settings, Combat Text Size: Large is one whole type px more
    /* A float never prints over another or a name (core/plates.js placeFloats): each is measured over the middle of its body, a heavy one at
       its pop's size, every laid plate and head sign (hunt-vfx.js HEAD_SIGNS) standing first 2 px higher; one that would touch stands beside or above, off a pointer too if it can. budgetFloats (ART_DIRECTION 11):
       3 over a unit, 8 on screen, the latest kept. */
    const floats = budgetFloats(list.floats || []).map((f) => {
      const big = f.kind === 'kill' || f.big;
      /* a heavy blow prints as a crit (hunt-vfx.js HIT_WEIGHT): gold, the big figures, a whole type px or more larger past its pop's
         half (never a fractional scale); else the bold figures or plate letters; a text no face covers in the web face, 1.35x. */
      const pop = f.heavy && Number.isFinite(f.age) && f.age < HIT_WEIGHT.popMs ? 1 + (HIT_WEIGHT.pop - 1) * Math.sin((Math.PI * f.age) / HIT_WEIGHT.popMs) : 1;
      const face = f.heavy && wt.covers(f.text, 'big') ? 'big' : ['bold', 'plate'].find((n) => wt.covers(f.text, n));
      const [x, y] = at(f.x, f.y);
      const top = f.unit != null ? nameTop.get(f.unit) : undefined;
      /* over its unit's name; under the sign over its body: as much lower as it rises, so it is read on its own body and rises at the others' speed */
      const base = f.base != null ? at(f.x, f.base)[1] : null, under = top === undefined && base !== null && signs.some((q) => x > q.l && x < q.r && base > q.b && base - q.b < 14 * z);
      const roofed = f.unit != null && underHud(f, top === undefined ? y : Math.min(y, top - 2), 12 * z);
      const lift = roofed ? -ON_BODY * z : under ? -UNDER_SIGN * z : top !== undefined && base !== null ? Math.max(0, base - (top - 2)) : 0, foot = y - lift;
      if (face) {
        const tf = Math.max(1, wt.scale(face, zs) + step - (f.faint ? 1 : 0)), most = f.heavy ? Math.max(1, Math.round(tf * (HIT_WEIGHT.pop - 1))) : 0, room = tf + most;
        const w = wt.width(f.text, face) * room;
        return { f, face, x, k: tf + (pop >= 1 + (HIT_WEIGHT.pop - 1) / 2 ? most : 0), box: { l: x - w / 2, r: x + w / 2, t: foot - wt.height(face) * room, b: foot, age: f.age } };
      }
      const grow = (f.heavy ? HIT_WEIGHT.scale : 1) * pop;
      const px = Math.round((1 + step * 0.4) * grow * Math.max(Math.round((big ? 9 : 8) * zs), Math.round((big ? 20 : 16) * dpr)));
      const reach = Math.round(px * (f.heavy ? HIT_WEIGHT.pop / pop : 1));
      ctx.font = '800 ' + reach + 'px ' + (css('--f-ui') || 'sans-serif');
      const w = ctx.measureText(f.text).width + Math.max(2, Math.round(reach / 5));
      return { f, x, px, box: { l: x - w / 2, r: x + w / 2, t: foot - Math.round(reach * 1.2), b: foot, age: f.age } };
    });
    const dim = Math.max(0, ...list.sprites.map((d) => (d.stands ? 0 : d.veil || 0))), fallen = dim > 0 ? list.sprites.filter((d) => d.fallen !== undefined).map((d) => d.fallen) : [];   // a boss dies, or your hero: the blows round the body step back too (veil), all but the one that did it
    const spots = placeFloats(floats.map(({ f, box }) => ({ ...box, id: f.id, unit: f.unit, rest: f.rest * z, big: f.big, heavy: f.heavy, faint: f.faint, word: f.kind === 'ability' || f.kind === 'ultimate' || f.kind === 'supply' })), {
      plates: laid.map(({ box }) => box).concat(markHits, signs).map((q) => ({ l: q.l, r: q.r, t: q.t - 2, b: q.b })), bars: [...barBoxes, ...aimed], bodies: barBoxes.map((q) => ({ l: (q.l + q.r) / 2 - 7 * z, r: (q.l + q.r) / 2 + 7 * z, t: q.b, b: q.b + 26 * z, unit: q.unit })), gapX: 4 * zs, gapY: 2 * zs, reach: 26 * zs, unit: zs, mem: floatSpots });
    floats.forEach(({ f, face, x: mid, k, px, box }, i) => {
      const x = mid + Math.round(spots[i].dx), y = box.b - Math.round(spots[i].up);
      ctx.globalAlpha = f.alpha * (f.faint ? HIT_WEIGHT.faintAlpha : 1) * (staysLit(f, fallen) ? 1 : 1 - FLOATS_DIM * dim);   // the words over a fallen boss stay lit
      const fill = tone('float-' + (f.heavy && f.kind === 'hit' ? 'crit' : f.kind)), line = tone('plate-line');
      if (face) { wt.draw(ctx, f.text, x, y, { face, fill, line, z: k }); return; }
      ctx.font = '800 ' + px + 'px ' + (css('--f-ui') || 'sans-serif');
      ctx.lineWidth = Math.max(2, Math.round(px / 5));
      ctx.strokeStyle = line;
      ctx.strokeText(f.text, x, y);
      ctx.fillStyle = fill;
      ctx.fillText(f.text, x, y);
    });
    ctx.globalAlpha = 1;
    for (const b of list.bubbles || []) {
      if (!b.who) { bubble(b, at, font(4.2)); continue; }
      const [x, y] = at(b.x, b.y);
      drawSpeech(ctx, { who: b.who, text: b.text, x, y }, { wt, zs, px: font(4.2), dpr, width: W, tone, family: css('--f-ui') || 'sans-serif' });
    }
  }

  /* A speech bubble: a boxed line with a tail, its foot on (b.x, b.y); its line in the plate letters, ringless on the bubble. */
  function bubble(b, at, px) {
    const typed = wt.covers(b.text, 'plate'), tb = wt.scale('plate', zs);
    ctx.font = '600 ' + px + 'px ' + (css('--f-ui') || 'sans-serif');
    const padX = Math.round(px * 0.6), padY = Math.round(px * 0.45), tail = Math.round(px * 0.5);
    const w = (typed ? wt.width(b.text, 'plate') * tb : Math.ceil(ctx.measureText(b.text).width)) + 2 * padX, h = (typed ? wt.height('plate') * tb : px) + 2 * padY;
    const [x, y] = at(b.x, b.y);
    /* Kept on the canvas: slid in from the sides, and dropped below the top edge (the tail is then left off). */
    const left = Math.max(4, Math.min(W - w - 4, Math.round(x - w / 2))), top = Math.max(4, y - h - tail);
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') ctx.roundRect(left, top, w, h, Math.round(px / 3));
    else ctx.rect(left, top, w, h);
    if (top === y - h - tail) {
      ctx.moveTo(x - tail, top + h);
      ctx.lineTo(x, top + h + tail);
      ctx.lineTo(x + tail, top + h);
    }
    ctx.fillStyle = tone('bubble-bg');
    ctx.fill();
    ctx.lineWidth = Math.max(1, Math.round(dpr));
    ctx.strokeStyle = tone('bubble-line');
    ctx.stroke();
    if (typed) { wt.draw(ctx, b.text, left + w / 2, top + h / 2, { face: 'plate', fill: tone('bubble-ink'), z: zs, base: 'middle' }); return; }
    ctx.fillStyle = tone('bubble-ink');
    ctx.textBaseline = 'middle';
    ctx.fillText(b.text, left + w / 2, top + h / 2);
    ctx.textBaseline = 'bottom';
  }

  function viewOf(state, t0) {
    /* ONE zoom for every scene (measure()); the camera looks at the hero (or `state.camera`) inside the part of the
       stage the docked windows leave uncovered, clear of the keep-only cover (Chat at its home), which centres nothing */
    const k = dpr / z;
    const art = (q) => ({ left: q.left * k, right: q.right * k, top: q.top * k, bottom: q.bottom * k });
    const hunt = map.kind === 'hunt' && !state.framed;
    frameBy(hunt, state.hero);
    const ins = Object.assign(art(framed), ...INSET_PARTS.map((q) => (framed[q] ? { [q]: art(framed[q]) } : null)));
    /* a phone keeps its hunt's monsters in view (camera.js fightFit): under four tiles tall, a hero standing back and its fight do not both fit */
    const ft = Number.isFinite(state.t) ? state.t : t0;   // the scene's own clock when it names one, so two views of one state ease alike
    /* the lean toward the fight glides (camera.js steadyLead), from a fresh frame or another hero taken whole */
    const unit = state.hero ? state.hero.unit : null, lead = lastCam && unit === leadOf ? camLead : null;
    const fv = frameView(hunt ? fightLook(state.hero, state.fight, state.way) : state.camera || state.hero, W / z, H / z, map, z, T,
      { inset: ins, keep: state.framed ? state.camera : state.hero,   // framed: a still picture (world-boot.js opts.frame, or the QA camera)
        foes: hunt && phoneMq() ? state.foes : null, party: hunt ? { mates: state.mates, foes: state.foes } : null, side: camSide, lead: hunt ? lead : undefined, leadMs: ft - followAt, way: state.way, arrival: state.arrival && (state.arrival.w === 1 || !reduceMotion()) ? state.arrival : null, from: camFrom, sinceMs: (t0 - insetSince) / (hunt ? 1 : 3) });
    camSide = fv.side; camLead = fv.lead; leadOf = unit;
    if (hunt) autoZoom(state, t0);
    /* THE EASED FOLLOW (camera.js followCam): a hunt camera glides onto its frame; reduced motion cuts */
    if (!hunt || reduceMotion()) { followAt = ft; return fv; }
    const cam = followCam(lastCam, fv.cam, ft - followAt, T);
    followAt = ft;
    return kicked(cam === fv.cam ? fv : viewAt(cam, W / z, H / z, z, T, cleanInset(ins)), state.kick);
  }
  /* THE SCREEN'S KICK (combat-juice.js kickOf): the World's copy moves whole art px (x z); the camera (lastCam) stays, overscan covers the edge */
  function kicked(fv, k) {
    if (!k || (!k.x && !k.y)) return fv;
    return Object.assign({}, fv, { plan: Object.assign({}, fv.plan, { dx: fv.plan.dx + k.x * z, dy: fv.plan.dy + k.y * z }) });
  }
  /* THE HUNT'S AUTO ZOOM (camera.js autoHuntZoom) when the viewer has no pick and is not on a phone: a new step is taken
     only after it has been wanted for ZOOM_HOLD_MS (the close-up ZOOM_IN_HOLD_MS), under a short fade of the World (a cut, never a scale between steps) */
  function autoZoom(state, t0, settle) {
    const base = classStep();
    /* a pick of anything but the screen class's step is the viewer's own (x1: the wide view): the auto zoom stands aside */
    if ((zoomPick !== null && zoomPick !== base) || phoneMq() || (map.grid && map.grid !== GRIDS.base)) { if (autoPick !== null) { autoPick = null; dirty = true; } zoomWant = null; return; }
    const ow = (W / dpr - inset.left - inset.right) * size, oh = (H / dpr - inset.top - inset.bottom) * size;
    const want = autoHuntZoom(ow, oh, state.hero, state.fight, base, rise > 0 && !zoomOwn && state.mates && state.mates.length ? (H / dpr - rise) * size : null, !isUltrawide(win.innerWidth * size, win.innerHeight * size));
    if (want === (autoPick ?? base)) { zoomWant = null; return; }
    /* ENTERING A GROUND (Tyler 2026-12-07, "jumping into the tower ... jumpy"): its first step is taken before its first frame,
       so a ground opens at the zoom it keeps; it used to open at the screen class's step and cut ZOOM_HOLD_MS later */
    if (settle) { autoPick = want === base ? null : want; zoomWant = null; dirty = true; lastCam = camFrom = null; return; }
    if (zoomWant !== want) { zoomWant = want; zoomWantAt = t0; return; }
    if (t0 - zoomWantAt < (want > base ? ZOOM_IN_HOLD_MS : ZOOM_HOLD_MS) || zoomCut) return;
    const cut = () => { autoPick = want === base ? null : want; zoomWant = null; dirty = true; lastCam = camFrom = null; };
    if (reduceMotion()) { cut(); return; }
    zoomCut = true;
    canvas.classList.add('is-zoom-cut');
    win.setTimeout(() => { cut(); if (canvas) canvas.classList.remove('is-zoom-cut'); zoomCut = false; }, ZOOM_FADE_MS);   // no canvas: the pane closed inside the fade
  }
  /** The [cx, cy] chunks on the map under `view` grown by `pad` art px on every side. */
  function chunksOf(view, pad) {
    const out = [], mw = map.w * T, mh = map.h * T;
    for (let cy = Math.floor((view.oy - pad) / CHUNK); cy * CHUNK < view.oy + view.h + pad; cy++) {
      for (let cx = Math.floor((view.ox - pad) / CHUNK); cx * CHUNK < view.ox + view.w + pad; cx++) {
        if (cx < 0 || cy < 0 || cx * CHUNK >= mw || cy * CHUNK >= mh) continue;
        out.push([cx, cy]);
      }
    }
    return out;
  }
  const later = (fn) => (win.requestIdleCallback ? win.requestIdleCallback(fn, { timeout: 250 }) : win.setTimeout(fn, 0));
  const unlater = (id) => (win.cancelIdleCallback ? win.cancelIdleCallback(id) : win.clearTimeout(id));
  function bakeAhead() {
    aheadId = 0;
    if (map && !ground.bake(ring, win.performance.now() + AHEAD_MS, true)) aheadId = later(bakeAhead);
  }

  /* A FIGHT IS NOT READ EVERY FRAME (2026-12-24: the walk below was a hunt's dearest script, and answered "changed" each time). After MOVING_FRAMES
     changed in a row, UNREAD_FRAMES are painted unread, then two are read again: one to stand by, one to compare. A scene that comes to rest is
     held a few frames later; what is shown is the same, since an unread frame is painted. */
  const MOVING_FRAMES = 12, UNREAD_FRAMES = 6;
  let moving = 0, unread = 0;

  function floorChanged(decals, view) {
    const s = floorSig;
    s.begin();
    s.add(view.ox); s.add(view.oy); s.add(view.w); s.add(view.h);
    s.add(decals);
    s.add(page.edges.has(mapKey));   // the edge fill re-reads where the art begins once the ground is whole (edgeIn)
    return s.end();
  }

  /* The season's snow lies in the ground's chunks (ground-chunks.js): when it comes or goes they are baked again, and the ground with them. */
  function snowfall(state) {
    if (!ground.snowOn(state.snow || null, (i) => book.frame('season_snow', 'idle', 's', i))) return false;
    repaint(); floorGood = false;
    return true;
  }

  /* Does this frame draw anything the canvas does not already show? Everything a paint reads: the list (walked whole),
     where it lands, and which of its sheets have arrived (a stub box gives way to its art). The ground's part is walked once, into the ground's own
     signature, and stands in this one as the count of its changes: the decals are most of a town's list, and were held twice. */
  function frameChanged(list, fv) {
    if (floorChanged(list.decals, fv.view)) floorTurn++;   // every frame: a painted one draws the ground by it (groundLayer)
    if (unread > 0) { if (!--unread) repaint(); return true; }
    kept.read++;
    const s = frameSig;
    s.begin();
    s.add(W); s.add(H); s.add(z); s.add(fv.view.ox); s.add(fv.view.oy); s.add(fv.view.w); s.add(fv.view.h);
    s.add(fv.plan.dx); s.add(fv.plan.dy); s.add(fv.open.w); s.add(fv.open.h);
    s.add(floorTurn);
    s.add(Object.assign({}, list, { decals: null }));
    for (const l of [list.decals, list.sprites, list.raised, list.fx]) for (const d of l) s.add(!!images[d.set]);
    if (dyes) for (const d of list.sprites) if (d.dye) s.add(dyes.has(d.id, d.dye));
    if (glow) for (const d of list.sprites) if (d.glow) s.add(glow.ready(d.id));
    if (pours) for (const l of [list.sprites, list.raised]) for (const d of l) if (d.pour) s.add(pours.has(d.id, d.pour));
    const changed = s.end();
    moving = changed ? moving + 1 : 0;
    if (moving >= MOVING_FRAMES) { moving = MOVING_FRAMES - 2; unread = UNREAD_FRAMES; }
    return changed;
  }

  /* THE FRAME'S COLORS (hero-dye.js, monster-pour.js): every dyed unit and every poured unit's sheet it draws, then at most one bake of each, before the paint decides: a held frame still bakes, and a look landing changes the picture. Not baked: drawn as the art is. */
  function wantDyes(list) {
    if (pours) { for (const l of [list.sprites, list.raised]) for (const d of l) if (d.pour) pours.want(d.id, d.pour, book.sprite(d.id), images[d.set]); pours.pump(); }
    if (!dyes) return;
    for (const d of list.sprites) if (d.dye) dyes.want(d.id, d.dye, d.dyeOwn === true, book.sprite(d.id), images[d.set]);
    dyes.pump();
  }

  /* THE GROUND (void, chunks, decals) OF ONE VIEW. The camera moved: drawn straight onto the frame, as nothing can reuse
     it. It stood for a frame: composed once into its own layer, and that layer is the ground until the camera moves or a
     decal changes. A frame's pixels are the same either way (tests/perf-budget.mjs PB-PIX). */
  function groundLayer(g, decals, view) {
    const s = floorSig;   // walked by frameChanged, this frame
    if (s.end()) { floorGood = false; groundOn(g, decals, view); return; }
    if (!floorGood) {
      sizeTo(floor.c, view.w, view.h);
      floor.g.imageSmoothingEnabled = false;
      groundOn(floor.g, decals, view);
      floorGood = true;
      kept.floorMade++;
    } else kept.floorKept++;
    g.drawImage(floor.c, 0, 0);
  }
  function groundOn(g, decals, view) {
    g.fillStyle = tone('void');
    g.fillRect(0, 0, view.w, view.h);
    for (const [cx, cy] of chunksOf(view, 0)) g.drawImage(ground.get(cx, cy), cx * CHUNK - view.ox, cy * CHUNK - view.oy);
    edgeFill(g, view);
    for (const d of decals) blit(g, d, view);
  }
  /* THE GROUND PAST THE MAP (the centred hunt camera shows it): the map's outer EDGE_BAND tiles mirrored, px for px, there and back
     again, so whatever the edge cuts (a willow, a wall) carries on with no seam (2026-12-26), darkened by the ragged veil (veilTile).
     Past a side of black rock (edgeIn) there is only more rock: its outer tile once, gone within it, never a second room beside the first. */
  function edgeFill(g, view) {
    const mw = map.w, mh = map.h;
    const tx0 = Math.floor(view.ox / T), ty0 = Math.floor(view.oy / T), tx1 = Math.ceil((view.ox + view.w) / T), ty1 = Math.ceil((view.oy + view.h) / T);
    if (tx0 >= 0 && ty0 >= 0 && tx1 <= mw && ty1 <= mh) return;
    const e = edgeIn();
    if (!e) return;   // the ground not whole yet: the void, until every chunk holds its art (the floor's signature reads page.edges)
    const hunt = map.kind === 'hunt', open = hunt ? EDGE_VEIL : HOME_VEIL, band = hunt ? EDGE_BAND : HOME_BAND;
    const fold = (t, n) => {
      if (t >= 0 && t < n) return [t, false];
      const d = t < 0 ? -1 - t : t - n, b = Math.min(band, n), i = d % (2 * b), back = i < b, k = back ? i : 2 * b - 1 - i;
      return [t < 0 ? k : n - 1 - k, back];   // back: this tile is seen in the mirror
    };
    for (let ty = ty0; ty < ty1; ty++) for (let tx = tx0; tx < tx1; tx++) {
      const dx = tx < 0 ? -tx : tx >= mw ? tx - mw + 1 : 0, dy = ty < 0 ? -ty : ty >= mh ? ty - mh + 1 : 0;
      if (!dx && !dy) continue;
      const rock = (tx < 0 && e.l) || (tx >= mw && e.r) || (ty < 0 && e.t) || (ty >= mh && e.b);
      const veil = rock ? ROCK_VEIL : open;
      if (Math.max(dx, dy) > veil.tiles) continue;   // past the veil: the void groundOn laid (no repeated band of the edge)
      const [fx, mx] = fold(tx, mw), [fy, my] = fold(ty, mh), sx = fx * T, sy = fy * T, cx = Math.floor(sx / CHUNK), cy = Math.floor(sy / CHUNK);
      const x = tx * T - view.ox, y = ty * T - view.oy;
      g.save();
      g.translate(mx ? x + T : x, my ? y + T : y);
      g.scale(mx ? -1 : 1, my ? -1 : 1);
      g.drawImage(ground.get(cx, cy), sx - cx * CHUNK, sy - cy * CHUNK, T, T, 0, 0, T, T);
      g.restore();
      g.drawImage(veilTile(tx, ty, veil), x, y);
    }
  }
  /* WHICH SIDES OF THE MAP ARE BLACK ROCK (left, right, top, bottom): a cellar's or a cave's art runs out into its own dark. Per side, the
     outer row of tiles, read along its middle: no more than EDGE_LIT of its px brighter than EDGE_DARK. Read once per map from the baked
     ground, only once every chunk holds its art (null before that). */
  function edgeIn() {
    const kept = page.edges.get(mapKey);
    if (kept) return kept;
    /* a painted town (streets.js) is ground to its last px, and wider than the chunks kept: read whole, it was painted again every frame (2026-12-26) */
    if (map.streets) { const whole = { l: false, r: false, t: false, b: false }; page.edges.set(mapKey, whole); return whole; }
    const all = [];
    for (let cy = 0; cy * CHUNK < map.h * T; cy++) for (let cx = 0; cx * CHUNK < map.w * T; cx++) all.push([cx, cy]);
    if (!ground.whole(all)) { for (const [cx, cy] of all) ground.get(cx, cy); if (!ground.whole(all)) return null; }
    const lit = (x0, y0, w, h) => {
      let n = 0, on = 0;
      for (let cy = Math.floor(y0 / CHUNK); cy * CHUNK < y0 + h; cy++) for (let cx = Math.floor(x0 / CHUNK); cx * CHUNK < x0 + w; cx++) {
        const ax = Math.max(x0, cx * CHUNK), ay = Math.max(y0, cy * CHUNK), bx = Math.min(x0 + w, (cx + 1) * CHUNK), by = Math.min(y0 + h, (cy + 1) * CHUNK);
        if (bx <= ax || by <= ay) continue;
        const img = ground.get(cx, cy).getContext('2d').getImageData(ax - cx * CHUNK, ay - cy * CHUNK, bx - ax, by - ay), d = img && img.data;
        if (!d) continue;   // a canvas with no pixels to read (a test's stub)
        for (let i = 0; i < d.length; i += 4) { n++; if (d[i] + d[i + 1] + d[i + 2] > EDGE_DARK) on++; }
      }
      return n === 0 || on / n > EDGE_LIT;
    };
    const mid = T >> 1, W0 = map.w * T, H0 = map.h * T;
    const e = { l: !lit(mid, 0, 1, H0), r: !lit(W0 - mid - 1, 0, 1, H0), t: !lit(0, mid, W0, 1), b: !lit(0, H0 - mid - 1, W0, 1) };
    page.edges.set(mapKey, e);
    return e;
  }
  /* THE RAGGED VEIL past the map (core/hunt-light.js veilDensity): stepped flat darkness of --world-void, each art px one of
     the veil's steps (no dither mesh, no gradient), its start ragged along the edge. A tile within the veil is its own, built
     once per map and kept. */
  function veilTile(tx, ty, veil) {
    if (page.veils.get(mapKey) !== veils) veils = veilsOf(page, mapKey);
    const byMap = veils;
    const key = tx + ',' + ty + '@' + T;
    let c = byMap.get(key);
    if (c) return c;
    c = doc.createElement('canvas');
    c.width = T; c.height = T;
    const h = c.getContext('2d'), W0 = map.w * T, H0 = map.h * T, img = h.createImageData ? h.createImageData(T, T) : null, px = img && img.data;
    if (!px) { byMap.set(key, c); return c; }   // a canvas with no pixels to write (a test's stub)
    const [r, gr, b] = bytesOf(tone('void'));   // one pass of whole px, not a fill per px
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const n = veilDensity(tx * T + x, ty * T + y, W0, H0, T, veil), i = (y * T + x) * 4;
      px[i] = r; px[i + 1] = gr; px[i + 2] = b; px[i + 3] = Math.round((255 * n) / 16);
    }
    h.putImageData(img, 0, 0);
    byMap.set(key, c);
    return c;
  }

  /* A BOSS DIES (src/data/boss-look.js BOSS_VEIL): the fight goes dim, and the boss and the party are drawn again over it, lit */
  function veil(g, list, view) {
    const dying = list.sprites.filter((d) => d.veil);
    if (!dying.length) return;
    g.globalAlpha = BOSS_VEIL.most * Math.max(...dying.map((d) => d.veil));
    g.fillStyle = tone('void');
    g.fillRect(0, 0, view.w, view.h);
    const share = Math.max(...dying.map((d) => d.veil));   // it comes back to the light as it came out of it
    for (const d of list.sprites) if (d.veil || (d.kind === 'unit' && d.rim && d.rim !== 'foe')) { g.globalAlpha = share * (d.alpha == null ? 1 : d.alpha); blit(g, d, view); if (d.ash && looks) looks.ash(g, d, source(d), view, 'specks'); }
    g.globalAlpha = 1;
  }

  function draw(state) {
    const t0 = win.performance.now();
    if (dirty) measure();
    snowfall(state);
    const fv = viewOf(state, t0);
    lastCam = fv.cam;
    const { view, plan } = fv;
    const phase = glow ? glow.phase(t0) : 0; // the weapon glow's pulse (weapon-glow-door.js): phase 1 only once the glow has loaded
    const list = composeFrame(map, book, phase ? Object.assign({}, state, { glowPhase: phase }) : state, view, tables, T);
    const L = Object.assign(list, { light: paint.lightFor(list, map, state, view, T) }).light;
    ring = chunksOf(view, CHUNK / 2);   // half a chunk off screen, baked in idle time (bakeAhead); the LRU keeps two rings
    ground.fit(Math.max(CHUNK_KEEP, 2 * ring.length));
    if (!aheadId && !ground.whole(ring)) aheadId = later(bakeAhead);
    hold = false;
    wantDyes(list);
    const changed = frameChanged(list, fv);
    frames++;
    last = list;
    lastView = fv;
    if (!changed && t0 - paintedAt < HEAL_MS) {
      /* the same picture: nothing is painted, and what a press on a name finds is this frame's record */
      const ps = platesOf(list);
      for (const q of plateHits) q.ref = ps[q.n].ref;
      kept.held++;
      return;
    }
    kept.painted++;
    if (lent) { lent = false; canvas.classList.remove('is-zoom-cut'); }
    paintedAt = t0;
    sizeTo(canvas, W, H);   // the size measure() read, cleared here and painted whole below (W and H are in the frame's signature)
    sizeTo(comp.c, view.w, view.h);
    const g = comp.g;
    g.imageSmoothingEnabled = false;
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    groundLayer(g, list.decals, view);
    shadows(g, list, view);
    if (heroRim()) heroRim().contacts(g, list.contacts, view);
    paint.haze(g, L, view);
    if (list.atmos) pixels(g, list.atmos.floor, view);
    if (list.low && list.low.length) chipsOf(g, list.low, view);
    dangerMarks(g, list, view);
    targetRing(g, list, view);
    for (const d of list.sprites) {
      if (d.kind === 'unit' && d.grey) blitUnit(g, d, view);
      else { g.globalAlpha = d.alpha == null ? 1 : d.alpha; blit(g, d, view); }
      if (d.shade) shadeOver(g, d, view);
      paint.panes(g, d, view, L.dusk);
    }
    g.globalAlpha = BEHIND;
    if (heroRim() && map.kind === 'hunt') for (const d of heroRim().behindFoes(list.sprites)) drawEdge(g, d, view);
    g.globalAlpha = 1;
    for (const d of list.raised) { g.globalAlpha = d.alpha; blit(g, d, view); }
    g.globalAlpha = 1;
    if (list.atmos) pixels(g, list.atmos.air, view);
    light(g, list, view, fv);
    if (looks) for (const d of list.sprites) if (d.rage || d.ash) { const s = source(d); if (d.rage) looks.eyes(g, d, s, view); else looks.ash(g, d, s, view, 'specks'); }   // over the ground's light: they are lights
    veil(g, list, view);
    if (list.atmos) pixels(g, list.atmos.glow, view, true);
    effects(g, list, view);
    standing(g, list, view);
    chipsOf(g, list.chips, view);
    ctx.imageSmoothingEnabled = false;
    /* a tile of overscan on every side (core/camera.js frameView): this covers the whole canvas, so nothing is cleared */
    ctx.drawImage(comp.c, plan.dx, plan.dy, view.w * z, view.h * z);
    overlay(list, view, plan);
    msLast = win.performance.now() - t0;
    msAvg = kept.painted > 1 ? msAvg * 0.9 + msLast * 0.1 : msLast;
  }

  /** Device px on the canvas for a client point, and back: the last frame's camera. */
  function toArt(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height || !lastView) return null;
    const { view, plan } = lastView;
    return [((clientX - r.left) * (W / r.width) - plan.dx) / z + view.ox, ((clientY - r.top) * (H / r.height) - plan.dy) / z + view.oy];
  }

  return {
    mount(el) {
      host = el;
      canvas = doc.createElement('canvas');
      canvas.className = 'world-canvas';
      lent = !!(el.closest && el.closest('.is-opening'));   // the game opens: the sign-in's picture shows through until the first frame (src/app/opening.js)
      if (lent) canvas.classList.add('is-zoom-cut');
      canvas.setAttribute('aria-label', say('The world'));
      host.appendChild(canvas);
      ctx = canvas.getContext('2d', OPAQUE);
      /* a canvas given back is blank; the names' letters change shape when the web font lands */
      canvas.addEventListener('contextrestored', lost);
      if (doc.fonts && doc.fonts.addEventListener) doc.fonts.addEventListener('loadingdone', repaint);
      dirty = true;
      if (typeof win.ResizeObserver === 'function') { ro = new win.ResizeObserver(() => { dirty = true; }); ro.observe(host); }
      onResize = () => { dirty = true; };
      win.addEventListener('resize', onResize);
    },
    /** Show map `m`, drawn with `art` ({book, images, tables}) or the constructor's; the zoom is re-measured. */
    setMap(m, art) {
      map = m;
      if (art) ({ book, images, tables } = art); else ({ book, images, tables } = o);
      T = m.T || 32; CHUNK = 16 * T;
      mapKey = m.id + '@' + T;
      dirty = true;
      /* another grid's art is whole before it shows; only this art's sheets can still be on their way */
      ground.use(m, { book, tables, images, arrived: art ? null : o.arrived });
      hold = true;
      last = null;
      repaint(); floorSig.forget(); floorGood = false;
      lastCam = camFrom = null;   // a new map never eases in from the old one
      zoomSettled = false;        // ...and takes its auto zoom before its first frame (ready)
      zoomWant = null;
    },
    /** Bin map `m`'s ground ahead of its first frame: at once, or in slices (`sl`, compose.js sliced) → a promise. */
    prepare(m, art, sl) { return ground.prepare(m, art || o, sl); },
    /** The sheets frame `state` would draw that have not arrived (o.arrived): none, and its pixels are the ones a frame with every sheet paints. */
    missing(state) {
      if (!map || !canvas || !o.arrived) return [];
      if (dirty) measure();
      const { view, plan } = viewOf(state, win.performance.now());
      const list = composeFrame(map, book, state, view, tables, T);
      /* what the canvas shows of this view: the rest is overscan, and compose's margin past it */
      const seen = { ox: view.ox - plan.dx / z, oy: view.oy - plan.dy / z, w: W / z, h: H / z };
      const meets = (d) => d.x < seen.ox + seen.w && d.x + d.w > seen.ox && d.y < seen.oy + seen.h && d.y + d.h > seen.oy;
      const sets = ground.setsIn(chunksOf(view, 0), seen);
      for (const l of [list.decals, list.sprites, list.raised]) for (const d of l) if (d.set && meets(d)) sets.add(d.set);
      /* an effect may be turned: named whatever its box says; a shadow falls past its sprite: named by the box it falls in (castBox, B-21) */
      for (const d of list.fx || []) if (d.set) sets.add(d.set);
      for (const sh of /** @type {any[]} */ (list.shadows)) if (sh.type === 'cast' && sh.sprite.set && meets(castBox(sh.sprite, sh.m))) sets.add(sh.sprite.set);
      return Array.from(sets).filter((s) => !o.arrived(s));
    },
    /** May the next sync draw? A new map's (or zoom's) view first bakes its ground, WARM_MS a frame; the frame after draws. So does a view over a chunk its sheet just filled. */
    ready(state) {
      if (!zoomSettled && map && canvas && map.kind === 'hunt' && !state.framed) {
        zoomSettled = true;
        if (dirty) measure();
        autoZoom(state, win.performance.now(), true);
      }
      if (map && canvas && snowfall(state)) hold = true;   // baked a slice a frame, the picture before it standing meanwhile
      if ((!hold && !ground.stale()) || !map || !canvas) return true;
      if (dirty) measure();
      const t0 = win.performance.now(), until = t0 + (paintedAt > -Infinity ? WARM_MS : DARK_MS);
      const shown = chunksOf(viewOf(state, t0).view, 0);
      if (ground.whole(shown)) { hold = !paint.warm(map, state, viewOf(state, t0).view, T, () => win.performance.now() < until); return !hold; }
      ground.bake(shown, until);
      return false;
    },
    sync(state) { if (map && canvas) draw(state); },
    landed(set) { ground.refill(set); repaint(); floorGood = false; },   // a failed sheet arrived (atlas.js): bake again
    /** Something no draw list names changed (a colour token): every kept layer is made again on the next sync. */
    invalidate,
    /** The viewer's zoom (CSS px per base art px; null: the screen class's), from the next frame on. `own`: the viewer picked it, which ends the auto zoom's wide step. */
    setZoom(v, own = false) {
      const next = Number.isFinite(v) && v > 0 ? v : null, wide = own && wideStep() !== null;
      zoomOwn = own;
      if (next !== zoomPick || wide) { zoomPick = next; if (wide) autoPick = null; dirty = true; hold = true; lastCam = camFrom = null; }
    },
    wideStep,   // the wide step the auto zoom took for a party on a short World (camera.js AUTO_WIDE_TILES; CSS px per base art px), or null
    /** THE CAMERA INSET: the CSS px strips a docked window covers ({left, right, top, bottom}; null uncovers); the camera frames the rest. */
    setInset(o) {
      const next = cleanInset(o);
      /* the medallion's height is first heard after a hunt's first frame: the ground's opening zoom is settled again, never faded to later */
      if (next.medal) { if (!rise) { zoomSettled = false; hold = true; } rise = next.medal.bottom; }
      if (sameInset(next, inset)) return;   // the keep-only cover too
      inset = next;   // taken by frameBy
    },
    /** Under a client point in the last frame: { tile: [x, y], hits }, top-most first; a showing roof hides what is below it. */
    pick(clientX, clientY) {
      const p = last && canvas && toArt(clientX, clientY);
      if (!p) return null;
      const [X, Y] = p;
      /* A name sits over everything (the overlay): a press on it is a press on its owner, top-most. */
      const r = canvas.getBoundingClientRect();
      const cx = (clientX - r.left) * (W / r.width), cy = (clientY - r.top) * (H / r.height);
      const named = plateHits.filter((q) => cx >= q.l && cx <= q.r && cy >= q.t && cy <= q.b).reverse()
        .map((q) => ({ id: q.id, tx: null, ty: null, ref: q.ref }));
      const hits = named.concat(hitsUnder(last, X, Y));
      return { tile: [Math.floor(X / T), Math.floor(Y / T)], hits };
    },
    /** The Bleed mark under a client point in the last frame: { unit, n, left, top, width, height } in client px, or null. */
    markAt(clientX, clientY) {
      const r = last && canvas && canvas.getBoundingClientRect();
      if (!r || !r.width) return null;
      const sx = r.width / W, sy = r.height / H, x = (clientX - r.left) / sx, y = (clientY - r.top) / sy, q = markHits.find((m) => x >= m.l && x <= m.r && y >= m.t && y <= m.b);
      return q ? { unit: q.unit, n: q.n, kind: q.kind, left: r.left + q.l * sx, top: r.top + q.t * sy, width: (q.r - q.l) * sx, height: (q.b - q.t) * sy } : null;
    },
    /** The view the last frame stood on: { map, x, y, w, h } in its art px, or null (camera.js heldAt). */
    viewNow: () => (map && lastCam ? { map: map.id, x: lastCam.x, y: lastCam.y, w: W / z, h: H / z } : null),
    /** The client point over the middle of tile (x, y) in the last frame, or null. */
    screenOf(tx, ty) {
      const r = canvas && lastView && canvas.getBoundingClientRect();
      if (!r || !r.width) return null;
      const { view, plan } = lastView;
      return { x: r.left + (((tx + 0.5) * T - view.ox) * z + plan.dx) * (r.width / W), y: r.top + (((ty + 0.5) * T - view.oy) * z + plan.dy) * (r.height / H) };
    },
    snapshot() {
      return {
        map: map && map.id, z, dpr, size: [W, H], frames, msAvg, msLast, inset: Object.assign({}, inset), masks: Object.assign({}, masks), kept: Object.assign({}, kept),
        heroBuilding: last ? last.heroBuilding : null,
        names: canvas ? plateHits.map((q) => {   // in CLIENT px, for a test aiming a right-click
          const r = canvas.getBoundingClientRect(), sx = r.width / W, sy = r.height / H;
          return { name: q.ref.player ? q.ref.player.name : null, l: r.left + q.l * sx, r: r.left + q.r * sx, t: r.top + q.t * sy, b: r.top + q.b * sy };
        }) : [],
        marks: canvas ? markHits.map((q) => { const r = canvas.getBoundingClientRect(), sx = r.width / W, sy = r.height / H; return { unit: q.unit, n: q.n, kind: q.kind, l: r.left + q.l * sx, r: r.left + q.r * sx, t: r.top + q.t * sy, b: r.top + q.b * sy }; }) : [],
        sprites: last ? last.sprites.length : 0,
        stubbed: last ? last.sprites.concat(last.raised).filter((d) => d.kind !== 'void' && !(d.set && images[d.set])).map((d) => d.id) : [],
        roofs: last ? last.roofs : [],
      };
    },
    destroy() {
      if (ro) ro.disconnect();
      if (onResize) win.removeEventListener('resize', onResize);
      if (doc.fonts && doc.fonts.removeEventListener) doc.fonts.removeEventListener('loadingdone', repaint);
      if (canvas) { canvas.remove(); canvas.width = 0; canvas.height = 0; }
      host = canvas = ctx = ro = onResize = map = last = lastView = null;
      plateHits = []; markHits = [];
      if (aheadId) unlater(aheadId);
      aheadId = 0; ring = [];
      ground.clear();
      /* every layer's pixels back at once, the atlas-sized variants above all: left to the collector they come due as one long pause */
      for (const c of [comp.c, floor.c, shade.c, casts.c, rim.c, ...variants.values(), ...stubs.values()]) if (c) { c.width = 0; c.height = 0; }
      variants.clear(); stubs.clear(); if (edge) edge.forget(); if (dark) dark.forget(); paint.destroy();
      frameSig.forget(); floorSig.forget();   // a page can hold a closed World a while (its canvases' listeners): not with every value of its last frame
    },
  };
}
