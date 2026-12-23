// ════════════════════════════════════════════════════════════════════════
// src/shell/key-map.js — THE KEYS THIS PAGE ANSWERS NOW: the windows' own, or the player's over them (src/data/key-picks.js).
//
// play-prefs.js sets them on every repaint from the open heroes' newest pick, under ?ui=iron only. Whatever hears a key or names one reads it
// here, so the shortcut, the key caps and the lines that name a key can never disagree.
// ════════════════════════════════════════════════════════════════════════
import { KEY_OWNERS, keysOf } from '../data/key-picks.js';

let word = '', picked = {}, letters = new Map();

/** Hold the player's word; true when it is another one than before. */
export function setKeyWord(w) {
  if (w === word) return false;
  word = w; picked = keysOf(w) || {};
  letters = new Map(Object.entries(picked).map(([id, k]) => [KEY_OWNERS[id].toUpperCase(), k.toUpperCase()]));
  return true;
}
/** The key of window `row` now ('' for a window with none). */
export const keyOf = (row) => picked[row.id] || row.key || '';
/** The key now of the tab `row` opens with `own` (src/data/shell-windows.js tabKeys). */
export const tabKeyOf = (row, own) => picked[row.id + ':' + row.tabKeys[own]] || own;
/** A line that names a window's key, "Tamsin's Tally (Q)", with the key it has now. */
export const withKeys = (text) => (letters.size ? String(text).replace(/ \(([A-Z](?:, [A-Z])*)\)/g, (_, ks) => ' (' + ks.split(', ').map((k) => letters.get(k) || k).join(', ') + ')') : text);
