// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/town-iron/frame.js — THE FRAME THE FARM, THE HOUSE, HAVORA AND THE GREAT HEARTH SHARE (?ui=iron; the owner's approved town screens, 2026-12-22):
// a drawn place on the left, a 372 px counter on the right (a picture or a row of doors, a panel that scrolls, a foot that never does).
//
// Pure layout: what is said and what is sent is each window's own. The picture waits for its sheets (./brush.js loadArt) and is painted again
// only when what it shows, or its room, has changed; its labels are real buttons over it and never wait. Styles: src/styles/iron-town.css.
// ════════════════════════════════════════════════════════════════════════
import { IK } from '../../../render/iron-kit.js';
import { attr } from '../../../render/paint.js';
import { gold } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { itemIconHtml } from '../../widgets/bits.js';
import { t } from '../../../render/player-text.js';
import { loadArt } from './brush.js';
import '../../../data/text/late/estate.js';

/** The skeleton, once a root; `again` is called whenever the window's room changes. */
export function buildFrame(root, again) {
  root.innerHTML = '<div class="ti-scene"></div><aside class="ti-counter"><div class="ti-top"></div><div class="ti-pan"></div><div class="ti-foot"></div></aside>';
  const win = root.ownerDocument.defaultView, box = root.querySelector('.ti-scene');
  if (!win || !win.ResizeObserver) return;
  let was = '';
  const eye = new win.ResizeObserver(() => {
    if (!root.isConnected) { eye.disconnect(); return; }
    const is = box.clientWidth + 'x' + box.clientHeight;
    if (is !== was) { was = is; again(); }
  });
  eye.observe(box);
}

/** Paint into `host` once its window's sheets are in: `draw` puts the picture there. Nothing is done again while `sig` stands. */
export function paintScene(doc, host, win, sig, draw) {
  if (host.getAttribute('data-sig') === sig) return;
  attr(host, 'data-sig', sig);
  loadArt(doc, win).then(() => { if (host.getAttribute('data-sig') === sig && host.isConnected) draw(host); });
}

/* THE KEYBOARD STAYS WHERE IT WAS over a redrawn counter: the very press that was held is asked for again (shop-iron.js heldKey) */
const MARKS = Object.freeze(['data-hs-act', 'data-plot', 'data-crop', 'data-id', 'data-kind', 'data-n', 'data-tab', 'data-flame', 'data-all', 'data-item', 'data-keep']);
export function keepingFocus(root, fn) {
  const el = root.ownerDocument.activeElement;
  const held = el && root.contains(el) && el.getAttribute('data-hs-act') ? MARKS.filter((a) => el.hasAttribute(a)).map((a) => '[' + a + '="' + el.getAttribute(a) + '"]').join('') : null;
  fn();
  const back = held ? root.querySelector(held) : null;
  if (back && back !== root.ownerDocument.activeElement) back.focus({ preventScroll: true });
}

/** The line the last press answered with. */
export const saidHtml = (words) => '<p class="ti-said" role="status" aria-live="polite">' + esc(words || '') + '</p>';
/** "Available Gold": the account's purse, as the server last stated it. */
export const purseHtml = (purse) => IK.row(t('estate.gold'), gold(purse));
/** What a price leaves in the purse, or what it still wants. */
export const afterHtml = (purse, price) => (purse === null ? '' : price > purse ? IK.row(t('estate.gold_needed'), gold(price - purse), { tone: 'loss' }) : IK.row(t('estate.gold_after'), gold(purse - price)));
/** The presses under a panel, two to a line; one with `is-wide` takes the line. */
export const actsHtml = (...presses) => '<div class="ti-acts">' + presses.filter(Boolean).join('') + '</div>';
/** An item in a socket, `q` its count (dimmed at none). */
export const iconHtml = (glyphs, id, q, o = /** @type {{sel?: boolean, off?: boolean}} */ ({})) => '<span class="ik-sock v0' + (o.sel ? ' is-sel' : '') + (o.off ? ' is-off' : '') + '">' + itemIconHtml(glyphs, id)
  + (q === undefined || q === null ? '' : '<span class="ik-q' + (q === '0' ? ' is-none' : '') + '">' + esc(q) + '</span>') + '</span>';
/** One question before a price is paid. `ask`: { q, rows: [[label, value]], yes, act, no }; `busy`: its yes is off while the server answers. */
export const askHtml = (ask, busy) => '<div class="hw-confirm is-on ti-ask" role="alertdialog" aria-label="' + esc(ask.q) + '"><p class="hw-confirm-q">' + esc(ask.q) + '</p>'
  + ask.rows.map(([k, v]) => IK.row(k, v)).join('') + '<div class="hw-confirm-do">' + IK.btn(t('controls.cancel'), { act: ask.no })
  + IK.btn(ask.yes, { act: ask.act, primary: true, off: busy, attrs: ask.attrs }) + '</div></div>';
