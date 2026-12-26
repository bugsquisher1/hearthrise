// ════════════════════════════════════════════════════════════════════════
// src/world/town-season.js — THE SEASON'S DECORATION IN TOWN (display only; the rows: src/data/world/season.js).
//
// world-boot.js calls frame() every town frame. Outside a row's dates it answers nothing and its art is never fetched, unless a live event a Game
// Master made carries a decoration (`decor`, src/session/live-event-sections.js decorOf): then the same tree, the same snow, or both. Inside them the art is
// asked for once and the row is drawn from the frame after it lands (never as a stub box; art that fails to load draws nothing).
// The tree hides a hero walking behind it as a building does, so it fades as one does (core/see-through.js), for your hero only.
// PURE: no DOM, no window, no clock of its own (the caller passes `now`).
// ════════════════════════════════════════════════════════════════════════
import { SEASONS } from '../data/world/season.js';
import { WEST } from '../data/world/town/plan.js';
import { createSeeThrough } from './core/see-through.js';
import { layTownSnow } from './town-snow.js';

const NONE = Object.freeze([]), BARE = new Int16Array(0);
const ROWS = SEASONS.map((s) => ({ set: s.set, from: Date.parse(s.from), until: Date.parse(s.until), props: /** @type {[string, number, number][]} */ (/** @type {unknown} */ (s.props)), snow: s.snow }));

/* What an event may put up, off the first row: its tree and gifts, its snow, or both; one object each, so nothing is laid twice. */
const [FIRST] = ROWS, MADE = { tree: { set: FIRST.set, props: FIRST.props, snow: null }, snow: { set: FIRST.set, props: [], snow: FIRST.snow }, both: FIRST };
/* each row's snow, laid once a page: laid again by every World, it was 20 ms of the frame a party came home in (2026-12-26) */
const LAID = new Map();
/** The row standing at `now` (ms), else what an event's `decor` (a list of 'tree', 'snow') puts up, or null. */
export const seasonAt = (now, decor) => ROWS.find((s) => now >= s.from && now < s.until)
  || (decor && (decor.includes('tree') ? (decor.includes('snow') ? MADE.both : MADE.tree) : decor.includes('snow') ? MADE.snow : null)) || null;

/** @param {{sprites: object, landed: (set: string) => boolean}} o  the atlas book's sprites; landed: is a set in (asked for when it is not) */
export function createTownSeason(o) {
  const fade = createSeeThrough();
  let of = null, over = null, last = 0;
  /* what the see-through reads of a map: the first prop's box and front row */
  function coverOf(map, row) {
    if (over && of === row) return over;
    const [id, x, y] = row.props[0], s = o.sprites[id], T = map.T;
    const box = { x: (x + WEST) * T + (s.footprint[0] * T) / 2 - s.anchor[0], y: (y + 1) * T - 1 - s.anchor[1], w: s.frame[0], h: s.frame[1] };
    of = row;
    over = { T, covers: [{ i: 0, box, row: y }] };
    return over;
  }
  return {
    /** The snow lying in town, laid once: x, y, frame of each tile, baked into the ground (render/ground-chunks.js snowOn). */
    snow(now, decor) {
      const row = seasonAt(now, decor);
      if (!row || !row.snow || !o.landed(row.set)) return BARE;
      if (!LAID.has(row.snow)) LAID.set(row.snow, layTownSnow(row.snow));
      return LAID.get(row.snow);
    },
    /** The props to draw this frame: [{ id, x, y, anim, alpha? }]. */
    frame(map, hero, now, decor) {
      const row = seasonAt(now, decor);
      if (!row || !o.landed(row.set) || !row.props.length) return NONE;
      const a = fade.step(coverOf(map, row), hero, Math.max(0, Math.min(100, now - last)));
      last = now;
      return row.props.map(([id, x, y], i) => ({ id, x: x + WEST, y, anim: 'idle', alpha: i === 0 && a ? a[0] : undefined }));
    },
  };
}
