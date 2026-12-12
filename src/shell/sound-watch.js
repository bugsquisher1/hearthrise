// ════════════════════════════════════════════════════════════════════════
// src/shell/sound-watch.js — WHAT THE SHELL'S PRESSES SOUND LIKE (src/data/sounds.js; the hunt's own are src/hunt-view/sound-cues.js).
//
//   mountSoundWatch(win, account)   makes the page's player (src/render/sound.js) with the player's switches as its level,
//                                   and hears the account's asks (src/session/intent-ledger.js) and presses:
//     a press on a control          click (a button, tab, link or summary that is not disabled)
//     an ask accepted               its INTENT_SOUNDS row (buy, sell, work, loot)
//     an ask the server refused     refuse, only for an ask a press started (PRESS_MS after it): a background read
//                                   the player never asked for is silent. A closed session or a bad local ask is quiet.
//   soundLevelOf(heroes)            PURE: { on, volume } from the player's two switches, the newest pick any open hero holds
// Display only: nothing here gates, spends or writes a number (CLAUDE.md §6).
// ════════════════════════════════════════════════════════════════════════
import { SOUND_ON, SOUND_VOLUME, INTENT_SOUNDS, REFUSE_QUIET } from '../data/sounds.js';
import { switchOn, switchValue } from '../session/player-switch.js';
import { mountSoundPlayer, playSound } from '../render/sound.js';

export const PRESS_MS = 1500;
const CONTROL = 'button, [role="button"], [role="tab"], summary, a[href]';

/** { on, volume } for these open heroes (an empty list: the defaults). */
export function soundLevelOf(heroes) {
  const hs = Array.isArray(heroes) ? heroes : [];
  return { on: switchOn(hs, SOUND_ON), volume: switchValue(hs, SOUND_VOLUME) };
}

/** The sound an ask's settle plays, or null. `pressed`: a press started it. Pure. */
export function askSoundOf(entry, pressed) {
  if (!entry) return null;
  const r = entry.result || {};
  if (r.ok) return INTENT_SOUNDS[entry.verb] || null;
  return pressed && !REFUSE_QUIET.includes(r.error) ? 'refuse' : null;
}

/** @returns {{ destroy(): void }} */
export function mountSoundWatch(win, account) {
  mountSoundPlayer(win, () => soundLevelOf(account && typeof account.characters === 'function' ? account.characters() : []));
  const doc = win.document;
  let pressedAt = -Infinity;
  const pressedAsks = new Set();
  const onClick = (e) => {
    pressedAt = Date.now();
    const t = e.target && e.target.closest ? e.target.closest(CONTROL) : null;
    if (t && !t.disabled && t.getAttribute('aria-disabled') !== 'true') playSound('click');
  };
  const onKey = (e) => { if (e.key === 'Enter' || e.key === ' ') pressedAt = Date.now(); };
  doc.addEventListener('click', onClick, true);
  doc.addEventListener('keydown', onKey, true);
  const off = account && account.intents && typeof account.intents.subscribe === 'function'
    ? account.intents.subscribe((kind, entry) => {
      if (kind === 'begin') { if (Date.now() - pressedAt <= PRESS_MS) pressedAsks.add(entry.id); return; }
      const pressed = pressedAsks.delete(entry.id);
      const id = askSoundOf(entry, pressed);
      if (id) playSound(id);
    })
    : () => {};
  return {
    destroy() { off(); doc.removeEventListener('click', onClick, true); doc.removeEventListener('keydown', onKey, true); },
  };
}
