// src/hunt-view/shells.js - a monster in its hard shell, drawn (split out to keep scene.js under its module-size cap). Six seconds of
// Thick Skin (src/data/foe-attacks.js) looked like any other slime, so nobody could tell which one to break: the shield's own bubble now
// stands on it for as long as the shell holds. Which statuses are a shell is the status row's effect key, so the next hard shell
// (Chief Coppercap's) is drawn with no edit here. PURE: the scene's events in, the records scene-fx.js draws first out.

import { STATUSES } from '../data/statuses.js';
import { EVENT_FX } from '../data/hunt-vfx.js';

const isShell = (status) => !!STATUSES[status] && STATUSES[status].key === 'hard_shell';

/** Take a `status_on` / `status_off` playing at client instant `start` into `shells`: unit -> [from, to] (client ms). A shell whose end
    never arrives (the view was away) ends by its row's own length. */
export function shellSeen(shells, ev, start) {
  if (!isShell(ev.status) || !Number.isInteger(ev.t) || !Number.isFinite(start)) return;
  if (ev.type === 'status_on') { shells.set(ev.t, [start, start + STATUSES[ev.status].durationMs]); return; }
  const held = shells.get(ev.t);
  if (held) shells.set(ev.t, [held[0], Math.min(held[1], start)]);
}

/** The bubble on each drawn unit whose shell holds at `now`, at its owner's opacity (`alphaOf(unit)`, fx-prefs.js); none on a corpse. */
export function shellsAt(shells, units, now, alphaOf) {
  return units.filter((d) => { const h = shells.get(d.unit); return !!h && now >= h[0] && now < h[1] && !d.under && alphaOf(d.unit) > 0; })
    .map((d) => ({ id: EVENT_FX.shield.fx, x: d.x, y: d.y, age: now, lift: EVENT_FX.shield.lift, on: d.id, alpha: alphaOf(d.unit) }));
}

/** The same effect on each hero of `heroes` (drawn this frame) that holds a shield now (`shieldOf(unit)` > 0), for as long as it does. A mate's was
    never drawn, so a mage under Arcane Barrier looked as bare as one without it (the owner, 2026-12-25). None on a fallen hero. */
export function shieldsOn(heroes, shieldOf, now, alphaOf) {
  return heroes.filter((d) => !d.under && shieldOf(d.unit) > 0 && alphaOf(d.unit) > 0)
    .map((d) => ({ id: EVENT_FX.shield.fx, x: d.x, y: d.y, age: now, lift: EVENT_FX.shield.lift, on: d.id, alpha: alphaOf(d.unit) }));
}
