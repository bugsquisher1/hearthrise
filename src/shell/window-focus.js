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
// closes it.
// keys-2 (ten minutes keyboard-only): a window that names where its player acts next (`data-hs-first`: Hunts' picked ground) gives that
// control the focus in place of its frame, so H then Enter goes hunting. A MODAL takes the focus however it opens and holds Tab: Tab and
// Shift+Tab go round its own controls, never behind it, and its close gives the focus back. A key in the HOTKEYS list that names a HUD
// control (Backspace: Leave hunt) presses it as a click does, never from a field, a held key or under a modal. It sends nothing itself.
// QA pass 14: Escape left the Bag's search for the Bag, the next Backspace started a leave nobody can take back. Such a key acts only from
// the World or the HUD (nothing focused, or a HUD control), never from inside a window, a sheet or a dialog; and a row that asks `twice`
// takes a second press inside TWICE_MS: the first one says so in its widget's status line, and Escape or any other key lets it go.
// QA pass 15: a press by MOUSE leaves the focus on its icon, a HUD control, so with the bar's stamina panel open two presses left the
// hunt. Such a key never acts while a window other than the HUD's own (Chat, `startsOpen`) is open or a popup is shown (a dialog, a
// question, a menu: the stamina panel, the icon row's menus, the float menu), however it was opened and wherever the focus stands.
// ════════════════════════════════════════════════════════════════════════
import { keyBelongsToField } from '../utils/dom.js';
import { HOTKEYS } from '../data/hunt-hud.js';
import { t } from '../render/player-text.js';

/* How long a `twice` key waits for its second press. */
const TWICE_MS = 4000;
/* Where a HUD key never acts from: a window (a sheet on a phone), a dialog over the bar, a question. */
const AWAY = '.hs-win, [role="dialog"], [role="alertdialog"]';
/* A popup shown anywhere on the page (a window's frame is a dialog too: the window manager's list judges those). */
const POPUP = '[role="dialog"]:not(.hs-win), [role="alertdialog"], [role="menu"]';

/* THE CONTROL A MOUSE OR A FINGER LEFT THE FOCUS ON (Tyler 2026-12-19: Enter right after a press on a hero's tab pressed the tab again, never opened
   Chat): by document, since that press builds a new shell. Focus moved by a key or by the game itself lets it go; a control redrawn under it keeps it. */
const HAND = new WeakMap();
const PRESSED = ['button', 'a', 'summary', 'input', '[role]'].join();
/* `el` is `was` drawn again: the same tag, first class and data-* words, one at least (a menu's line that closed is no picked hunt, WF-8) */
const words = (el) => JSON.stringify(Object.entries(el.dataset).sort());
const redrawn = (was, el) => was.tagName === el.tagName && was.classList[0] === el.classList[0] && words(was) !== '[]' && words(was) === words(el);
/* THE FOCUS THE PLAYER STEPS (Tab, an arrow, Home, End): by document, while such a key is down. The rest is put by a window that opens, a press or the page. */
const STEP = /^(Tab|Arrow.*|Home|End)$/, STEPS = new WeakMap();
/** Did the player's own step just move the focus? A tooltip opens on that focus alone. */
export const stepped = (doc) => STEPS.get(doc) === true;
/** Follow `doc`'s pointer presses and focus steps (once a document). */
export function watchHand(doc) {
  if (HAND.has(doc)) return;
  HAND.set(doc, null);
  for (const type of ['keydown', 'keyup', 'pointerdown']) doc.addEventListener(type, (e) => { STEPS.set(doc, type === 'keydown' && STEP.test(e.key)); }, true);
  doc.addEventListener('pointerdown', (e) => { HAND.set(doc, e.target && e.target.closest ? e.target.closest(PRESSED) : null); }, true);
  doc.addEventListener('keydown', (e) => { if (e.key === 'Tab') HAND.set(doc, null); }, true);
  doc.addEventListener('focusin', (e) => { const h = HAND.get(doc); if (h && h !== e.target && !h.contains(e.target)) HAND.set(doc, !h.isConnected && redrawn(h, e.target) ? e.target : null); }, true);
}
/** Is the focus on `el` only because a pointer pressed it? Then Enter is Chat's. Never in a modal, a question or a menu: there Enter answers. */
export function handHeld(el) {
  const h = el && el.ownerDocument ? HAND.get(el.ownerDocument) : null;
  return !!h && (h === el || h.contains(el)) && !el.closest('.is-modal, [role="menu"], [role="alertdialog"]');
}

/* What Tab can stop on. */
const STOPS = ['a[href]', 'button', 'input', 'select', 'textarea', 'summary', '[tabindex]'].join();

/** Tab (Shift+Tab) `e` goes round `box`'s own stops, from outside it to its first (last); false when it has none. A modal, and a
    panel that holds the keys while it is open (widgets/stamina-buy.js). */
export function tabRound(box, e) {
  const doc = box.ownerDocument, stops = Array.from(box.querySelectorAll(STOPS)).filter((x) => x.tabIndex >= 0 && !x.disabled && x.getClientRects().length > 0 && !x.closest('[inert]'));
  const n = stops.length, i = stops.indexOf(doc.activeElement);
  if (!n) return false;
  e.preventDefault();
  stops[i < 0 ? (e.shiftKey ? n - 1 : 0) : (i + (e.shiftKey ? n - 1 : 1)) % n].focus();
  return true;
}

/* A control's name in its widget, the same after a redraw: its group's icon for a line of that group's menu. */
function nameOf(el) {
  const box = el.closest('[data-hs-widget]'), at = el.closest('[data-hs-group-box]') || el;
  const a = box && ['data-hs-group-box', 'data-hs-open', 'data-hs-act'].find((k) => at.hasAttribute(k));
  return a ? '[data-hs-widget="' + box.getAttribute('data-hs-widget') + '"] [' + (a === 'data-hs-group-box' ? 'data-hs-group' : a) + '="' + at.getAttribute(a) + '"]' : null;
}

/** @param {{doc: Document, wm: any, layer: HTMLElement, boxes: HTMLElement[]}} o  boxes: where the HUD's widgets stand */
export function createWindowFocus({ doc, wm, layer, boxes }) {
  const back = new Map();   // the windows a key opened -> { el, name, win }: what had the focus before
  let known = new Set(), top = null, was = null, byKey = false, gone = [], late = null;   // late: the window whose frame has the focus until it names its first control
  const frameOf = (id) => { const w = layer.querySelector('[data-hs-win="' + id + '"]'); return w && w.closest('.hs-win'); };
  const open = (el) => !!el && el.isConnected && el !== doc.body && el.getClientRects().length > 0 && !el.disabled && !el.closest('.is-leaving, [inert]');
  const modal = () => { const id = wm.openIds().filter((i) => (wm.row(i) || {}).modal).pop(); return id ? frameOf(id) : null; };
  /* named now: the icon row is redrawn under it as the window opens */
  const here = () => { const el = doc.activeElement && doc.activeElement !== doc.body ? doc.activeElement : null, w = el && el.closest('.hs-win'); return { el, name: el && nameOf(el), win: w ? w.getAttribute('data-hs-win') : null }; };
  const firstOf = (frame) => { const el = frame.querySelector('[data-hs-first]'); return open(el) ? el : null; };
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
    was = key ? here() : { el: null, name: null, win: null };
    byKey = key;
    try { return fn(); } finally { byKey = false; }
  }
  /* Tab under a modal goes round the modal's own stops (from outside it, to its first or last). */
  function hold(e) {
    const m = e.key === 'Tab' && !e.altKey && !e.ctrlKey && !e.metaKey ? modal() : null;
    if (!m) return false;
    if (!tabRound(m, e)) take(m);
    return true;
  }
  /* The World or the HUD has the keys: nothing focused, or a control of the HUD outside every window and dialog. */
  const onWorld = (el) => !el || el === doc.body || el === doc.documentElement || (boxes.some((x) => x.contains(el)) && !el.closest(AWAY));
  /* A window that is not the HUD's own is open (a modal among them), or a popup is shown: the player is not at the World, whatever has the focus. */
  const busy = () => wm.openIds().some((id) => !(wm.row(id) || {}).startsOpen) || Array.from(doc.querySelectorAll(POPUP)).some((x) => x.getClientRects().length > 0);
  /* A `twice` key's first press: { k, line, words, timer } while it waits for the second. */
  let armed = null;
  function letGo() {
    if (!armed) return;
    clearTimeout(armed.timer);
    if (armed.line && armed.line.textContent === armed.words) armed.line.textContent = '';
    armed = null;
  }
  /* A HOTKEYS row's HUD control, pressed as a click does. */
  function press(e) {
    const k = !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !keyBelongsToField(e.target, e.key) && onWorld(e.target) ? HOTKEYS.find((h) => h.widget && h.code === e.key) : null;
    const b = k && !busy() && boxes.map((x) => x.querySelector('[data-hs-widget="' + k.widget + '"] [data-hs-act="' + k.act + '"]')).find(open);
    if (!b) return false;
    if (k.twice && (!armed || armed.k !== k)) {
      const line = b.closest('[data-hs-widget]').querySelector('[role="status"]'), words = t(k.twice);
      if (line) line.textContent = words;
      armed = { k, line, words, timer: setTimeout(letGo, TWICE_MS) };
      return true;
    }
    letGo();
    b.focus({ preventScroll: true });
    if (k.twice) b.setAttribute('data-sure', '');   // the key has asked already: this press is the answer
    b.click();
    return true;
  }
  return {
    run,
    /** A keydown the shell may take. */
    key(e, fn) {
      /* a `twice` key waiting: Escape lets it go and does nothing else; any other key lets it go and does its own work */
      if (armed && e.key !== armed.k.code) { const esc = e.key === 'Escape'; letGo(); if (esc) return true; }
      const field = e.key === 'Escape' && !e.defaultPrevented && keyBelongsToField(e.target, e.key) ? e.target.closest('.hs-win') : null;
      if (field) { take(field); return true; }
      return hold(e) || run(true, () => fn() || press(e));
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
    /** Window `id` was drawn. One whose code was still on its way when its key opened it (window-door.js) names its first control later. */
    drawn(id) {
      if (id !== late) return;
      const frame = frameOf(id), first = frame && firstOf(frame);
      if (!frame || doc.activeElement !== frame) late = null;
      else if (first) { late = null; first.focus({ preventScroll: true }); }
    },
    /** ...and after. */
    took() {
      const ids = wm.openIds(), fresh = ids.filter((id) => !known.has(id)).pop(), now = ids[ids.length - 1];
      const raised = now !== top && Array.from(known).every((id) => ids.includes(id)), id = fresh || (raised ? now : null);
      const held = !!id && !!(wm.row(id) || {}).modal, frame = (byKey || held) && id ? frameOf(id) : null;
      known = new Set(ids);
      top = now;
      if (frame) {
        if (fresh || !back.has(id)) back.set(id, byKey ? was : here());
        const first = firstOf(frame);
        if (wm.row(id).typing) { /* its field takes the caret */ } else if (first) first.focus({ preventScroll: true });
        else { take(frame); late = id; }
      } else if (gone.length) give(gone[0]);
      gone = [];
    },
  };
}
