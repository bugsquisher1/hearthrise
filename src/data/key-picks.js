// ════════════════════════════════════════════════════════════════════════
// src/data/key-picks.js — WHICH KEYS A PLAYER MAY CHANGE, AND WHAT A PICK LOOKS LIKE (?ui=iron: Settings, Controls).
//
// A key belongs to a window (src/data/shell-windows.js `key`) or to one of its tabs ('shop:services', `tabKeys`). The pick is one word for every
// hero, 'inventory=k configure-action=b': only the keys that moved, so an untouched player keeps nothing. Two windows never share a key: a
// word that would make them is no pick. Display only: a key opens a window and spends nothing. PURE ESM DATA.
// ════════════════════════════════════════════════════════════════════════
import { SHELL_WINDOWS } from './shell-windows.js';

/* Enter starts a line of Chat, Esc closes, Backspace leaves a hunt and F sends a report: these never move. */
const FIXED = new Set(['enter', 'escape', 'f']);
/** Every key that may move: its owner -> the key it has until the player says otherwise. */
export const KEY_OWNERS = Object.freeze(Object.fromEntries(SHELL_WINDOWS.flatMap((/** @type {any} */ w) => [...(w.key && !FIXED.has(w.key) ? [[w.id, w.key]] : []),
  ...Object.entries(w.tabKeys || {}).map(([k, tab]) => [w.id + ':' + tab, k])])));
/** A key a window may take: a letter the hero does not walk with (WASD) and F does not hold, or one of the plain marks. A number is an action's. */
export const mayTake = (k) => /^[bceg-rt-vx-z[\];'.,/-]$/.test(k);

/** A word as { owner: key }, or null when it is no pick. Pure. */
export function keysOf(word) {
  if (typeof word !== 'string' || word.length > 600) return null;
  const out = {};
  for (const part of word ? word.split(' ') : []) {
    const at = part.indexOf('='), id = part.slice(0, at), k = part.slice(at + 1);
    if (!Object.hasOwn(KEY_OWNERS, id) || Object.hasOwn(out, id) || !mayTake(k)) return null;
    out[id] = k;
  }
  const all = Object.values(Object.assign({}, KEY_OWNERS, out));
  return new Set(all).size === all.length ? out : null;
}
/** { owner: key } as a word, the keys that stand at their own left out. Pure. */
export const wordOfKeys = (map) => Object.entries(map).filter(([id, k]) => KEY_OWNERS[id] !== k).map(([id, k]) => id + '=' + k).join(' ');

/** The pick, a word switch (src/session/player-switch.js): any word that reads as keys. */
export const KEY_PICK = Object.freeze({ field: 'keys', values: Object.freeze({ includes: (v) => keysOf(v) !== null }), initial: '' });
