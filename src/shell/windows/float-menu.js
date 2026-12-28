// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/float-menu.js — ONE CONTEXT MENU PER PAGE, BESIDE WHAT IT IS FOR.
//
// The bag's right-click / long-press menu (and the players' and monsters' one,
// src/shell/context-menu.js) floats at page level (like the
// tooltip), so no window's scroll box clips it and no window's slide-in
// transform moves it. The owner hands it the menu's markup, where to stand,
// what to do with a press, and what to do when it closes. It closes on Esc, on
// a press outside it, when its owner's window has gone, or when the owner says
// so — and ONLY its owner: one owner's repaint never closes another's menu
// (playtest 10-22: with the bag open, a right-click menu anywhere else blinked
// shut on the bag's next display tick). Display only: a press is passed to the
// owner, which sends any intent.
// ════════════════════════════════════════════════════════════════════════

import { t } from '../../render/player-text.js';
let OWNER = null;   // { onAct, onClose, alive }
let WATCH = 0;
let HOME = null;     // the window the menu was opened in, or null
let ACTING = null;   // HOME while one of the menu's entries runs

/** The window whose menu is answering a press now, or null: what that press opens leads back there (window-manager.js pressIn). */
export const menuWindow = () => ACTING;

function menuEl(doc) {
  let el = doc.querySelector('.hw-menu');
  if (el) return el;
  el = doc.createElement('div');
  el.className = 'hw-menu ik';   // .ik: under the new interface its presses are the kit's (shell.css)
  el.setAttribute('role', 'menu');
  el.setAttribute('aria-label', t('panes.item_actions'));
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-hs-act]');
    if (!b || b.disabled || !OWNER) return;
    ACTING = HOME;
    try { OWNER.onAct(b.getAttribute('data-hs-act'), e, b); } finally { ACTING = null; }
  });
  el.addEventListener('keydown', (e) => {
    /* (Esc is the document's, below: its capture runs first wherever the focus is, so the menu never sees one) */
    /* A field in the menu (the amount picker, src/shell/widgets/amount.js): Enter presses its default button and the arrows stay the field's. */
    if (e.target.tagName === 'INPUT') {
      const def = el.querySelector('[data-hs-default]:not([disabled])');
      if (e.key === 'Enter' && def) { e.preventDefault(); e.stopPropagation(); def.click(); }
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const items = Array.from(el.querySelectorAll('button')).filter((b) => !b.disabled);
    const i = items.indexOf(doc.activeElement);
    const next = items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length];
    if (next) next.focus();
  });
  doc.addEventListener('pointerdown', (e) => { if (OWNER && !el.contains(e.target)) closeFloatMenu(doc); }, true);
  /* ESC CLOSES THE OPEN MENU FIRST, wherever the focus is (QA pass 5: a character tab's menu, focus elsewhere, and Esc opened Settings) */
  doc.addEventListener('keydown', (e) => { if (e.key === 'Escape' && OWNER) { e.preventDefault(); e.stopPropagation(); closeFloatMenu(doc); } }, true);
  doc.body.appendChild(el);
  return el;
}

/**
 * Open the menu at { x, y } (kept on screen).
 * @param {Document} doc
 * @param {string} html            its buttons carry data-hs-act
 * @param {{x:number, y:number}} at
 * @param {{onAct:(action:string, ev:Event, btn:Element)=>void, onClose:()=>void, alive:()=>boolean, label?:string}} owner
 */
export function openFloatMenu(doc, html, at, owner) {
  if (OWNER && OWNER !== owner) { const o = OWNER; OWNER = null; o.onClose(); }
  const el = menuEl(doc);
  el.innerHTML = html;
  el.setAttribute('aria-label', owner.label || t('panes.item_actions'));
  el.classList.add('is-on');
  OWNER = owner;
  const view = doc.defaultView;
  const press = view.event && view.event.target, from = press && press.closest && press.closest('.hs-win');
  if (!press || !press.closest || !press.closest('.hw-menu')) HOME = from ? from.getAttribute('data-hs-win') : null;   // a menu that draws itself anew keeps its window
  const w = el.offsetWidth, h = el.offsetHeight;
  el.style.left = Math.round(Math.max(4, Math.min(view.innerWidth - w - 4, at.x))) + 'px';
  el.style.top = Math.round(Math.max(4, Math.min(view.innerHeight - h - 4, at.y))) + 'px';
  const field = el.querySelector('input');
  const first = field || Array.from(el.querySelectorAll('button')).find((b) => !b.disabled);
  if (first) first.focus({ preventScroll: true });
  if (field && field.select) field.select();
  clearInterval(WATCH);
  WATCH = view.setInterval(() => { if (OWNER && !OWNER.alive()) closeFloatMenu(doc); }, 300);
}

/**
 * The open menu's own line (`.hw-menu-say`) says `text`, or goes (null). Its presses stay under the pointer: a line with no room below them stands under
 * the menu's title and the menu grows up (week audit 102: the Block question was drawn below the screen).
 */
export function menuLine(doc, text) {
  const el = doc.querySelector('.hw-menu'), line = el && el.querySelector('.hw-menu-say'), first = el && el.querySelector('button');
  if (!line || !first) return;
  const was = first.getBoundingClientRect().top;
  if (text !== null) line.textContent = text;
  line.hidden = text === null;
  if (el.getBoundingClientRect().bottom > doc.defaultView.innerHeight - 4) el.insertBefore(line, first);
  el.style.top = Math.max(4, Math.round(el.offsetTop + was - first.getBoundingClientRect().top)) + 'px';
}

/**
 * Close the menu (the owner's onClose runs once). Given `only`, close it only while
 * that owner holds it: an owner tidying up its own menu never closes another's.
 */
export function closeFloatMenu(doc, only) {
  if (only !== undefined && (!only || OWNER !== only)) return;
  const el = doc.querySelector('.hw-menu');
  if (el) el.classList.remove('is-on');
  clearInterval(WATCH);
  if (OWNER) { const o = OWNER; OWNER = null; o.onClose(); }
}
