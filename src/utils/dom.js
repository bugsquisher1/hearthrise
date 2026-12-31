// ============================================================
// src/utils/dom.js — the one HTML escaper every renderer shares, and the one
// rule for who owns a key press, and the one way to copy text. Zero-dependency and side-effect-free.
// ============================================================

/* The inputs a player TYPES into (a checkbox, a range or a button is not one). */
const TEXT_TYPES = new Set(['', 'text', 'search', 'email', 'password', 'number', 'tel', 'url']);

/**
 * THE ONE KEY RULE (Tyler 10-18: "WASD stops working when a menu panel is
 * open... it must only stop while a text input has focus"). True when a key
 * press belongs to the focused element `t` and not to the game (the World's
 * walk keys, the windows' shortcut letters): a text field, a text area or an
 * editable box takes every key; a focused select takes only the arrows, which
 * change its value. An open window, a focused button, pocket or checkbox never
 * takes a key. Reads only tagName / type / isContentEditable, so a plain object
 * stands in for an element in a test.
 * @param {object|null} t   the event's target
 * @param {string} [key]    KeyboardEvent.key or .code
 */
export function keyBelongsToField(t, key) {
  if (!t) return false;
  if (t.isContentEditable) return true;
  const tag = String(t.tagName || '').toLowerCase();
  if (tag === 'textarea') return true;
  if (tag === 'select') return /^Arrow/.test(String(key || ''));
  if (tag !== 'input') return false;
  const type = String(t.type != null ? t.type : (typeof t.getAttribute === 'function' && t.getAttribute('type')) || '').toLowerCase();
  return TEXT_TYPES.has(type);
}

/* The keys that move within a one-stop group, as a step: a whole row for Up and Down, the ends for Home and End. */
const ROVE = Object.freeze({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: 'up', ArrowDown: 'down', Home: 'first', End: 'last' });

/**
 * ROVING FOCUS (QA pass 14: the hero step's 64 colors were 64 Tabs): a group of `n` choices laid `cols` to a row is ONE Tab stop, and the
 * arrows move inside it. The index key `key` moves to from `at`, `at` itself at an edge, or -1 for a key that is not a move. Pure.
 * @param {string} key  KeyboardEvent.key
 * @param {number} at
 * @param {number} n
 * @param {number} cols
 */
export function roveStep(key, at, n, cols) {
  const s = Object.prototype.hasOwnProperty.call(ROVE, key) ? ROVE[key] : null;
  if (s === null) return -1;
  const to = s === 'first' ? 0 : s === 'last' ? n - 1 : s === 'up' ? at - cols : s === 'down' ? at + cols : at + s;
  return to >= 0 && to < n ? to : at;
}

/**
 * Escape characters that have special meaning in HTML so that
 * untrusted text can be safely interpolated into innerHTML.
 *
 * @param {*} s — coerced to string. `null`/`undefined` → empty string.
 * @returns {string}
 */
export function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
}

/**
 * Copy `value`: the clipboard, else the browser's copy of a selection (inside itch.io's frame the clipboard is refused). `el` is the field or the
 * element that shows it, left selected so the player can copy it by hand.
 * @returns {Promise<'copied'|'selected'>}
 */
export async function copyText(win, el, value) {
  const select = () => {
    if (typeof el.select === 'function') { el.focus({ preventScroll: true }); el.select(); return; }
    const s = win.getSelection(), r = win.document.createRange();
    r.selectNodeContents(el); s.removeAllRanges(); s.addRange(r);
  };
  try { await win.navigator.clipboard.writeText(value); select(); return 'copied'; } catch (e) { /* no permission, or no clipboard here: next way */ }
  select();
  try { return win.document.execCommand('copy') ? 'copied' : 'selected'; } catch (e) { return 'selected'; }
}
