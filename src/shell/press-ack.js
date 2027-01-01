// ════════════════════════════════════════════════════════════════════════
// src/shell/press-ack.js — EVERY PRESS ANSWERS AT ONCE.
//
// One page-level mechanism for every control that sends the server something
// (tracker r20): the shell's windows and widgets, the player menu, the
// characters screen, hero creation, chat. A control never has to opt in.
//
//   a PRESS       a click, change, drop or Enter on a control (a button, a
//                 field, a menu item, any [data-hs-act]) is noted, in the
//                 capture phase, before the control's own handler runs;
//   BINDING       an ask that starts in the intent ledger (src/session/
//                 intent-ledger.js) while the press's own event is still being
//                 handled (the same task and its microtasks), or while an ask
//                 it already holds is in flight or just settled (a chain:
//                 settle the town activity, then enter), belongs to that press;
//                 a debounced or background ask that starts later never does;
//   PENDING       from the first bound ask, in the same frame as the press, the
//                 control carries `is-sending` and aria-busy="true", and a
//                 second click on it is swallowed (one intent per press);
//   THE ACK       when every bound ask has settled (its answer AND the re-read
//                 envelope), the pending state goes; a refusal leaves
//                 `is-refused` on the control for REFUSED_MS. Its words are the
//                 component's own message line (refusalText), never a guess,
//                 and that line, refusal or result, never covers the control
//                 (clearOfAnswer): the next press of a stack lands on the stack;
//   A QUESTION    takes a press of its own (QA pass 10 F15: a double-click on
//                 Enter asked and answered it, and a hero went in under a
//                 warning nobody read). The rest of a double-click, and a held
//                 Enter key, is swallowed when the control reads other words
//                 than at the gesture's first press ("Enter" to "Enter
//                 anyway"; a count or a price that moved is not a question),
//                 or lands on a confirm that opened under the pointer;
//   ...IN VIEW    a confirm a press opened stands where the hand is: its
//                 window's scroll box brings it into view (askInView, QA pass
//                 16: the bag's "Sell for 5,258 gp" opened under the fold at
//                 1280x720, and the press looked dead).
//
// Display state only: it predicts no number and gates nothing the server owns
// (CLAUDE.md §6); the control's own disabled state stays the component's.
// ════════════════════════════════════════════════════════════════════════

/* What counts as a control: the element a press lands on, walked up from the event target. */
const CONTROL = 'button, select, input, textarea, [data-hs-act], [role="button"], [role="menuitem"], [role="tab"]';
/* How long the refused mark stays on a control. */
export const REFUSED_MS = 1600;
const PRESS_EVENTS = Object.freeze(['click', 'change', 'drop', 'keydown']);
/* A confirm's own box (the windows' .hw-confirm and their like). */
const CONFIRM = '[role="alertdialog"], [class*="confirm"]';
/* What a button asks or does, in its words: never its figures (a stepper, a stack's count, a total). */
const wordsOf = (el) => (el.tagName === 'BUTTON' ? el.textContent.replace(/[\d.,\s]+/g, ' ').trim() : '');

/* A window's answer stands at the foot of what shows (windows.css), so it may land on the control just pressed: the
   list moves up from under it, and the player sees the press and its answer together. Where the answer stands under a
   list of its own (Work's Jobs list, QA pass 10), its room comes off that list's foot, and that list moves the control
   back up into view (QA pass 13: a refused Start at the list's foot on a phone was hidden by its answer). */
function clearOfAnswer(el) {
  const win = el.closest('[data-hs-win]');
  const line = win ? Array.from(win.querySelectorAll('.hh-intent-msg:not(:empty)')).find((m) => m.getClientRects().length) : null;
  const body = line ? win.querySelector('[data-hs-body]') : null;
  if (!body || !body.contains(el) || line.contains(el)) return;
  /* the box that scrolls under the control: the nearest that scrolls, else the body */
  let box = el.parentElement;
  while (box !== body && !(box.scrollHeight > box.clientHeight && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
  const own = box !== body && !box.contains(line);
  const a = line.getBoundingClientRect(), b = el.getBoundingClientRect(), foot = own ? Math.min(box.getBoundingClientRect().bottom, a.top) : a.top;
  /* a part of a pixel under the edge is a whole control: a stack at the foot of its well stood 0.4 px over and slid by 8 (AW-65) */
  if (b.bottom - foot >= 1 && (own || b.top < a.bottom)) box.scrollTop += b.bottom - foot + 8;
}

/* A confirm's box, never its parts (.hw-confirm-q, .hw-confirm-do) or a button named for one. */
const isAsk = (el) => el.tagName !== 'BUTTON' && (el.getAttribute('role') === 'alertdialog' || /(^|\s)[\w-]*confirm$|(^|\s)[\w-]*confirm\s/.test(el.className));
const asksUp = (scope) => Array.from(scope.querySelectorAll(CONFIRM)).filter((c) => isAsk(c) && c.getClientRects().length);

/* THE QUESTION OPENS WHERE THE HAND IS: a confirm that was not up before the press is brought into view inside the window or panel the press
   was in, once, the frame after the press's own handling repainted it, and once more after an ask that waits on the server first (a clan's name)
   (an answer the player has to scroll to find is a press that did nothing). */
export const ASK_LATE_MS = 400;
function askInView(el, setTimer) {
  const scope = el.closest('[data-hs-win], [data-hs-widget]');
  if (!scope || el.closest(CONFIRM)) return;
  const was = new Set(asksUp(scope));
  const view = el.ownerDocument.defaultView;
  const look = () => { for (const c of asksUp(scope)) if (!was.has(c)) { was.add(c); askToView(c); } };
  setTimer(() => (view && view.requestAnimationFrame ? view.requestAnimationFrame(look) : look()), 0);
  setTimer(look, ASK_LATE_MS);
}

/* A question in view moves no row under the hand (question-rows QR-ASK, boss-call-window BW-10): one drawn over the rows is lifted in its box,
   one in the flow scrolls in, its answer at least. */
function askToView(c) {
  if (c.ownerDocument.defaultView.getComputedStyle(c).position === 'absolute') {
    c.style.removeProperty('translate');
    const room = roomOf(c);
    const r = c.getBoundingClientRect(), over = room ? r.bottom - room.floor + 8 : 0;
    const lift = Math.min(over, room ? r.top - room.top - 8 : 0);
    if (lift > 0) c.style.setProperty('translate', '0 ' + -Math.ceil(lift) + 'px');
    if (over > lift) revealInWindow(c);
    return;
  }
  revealInWindow(c);
  const go = Array.from(c.querySelectorAll('button')).pop();
  if (go) revealInWindow(go);
}

/* The nearest scroll box under the window, its top and its floor, or null. */
function roomOf(el) {
  for (let p = el && el.parentElement; p && !p.hasAttribute('data-hs-win'); p = p.parentElement) {
    if (p.scrollHeight <= p.clientHeight + 1) continue;
    const oy = p.ownerDocument.defaultView.getComputedStyle(p).overflowY;
    if (oy !== 'auto' && oy !== 'scroll') continue;
    const b = p.getBoundingClientRect();
    /* The answer line stands stuck to the box's foot (windows.css): a press under it is no more in view than one under the fold. On a phone the next
       Bless, ringed, lay behind "Blessing I is yours." (door panel 2026-11-04). */
    /* ...and so is a foot that sticks (the cards that report, Tamsin's reward line: the Rat King's Take lay under it, 1366x768); a line that stands in its card's flow is no floor */
    const floor = Math.min(b.bottom, ...Array.from(p.querySelectorAll('.hh-intent-msg:not(:empty), .haway-foot, .hsum-foot, .ht-pick, .hw-hunt-fold')).filter((l) => l !== el && !l.contains(el) && getComputedStyle(l).position === 'sticky').map((l) => l.getBoundingClientRect().top));
    return { box: p, top: b.top, floor };
  }
  return null;
}

/** How many px of `el` lie under its window's floor: 0 or less in view, null in a window that does not scroll. */
export const underFloor = (el) => { const room = roomOf(el); return room && el.getBoundingClientRect().bottom - room.floor; };

/**
 * Bring `el` into view INSIDE its window: the nearest scroll box between it and its [data-hs-win] moves, never the
 * page or the World (a coach ring below a window's fold; a confirmation under a long list, board 2026-10-25 #6:
 * "press Sell all loot and nothing seems to happen"). True when it scrolled. `air`: the px left past it; a list of
 * lines leaves none, or the next line shows its edge. (widgets/bits.js re-exports it.)
 */
export function revealInWindow(el, air = 8) {
  const room = roomOf(el);
  if (!room) return false;
  const r = el.getBoundingClientRect();
  if (r.top < room.top) { room.box.scrollTop -= room.top - r.top + air; return true; }
  if (r.bottom > room.floor) { room.box.scrollTop += r.bottom - room.floor + air; return true; }
  return false;
}

/**
 * A ring has landed on `el`: until when its window keeps it in view, and how far that window stood scrolled. On a phone the page is still taking its
 * shape then, and the browser moves the list itself, so `hand` is set: only a finger or a wheel gives the list up, never a scroll nobody made,
 * and a slow machine gets LOOKS passes that moved nothing, however late they come (the meal to cook stayed under its lesson, 2027-01-01).
 */
export const LOOKS = 4;
export function landing(el, phone, forMs = 1500) {
  let at = 0;
  for (let p = el.parentElement; p && !p.hasAttribute('data-hs-win'); p = p.parentElement) at += p.scrollTop;
  const land = { ends: Date.now() + forMs, at, hand: phone, looks: phone ? LOOKS : 0 }, win = phone && el.closest('[data-hs-win]');
  if (win) for (const type of ['touchmove', 'wheel']) win.addEventListener(type, () => { land.ends = land.looks = 0; }, { once: true, passive: true });
  return land;
}

/**
 * Mount the press acknowledgement on a document for one account's ledger.
 * @param {Document} doc
 * @param {{subscribe: Function}} ledger      the account's intent ledger
 * @param {object} [o]
 * @param {(fn: Function, ms: number) => any} [o.setTimer]
 * @param {(t: any) => void} [o.clearTimer]
 * @returns {{ destroy(): void }}
 */
export function mountPressAck(doc, ledger, o) {
  const setTimer = (o && o.setTimer) || ((fn, ms) => setTimeout(fn, ms));
  const clearTimer = (o && o.clearTimer) || ((t) => clearTimeout(t));
  const sending = new WeakSet();
  const refusedTimers = new WeakMap();
  const owner = new Map();   // ask id -> its press
  let armed = null;          // the press whose event is still being handled
  let first = null;          // the first press of the gesture under way: its control, and the words it read

  const mark = (el, on) => {
    if (on) sending.add(el); else sending.delete(el);
    el.classList.toggle('is-sending', on);
    if (on) el.setAttribute('aria-busy', 'true'); else el.removeAttribute('aria-busy');
  };
  const refuse = (el) => {
    clearTimer(refusedTimers.get(el));
    el.classList.add('is-refused');
    refusedTimers.set(el, setTimer(() => { el.classList.remove('is-refused'); refusedTimers.delete(el); }, REFUSED_MS));
  };

  function onPress(e) {
    if (e.type === 'keydown' && e.key !== 'Enter') return;
    const t = e.target && e.target.closest ? e.target.closest(CONTROL) : null;
    if (!t) return;
    /* A control whose ask is in flight takes no second press: the first one is still being answered. */
    if (sending.has(t) && (e.type === 'click' || e.type === 'drop' || e.type === 'keydown')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    /* the rest of a double-click (detail past 1), or a held key, is the same gesture: it answers no question its first press raised */
    if (e.type === 'click' || e.type === 'keydown') {
      if (!(e.detail > 1) && !e.repeat) first = { el: t, words: wordsOf(t) };
      else if (first && (t === first.el ? wordsOf(t) !== first.words : !!t.closest(CONFIRM))) {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
    }
    if (e.type === 'click' || e.type === 'keydown') askInView(t, setTimer);
    const press = { el: t, open: 0, refused: false, settling: false, key: e.type === 'click' && e.isTrusted && !e.detail };
    armed = press;
    /* The press binds what its own handling starts: the timer fires after this task and its microtasks. */
    setTimer(() => { if (armed === press) armed = null; }, 0);
  }

  function finish(p) {
    p.settling = false;
    if (p.open > 0) return;
    mark(p.el, false);
    if (p.refused) refuse(p.el);
    clearOfAnswer(p.el);
    /* a press a key made: off while its ask was out, the control lost the focus, and the next Enter opened Chat (QA pass 13, the Shop's Buy) */
    if (p.key && doc.activeElement === doc.body && p.el.isConnected && !p.el.disabled && !p.el.closest('.is-leaving')) p.el.focus({ preventScroll: true });
  }

  const off = ledger.subscribe((kind, entry) => {
    if (kind === 'begin') {
      const p = armed || null;
      if (!p || !p.el.isConnected) return;
      owner.set(entry.id, p);
      p.open++;
      if (p.open === 1) mark(p.el, true);
      return;
    }
    const p = owner.get(entry.id);
    if (!p) return;
    owner.delete(entry.id);
    p.open--;
    /* The press's verdict is its last settled ask's: the outer ask of a nest, the last link of a chain. */
    p.refused = !(entry.result && entry.result.ok);
    if (p.open > 0) return;
    /* A chain's next ask starts in the microtasks after this one settles: it still belongs to the press. */
    p.settling = true;
    armed = p;
    setTimer(() => { if (armed === p) armed = null; finish(p); }, 0);
  });

  for (const type of PRESS_EVENTS) doc.addEventListener(type, onPress, true);
  return {
    destroy() {
      off();
      for (const type of PRESS_EVENTS) doc.removeEventListener(type, onPress, true);
      armed = null;
      owner.clear();
    },
  };
}
