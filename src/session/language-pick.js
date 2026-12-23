// ════════════════════════════════════════════════════════════════════════
// src/session/language-pick.js — THE LANGUAGE FOLLOWS THE PLAYER.
//
// The pick lives in two places: on the device (src/platform/language.js, read before anything is drawn and before anyone has
// signed in) and in every hero's residue (field `language`, a word switch: src/session/player-switch.js), which the account
// brings to any device. Both carry when they were made and the NEWER one counts:
//   a hero holds a newer one    the device keeps it, and the page reloads when it is not the one it was drawn in
//   the device's is newer       (picked on the sign-in screen) every open hero is given it
// A pick stamped ahead of the clock (made on a device whose clock is fast) does not undo a press made here: the press is stamped after it.
// What an account's language set on this device (at 1) is no press, and is told to no hero.
// So a pick is settled after at most one reload. Display only: nothing reads it to gate or spend.
//
//   languageStep(heroes, page, now)   { keep, at, reload } | { tell, at } | null. Pure
//   followLanguage(win)          watch every hero the page opens
// ════════════════════════════════════════════════════════════════════════
import { LANGUAGE_PICK } from '../data/lang.js';
import { switchWord } from './player-switch.js';
import { observeSessions } from './session-observers.js';
import { serverNowOf } from './hunt-sections.js';

/* Whether a hero still holds an older pick, or none. */
const lacks = (cs, at) => { const p = switchWord([cs], LANGUAGE_PICK); return !p || p.at < at; };

/** What the newest pick asks of the page; `page`: { code, at } (window.HearthriseLanguage). Null while no hero has been read. */
export function languageStep(heroes, page, now = Date.now()) {
  const read = heroes.filter((cs) => cs && cs.record);
  if (!read.length) return null;
  const held = switchWord(read, LANGUAGE_PICK);
  if (held && page.at > 1 && held.v !== page.code && held.at > now + 60000 && held.at > page.at) return { tell: page.code, at: held.at + 1 };
  if (held && held.at > page.at) return { keep: held.v, at: held.at, reload: held.v !== page.code };
  if (page.at > 1 && read.some((cs) => lacks(cs, page.at))) return { tell: page.code, at: page.at };
  return null;
}

/** Follow the pick for every hero the page opens from now on. */
export function followLanguage(win) {
  const page = win.HearthriseLanguage;
  if (!page) return;
  const heroes = new Set();
  let leaving = false, telling = false;
  const settle = () => {
    /* a press in the game is stamped by the server's clock: on a device whose own runs slow it read as a pick from the future, and the language
       changed once and never again (town review T141) */
    const all = Array.from(heroes), step = leaving || telling ? null : languageStep(all, page, Math.max(Date.now(), ...all.map((cs) => serverNowOf(cs) || 0)));
    if (!step) return;
    if (step.tell) {
      if (step.at > page.at) page.keep(step.tell, step.at);
      telling = true;   // each hero's change is heard here too
      for (const cs of heroes) if (cs.record && lacks(cs, step.at)) cs.setResidue(LANGUAGE_PICK.field, { v: step.tell, at: step.at });
      telling = false;
      return;
    }
    const kept = page.keep(step.keep, step.at);
    if (!step.reload || !kept) return;
    leaving = true;
    /* the press itself is on its way to the account first; the device holds it either way */
    const sent = Promise.all(all.map((cs) => Promise.resolve(cs.flushResidue()).catch(() => false)));
    Promise.race([sent, new Promise((r) => win.setTimeout(r, 1500))]).then(() => win.location.reload());
  };
  observeSessions((cs) => {
    heroes.add(cs);
    cs.subscribe((_, why) => { if (why === 'closed') heroes.delete(cs); else settle(); });
  });
}
