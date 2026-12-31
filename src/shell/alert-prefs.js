// ════════════════════════════════════════════════════════════════════════
// src/shell/alert-prefs.js — WHICH ALERT KINDS A CHARACTER SHOWS.
//
// A character's `alerts` residue (src/session/residue.js, display state, never the server's): `off`, the kinds its player switched
// off in the old interface's All characters (windows/characters.js), and `seen`, the ids its lines were told under (the alert centre's, alerts.js).
// Split out of alerts.js to keep it one job (tests/client-module-size.mjs MS-1).
// ════════════════════════════════════════════════════════════════════════
import { ALERT_INDEX } from '../data/alerts.js';
import { ALERT_PICKS } from '../data/play-switches.js';
import { switchOn } from '../session/player-switch.js';
import { uiIron } from '../render/ui-skin.js';

/** This character's `alerts` residue, or {} when it has none. */
export const alertsResidueOf = (cs) => {
  const r = cs?.record?.residue?.alerts;
  return r && typeof r === 'object' ? r : {};
};

/** Is this kind on for every hero (Settings, Alerts)? `heroes`: the account's open ones. A kind with no pick of its own is. */
export const alertPicked = (heroes, kind) => { const p = ALERT_PICKS.find((x) => x.kinds.includes(kind)); return !p || switchOn(heroes, p); };

/** Which kinds this character shows (every kind unless its residue switched it off, or the player did for every hero: `heroes`). */
export function alertShown(cs, kind, heroes = [cs]) {
  /* the new interface has one set of alerts for the account (Settings, Alerts; Tyler, 2026-12-31): what one hero's own list once switched off no longer holds there */
  const off = uiIron(globalThis.document) ? null : alertsResidueOf(cs).off;
  return !(Array.isArray(off) && off.includes(kind)) && alertPicked(heroes, kind);
}

/** FINDS OF ONE RARITY, ONE CARD (2026-12-26 for Seals; opened Rares, and on a phone, since 2026-12-29): the finds that stand as one, "Rare Seal ×3" or
    "Rare Drops ×4", with the heroes who found them, or null for a line of its own. A Signature always stands alone. */
export const findGroup = (a) => (a.find && a.piece && a.piece.rarity !== 'signature' ? (a.piece.unopened ? 'seal|' : 'find|') + a.piece.rarity : null);

/** The lines that leave with `a`: finds shown as one card (findGroup); in the new interface all those shown as one line with it (data/alerts.js `merge`), else itself. "Tamsin paid
    18,800 gp to 4 heroes" read "9,400 gp to 2 heroes" half a minute later, as its lines ran out one by one (town review 2026-12-23, T125). */
export function partsOf(list, a) {
  const find = findGroup(a);
  if (find) return list.filter((o) => findGroup(o) === find);
  const k = ALERT_INDEX[a.kind];
  return k && k.merge && uiIron(globalThis.document) ? list.filter((o) => o.kind === a.kind && o.take === a.take) : [a];
}

/** The record's residue with one kind switched on or off (display state only). */
export function setAlertShown(cs, kind, on) {
  if (!ALERT_INDEX[kind]) return false;
  const r = alertsResidueOf(cs);
  const off = new Set(Array.isArray(r.off) ? r.off : []);
  if (on) off.delete(kind); else off.add(kind);
  return cs.setResidue('alerts', { off: Array.from(off), seen: Array.isArray(r.seen) ? r.seen : [] });
}
