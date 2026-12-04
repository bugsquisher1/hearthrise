// ════════════════════════════════════════════════════════════════════════
// src/shell/window-focus.js — A WINDOW A KEY OPENS TAKES THE FOCUS, AND GIVES IT BACK AS IT CLOSES.
//
// QA pass 13: a window opened by its key took no focus, so it stood 51 to 61 Tabs away. Opened or raised by a key, or by a press
// a key made (a click with no pointer: Enter or Space on an icon, a link, a menu's line), the window's FRAME takes the focus: a reader
// says its name (window-head.js paintHead keeps it), its band and its body are the next Tabs, and every shortcut and the walk keys
// still work, since no field holds them. It is a stop only while it holds the focus. A typing row (Chat) keeps its own caret
// (window-manager.js takeCaret). A pointer moves no focus: a press there stays where the hand is. However it closes, while the focus
// is in it, the focus goes back to what had it: that control, as redrawn (the icon row is rebuilt), else the window that control
// stood in, else to nothing, so Enter is Chat's again. Escape in a window's text field leaves the field for its window; the next one
// closes it. Display only: it opens, closes and sends nothing.
// ════════════════════════════════════════════════════════════════════════
import { keyBelongsToField } from '../utils/dom.js';

/* A control's name in its widget, the same after a redraw: its group's icon for a line of that group's menu. */
function nameOf(el) {
  const box = el.closest('[data-hs-widget]'), at = el.closest('[data-hs-group-box]') || el;
  const a = box && ['data-hs-group-box', 'data-hs-open', 'data-hs-act'].find((k) => at.hasAttribute(k));
  return a ? '[data-hs-widget="' + box.getAttribute('data-hs-widget') + '"] [' + (a === 'data-hs-group-box' ? 'data-hs-group' : a) + '="' + at.getAttribute(a) + '"]' : null;
}

/** @param {{doc: Document, wm: any, layer: HTMLElement}} o */
export function createWindowFocus({ doc, wm, layer }) {
  const back = new Map();   // the windows a key opened -> { el, name, win }: what had the focus before
  let known = new Set(), top = null, was = null, byKey = false, gone = [];
  const frameOf = (id) => { const w = layer.querySelector('[data-hs-win="' + id + '"]'); return w && w.closest('.hs-win'); };
  const open = (el) => !!el && el.isConnected && el !== doc.body && el.getClientRects().length > 0 && !el.disabled && !el.closest('.is-leaving');
  function take(frame) {
    frame.tabIndex = -1;
    frame.addEventListener('blur', () => frame.removeAttribute('tabindex'), { once: true });
    frame.focus({ preventScroll: true });
  }
  function give({ el, name, win }) {
    const to = [el, name && doc.querySelector(name)].find(open), frame = win && wm.isOpen(win) ? frameOf(win) : null;
    if (to) to.focus({ preventScroll: true });
    else if (frame) take(frame);
    else if (doc.activeElement) doc.activeElement.blur();
  }
  /** Run `fn`; `key`: a key asked for it. */
  function run(key, fn) {
    /* named now: the icon row is redrawn under it as the window opens */
    const el = key && doc.activeElement !== doc.body ? doc.activeElement : null, w = el && el.closest('.hs-win');
    was = { el, name: el && nameOf(el), win: w ? w.getAttribute('data-hs-win') : null };
    byKey = key;
    try { return fn(); } finally { byKey = false; }
  }
  return {
    run,
    /** A keydown the shell may take. */
    key(e, fn) {
      const field = e.key === 'Escape' && !e.defaultPrevented && keyBelongsToField(e.target, e.key) ? e.target.closest('.hs-win') : null;
      if (field) { take(field); return true; }
      return run(true, fn);
    },
    /** The windows moved, before the frames are painted: which of them closed with the focus in them. */
    left() {
      const now = new Set(wm.openIds());
      gone = Array.from(known).filter((id) => !now.has(id) && back.has(id)).map((id) => {
        const at = back.get(id), f = frameOf(id);
        back.delete(id);
        return f && f.contains(doc.activeElement) ? at : null;
      }).filter(Boolean);
    },
    /** ...and after. */
    took() {
      const ids = wm.openIds(), fresh = ids.filter((id) => !known.has(id)).pop(), now = ids[ids.length - 1];
      const raised = now !== top && Array.from(known).every((id) => ids.includes(id)), id = fresh || (raised ? now : null), frame = byKey && id ? frameOf(id) : null;
      known = new Set(ids);
      top = now;
      if (frame) {
        if (fresh || !back.has(id)) back.set(id, was);
        if (!wm.row(id).typing) take(frame);
      } else if (gone.length) give(gone[0]);
      gone = [];
    },
  };
}
