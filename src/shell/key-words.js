// ════════════════════════════════════════════════════════════════════════
// src/shell/key-words.js — A WINDOW'S KEY OR A MOUSE'S PRESS NAMED IN A LINE ("Tamsin's tally (Q) → Take Giant Rats"), ONLY WHERE THERE IS ONE.
//
// QA pass 9 F8: the coach named "(Q)" to a phone. A touch screen and the phone layout draw no key cap (shell.css `:root.is-touch`, the mobile
// query), so a line that names one drops it there. QA pass 10: it said "Right-click Liss's tab" to a phone, where that press is a hold.
//   keylessOn(ctx)     this screen has no keys: the touch root class (src/app/boot.js), or the phone layout
//   withoutKeys(text)  the line with every window key taken off it, by the keys the windows really have (shell-windows.js), and a hold for a right-click
// ════════════════════════════════════════════════════════════════════════
import { SHELL_WINDOWS } from '../data/shell-windows.js';
import { t } from '../render/player-text.js';

const LETTERS = SHELL_WINDOWS.map((w) => w.key).filter((k) => typeof k === 'string' && /^[a-z]$/.test(k)).map((k) => k.toUpperCase()).join('');
const KEY = new RegExp(' \\([' + LETTERS + '](?:, [' + LETTERS + '])*\\)', 'g');

/** The line with no window key in it, and no right-click. Pure. */
export const withoutKeys = (text) => String(text).replace(KEY, '').replace(t('coach.press_mouse'), t('coach.press_touch'));

/** Does this screen have no keys to name? */
export function keylessOn(ctx) {
  const root = ctx && ctx.doc ? ctx.doc.documentElement : null;
  return !!(root && root.classList && root.classList.contains('is-touch')) || !!(ctx && typeof ctx.isPhone === 'function' && ctx.isPhone());
}
