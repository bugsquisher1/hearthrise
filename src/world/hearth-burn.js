// ════════════════════════════════════════════════════════════════════════
// src/world/hearth-burn.js — THE GREAT HEARTH, BURNING WHAT IT IS FED (display only).
//
// Tyler 2026-10-25: "Fuel the hearth" → the hero walks to the Hearth → the item
// burns in the fire. The SERVER decides everything (the named burn, the stand,
// the colour: 2027-01-31-inner-flame.sql); this module only draws it, from what
// the server already said, so nothing here can be spent:
//   A THROW  a named burn throws its own 16 px world chunk ONCE (atlas-common
//            fuel_*, never the UI item icon) in an arc from the hand into the
//            firebox, then the fire's flare. The everyday fuel runs that threw on
//            a beat retired with the old Inner Flame skill (lane/cloud-retire-
//            flame-skill, 2026-12-05).
//   THE COLOUR  while the town's answer names a burning flame (TownPresence
//            hearth()), the fire, its flares and sparks are drawn in that colour's
//            art (src/data/hearth.js FLAMES), and the sparks rise on a beat.
//   THE SMOKE   the flue's plume (SMOKE_CLIP) is poured onto the winner's ladder
//            (src/world/pour.js `smoke_<flame>`; the plain fire smokes as drawn), and
//            when the server opens a CHEST window (2027-05-05-hearth-moods.sql: the
//            answer's kind 'chest') the flue puffs SMOKE_BURST once for that window,
//            from the first frame that sees it (src/data/world/hearth-moods.js).
//            The server picks the one flame; nothing here ranks two.
//   THE LOCKS   that same window sets the Hearth Chest's locks flashing warm gold once,
//            fading back to green (CHEST_FLASH, from the frame that first sees it): a
//            named flame or a bought powder never does (lane/a-chest-glow-139).
// The firebox is the map's own `hearth_fire` ambient (src/data/world/town/sites.js
// AMBIENT), so nothing here names a tile. A colour whose art the atlas lacks draws
// the plain fire (never a missing sprite).
// PURE: no DOM, no window, no clock of its own (the caller passes `now`).
// ════════════════════════════════════════════════════════════════════════
import { FLAMES as NAMED_FLAMES, BURN_SHOW, NAMED_FUELS } from '../data/hearth.js';
import { SHOW_FLAMES, POWDER_CHUNK } from '../data/gold-sinks.js';
import { CHEST_FLAMES, SMOKE_CLIP, SMOKE_BURST, CHEST_FLASH } from '../data/world/hearth-moods.js';
import { POURS } from './pour.js';

/* The named colors, the bought powders and the chest's window, one table to draw from. A bought flame and the chest's stay out of
   src/data/hearth.js, which the edge bundles. */
const FLAMES = Object.freeze({ ...NAMED_FLAMES, ...SHOW_FLAMES, ...CHEST_FLAMES });
/** The pour the flue's smoke takes under a flame, or null (the plain fire, or a flame with no ladder: smoke as drawn). */
const smokeOf = (flame) => (flame && Object.hasOwn(POURS, 'smoke_' + flame) ? 'smoke_' + flame : null);

const FLARE_MS = 700;        // the flare's 6 frames at 10 fps, and a beat for the sparks
const NAMED_SPARKS_MS = 1200;
/** The world chunk a named fuel throws, or null. */
const chunkOfNamed = (item) => (NAMED_FUELS[item] ? NAMED_FUELS[item].chunk : SHOW_FLAMES[item] ? POWDER_CHUNK : null);

/**
 * @param {object} map  compileMap() output (a town)
 * @param {{sprites: object}} o  the atlas book's sprites (a colour's art is drawn only if it is there)
 */
function createHearthBurn(map, o) {
  const fire = (map.ambient || []).find((a) => a.id === FLAMES.fire.fire) || null;
  const T = map.T || 32;
  const has = (id) => !!(o && o.sprites && o.sprites[id]);
  const art = (flame, part) => {
    const f = flame && FLAMES[flame];
    return f && has(f[part]) ? f[part] : FLAMES.fire[part];
  };
  /* the firebox mouth, in tiles (fractional: the ambient's lift above its foot row) */
  const mouth = fire ? { x: fire.x, y: fire.y - (fire.lift || 0) / T } : null;
  /* the flue: the plume the map's life lays at the Hearth's chimney (core/ambient.js lifeOf), art px */
  const flue = (map.life || []).find((a) => a.id === SMOKE_CLIP) || null;
  /* THE CHEST'S PUFF, once a window: the window's server key and when this view first saw it */
  let puffKey = null, puffAt = 0;
  const step = SMOKE_BURST.ms / SMOKE_BURST.risePx;

  /** The flue's smoke under `flame`: its pour, and the chest's puff while it plays ({ pour, puffs } for core/ambient.js lifeDraws), or null. */
  function smokeFrame(h, flame, now) {
    const pour = smokeOf(flame);
    if (h && h.kind === 'chest' && h.key !== puffKey) { puffKey = h.key; puffAt = now; }
    const age = now - puffAt;
    const puffs = [];
    if (flue && pour && h && h.kind === 'chest' && h.key === puffKey && age >= 0 && age < SMOKE_BURST.ms) {
      const up = Math.floor(age / step);
      for (const [dx, dy] of SMOKE_BURST.plumes) puffs.push({ id: SMOKE_CLIP, px: flue.px + dx, py: flue.py + dy - up, age, pour });
    }
    return pour || puffs.length ? { pour: pour ? { [SMOKE_CLIP]: pour } : null, puffs } : null;
  }

  /* THE CHEST'S LOCKS FLASH, once a window: warm gold fading back to green (CHEST_FLASH), from the first frame that sees the server's window,
     as the puff does; a named flame or a bought powder never sets it off */
  let flashKey = null, flashAt = 0;
  /** The chest's layers playing CHEST_FLASH ({ [layer]: { anim, age } } for core/compose.js state.ambientPlay) while it plays, or null. */
  function chestFlash(h, now) {
    if (!h || h.kind !== 'chest') return null;
    if (h.key !== flashKey) { flashKey = h.key; flashAt = now; }
    const age = now - flashAt;
    if (age < 0 || age >= CHEST_FLASH.ms) return null;
    return Object.fromEntries(CHEST_FLASH.layers.map((id) => [id, { anim: CHEST_FLASH.anim, age }]));
  }

  /* one throw that started `age` ms ago from tile `from`: the chunk in its arc, then the flare (and named sparks) */
  function throwFx(out, from, chunk, age, flame) {
    if (age < 0) return;
    if (age < BURN_SHOW.throwMs) {
      const t = age / BURN_SHOW.throwMs;
      const sx = from.x, sy = from.y - 0.6;   // from the hand, about chest high
      out.push({ id: chunk, x: sx + (mouth.x - sx) * t, y: sy + (mouth.y - sy) * t - BURN_SHOW.arcTiles * 4 * t * (1 - t), age: 0, lift: 0 });
      return;
    }
    const a = age - BURN_SHOW.throwMs;
    if (a < FLARE_MS) {
      out.push({ id: art(flame, 'flare'), x: fire.x, y: fire.y, age: a, lift: (fire.lift || 0) / 20 });
      if (flame) out.push({ id: art(flame, 'sparks'), x: fire.x, y: fire.y, age: a, lift: (fire.lift || 0) / 20 });
    }
  }

  return {
    /**
     * One frame of the Hearth's effects.
     * @param {{ burn?: {x: number, y: number, chunk: string, at: number}|null,
     *           flame?: {flame: string, startedAt: number, kind?: string|null, key?: string}|null }} env
     *   burn: your named fuel, thrown once from where the hero stands (at: when it arrived); flame: TownPresence.hearth()
     * @param {number} now  ms
     * @returns {{ fx: object[], swap: object|null, life: {pour: object|null, puffs: object[]}|null, play: object|null }}  life: the flue's smoke
     *   (core/ambient.js lifeDraws); play: the chest's locks flashing (core/compose.js state.ambientPlay)
     */
    frame(env, now) {
      const fx = [];
      if (!mouth) return { fx, swap: null, life: null, play: null };
      const flame = env.flame && FLAMES[env.flame.flame] ? env.flame.flame : null;
      /* the throw made once: a named burn's */
      const b = env.burn;
      if (b && has(b.chunk)) throwFx(fx, b, b.chunk, now - b.at, flame);
      /* the colour's sparks rise on a beat while it burns */
      if (flame) {
        const a = (now - env.flame.startedAt) % NAMED_SPARKS_MS;
        if (a >= 0 && a < FLARE_MS) fx.push({ id: art(flame, 'sparks'), x: fire.x, y: fire.y, age: a, lift: (fire.lift || 0) / 20 });
      }
      const swap = flame && art(flame, 'fire') !== FLAMES.fire.fire ? { [FLAMES.fire.fire]: art(flame, 'fire') } : null;
      return { fx, swap, life: smokeFrame(env.flame, flame, now), play: chestFlash(env.flame, now) };
    },
  };
}

const atStand = (place, me) => !!place && !!me && place.x === me.x && place.y === me.y && place.gx === me.x && place.gy === me.y;
/* A burn is thrown at the stand its answer set the hero on, and only while the server still holds it there: the visit lasts the
   walk from anywhere in town and the throw (2027-03-23-town-visit-hold.sql), and its end moves the stand (no clock of ours). */
const burnsHere = (burn, me) => !!burn.stand && burn.stand.station === me.station && burn.stand.stand === me.stand && burn.stand.since === me.since;

/**
 * THE HEARTH AS THE TOWN FRAME DRAWS IT: a named burn's throw and the colour.
 * One per town map (world-boot.js). frame() reads only what the server said and the frame already placed.
 * @param {object} map  compileMap() output (a town)
 * @param {{sprites: object}} o
 */
export function createHearthView(map, o) {
  const burn = createHearthBurn(map, o);
  let standKey = null, arrivedAt = null;
  return {
    /**
     * @param {{ place: object, me: object|null, burn: {item: string, at: number}|null, flame: object|null, hero: {x: number, y: number} }} e
     *   place: the walk frame's place; me: TownPresence.me(); burn: lastBurn(); flame: hearth(); hero: the hero as drawn
     * @param {number} now ms
     * @returns {{ fx: object[], floats: object[], ambientSwap: object|null, lifeTint: object|null, ambientPlay: object|null }}  lifeTint: the
     *   flue's smoke (core/compose.js state.lifeTint); ambientPlay: the chest's locks flashing (state.ambientPlay); floats: none (the old
     *   skill's "+N Inner Flame" retired with it)
     */
    frame(e, now) {
      /* WHEN THE HERO REACHED ITS HEARTH STAND (a new stand starts the clock again) */
      const me = e.me && /^hearth/.test(e.me.station) ? e.me : null;
      const key = me ? me.station + ':' + me.stand + ':' + me.since : null;
      if (key !== standKey) { standKey = key; arrivedAt = null; }
      if (me && arrivedAt === null && atStand(e.place, me)) arrivedAt = now;
      const there = me && arrivedAt !== null && atStand(e.place, me);
      const hero = e.hero || { x: 0, y: 0 };
      /* your named fuel, thrown once you stand at the fire (from the server's yes, never before) */
      const b = e.burn && there && burnsHere(e.burn, me) && chunkOfNamed(e.burn.item)
        ? { x: hero.x, y: hero.y, chunk: chunkOfNamed(e.burn.item), at: Math.max(e.burn.at, arrivedAt) } : null;
      const out = burn.frame({ burn: b, flame: e.flame }, now);
      return { fx: out.fx, ambientSwap: out.swap, lifeTint: out.life, ambientPlay: out.play, floats: [] };
    },
  };
}

