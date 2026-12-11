// ════════════════════════════════════════════════════════════════════════
// src/shell/alert-prefs.js — WHICH ALERT KINDS A CHARACTER SHOWS.
//
// A character's `alerts` residue (src/session/residue.js, display state, never the server's): `off`, the kinds its player switched
// off in All characters (windows/characters.js), and `seen`, the ids its lines were told under (the alert centre's, alerts.js).
// Split out of alerts.js to keep it one job (tests/client-module-size.mjs MS-1).
// ════════════════════════════════════════════════════════════════════════
import { ALERT_INDEX } from '../data/alerts.js';

/** This character's `alerts` residue, or {} when it has none. */
export const alertsResidueOf = (cs) => {
  const r = cs?.record?.residue?.alerts;
  return r && typeof r === 'object' ? r : {};
};

/** Which kinds this character shows (every kind unless its residue switched it off). */
export function alertShown(cs, kind) {
  const off = alertsResidueOf(cs).off;
  return !(Array.isArray(off) && off.includes(kind));
}

/** The record's residue with one kind switched on or off (display state only). */
export function setAlertShown(cs, kind, on) {
  if (!ALERT_INDEX[kind]) return false;
  const r = alertsResidueOf(cs);
  const off = new Set(Array.isArray(r.off) ? r.off : []);
  if (on) off.delete(kind); else off.add(kind);
  return cs.setResidue('alerts', { off: Array.from(off), seen: Array.isArray(r.seen) ? r.seen : [] });
}
