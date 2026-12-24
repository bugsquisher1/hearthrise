// ════════════════════════════════════════════════════════════════════════
// src/shell/hero-keys.js — SHIFT AND A NUMBER SHOWS THAT HERO (four-hero review 2026-12-24: every change of hero was a trip of the mouse to the top corner).
//
//   heroKey(ev, doc)   Shift+1 presses the strip's first hero, Shift+2 the second, as they stand on screen (../app/character-strip.js), so the open windows
//                      stay open on the next hero as after a click. True when it was one of those keys and a hero stands there.
//   heroKeyWord(n)     "Shift+2", what the hero's hover says
//
// A number alone is an action's (../data/key-picks.js). The key is read by where it sits (ev.code), so a layout whose Shift+2 is @ or " answers too.
// Display only: only the screen moves.
// ════════════════════════════════════════════════════════════════════════
import { SHELL_WINDOWS } from '../data/shell-windows.js';
import { t } from '../render/player-text.js';
import { keyBelongsToField } from '../utils/dom.js';

export const heroKeyWord = (n) => t('heroes.strip_key', { n });

/* A window over all the others (a `modal` row: Configure Action, Defeated) shuts when the hero changes, so a key lost what was picked in it: it waits */
const COVERS = SHELL_WINDOWS.filter((w) => 'modal' in w && w.modal === true).map((w) => '.hs-win[data-hs-win="' + w.id + '"]:not(.is-leaving)').join();

export function heroKey(ev, doc) {
  const at = /^(?:Digit|Numpad)([1-9])$/.exec(ev.code || '');
  if (!at || !ev.shiftKey || ev.ctrlKey || ev.metaKey || ev.altKey || ev.repeat || ev.isComposing || keyBelongsToField(ev.target, ev.key)) return false;
  if (doc.querySelector(COVERS)) return false;
  const tab = doc.querySelectorAll('.char-strip .char-tab, .char-strip .char-unopened')[Number(at[1]) - 1];
  if (!tab) return false;
  tab.click();
  return true;
}
