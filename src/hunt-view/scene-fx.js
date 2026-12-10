// src/hunt-view/scene-fx.js - THE LIVE HUNT'S EFFECTS AT ONE INSTANT, PLACED (split from scene.js, lane/hunt-view-reds
// 2026-12-10, to keep scene.js under its module-size cap). Pure: the scene's live effect records and the units its frame
// drew go in; out come the records src/world/core/compose.js draws, each where its unit is DRAWN (scene.js S12's shift,
// a corpse where it fell) and at its owner's opacity (fx-prefs.js, the Effects sliders).
import { spin } from './combat-juice.js';

/**
 * The effects the backend draws at `now`, in the records' order: a sprite effect ({ id }) or a chip spray ({ chip }), two
 * shapes it draws apart. One not started, dimmed to nothing by its owner's slider, or with no place to stand shows none.
 * @param {any[]} fx  the scene's live records: { start, life, lift, on, by } and { id } or { chip, show }, placed on a unit
 *   ({ follow, ox?, oy? }), on a spot ({ x, y }) or in flight ({ x, y, tx, ty })
 * @param {number} now
 * @param {{drawn: Map<number, {x: number, y: number}>, timeline: {positionAt: Function}, alphaOf: (by: any) => number}} o
 *   drawn     this frame's drawn units by unit id
 *   timeline  the character's timeline: a unit not drawn this frame stands at its track's place
 *   alphaOf   an effect's opacity, its owner's (`by`) slider
 * @returns {any[]}
 */
export function placedEffects(fx, now, o) {
  const { drawn, timeline, alphaOf } = o;
  const where = (e) => {
    if (e.follow === undefined) return { x: e.x, y: e.y };
    const d = drawn.get(e.follow);
    if (d) return { x: d.x, y: d.y };
    const p = timeline.positionAt(e.follow, now);
    return p ? { x: p.x, y: p.y } : null;   // not drawn this frame: its track's place
  };
  const out = [];
  for (const e of fx) {
    if (now < e.start) continue;
    const age = now - e.start, alpha = alphaOf(e.by);
    if (alpha <= 0) continue;
    if (e.chip) { const p = age < e.show && where(e); if (p) out.push({ chip: e.chip, x: p.x, y: p.y, age, life: e.show, lift: e.lift, on: e.on, alpha }); continue; }
    if (e.tx !== undefined) {
      const k = Math.min(1, age / e.life);
      out.push({ id: e.id, x: e.x + (e.tx - e.x) * k, y: e.y + (e.ty - e.y) * k, age, lift: e.lift, on: e.on, angle: spin(e.id, Math.atan2(e.ty - e.y, e.tx - e.x)), alpha });
      continue;
    }
    const p = where(e);
    if (p) out.push({ id: e.id, x: p.x + (e.ox || 0), y: p.y + (e.oy || 0), age, lift: e.lift, on: e.on, alpha });
  }
  return out;
}
