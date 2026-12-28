// src/hunt-view/scene-fx.js - the live hunt's effects as one frame draws them (split from scene.js, lane/solo-town-2, to keep scene.js
// under its module-size cap). Pure: the scene's live effects and the units it drew in, the records the World pane draws out.

import { spin } from './combat-juice.js';
import { fallPose } from './loot-fall.js';
import { HIT_FX, HOOKS, LOOT_FALL, LOOT_FX, SEAL_FALL, SWEEPS } from '../data/hunt-vfx.js';
import { FLASH_FROM, FX_TIER } from '../data/fx-tier.js';
import { REAP_LOOK, chainPixels, sweepPixels } from '../render/reap-marks.js';

/* The bright ones: a Level, a find, a crit, a strong ability, a boss's blow. With Flashing Effects off (`soft`) each fades in over the first half of
   its play, no effect lights the ground (`calm`, core/pool-light.js), and of several on one body only the one that matters most shows whole. */
const isBright = (e) => (e.id !== undefined || !!e.paint) && (e.id === LOOT_FX.fx || (e.tier >= FLASH_FROM && (e.tier < FX_TIER.keep || e.by === undefined)));
const UNDER = 0.3;
function wholeOf(fx, now) {
  const best = new Map();
  for (const e of fx) {
    if (now < e.start || e.follow === undefined || !isBright(e)) continue;
    const was = best.get(e.follow);
    if (!was || (e.tier || 0) >= (was.tier || 0)) best.set(e.follow, e);
  }
  return best;
}

/** How long a one-shot effect plays (its frames at its fps, the world's sprite book); a loop shows for its row's lifeMs. */
export function fxLifeOf(book, id, lifeMs) {
  const s = book.sprite(id);
  const clip = s.anims && s.anims.play;
  if (!clip || !clip.fps) return lifeMs || 500;
  if (clip.loop) return lifeMs || 1000;
  return Math.round((book.frames(id, 'play', 's') * 1000) / clip.fps);
}

/** What a Chain Scythe's event draws of its own: the chain from the hero to each monster its hook strikes, the blade's run round it on a full circle. */
export function reapFx(ev, start) {
  const own = { start, lift: HIT_FX.lift, by: ev.u };
  if ((ev.type === 'dmg' || ev.type === 'miss') && HOOKS.has(ev.ability) && Number.isInteger(ev.u)) return [{ ...own, chain: ev.u, follow: ev.t, life: REAP_LOOK.chainMs }];
  return ev.type === 'cast' && SWEEPS.has(ev.ability) ? [{ ...own, sweep: true, follow: ev.u, life: REAP_LOOK.sweepMs }] : [];
}

/* two of one burst begun this close together (ms) are one to the eye */
const SAME_MS = 120;

/** Where effect `e` stands at `now`: a free one at its own spot; one that follows a unit, at that unit as DRAWN this frame (`drawn`: unit ->
    its draw record, so scene.js S12's shift and a corpse where it fell carry it), else at its track's place (`tl.positionAt`), else nowhere. */
function placeOfFx(e, drawn, tl, now) {
  if (e.follow === undefined) return { x: e.x, y: e.y };
  const d = drawn.get(e.follow);
  if (d) return { x: d.x, y: d.y };
  const p = tl.positionAt(e.follow, now);
  return p ? { x: p.x, y: p.y } : null;
}

/**
 * The effects to draw at `now`, after `first` (the shield): each live one past its start at its owner's opacity (`alphaOf(by)`, fx-prefs.js;
 * none at 0), as a chip spray while it shows, a bolt along its flight turned to its heading, or a sprite where it stands (placeOfFx).
 * Two shapes, as the backend draws them apart. Several heroes' same burst on one spot at one moment is drawn once: laid over each other the
 * bright ones add up to a white flash.
 * @param {any[]} fx  @param {number} now  @param {{ first: any[], drawn: Map<number, any>, tl: any, alphaOf: (by: any) => number, soft?: boolean }} o
 */
export function effectsAt(fx, now, o) {
  const out = o.first.slice(), whole = o.soft ? wholeOf(fx, now) : null, seen = new Map();
  for (const e of fx) {
    if (now < e.start) continue;
    const age = now - e.start, faded = whole && isBright(e) ? Math.min(0.75, (2 * age) / Math.max(1, e.life)) * (e.follow === undefined || whole.get(e.follow) === e ? 1 : UNDER) : 1;
    const alpha = o.alphaOf(e.by) * faded;
    if (alpha <= 0) continue;
    if (e.drop) { out.push({ drop: e.drop, rare: e.rare, beam: e.beam ? Math.max(0, age - SEAL_FALL.lightMs) : 0, calm: !!whole, x: e.x, y: e.y, ...fallPose(age, e.lies) }); continue; }   // an item falling from a body (loot-fall.js)
    if (e.light) { const p = placeOfFx(e, o.drawn, o.tl, now); if (p) out.push({ drop: 'light:' + e.light, rare: e.light, beam: Math.max(1, age), calm: !!whole, x: p.x, y: p.y, up: 0, alpha, turn: age / LOOT_FALL.turnMs }); continue; }   // the light a Level stands in (level-moment.js)
    if (e.chip) { const p = placeOfFx(e, o.drawn, o.tl, now); if (p) out.push({ chip: e.chip, x: p.x, y: p.y, age, life: e.life, lift: e.lift, on: e.on, alpha }); continue; }
    if (e.chain !== undefined || e.sweep) {   // the Chain Scythe (src/render/reap-marks.js): a chain between two units, or a sweep round one
      const p = placeOfFx(e, o.drawn, o.tl, now), h = e.sweep ? p : placeOfFx({ follow: e.chain }, o.drawn, o.tl, now);
      if (p && h) out.push({ x: p.x, y: p.y, age, lift: e.lift, alpha, pixels: (mid) => (e.sweep ? sweepPixels(...mid(p.x, p.y), age, alpha) : chainPixels(...mid(h.x, h.y), ...mid(p.x, p.y), age, alpha)) });
      continue;
    }
    if (e.paint) { const p = placeOfFx(e, o.drawn, o.tl, now); if (p) out.push({ x: p.x, y: p.y, age, lift: e.lift, low: !!e.low, alpha, pixels: (mid) => e.paint(mid(p.x, p.y), age, alpha, mid) }); continue; }   // big-moves.js
    if (e.tx !== undefined) {
      const k = Math.min(1, age / e.life);
      out.push({ id: e.id, x: e.x + (e.tx - e.x) * k, y: e.y + (e.ty - e.y) * k, age, lift: e.lift, on: e.on, angle: spin(e.id, Math.atan2(e.ty - e.y, e.tx - e.x)), alpha, calm: !!whole });
      continue;
    }
    const p = placeOfFx(e, o.drawn, o.tl, now);
    if (!p) continue;
    const at = { id: e.id, x: p.x + (e.ox || 0), y: p.y + (e.oy || 0), age, lift: e.lift, on: e.on, alpha, calm: !!whole }, key = [at.id, at.x.toFixed(1), at.y.toFixed(1), at.lift].join(), was = seen.get(key);
    if (was && was.by !== e.by && Math.abs(was.at.age - age) < SAME_MS) { was.at.alpha = Math.max(was.at.alpha, alpha); continue; }
    seen.set(key, { at, by: e.by }); out.push(at);
  }
  return out;
}
