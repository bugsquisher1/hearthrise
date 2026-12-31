// ════════════════════════════════════════════════════════════════════════
// src/world/core/camera.js — ZOOM, FOLLOW, THE INSET, AND THE ONE BLIT.
//
// ONE PIXEL DENSITY PER SCREEN CLASS (WORLD_SHELL §1, Tyler 10-14: "the
// scaling seems off"). Every art pixel is DENSITY CSS px square in town, the
// cottage and the cellar alike — the size of the shell's item icons and gear
// figure: x2 on the desktop and on the phone, x3 only on a window wider than
// WIDE_CSS and at least HIGH_CSS high (an ultrawide keeps x2). It is read off the WINDOW, once per screen class, never per scene
// or per room: there is no fitted zoom. In device px that is
// z = round(density x devicePixelRatio), a whole number so every art pixel
// stays square. A room smaller than the view is centred with darkness around
// it; a bigger one scrolls with the camera.
//
// ONE TILE SIZE, ANY ART GRID (src/data/world/art-budget.js GRIDS). The rule
// above is the base grid's (T 32). A scene drawn on another grid keeps the
// same on-screen TILE: the 64 px sandbox grid (hd64) is drawn at x1, so its
// tile is the town's 64 CSS px. Above WIDE_CSS it stays x1 (96 / 64 is not a
// whole number) and shows more world. Still read off the window, once per
// screen class and grid, never fitted to a room.
//
// THE INSET. The shell docks HUD panels over the World and passes the covered
// strips (art px here); the camera frames the UNCOVERED part: a small room is
// centred in it, and a followed hero is kept inside it with a tile of margin,
// so a docked panel never covers the hero. The art still draws under it, and a
// panel is shorter than its strip, so the strip's art shows around it: the
// whole view stays on the map's art wherever the hero allows (NO VOID, in town
// on a walked map). In a hunt the viewed hero is at the middle of that part,
// leaned toward its fight, and on a phone moved off it as far as keeps that
// fight in view (fightFit); past the map the backend draws the ground's own edge (frameView).
//
// A KEEP-ONLY COVER (game designer 2026-12-03: the hero is never drawn under
// Chat at its home). The inset's `keep` strips (Chat at its home, on a walked
// map; a phone's open sheet, anywhere: shell.js insetNow) never move the centring; the hero is held clear of
// them, and a showpiece leans only as far as that allows. A window opened for
// a moment is in neither, so it never moves the World (Tyler 10-19).
//
// A SHOWPIECE. A walked map may name a landmark the camera frames when the hero
// ARRIVES near it (map row `shows`, map-compile.js): it looks up to the landmark's
// top and across its width as far as the hero allows (showAt). From the hero's
// first step the camera is the hero's own, so the way ahead is always in view.
//
// THE BLIT. A frame is composed at art resolution on an offscreen canvas whose
// origin is a whole art pixel, with one tile of overscan on every side, then
// copied to the screen in one nearest-neighbour drawImage scaled by z. The
// camera is rounded to a whole DEVICE pixel and the remainder is applied as the
// blit's offset, so the world scrolls in one-device-pixel steps and never
// shimmers.
//
// FRAME RATE: 30 fps under the canonical mobile query (src/render/mobile-query.js), 60 elsewhere.
// PURE: no DOM, no window, no G.
// ════════════════════════════════════════════════════════════════════════

import { GRIDS } from '../../data/world/art-budget.js';
import { PHONE_ZOOM } from '../../data/world/view-zoom.js';

/** CSS px per art pixel on every screen class but the widest (the base grid's row in GRIDS). */
export const DENSITY = GRIDS.base.density;
/** A window wider than this (CSS px) draws each base art pixel GRIDS.base.wideDensity CSS px square. */
export const WIDE_CSS = 2400;
/** ...when it is at least this high too. AN ULTRAWIDE (Tyler 2026-12-26: a 2560x911 hunt at x3 stood its back heroes under the action bar,
    where 1920x911 beside it drew x2) is wide and no taller than an ordinary screen: it draws the ordinary step and shows more ground at its sides. */
export const HIGH_CSS = 1200;

/** Is a window `w` x `h` CSS px an ultrawide: wider than WIDE_CSS, lower than HIGH_CSS? */
export const isUltrawide = (w, h) => (w || 0) > WIDE_CSS && h < HIGH_CSS;

/**
 * Device pixels per art pixel for a window `innerWidth` CSS px wide at `dpr`, on art grid `grid`
 * (a GRIDS row; the base grid when absent), `innerHeight` CSS px high (not said: high enough for its width). Never fitted to a scene or a room.
 * `pick`: THE VIEWER'S TOWN ZOOM (Tyler 2026-10-26, "a bit too zoomed in"; src/data/world/view-zoom.js),
 * CSS px per base art px, chosen by the player, never by the map. A whole pick is rounded to whole device px
 * like the screen class's (x1 at DPR 1.25 stays crisp at 1); a fractional one is kept as chosen: x1.5 at DPR 1
 * is 1.5 device px per art px, drawn nearest-neighbour (blitPlan keeps its uneven columns fixed to the world).
 */
export function zoomFor(innerWidth, dpr, grid, pick, innerHeight = Infinity) {
  const g = grid || GRIDS.base;
  if (Number.isFinite(pick) && pick > 0) {
    const z = (pick * (dpr || 1)) / (g.scale || 1);
    return Number.isInteger(pick) || Math.abs(z - Math.round(z)) < 1e-6 ? Math.max(1, Math.round(z)) : z;
  }
  const css = (innerWidth || 0) > WIDE_CSS && !isUltrawide(innerWidth, innerHeight) ? g.wideDensity : g.density;
  return Math.max(1, Math.round(css * (dpr || 1)));
}

/** The new phone look's pick for zoomFor at `dpr`: view-zoom.js PHONE_ZOOM at a whole number of device px. Pure. */
export const phoneZoom = (dpr) => Math.max(1, Math.round(PHONE_ZOOM * (dpr || 1))) / (dpr || 1);

/** Frames per second for the device class. */
export function fpsFor(isMobile) {
  return isMobile ? 30 : 60;
}

/* What an inset carries beside its strips: the keep-only strips, and the boxes a hunt keeps its party clear of (partyLift): the action bar's
   medallion, the hunt bar and the target's frame, each `left` and `right` where it starts and ends, `bottom` or `top` how far it reaches in. */
export const INSET_PARTS = Object.freeze(['keep', 'medal', 'plate', 'target']);

/** The covered strips {left, right, top, bottom}: numbers, never negative, 0 when absent; its INSET_PARTS cleaned the same, when given. */
export function cleanInset(inset) {
  const v = (k) => Math.max(0, Number(inset && inset[k]) || 0);
  /** @type {{left: number, right: number, top: number, bottom: number, keep?: any, medal?: any, plate?: any, target?: any}} */
  const out = { left: v('left'), right: v('right'), top: v('top'), bottom: v('bottom') };
  for (const k of INSET_PARTS) if (inset && inset[k]) out[k] = cleanInset(inset[k]);
  return out;
}

/** Two clean insets cover the same strips, their INSET_PARTS included. */
export function sameInset(a, b) {
  const one = (p, q) => p.left === q.left && p.right === q.right && p.top === q.top && p.bottom === q.bottom;
  return one(a, b) && INSET_PARTS.every((k) => !a[k] === !b[k] && (!a[k] || one(a[k], b[k])));
}

/* A window opening or closing changes the inset at once; the CAMERA eases to its new place over
   this long (Tyler 10-18: the World snapped a whole dock width in one frame). The camera, not the
   inset, is eased: the framing rules (centre, follow, keep the hero, no void) are not linear in the
   inset, so an eased inset still jumps where a rule switches over. */
export const INSET_EASE_MS = 200;

/**
 * The camera `ms` after an inset change moved it from `from` toward `to` (art px): an ease-out
 * cubic, exactly `to` from INSET_EASE_MS on, and `to` at once with no `from` or no finite `ms`. Pure.
 */
export function easedCam(from, to, ms) {
  if (!from || !Number.isFinite(ms)) return to;
  const k = Math.max(0, Math.min(1, ms / INSET_EASE_MS));
  if (k >= 1) return to;
  const e = 1 - Math.pow(1 - k, 3);
  return { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e };
}

/*
 * A SHOWPIECE ON ONE AXIS (follow's `o.show`): where the uncovered part would start to show the span
 * [s.lo, s.hi] whole with the least move from `c` (a span longer than the part: its middle), never
 * moving the hero `k` more than s.reach x u off the part's middle nor past `hold`; then s.w of the way
 * there. `s.cuts`: the starts that cut the art cleanly, best first; the first the hero allows is taken.
 */
function shown(c, u, k, s, hold) {
  if (!s || !(s.w > 0)) return c;
  const allow = (a) => (k == null ? a : hold(Math.min(k - u / 2 + s.reach * u, Math.max(k - u / 2 - s.reach * u, a))));
  const aim = s.cuts ? s.cuts.map(allow).find((a, i) => a === s.cuts[i]) ?? allow(s.cuts[0])
    : allow(s.hi - s.lo <= u ? Math.min(s.lo, Math.max(s.hi - u, c)) : (s.lo + s.hi - u) / 2);
  return c + s.w * (aim - c);
}

/*
 * THE FIGHT IN VIEW ON ONE AXIS (axis's `fit`, a hunt): `c` (where the uncovered part starts, `u` long) moved the least that frames
 * both the fight's middle [f.lo, f.hi] and the hero's figure [k - f.h0, k + f.h1], clear of the keep-only strips `ea` / `eb`; where
 * the two cannot both be framed, the hero's figure stays whole at the edge away from the fight. A fight already framed leaves `c` where it is.
 */
function fitted(c, u, k, f, ea, eb) {
  if (!f || k == null) return c;
  if (f.lo >= c + ea && f.hi <= c + u - eb) return c;
  const w0 = f.hi + eb - u, w1 = f.lo - ea;          // the starts that frame the fight's middle
  const h0 = k + f.h1 + eb - u, h1 = k - f.h0 - ea;  // ...and the hero's figure
  if (w0 > w1) return c;
  const lo = Math.max(w0, h0), hi = Math.min(w1, h1);
  if (lo <= hi) return Math.min(hi, Math.max(lo, c));
  if (h0 > h1) return c;
  return w0 > h1 ? h1 : h0;   // the hero first: its figure never leaves the uncovered part for a fight
}

/* THE COVERED STRIPS ON THE ART TOO (owner's v0.3.53 at 3440x1440, 2026-12-26: Mosslight Glade ended in a black strip beside the Party panel, a willow
   cut at the map's edge). A panel is shorter than its strip, so what lies past the map shows under it. Where the World is wide enough, a hunt's whole view
   stays on the art: it moves on as far as leaves the viewed hero ART_KEEP_TILES of open World on that side, room for a healer standing back at Distance 5.
   A small screen has no such room to give, and keeps its hero in the middle. */
export const ART_KEEP_TILES = 6;

/** How far a hunt's view starting at `s` (`v` long, `a` covered before and `b` after) moves to stay on `art` ([start, end, the World kept open beside the hero]), hero at `k`. */
function onArt(s, k, v, a, b, [lo, hi, keep = Infinity]) {
  if (k == null || hi - lo < v) return 0;
  const d = Math.min(hi - v, Math.max(lo, s)) - s;
  return d > 0 ? Math.min(d, Math.max(0, k - s - a - keep)) : Math.max(d, Math.min(0, k - s - v + b + keep));
}

/*
 * One camera axis. The view is `v` long with `a` covered before and `b` after;
 * the world (or the room) spans [lo, hi]. A span that fits the uncovered part is
 * centred in it; a bigger one follows `t` (a showpiece leaning it, `show`), keeps
 * `k` (the hero, when given) at least `m` inside the uncovered part, and clamps to
 * the span. `whole`: the whole view, covered strips included, stays on the span
 * (NO VOID). `art` (a hunt): the map's art [lo, hi] the whole view stays on, the
 * span being the room inside it. `ka`/`kb`: keep-only strips (cleanInset's `keep`)
 * the hero is held clear of too; they never centre anything, the margin shrinks to the
 * room they leave (a phone's sheet beside an open Party panel), and one that leaves none is dropped. `fit` (a hunt): the fight's middle
 * the camera keeps in view past that hold where it needs the room (fitted). Returns where the whole view starts (the covered strip before
 * it included).
 */
function axis(t, k, v, a, b, lo, hi, m, whole, art, show, ka = 0, kb = 0, fit = null) {
  const u = Math.max(1, v - a - b), span = hi - lo;
  let ea = Math.max(0, ka - a), eb = Math.max(0, kb - b);
  if (u - ea - eb <= 0) ea = eb = 0;
  const keep = Math.min(m, (u - ea - eb) / 2);
  const held = (c) => (k != null ? Math.min(k - keep - ea, Math.max(k + keep + eb - u, c)) : c);
  const hold = fit ? (c) => fitted(held(c), u, k, fit, ea, eb) : held;
  let c;
  if (span <= u) c = lo + (span - u) / 2;
  else c = shown(t - u / 2, u, k, show, hold);
  if (span <= u && (ea || eb)) c = hold(c);   // a small room centred, slid only as far as keeps the hero clear of a keep-only cover
  if (art) {
    /* A HUNT (frameView; Coordinator 2026-12-06, Tyler's "weird angle": the healer stood at the analyzer's edge where the
       art's edge stopped the camera): the viewed hero is the middle of the uncovered part, at every edge. No room or art
       clamp: past the map the backend draws the ground's own edge (canvas-backend.js edgeFill), never flat void. Only a
       keep-only cover (a phone's sheet) may slide it. Then BOUNDED (Coordinator 2026-12-09, the Mill Cellar's half-black
       screen): art longer than the uncovered part keeps it on the art, the hero held inside it; art no longer than it is
       centred in it. The strips the panels cover stay on the art too where there is room (onArt, 2026-12-26). */
    const al = art[0], as = art[1] - art[0];
    if (as <= u) return al + (as - u) / 2 - a;
    const s = Math.min(art[1] - u, Math.max(al, hold(t - u / 2))) - a;
    return s + onArt(s, k, v, a, b, art);
  }
  if (span > u) {
    c = hold(c);
    /* NO VOID (Tyler 10-18): a docked window is shorter than the World, so what
       lies under it shows around it. A world at least as long as the WHOLE view
       keeps the whole view on it, covered strips included; only the hero may
       pull it past (standing within a window's width of the far edge). */
    if (whole && span >= v) c = hold(Math.min(hi - u - b, Math.max(lo + a, c)));
    c = Math.min(hi - u, Math.max(lo, c));
  }
  return c - a;
}

/**
 * Camera top-left (art px) for a `view` over a `world` ({x?, y?, w, h}, art px),
 * looking at `target` in the part of the view `inset` leaves uncovered, and
 * keeping `keep` (when given) `margin` inside that part and clear of `inset.keep`. By default the whole
 * view stays on the world (NO VOID); `o.wholeView === false` clamps only the
 * uncovered part to it. `o.art` ({x, y, w, h}, a hunt, frameView): the world is
 * the room and the whole view stays on this art instead. `o.show` ({x, y}: each
 * an axis's {lo, hi, w, reach}, showAt) leans the camera toward a showpiece. `o.fit` ({x, y}: each an axis's {lo, hi, h0, h1},
 * fightFit) keeps a hunt's fight in view with `art`.
 * @param {{wholeView?: boolean, art?: any, show?: any, fit?: any}} [o]
 */
export function follow(target, view, world, inset, keep, margin, o = {}) {
  const i = cleanInset(inset), x0 = world.x || 0, y0 = world.y || 0, whole = o.wholeView !== false, A = o.art, S = o.show, F = o.fit, K = i.keep || cleanInset(null);
  return {
    x: axis(target.x, keep ? keep.x : null, view.w, i.left, i.right, x0, x0 + world.w, margin || 0, whole, A && [A.x, A.x + A.w, A.keep], S && S.x, K.left, K.right, F && F.x),
    y: axis(target.y, keep ? keep.y : null, view.h, i.top, i.bottom, y0, y0 + world.h, margin || 0, whole, A && [A.y, A.y + A.h, A.keep], S && S.y, K.top, K.bottom, F && F.y),
  };
}

/* DYNAMIC FRAMING (Tyler's #1 visual priority, 2026-12-06: the camera frames the action, not a dot in the middle).
   THE FIGHT is every standing monster within FIGHT_RADIUS_TILES (render/fight-framing.js) of the viewed hero (hunt-view/scene.js). The camera looks
   from the hero FIGHT_LEAN of the way toward the fight's middle, at most FIGHT_LEAN_MAX_TILES on an axis: a pull
   coming in shows the side it comes from, and the hero never leaves the soft dead zone round the middle. */
export const FIGHT_LEAN = 0.4;
export const FIGHT_LEAN_MAX_TILES = 2;
/* ON THE WAY to a pack at rest (hunt-view/pack-life.js PL2) nothing is happening round the hero yet, so the view looks further ahead: walking up
   or down, a pack leaned to as a fight was on screen for half a second before the pull (seen on film, 2026-12-26). */
export const WAY_LEAN = 0.6;
export const WAY_LEAN_MAX_TILES = 4;
export const WAY_LEAD_TILES_S = 3;   // how fast that look gets there (LEAD_MAX_TILES_S in a fight): the walk between two packs is a few seconds long

/** Where a hunt camera looks (tiles): the hero leaned toward the fight's middle (fight: [{x, y}] tiles; `way`: a pack at rest it walks to), or the hero. */
export function fightLook(hero, fight, way = false) {
  if (!hero || !fight || !fight.length) return hero;
  let sx = 0, sy = 0;
  for (const p of fight) { sx += p.x; sy += p.y; }
  const by = way ? WAY_LEAN : FIGHT_LEAN, most = way ? WAY_LEAN_MAX_TILES : FIGHT_LEAN_MAX_TILES;
  const lean = (d) => Math.max(-most, Math.min(most, d * by));
  return { x: hero.x + lean(sx / fight.length - hero.x), y: hero.y + lean(sy / fight.length - hero.y) };
}

/* THE FIGHT IN VIEW (QA phone pass 2026-12-11: at 922x423 a Staff healer at Distance 5 watched an empty corridor, its fight under the
   hunt bar, the Party panel or the action bar; a phone's World between its panels is under four tiles tall). The lean frames most fights.
   Where it leaves the fight's middle (a monster's figure round the mean of its monsters, FIT_FOE: the party members standing back are no
   fight) outside the uncovered World, the camera moves on just far enough to bring it in, the viewed hero's figure (FIT_HERO, its bar and
   name over its head) kept in too; where the two cannot both be framed, the hero stays whole and the fight comes as near as that allows (axis
   fitted; owner 2026-12-18 on 844x390: the fight won, and the hero stood under the hunt bar or off the screen). The backend asks it on a phone only: a desktop's World holds the fight with the hero (tests/window-camera.mjs WC-7). Tiles
   before and after a tile's middle, across and down. */
const FIT_FOE = Object.freeze({ x: [0.5, 0.5], y: [1, 0.5] });
const FIT_HERO = Object.freeze({ x: [0.75, 0.75], y: [1.25, 0.5] });

/* ...asked of a hero STANDING BACK only: its monsters' middle FIT_BACK_TILES or more from it, across or down (a healer at Distance 5). A hero
   in its own fight keeps the hold, its party round it (PH-10 at 844x390: a hero in melee, the fight's far side moved into view under the
   first coach card, pushed the party member beside it under the Party panel). Up and down the World is under three tiles, so there
   FIT_BACK_Y_TILES is enough (owner 2026-12-18: a Ranger two tiles off watched its whole fight under the hunt bar). */
const FIT_BACK_TILES = 3;
const FIT_BACK_Y_TILES = 1.5;

/** follow's `o.fit` for a hunt's monsters (`foes`, [{x, y}] tiles) at tile T (art px): each axis's fight middle and hero figure; null with none,
    or with the viewed hero (`hero`, {x, y} tiles) standing in its fight. */
function fightFit(foes, T, hero) {
  if (!foes || !foes.length) return null;
  let sx = 0, sy = 0;
  for (const p of foes) { sx += p.x; sy += p.y; }
  const off = (ax, m) => (hero && Number.isFinite(hero[ax]) ? Math.abs(m / foes.length - hero[ax]) : Infinity);
  const dx = off('x', sx), dy = off('y', sy), back = Math.max(dx, dy) >= FIT_BACK_TILES;
  if (!back && dy < FIT_BACK_Y_TILES) return null;
  const at = (m, ax) => ({ lo: (m + 0.5 - FIT_FOE[ax][0]) * T, hi: (m + 0.5 + FIT_FOE[ax][1]) * T, h0: FIT_HERO[ax][0] * T, h1: FIT_HERO[ax][1] * T });
  return { x: back ? at(sx / foes.length, 'x') : null, y: at(sy / foes.length, 'y') };
}

/* THE PARTY BETWEEN THE BARS (hunting review H72, 2026-12-23: at 1366x768 the healer stood behind the new action bar's medallion for whole
   fights, one letter of its name showing; and 2026-12-26, a hero at the front stood behind the hunt bar with the viewed one at the back). The camera
   holds the viewed hero and leans to the fight; a party member far behind or ahead of it still lands under the action bar, or the medallion and the
   name that rise out of its middle (`inset.medal`), or under the hunt bar or the target's frame (`inset.plate`, `inset.target`; all shell/hud-room.js).
   The view goes down or up just far enough to bring the furthest of them clear, name and all; with one under each end and no room for both, each is
   covered alike. A monster TALL_TILES tall or more (`tall`, its art px: a boss) comes first at the top, by its head: Lord Krell fought his whole fight
   with his face behind his own Health bar (2026-12-27); for him the view may leave the map by that frame's whole height. It never goes so far down that the viewed hero's name or the middle of its monsters goes under the hunt bar, nor so far up that
   the hero, or a monster not yet lost under it, goes further under the action bar or the view leaves the map. A cover falls away over a tile to each side, so a step past its edge glides. */
const LIFT_SIDE_TILES = 1;
const TALL_TILES = 2.25;

/** How far down (art px; under 0: up) a hunt camera at `cam` goes for the party: `party` { mates, foes } ([{x, y}] tiles, a foe's `tall` with it), `hero` the viewed one. Pure. */
export function partyLift(cam, vh, inset, T, hero, party) {
  const mates = party.mates || [], bosses = (party.foes || []).filter((p) => p.tall >= TALL_TILES * T);
  if (!hero || !(mates.length || bosses.length)) return 0;
  const { medal, plate, target } = inset, foes = party.foes || [], mean = (ax) => foes.reduce((n, p) => n + p[ax], 0) / foes.length;
  const mid = foes.length ? { x: mean('x'), y: mean('y') } : hero;
  /* how much of the cover `q` stands over a tile's middle at `x`: all of it to half a tile past its edge, none LIFT_SIDE_TILES further */
  const over = (q, x) => Math.max(0, 1 - Math.max(0, Math.max(0, q.left - x, x - q.right) / T - 0.5) / LIFT_SIDE_TILES);
  const across = (p) => (p.x + 0.5) * T - cam.x, name = (p) => (p.y + 0.5 - FIT_HERO.y[0]) * T - cam.y;
  /* how far a figure stands under the bars at the foot, and its name under those at the top (under 0: the room it has) */
  const low = (p) => (p.y + 1) * T - cam.y - (vh - inset.bottom - (medal ? Math.max(0, medal.bottom - inset.bottom) * over(medal, across(p)) : 0));
  const head = (p) => (p.y + 1) * T - p.tall - cam.y, high = (p, top = name) => Math.max(...[plate, target].map((q) => (q ? q.top * over(q, across(p)) : 0))) - top(p);
  const down = medal ? Math.max(...mates.map(low)) : -Infinity, up = plate || target ? Math.max(...mates.map((p) => high(p))) : -Infinity;
  const crown = plate || target ? Math.max(...bosses.map((p) => high(p, head))) : -Infinity;
  const both = down > -up ? (down - up) / 2 : Math.min(-up, Math.max(down, 0)), want = crown > -both ? -crown : both;   // the boss's head first, then the party
  if (want >= 0) return Math.max(0, Math.min(want, name(hero) - inset.top, name(mid) - inset.top));
  /* a phone's World (no medallion) is three tiles tall: for a boss's head the hero's feet come down to the action bar itself (reviews 2026-12-31) */
  const ring = vh - inset.bottom - ((hero.y + 0.5 + (medal || !bosses.length ? HUNT_KEEP_TILES : 0.5)) * T - cam.y);
  return Math.min(0, Math.max(want, low(hero), -ring, ...foes.map(low).filter((v) => v < T).map((v) => Math.min(0, v)), -(bosses.length && target ? Math.max(inset.top, target.top) : inset.top) - cam.y));
}

/* ...AND BESIDE THE MEDALLION OR THE TARGET'S FRAME where the lift ran out (H72 again: at 1366x768 the target's frame holds the top of the view, so
   the healer's name and head stood clear and its body did not; and a mage across a boss stood behind that frame). The view steps aside just far
   enough for the member to stand SIDE_CLEAR_TILES past the nearer edge, where only the lower bar covers it (at the top, the hunt bar), once that uncovers
   SIDE_FROM_TILES of its figure (SIDE_FIGURE_TILES tall); never so far that the viewed hero or a monster in view leaves the uncovered part. The side it
   took is kept (`was`) until the other uncovers SIDE_KEEP_TILES more, so a hero stepping back and forth never swings the view across. */
const SIDE_CLEAR_TILES = 0.6, SIDE_FIGURE_TILES = 1.5, SIDE_FROM_TILES = 0.5, SIDE_KEEP_TILES = 1;

/** How far across (art px, the camera's own way) a lifted hunt camera at `cam` steps for the party, and the side it took (-1, 0, 1). Pure. */
export function partySide(cam, vw, vh, inset, T, hero, party, was = 0) {
  const none = { dx: 0, side: 0 }, { medal, plate, target } = inset;
  if (!(medal || target) || !hero || !party.mates || !party.mates.length) return none;
  const tall = SIDE_FIGURE_TILES * T, part = (v) => Math.max(0, Math.min(tall, v)), clear = SIDE_CLEAR_TILES * T;
  const rise = medal ? Math.max(0, medal.bottom - inset.bottom) : 0, hang = target ? Math.max(0, target.top - (plate ? plate.top : 0)) : 0;
  /* each member behind one of the two: where it stands, the box over it, and how much of its figure (`gain`) a step past the box uncovers */
  const hidden = party.mates.flatMap((p) => {
    const x = (p.x + 0.5) * T - cam.x, foot = (p.y + 1) * T - cam.y;
    const under = foot - (vh - inset.bottom - rise), behind = hang ? target.top - (foot - tall) : 0;   // of its figure, below the medallion's top; above the frame's foot
    return [{ x, box: medal, gain: rise ? part(under) - part(under - rise) : 0 }, { x, box: target, gain: hang ? part(behind) - part(behind - hang) : 0 }];
  }).filter((m) => m.gain > (was ? 0 : SIDE_FROM_TILES * T));
  const behindBox = (m, dx) => m.x - dx > m.box.left - clear && m.x - dx < m.box.right + clear, hid = (dx) => hidden.reduce((n, m) => n + (behindBox(m, dx) ? m.gain : 0), 0);
  const at = (p) => (p.x + 0.5) * T - cam.x, l = inset.left, r = vw - inset.right, foes = (party.foes || []).map(at).filter((x) => x > l && x < r);
  /* side -1: the members go to the box's left, so the camera goes right */
  const way = (side) => {
    const room = Math.max(0, Math.min(...[[at(hero), HUNT_KEEP_TILES], ...foes.map((x) => [x, 0.5])].map(([x, keep]) => (side < 0 ? x - l : r - x) - keep * T)));
    const step = Math.max(0, ...hidden.map((m) => (behindBox(m, 0) ? (side < 0 ? m.x - (m.box.left - clear) : m.box.right + clear - m.x) : 0)));
    const dx = -side * Math.min(room, step);
    return { dx, side: dx ? side : 0, cost: hid(dx - side * 0.01) / T + Math.abs(dx) / T - (side === was ? SIDE_KEEP_TILES : 0) };
  };
  const [a, b] = [way(-1), way(1)], best = a.cost <= b.cost ? a : b;
  return best.dx ? { dx: best.dx, side: best.side } : none;
}

/* A PHONE'S BOSS BESIDE THE HUNT BAR (reviews 2026-12-31): the Rat King is taller than the World between the hunt bar and the action bar, so the lift
   leaves his head behind the bar. The bar stands at the right, so the view steps aside until his head is BOSS_HEAD_TILES past its left edge: only where that
   clears his own bar at the left too, and the viewed hero stays in the uncovered part. */
const BOSS_HEAD_TILES = 0.9;

/** How far across (art px) a phone's lifted hunt camera at `cam` steps for a boss's head, as partySide answers it. Pure. */
export function bossSide(cam, vw, inset, T, hero, party) {
  const { plate, target } = inset, boss = hero && plate && (party.foes || []).find((p) => p.tall >= TALL_TILES * T);
  if (!boss || (boss.y + 1) * T - boss.tall - cam.y >= plate.top - 2) return { dx: 0, side: 0 };
  const at = (p) => (p.x + 0.5) * T - cam.x, dx = at(boss) - (plate.left - BOSS_HEAD_TILES * T), x = at(hero) - dx;
  const clear = Math.max(inset.left, target ? target.right : 0) <= plate.left - 2 * BOSS_HEAD_TILES * T;
  return dx > 0 && at(boss) < plate.right && clear && x >= inset.left + HUNT_KEEP_TILES * T && x <= vw - inset.right - HUNT_KEEP_TILES * T ? { dx, side: 0 } : { dx: 0, side: 0 };
}

/* THE HUNT'S AUTO ZOOM (no pick): whole steps only (ART_DIRECTION: integer scales, never smooth). x3 is the close-up,
   taken only when the World the panels leave shows at least AUTO_CLOSE_TILES there (a 1920x1080 hunt, not a 1280x720 one) AND the fight with AUTO_PAD_TILES
   round it fits; otherwise the screen class's x2. A phone never closes in (its World is ~6 tiles tall at x3). */
export const AUTO_CLOSE = 3;
export const AUTO_CLOSE_TILES = [13, 7];
export const AUTO_PAD_TILES = 3;
/* THE WIDE STEP (hunting review 2026-12-23 H169: at 1366x641, a 1366x768 laptop with its browser's bars, a healer watched an empty floor, the
   whole fight behind the hunt bar or on the medallion). The new action bar's medallion rises into a short World's middle, so a PARTY watched
   there is drawn one step out: seen from the healer in The Sewer 100% of the monsters stood in view so and 41% at x2, the party 100% and 13%; it
   takes 768 px of page before x2 shows most of both. A hero alone fights at its own feet and keeps the closer look, and a viewer's own pick wins. */
export const AUTO_WIDE_TILES = 7.5;

/**
 * The CSS px per base art px a hunt draws at with no pick: AUTO_CLOSE, `base` or the wide step under it, for an uncovered World `ow` x `oh`
 * CSS px, the hero and its fight (tiles). `over`: the CSS px of World above the medallion when a party may be drawn one step out
 * (AUTO_WIDE_TILES), else null. `closeIn` false (an ultrawide): never the close-up, which its width alone would let in. Pure; the backend holds a change a moment and fades across it.
 */
export function autoHuntZoom(ow, oh, hero, fight, base, over = null, closeIn = true) {
  if (over !== null && base > 1 && over < AUTO_WIDE_TILES * 32 * base) return base - 1;
  if (!closeIn) return base;
  const tile = 32 * AUTO_CLOSE;   // CSS px per base tile at the close-up
  const cw = ow / tile, ch = oh / tile;
  if (cw < AUTO_CLOSE_TILES[0] || ch < AUTO_CLOSE_TILES[1]) return base;
  if (!hero) return base;
  let x0 = hero.x, x1 = hero.x, y0 = hero.y, y1 = hero.y;
  for (const p of fight || []) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  return x1 - x0 + 1 + 2 * AUTO_PAD_TILES <= cw && y1 - y0 + 1 + 2 * AUTO_PAD_TILES <= ch ? AUTO_CLOSE : base;
}

/* THE EASED FOLLOW: a hunt camera closes on where frameView puts it with this time constant (ms), so a lean that turns
   (a new pull, a foe that dies) glides; a target further than FOLLOW_SNAP_TILES (a hero switch, a new map) is cut to. */
export const FOLLOW_TAU_MS = 160;
export const FOLLOW_SNAP_TILES = 8;

/** The camera `dt` ms on from `from` toward `to` (art px), tile T: eased, or `to` at once when far, unknown or dt is not a number. */
export function followCam(from, to, dt, T) {
  if (!from || !Number.isFinite(dt) || dt <= 0) return to;
  if (Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y)) > FOLLOW_SNAP_TILES * T) return to;
  const k = 1 - Math.exp(-Math.min(dt, 250) / FOLLOW_TAU_MS);
  const x = from.x + (to.x - from.x) * k, y = from.y + (to.y - from.y) * k;
  /* settled within a tenth of an art px: exactly there, so a held frame stops repainting */
  return Math.abs(to.x - x) < 0.1 && Math.abs(to.y - y) < 0.1 ? to : { x, y };
}

/* A CALM VIEW (Tyler 2026-12-23, watching his tank in Bellstone Cut: "the camera jerking around super quickly when the ranged are
   kiting"). The lean, the fight kept in view and the step clear of the medallion are all read off where the fight and the party stand
   this frame: a shooter stepping off, a pack arriving or a member back in range turned them at once, and at FOLLOW_TAU_MS the view shot
   up to 20 tiles a second and back about 30 times a minute while the tank stood still. How far the view stands off the viewed hero's own
   frame (its LEAD) now glides there: LEAD_TAU_MS to close on it, building up over as long, never over LEAD_MAX_TILES_S. Where it comes to
   rest is unchanged. The hero's own walk is followed at FOLLOW_TAU_MS as before, so the view keeps up on the way to the next fight. */
export const LEAD_TAU_MS = 500;
export const LEAD_MAX_TILES_S = 1.5;
const LEAD_GAP_MS = 1000;   // a clock gap this long (a hidden tab, a scene back) is no glide: the lead is taken whole

/** The lead (art px, with its speed vx, vy in art px a ms) `dt` ms on from `was` toward `to`, tile T: critically damped, its speed capped at `most` tiles a second; `to` at once with no `was` or a clock gap. Pure. */
export function steadyLead(was, to, dt, T, most = LEAD_MAX_TILES_S) {
  if (!was || !Number.isFinite(dt) || dt < 0 || dt > LEAD_GAP_MS) return { x: to.x, y: to.y, vx: 0, vy: 0 };
  let { x, y, vx, vy } = was;
  const w = 1 / LEAD_TAU_MS, top = most * T / 1000;
  /* whole steps of at most a 60 fps frame, so a phone's 30 fps glides alike */
  for (let left = dt; left > 0; left -= 17) {
    const h = Math.min(17, left);
    vx += (w * w * (to.x - x) - 2 * w * vx) * h; vy += (w * w * (to.y - y) - 2 * w * vy) * h;
    const v = Math.hypot(vx, vy), k = v > top ? top / v : 1;
    vx *= k; vy *= k; x += vx * h; y += vy * h;
  }
  /* settled within a tenth of an art px and all but still: exactly there, so a held frame stops repainting */
  return Math.hypot(to.x - x, to.y - y) < 0.1 && Math.hypot(vx, vy) < 0.002 ? { x: to.x, y: to.y, vx: 0, vy: 0 } : { x, y, vx, vy };
}

/* A hunt's fight is never under a panel: the viewed hero's tile and the eight touching it stay inside the uncovered
   part (its middle this many tiles in), where a walked map keeps the hero's own tile in (one tile). */
export const HUNT_KEEP_TILES = 1.5;
/* A SHOWPIECE'S FRAME (Tyler's UI audit 2026-11-18: a fresh login never showed the Great Hearth's chimney, banner and
   crest). A landmark rises NORTH of where you stand, so the camera may look up to its top (SHOW_AIR art px over it) as
   far as the hero's hold allows; across, it fits the landmark's width but keeps the hero in the middle half
   (SHOW_REACH_X of the uncovered part off its middle), so the way on either side stays in view. A World over the
   panels under SHOW_MIN_SHARE of the landmark's height frames none (a phone's 139 px of the Hearth's 390: the move
   would push the hero into a corner for a sliver of the art). */
const SHOW_AIR = 4;
const SHOW_REACH_X = 0.25;
const SHOW_MIN_SHARE = 0.5;
const smooth = (q) => q * q * (3 - 2 * q);

/**
 * The showpiece a hero standing at `at` (tiles) frames on compiled `map` (map-compile.js `shows`) with `uh` art px of
 * World uncovered top to bottom, as follow's `o.show`, or null: weight 1 on its `near` tiles, easing to 0 over `fade`
 * tiles past them (smoothstep on the farther axis distance, so the camera never jumps), the strongest when two overlap.
 */
export function showAt(map, at, uh) {
  if (!at || !map.shows || !map.shows.length) return null;
  let best = null, bw = 0, cuts = [];
  for (const s of map.shows) {
    const n = s.near, d = Math.max(n.x - at.x, at.x - (n.x + n.w - 1), n.y - at.y, at.y - (n.y + n.h - 1), 0);
    const w = d <= 0 ? 1 : d < s.fade ? 1 - smooth(d / s.fade) : 0;
    if (w > bw) { best = s.box; bw = w; cuts = s.cuts || []; }
  }
  if (!best || !(uh >= SHOW_MIN_SHARE * best.h)) return null;
  const top = best.y - SHOW_AIR;
  return { x: { lo: best.x, hi: best.x + best.w, w: bw, reach: SHOW_REACH_X }, y: { lo: top, hi: top, w: bw, reach: 0.5, cuts: [top].concat(cuts.map((c) => best.y + c)) } };
}

/**
 * Where to compose and how to blit, for camera `cam` (art px) at zoom `z`.
 *   ox, oy   compose-canvas origin in world art px (whole numbers; one tile of overscan)
 *   dx, dy   blit offset in device px (whole numbers)
 * A world art pixel at X lands on screen at (X - ox) * z + dx = X * z - round(cam.x * z).
 */
export function blitPlan(cam, z, T) {
  const q = alignOf(z);
  const cx = Math.round(cam.x * z), cy = Math.round(cam.y * z);
  const ox = Math.floor((Math.floor(cx / z) - T) / q) * q, oy = Math.floor((Math.floor(cy / z) - T) / q) * q;
  return { ox, oy, dx: Math.round(ox * z - cx), dy: Math.round(oy * z - cy) };
}

/**
 * The art-px step the compose origin moves in at zoom z: the least q (1..8) with q x z whole. At a whole z
 * it is 1 (every pixel); at x1.5 it is 2, so the origin lands on a whole device pixel and an art pixel's
 * screen width (1 or 2 device px) is fixed to the WORLD: a pan slides the pattern, it never shimmers.
 */
export function alignOf(z) {
  for (let q = 1; q <= 8; q++) if (Math.abs(q * z - Math.round(q * z)) < 1e-9) return q;
  return 1;
}

/**
 * Everything one frame needs to know about the camera, for a `vw` x `vh` art-px
 * view at zoom z. The camera looks at `look` (tiles: the hero, or the point a
 * walk scene leans it toward; the room's middle when null) inside the part the
 * docked HUD leaves uncovered (`o.inset`, art px), keeps `o.keep` (the hero,
 * tiles) a tile inside that part, and is bounded by the map's room `frame` when
 * it has one, else by the whole map. On a walked map a hero just arrived (`o.arrival`,
 * walk-scene.js: { x, y } the tile it arrived on, `w` 1 until its first step, then
 * easing to 0) near a showpiece sees it framed (showAt); one picked in place of another hero (`o.arrival.held`: { x, y, w, h } the view that
 * hero's screen stood on, art px) and in plain sight there finds the camera where it was (heldAt). `open` is the uncovered part in world art px.
 *
 * A HUNT ROOM (map kind 'hunt') IS FRAMED ON THE VIEWED HERO (Tyler 2026-10-22,
 * "this is ridiculous": the hero stood at the analyzer's edge with most of the
 * World empty cave wall): the hero sits at the middle of the uncovered part at
 * every edge (Coordinator 2026-12-06: the art clamp pushed the hero toward the
 * analyzer). There is still no black band (the UI audit's N10): past the map the
 * backend draws the ground's own edge, darkened by distance (canvas-backend.js
 * edgeFill). Its fight's monsters (`o.foes`, [{x, y}] tiles) stay in view (fightFit).
 * `o.side`: the side of the medallion the last frame's view stepped to (its own `side`), kept until the other is clearly better (partySide).
 * `o.lead` / `o.leadMs` (a hunt): how far the last frame's view stood off the hero's own frame (its own `lead`; null: none yet) and how long ago: the view
 * glides from there (steadyLead). Absent, the view stands where this frame's fight puts it.
 * @param {{inset?: any, keep?: any, foes?: any, party?: any, side?: number, lead?: any, leadMs?: number, way?: boolean, arrival?: {x: number, y: number, w: number, held?: {x: number, y: number, w: number, h: number}|null}|null, from?: any, sinceMs?: number}} [o]
 */
export function frameView(look, vw, vh, map, z, T, o = {}) {
  const fr = map.frame;
  const bounds = fr ? { x: fr.x * T, y: fr.y * T, w: fr.w * T, h: fr.h * T } : { x: 0, y: 0, w: map.w * T, h: map.h * T };
  const mid = (p) => (p ? { x: (p.x + 0.5) * T, y: (p.y + 0.5) * T } : null);
  const target = mid(look) || { x: bounds.x + bounds.w / 2, y: bounds.y + bounds.h / 2 };
  const inset = cleanInset(o.inset);
  const hunt = map.kind === 'hunt';
  const rule = hunt ? { art: { x: 0, y: 0, w: map.w * T, h: map.h * T, keep: ART_KEEP_TILES * T }, fit: fightFit(o.foes, T, o.keep) } : {};
  const margin = hunt ? HUNT_KEEP_TILES * T : T;
  /* o.from / o.sinceMs: where the camera stood when the inset last changed, and how long ago (easedCam). */
  const size = { w: vw, h: vh };
  let own = follow(target, size, bounds, inset, mid(o.keep), margin, rule);
  /* the arrival's frame stands still where the hero arrived, and hands over to the hero's own as it walks off */
  const a = hunt ? null : o.arrival, show = a && a.w > 0 ? showAt(map, a, vh - inset.top - inset.bottom) : null;
  const p = (a && a.w > 0 && heldAt(a.held, mid(a), size, inset, T)) || (show && follow(mid(a), size, bounds, inset, mid(a), margin, { show }));
  if (p) {
    own = { x: own.x + (p.x - own.x) * a.w, y: own.y + (p.y - own.y) * a.w };
  }
  if (hunt && o.party) own = { x: own.x, y: own.y + partyLift(own, vh, inset, T, o.keep, o.party) };
  const aside = hunt && o.party ? (inset.medal ? partySide(own, vw, vh, inset, T, o.keep, o.party, o.side) : bossSide(own, vw, inset, T, o.keep, o.party)) : { dx: 0, side: 0 };
  own = { x: own.x + aside.dx, y: own.y };
  let lead = null;
  if (hunt && o.lead !== undefined && o.keep) {
    const at = follow(mid(o.keep), size, bounds, inset, mid(o.keep), margin, { art: rule.art });
    lead = steadyLead(o.lead, { x: own.x - at.x, y: own.y - at.y }, /** @type {number} */ (o.leadMs), T, o.way ? WAY_LEAD_TILES_S : LEAD_MAX_TILES_S);
    /* a glide never shows more past the map than the hero's own frame or the one it goes to does */
    const on = (c, a, b, v, i0, i1, len) => Math.min(Math.max(a, b, len - v + i1), Math.max(Math.min(a, b, -i0), c));
    own = { x: on(at.x + lead.x, at.x, own.x, vw, inset.left, inset.right, map.w * T), y: on(at.y + lead.y, at.y, own.y, vh, inset.top, inset.bottom, map.h * T) };
  }
  const cam = easedCam(o.from, own, o.sinceMs);
  return Object.assign(viewAt(cam, vw, vh, z, T, inset), { side: aside.side, lead });
}

/**
 * THE VIEW ANOTHER HERO LEFT (Tyler 2026-12-24, "camera bouncing around when i'm in menus": every hero picked beside the Great Hearth snapped the town to
 * that hero's own frame). `held` { x, y, w, h } (art px), when this screen shows as much World and `p`, the hero picked, stands inside its uncovered
 * part and clear of the keep-only covers by the tile its own frame would keep (a hair under it: that frame puts it exactly there); else null.
 */
const HELD_TILES = 0.9;
function heldAt(held, p, size, inset, T) {
  if (!held || Math.abs(held.w - size.w) > 1 || Math.abs(held.h - size.h) > 1) return null;
  const K = inset.keep || cleanInset(null), m = HELD_TILES * T, x = p.x - held.x, y = p.y - held.y;
  return x >= Math.max(inset.left, K.left) + m && x <= size.w - Math.max(inset.right, K.right) - m && y >= Math.max(inset.top, K.top) + m && y <= size.h - Math.max(inset.bottom, K.bottom) - m ? { x: held.x, y: held.y } : null;
}

/** frameView's frame for a camera already chosen (`cam`, art px): the backend's eased follow re-plans its blit here. */
export function viewAt(cam, vw, vh, z, T, inset) {
  const plan = blitPlan(cam, z, T), q = alignOf(z);
  const open = { x: cam.x + inset.left, y: cam.y + inset.top, w: Math.max(1, vw - inset.left - inset.right), h: Math.max(1, vh - inset.top - inset.bottom) };
  return { cam, plan, open, view: { ox: plan.ox, oy: plan.oy, w: Math.ceil((Math.ceil(vw) + 2 * T + q) / q) * q, h: Math.ceil((Math.ceil(vh) + 2 * T + q) / q) * q } };
}
