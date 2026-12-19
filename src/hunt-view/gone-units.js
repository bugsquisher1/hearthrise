// src/hunt-view/gone-units.js — THE MONSTERS A SWING TOOK OUT OF THE WORLD WITH NO DEATH (Tyler 2026-12-19, "i'm still seeing old dead mobs").
//
// On the Danger scale a pack pulled at another step's size is stood up again as new units and the old ones are dropped (pull-cycle.js fitPull),
// and a boss's add leaves on a reset (leash.js). No event says so, so the playback kept each one standing at full health, a second pack in the
// party's fight. The live engine holds the world on both sides of the swing, so it can name them.

const isMon = (u) => u.side === 'mon';

/**
 * Every monster of the world before a swing, or placed by its track, that the world after it no longer holds: [{ u, atMs }], `atMs` the instant
 * of the swing's pull (the one a pack is re-formed at), else its end. One killed is in here too once its corpse is cleared: the timeline knows
 * its kill and leaves it to the scene (timeline.js T16).
 * @param {{id: number, side: string}[]} before
 * @param {{id: number, side: string}[]} after
 * @param {{u: number}[]} track
 * @param {{type: string, atMs: number}[]} events
 * @param {number} endMs
 */
export function goneOf(before, after, track, events, endMs) {
  const here = new Set(after.map((u) => u.id)), heroes = new Set(before.concat(after).filter((u) => !isMon(u)).map((u) => u.id));
  const out = new Set(before.filter(isMon).map((u) => u.id).concat(track.map((s) => s.u)).filter((id) => !here.has(id) && !heroes.has(id)));
  const pull = events.find((e) => e.type === 'pull');
  return [...out].map((u) => ({ u, atMs: pull ? pull.atMs : endMs }));
}
