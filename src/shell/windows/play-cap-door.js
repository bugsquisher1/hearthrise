// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/play-cap-door.js — THE POPUP FOR A START THE ACCOUNT CAN'T MAKE: WHEN IT OPENS AND WHAT IT SAYS (Tyler 2026-11-01; drawn by ./play-cap.js, which comes with
// the first refusal).
//
// "Lets make that popup in the middle of the screen": at the foot of a window
// the refusal read as if mining were broken. A centered modal (the `play-cap`
// row), the death popup's frame and foot, with one answer: OK.
//
// Two reasons share it: the play cap, and the free Steam demo's end (2521-steam-demo.sql: its last Level, or the demo closed), which has its
// own title and a way to the full game's Steam page.
//
// EVERY DOOR, ONE PLACE: a gathering or bench Start, Enter, a party's Start, Hunt
// again and an alert's Start again are all asks on the account's intent ledger
// (src/session/intent-ledger.js), so the popup listens there, and no door has
// to opt in. intent-words.js playCapOf names the refusal and keeps it off the
// window's own line. The words are REFUSAL_WORDS'; a party's start also says who
// held it back. The server sends no count on purpose, so none is shown.
// ════════════════════════════════════════════════════════════════════════
import { REFUSAL_WORDS } from '../../data/refusal-words.js';
import { playCapOf, refusalText } from '../intent-words.js';
import { windowDoor } from '../window-door.js';
import { summarySheet } from '../lazy-sheet.js';

export const renderPlayCap = windowDoor('play-cap', new URL('./play-cap.js', import.meta.url).href + new URL(import.meta.url).search, (m) => m.renderPlayCap, summarySheet);

/* What this shell's popup says now, by its window manager. */
const SHOWN = new WeakMap();
/** ...read by the popup (./play-cap.js). */
export const capSaid = (wm) => SHOWN.get(wm) || { code: '', words: '', seats: '' };

/** The popup's words for a refused answer ({ code, words, seats }), or null when neither refused it. Pure. */
function playCapWords(r) {
  const code = playCapOf(r);
  return code ? { code, words: REFUSAL_WORDS[code], seats: r.error === 'not_ready' ? refusalText(r) : '' } : null;
}

/* The shell's mount: open the popup on each play-cap refusal this account's asks get. Returns the unsubscribe. */
renderPlayCap.follow = function followPlayCap(ctx, refresh) {
  const ledger = ctx.account && ctx.account.intents;
  if (!ledger || typeof ledger.subscribe !== 'function') return () => {};
  return ledger.subscribe((kind, entry) => {
    const said = kind === 'end' ? playCapWords(entry.result) : null;
    if (!said) return;
    SHOWN.set(ctx.wm, said);
    ctx.wm.open('play-cap');
    refresh('play-cap');
  });
};
