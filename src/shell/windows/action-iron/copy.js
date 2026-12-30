// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/action-iron/copy.js — CONFIGURE ACTION'S UNSAVED CHANGES (?ui=iron): THE WHOLE BAR, SAVED AT ONCE.
//
// Supplies' rule (owner 2026-12-22: "should be a save button here, clicking the x isn't intuitive"; widgets/iron-draft.js):
//   while the window is open every press edits a copy of the bar, whichever slot is open; the bar itself, and the fight, keep the server's
//   Save          sends the whole bar as ONE intent and closes the window on the server's yes; a refusal opens the slot it names
//   Closing       with nothing changed it closes; with changes it stays (bar-draft.js mayShutSlot), and Save and Discard stand beside Unsaved Changes
// The copy stands where Loadouts' does (bar-draft.js HOST), so a slot is read and written the one way; a page of Loadouts, or the Action Bar opening a slot,
// clears it there, and it is back at the next patch (KEPT). It lives in memory only: a reload or another loadout in use starts from the server's bar.
// ════════════════════════════════════════════════════════════════════════
import { settingsOf } from '../../../session/hunt-sections.js';
import { closeSlot, draftOf, hosted, openOther, openSlotIn, sendBar, serverBar, slotForSave } from '../../bar-draft.js';

/* CharacterSession -> its copy, until it is saved or discarded */
const KEPT = new WeakMap();

/* a slot as the window would save it untouched, so opening one is no change */
const keyOf = (w) => (w ? JSON.stringify(slotForSave({ ...w, join: 'and' })) : '');

function copyOf(cs) {
  const preset = settingsOf(cs).preset;
  let bar = serverBar(cs), was = bar.map(keyOf), seen = settingsOf(cs).slots;
  const host = {
    bar: () => bar.slice(),
    set: () => settingsOf(cs),
    write: (i, slot) => { bar[i] = slot; },
    move: (i, j) => { [bar[i], bar[j]] = [bar[j], bar[i]]; },
    after: () => {},
    changed: () => bar.some((w, i) => keyOf(w) !== was[i]),
    /* The server's bar moved while the window is open (a drag on the Action Bar, a Save in Supplies): a slot not changed here takes what it holds now.
       False when it is another loadout's bar, which this copy is not of. */
    follow: () => {
      const set = settingsOf(cs), s = draftOf(cs);
      if (!set || set.slots === seen) return true;
      if (set.preset !== preset) return false;
      seen = set.slots;
      const kept = bar.map((w, i) => keyOf(w) !== was[i]), now = serverBar(cs), open = s.open !== null && !kept[s.open] && keyOf(now[s.open]) !== was[s.open];
      bar = now.map((w, i) => (kept[i] ? bar[i] : w));
      was = now.map(keyOf);
      if (open) openOther(cs, s.open);
      return true;
    },
    drop: () => { KEPT.delete(cs); },
    send: async (repaint, onOk) => {
      const s = draftOf(cs), done = () => { host.drop(); closeSlot(cs); onOk(); };
      if (!host.changed()) { done(); return; }
      const r = await sendBar(cs, bar.slice(), repaint, done);
      if (r.ok || !Number.isInteger(r.slot) || r.slot === s.open || hosted(cs) !== host) return;
      const { error, msg } = s;
      openOther(cs, r.slot);
      Object.assign(s, { error, msg });
      repaint();
    },
  };
  return host;
}

/** The copy the window edits, taken as it opens and kept up with the server; null while it is a page of Loadouts (`paged`), which has a copy of its own.
    That one is let go of once the window stands by itself: left by Back, it was edited unseen. */
export function holdCopy(cs, paged) {
  const s = draftOf(cs), h = hosted(cs);
  let was = KEPT.get(cs);
  if (paged && h && h !== was) return null;
  if (was && was.follow()) { if (h === was) return h; } else was = copyOf(cs);
  KEPT.set(cs, was);
  openSlotIn(cs, s.open, was, s.tab, s.grp);
  return was;
}
