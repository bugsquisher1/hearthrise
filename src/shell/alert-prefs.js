// ════════════════════════════════════════════════════════════════════════
// src/shell/alert-prefs.js — WHICH ALERT KINDS A CHARACTER SHOWS.
//
// A character's `alerts` residue (src/session/residue.js, display state, never the server's): `off`, the kinds its player switched
// off in All characters (windows/characters.js), and `seen`, the ids its lines were told under (the alert centre's, alerts.js).
// Split out of alerts.js to keep it one job (tests/client-module-size.mjs MS-1).
// ════════════════════════════════════════════════════════════════════════
import { ALERT_INDEX } from '../data/alerts.js';
import { ALERT_PICKS } from '../data/play-switches.js';
import { switchOn } from '../session/player-switch.js';

/** This character's `alerts` residue, or {} when it has none. */
export const alertsResidueOf = (cs) => {
  const r = cs?.record?.residue?.alerts;
  return r && typeof r === 'object' ? r : {};
};

/** Is this kind on for every hero (Settings, Alerts)? `heroes`: the account's open ones. A kind with no pick of its own is. */
export const alertPicked = (heroes, kind) => { const p = ALERT_PICKS.find((x) => x.kinds.includes(kind)); return !p || switchOn(heroes, p); };

/** Which kinds this character shows (every kind unless its residue switched it off, or the player did for every hero: `heroes`). */
export function alertShown(cs, kind, heroes = [cs]) {
  const off = alertsResidueOf(cs).off;
  return !(Array.isArray(off) && off.includes(kind)) && alertPicked(heroes, kind);
}

/** The record's residue with one kind switched on or off (display state only). */
export function setAlertShown(cs, kind, on) {
  if (!ALERT_INDEX[kind]) return false;
  const r = alertsResidueOf(cs);
  const off = new Set(Array.isArray(r.off) ? r.off : []);
  if (on) off.delete(kind); else off.add(kind);
  return cs.setResidue('alerts', { off: Array.from(off), seen: Array.isArray(r.seen) ? r.seen : [] });
}
