// ════════════════════════════════════════════════════════════════════════
// src/world/town-folk.js — HAVORA'S TOWNSFOLK AT THEIR WORK (display only).
//
// Each townsperson (src/data/world/town/folk.js) walks a loop of stops: it rests at a stop, facing its
// work (two stops on one tile are a turn where it stands: a stall keeper looking about), then walks the map's own path (core/path.js findPath, on the walk mask) to the next one at a
// stroll. Where it is is a pure function of the clock, so every client draws the same carter at the same
// crate, a reload puts it back where it was, and nothing is kept between frames but the loop itself.
// Nothing here reads a server value, sends anything, blocks a step or is a player: only a named one has a name plate, its own color, and its
// ref names a townsperson, never a player (the player menu reads ref.player only).
// THE TICK: its place, walk frame and idle frame change only on FOLK_TICK_HZ, so a walker in view costs that
// many paints a second at most, never the frame rate (the World paints only a changed picture).
//
// THE NAMED ONES SPEAK (Tyler 2026-12-26): a press on a townsperson with a `name` and `says` puts their name and next line in a bubble over
// them for SAY_MS, facing the camera while they rest. This client's alone: nothing is sent, and it changes nothing.
//
//   createTownFolk(map, sprites).frame(now)  -> units for compose.js (id, x, y, anim, dir, diag, frame, dye, ref, plate)
//   .speak(id, now), .bubbles(now)           a press on one of them; what is being said: [{ who, text, x, y, body }]
//   folkExtras(map, sprites)                 -> createWalkScene options: { units, speak, says } on a map with townsfolk, else {}
// PURE: no DOM, no window, no G.
// ════════════════════════════════════════════════════════════════════════
import { FOLK, FOLK_TICK_HZ, FOLK_WALK_FPS } from '../data/world/town/folk.js';
import { findPath } from './core/path.js';
import { diagonalOf } from './core/facing.js';
import { breathFrame } from '../render/motion.js';
import { t } from '../render/player-text.js';
import { GRIDS } from '../data/world/art-budget.js';

const FOLK_TICK_MS = 1000 / FOLK_TICK_HZ;
/** How long a line stands over its speaker. */
export const SAY_MS = 5000;

/** A facing name ('s', 'ne', ...) as the unit's cardinal and diagonal. */
const facing = (f) => (f.length === 2 ? { dir: f[0], diag: f } : { dir: f, diag: null });
/** The facing of a step (dx, dy): its axis, and its diagonal when it is one. */
const stepFacing = (dx, dy) => ({ dir: Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : dy > 0 ? 's' : 'n', diag: diagonalOf(dx, dy) });

/** One townsperson's loop as legs: a rest at each stop, then the walk to the next. */
function loopOf(map, row) {
  const legs = [];
  let ms0 = 0;
  const stops = row.route;
  for (let i = 0; i < stops.length; i++) {
    const [x, y, rest, face] = stops[i];
    legs.push({ walk: false, from: ms0, ms: rest, at: [x, y], face: facing(face) });
    ms0 += rest;
    if (stops.length < 2) break;
    const [nx, ny] = stops[(i + 1) % stops.length];
    /* the next stop on the same tile is a turn where it stands: no walk */
    if (nx === x && ny === y) continue;
    const pts = findPath(map.mask, map.w, map.h, [x, y], [nx, ny]) || [[x, y], [nx, ny]];
    const cum = [0];
    for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
    const ms = (cum[cum.length - 1] / row.speed) * 1000;
    legs.push({ walk: true, from: ms0, ms, pts, cum });
    ms0 += ms;
  }
  return { row, legs, loop: Math.max(FOLK_TICK_MS, ms0) };
}

/** Where a walk leg is `ms` into it: the point, and the facing of the step it is on. */
function along(leg, ms, speed) {
  const d = Math.min(leg.cum[leg.cum.length - 1], (ms / 1000) * speed);
  let k = 1;
  while (k < leg.cum.length - 1 && leg.cum[k] < d) k++;
  const [x0, y0] = leg.pts[k - 1], [x1, y1] = leg.pts[k] || leg.pts[k - 1];
  const seg = leg.cum[k] - leg.cum[k - 1] || 1;
  const f = Math.max(0, Math.min(1, (d - leg.cum[k - 1]) / seg));
  return Object.assign({ x: x0 + (x1 - x0) * f, y: y0 + (y1 - y0) * f }, stepFacing(x1 - x0, y1 - y0));
}

/**
 * @param {object} map  compileMap() output
 * @param {object} sprites  the map's sprite records (the clips' lengths)
 * @param {object[]} [rows]  its people (FOLK[map.id] when absent)
 */
export function createTownFolk(map, sprites, rows = FOLK[map.id] || []) {
  const T = map.T || GRIDS.base.T;
  const onPixel = (v) => Math.round(v * T) / T;
  const loops = rows.map((row) => loopOf(map, row));
  const refs = rows.map((row) => Object.freeze(row.says ? { folk: row.id, says: true } : { folk: row.id }));
  let said = null;   // { who: the row's index, line, until }
  const turns = new Map();   // the row's index -> how many lines it has said
  const speaking = (who, now) => !!said && said.who === who && now < said.until;
  const frames = (id, anim, dir) => {
    const s = sprites && sprites[id], a = s && s.anims && s.anims[anim];
    const d = a && a.dirs && (a.dirs[dir] || a.dirs.s);
    return Array.isArray(d) ? d.length : Number.isInteger(d) ? d : 1;
  };
  const api = {
    /** The townsfolk on the clock's last tick. @param {number} now ms */
    frame(now) {
      const q = Math.floor(now / FOLK_TICK_MS) * FOLK_TICK_MS;
      return loops.map(({ row, legs, loop }, who) => {
        const local = (((q + row.offsetMs) % loop) + loop) % loop;
        let leg = legs[legs.length - 1];
        for (const l of legs) if (local >= l.from && local < l.from + l.ms) { leg = l; break; }
        const into = local - leg.from;
        /* a named one's name stands over them always; while they speak the bubble says it */
        const base = { id: row.body, dye: row.dye, ref: refs[who], ...(row.name && !speaking(who, now) ? { plate: { text: t(row.name), kind: 'folk' } } : null) };
        if (!leg.walk) {
          return Object.assign(base, { x: leg.at[0], y: leg.at[1], anim: 'idle', dir: speaking(who, now) ? 's' : leg.face.dir, diag: speaking(who, now) ? null : leg.face.diag,
            frame: breathFrame(sprites && sprites[row.body], q, who) || 0 });
        }
        const p = along(leg, into, row.speed);
        const n = frames(row.body, 'walk', p.diag || p.dir);
        return Object.assign(base, { x: onPixel(p.x), y: onPixel(p.y), anim: 'walk', dir: p.dir, diag: p.diag,
          frame: Math.floor((into * FOLK_WALK_FPS) / 1000) % n });
      });
    },
    /** A press on a townsperson: the next of their lines. False when they have none. */
    speak(id, now) {
      const who = rows.findIndex((r) => r.id === id && r.says && r.says.length);
      if (who < 0) return false;
      const n = turns.get(who) || 0;
      turns.set(who, n + 1);
      said = { who, line: rows[who].says[n % rows[who].says.length], until: now + SAY_MS };
      return true;
    },
    /** The bubble standing now, over its speaker where they are drawn. */
    bubbles(now) {
      if (!said || now >= said.until) return [];
      const u = api.frame(now)[said.who];
      return [{ who: t(rows[said.who].name), text: t(said.line, { hearth_hand: t('people.hearth_hand'), harry: t('people.harry') }), x: u.x, y: u.y, body: u.id }];
    },
    /** Each townsperson's loop (a test probe): its legs and its length in ms. */
    loops: () => loops,
  };
  return api;
}

/**
 * What a walk scene on `map` adds for its townsfolk (createWalkScene options).
 * @param {object} map  compileMap() output
 * @param {object} sprites  that map's sprite records
 */
export function folkExtras(map, sprites) {
  if (!(FOLK[map.id] || []).length) return {};
  const folk = createTownFolk(map, sprites);
  return { units: (now) => folk.frame(now), speak: (id, now) => folk.speak(id, now), says: (now) => folk.bubbles(now) };
}
