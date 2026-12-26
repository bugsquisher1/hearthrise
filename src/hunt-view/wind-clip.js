// src/hunt-view/wind-clip.js - A MONSTER THAT WINDS UP WITH ITS WHOLE BODY: IT REARS, IT STRIKES, OR IT REELS.
//
// A slow attack (src/data/monster-spells.js, a `spell` event) marks its ground for seconds while the monster stood breathing. A sprite drawn with
// a `windup` clip now plays it, so a player sees the blow coming in the body and not only on the floor (the Gnawler, the first boss anyone
// interrupts). PURE: the scene's own `spell` and `spell_end` events in (scene.js), one frame out. Nothing here decides anything:
//   W1 it rears as the wind-up starts and HOLDS to the landing, its last two drawings trading places, so a held pose still lives.
//   W2 the strike (`lunge`) lands its blow frame on the landing instant, hit or miss: the end says `landed` even when everyone stepped clear.
//   W3 ended by a hero (`interrupted`, `countered`), it plays `stagger` from that instant. An end the view never got stops graceMs after its landing.
//   W4 the whole of it faces the way the attack was aimed when it began (dx, dy), as its mark does; an attack aimed nowhere keeps the unit's facing.
//   W5 a sprite with no `windup` clip answers null and plays what it always did.

import { clipFacing, asDirDiag } from './clip-hook.js';
import { facingOf } from './scene-pose.js';

export const WIND = Object.freeze({ windup: 'windup', strike: 'lunge', broken: 'stagger', holdMs: 240, graceMs: 1000 });
const HERO_ENDED = new Set(['interrupted', 'countered', 'parried']);

/** Take a `spell` or `spell_end` playing at client instant `start` into `winds`: unit -> { hx, hy, start, lands, end, why }. */
export function windSeen(winds, ev, start) {
  if (!Number.isInteger(ev.u) || !Number.isFinite(start)) return;
  if (ev.type === 'spell') { if (ev.ms > 0) winds.set(ev.u, { hx: ev.dx || 0, hy: ev.dy || 0, start, lands: start + ev.ms, end: null, why: null }); return; }
  const w = winds.get(ev.u);
  if (w && w.end === null) winds.set(ev.u, { ...w, end: start, why: ev.why });
}

/** The frame unit `u` (drawn as sprite `id`, standing in facing `f`) shows of its wind-up at `now`, or null: { anim, frame, dir, diag }.
 * @returns {{ anim: string, frame: number, dir?: string, diag?: string, recoil?: number[] } | null} */
export function windAt(winds, book, u, id, now, f) {
  const w = winds.get(u), anims = w && now >= w.start ? (book.sprite(id) || {}).anims || {} : null;
  if (!w || !anims || !anims[WIND.windup]) return null;
  const face = w.hx || w.hy ? Object.assign({ hx: w.hx, hy: w.hy }, facingOf(w.hx, w.hy)) : f;
  const show = (name, i, hold) => {
    const c = anims[name], d = c && clipFacing(c.dirs, face.dir, face.diag, 1, face.hx, face.hy), n = d ? book.frames(id, name, d) : 0;
    if (!n || i < 0 || (i >= n && !hold)) return null;
    /* W1: past its last drawing the pose is held on the last two, turn about */
    const frame = i < n ? i : n < 2 ? 0 : n - 1 - (Math.floor(((i - n) * 1000) / c.fps / WIND.holdMs) % 2);
    return Object.assign({ anim: name, frame }, asDirDiag(d));
  };
  const at = (name, from) => (anims[name] ? Math.floor(((now - from) * anims[name].fps) / 1000) : -1);
  if (w.end !== null && now >= w.end && w.why !== 'landed') return HERO_ENDED.has(w.why) ? show(WIND.broken, at(WIND.broken, w.end), false) : null;
  const s = anims[WIND.strike], from = s ? w.lands - ((s.hit || 0) * 1000) / s.fps : w.lands;
  if (now >= from) { if (w.end === null && now > w.lands + WIND.graceMs) return null; const hit = show(WIND.strike, at(WIND.strike, from), false); if (hit || now >= w.lands) return hit; }
  return show(WIND.windup, at(WIND.windup, w.start), true);
}
