// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-layers.js — WHAT THE NEW ACTION BAR (?ui=iron) OPENS OVER ITSELF: its one tooltip, and the small panels a press
// opens (a control's list, a slot's menu, the Supplies window). A panel closes on Escape, on a press outside it, and when another of its
// kind opens. Display only: nothing here reads the hero or sends an intent.
// ════════════════════════════════════════════════════════════════════════
import { attr, cls, style } from '../../render/paint.js';
import { phoneLook } from '../../render/phone-look.js';

const LAYERS = new WeakMap();   // the bar widget -> Map(kind -> close)
const TIPS = new WeakMap();     // the bar widget -> { at, build, html } while the tooltip shows
let ids = 0;

/** Close the open panel of `kind` ('pop', 'supplies'), if any. */
export function closeLayer(el, kind) {
  const m = LAYERS.get(el), off = m && m.get(kind);
  if (!off) return;
  m.delete(kind);
  off();
}

/** Is a panel of `kind` open? */
export const layerOpen = (el, kind) => !!(LAYERS.get(el) && LAYERS.get(el).has(kind));

/**
 * Open `node` (.is-open) as the panel of `kind`. `go`: the press that opens it (it carries aria-expanded and takes the focus back on Escape).
 * `keeps(target)`: a press there leaves the panel open. `onClose` runs once, however it closes. `mayClose()`: asked before Escape or a press outside
 * closes it; false keeps it open (a window with unsaved changes asks about them).
 */
export function openLayer(el, kind, node, { doc, go = null, keeps = null, onClose = null, mayClose = () => true }) {
  closeLayer(el, kind);
  cls(node, 'is-open', true);
  if (go) attr(go, 'aria-expanded', 'true');
  /* the bar of a hero no longer on screen: its panel went with it, and takes no more presses */
  const gone = () => { if (!el.isConnected) closeLayer(el, kind); return !el.isConnected; };
  const onKey = (e) => {
    if (gone()) return;
    if (!(e.key === 'Escape') || (kind === 'supplies' && layerOpen(el, 'pop'))) return;   // Escape closes the top one only
    e.preventDefault(); e.stopPropagation();
    if (!mayClose()) return;
    closeLayer(el, kind);
    if (go && go.isConnected) go.focus();
  };
  const onDown = (e) => { if (!gone() && !node.contains(e.target) && !(go && go.contains(e.target)) && !(keeps && keeps(e.target)) && mayClose()) closeLayer(el, kind); };
  doc.addEventListener('keydown', onKey, true);
  doc.addEventListener('pointerdown', onDown, true);
  if (!LAYERS.has(el)) LAYERS.set(el, new Map());
  const page = doc.documentElement;
  if (page) cls(page, 'is-bar-menu', true);   // the screen's own notices go under it (iron-hud.css)
  LAYERS.get(el).set(kind, () => {
    if (page && !LAYERS.get(el).size) cls(page, 'is-bar-menu', false);
    doc.removeEventListener('keydown', onKey, true);
    doc.removeEventListener('pointerdown', onDown, true);
    cls(node, 'is-open', false);
    if (go) attr(go, 'aria-expanded', 'false');
    if (onClose) onClose();
  });
}

/* What a panel of the bar is placed against: the box inside the bar's frame (its `left` and `bottom` are counted from there, 20 px in). */
function insideBar(el) {
  const bar = el.querySelector('.hi-bar'), r = bar.getBoundingClientRect();
  return { left: r.left + bar.clientLeft, width: bar.clientWidth, bottom: r.top + bar.clientTop + bar.clientHeight };
}

/** Stand `node` over `at`, centred on it and inside the bar's own width, `gap` px above it (a socket's clears the bar's frame). */
export function standOver(el, node, at, gap = 28) {
  const bar = insideBar(el), r = at.getBoundingClientRect(), w = node.offsetWidth;
  style(node, 'left', Math.round(Math.max(0, Math.min(bar.width - w, r.left - bar.left + r.width / 2 - w / 2))) + 'px');
  style(node, 'bottom', Math.round(bar.bottom - r.top + gap) + 'px');
}

/**
 * Stand a window over the bar, in the middle of the screen as every window opens (hunting review 2026-12-23 H63; the medallion itself stands
 * a little right of it), and off the medallion: its foot above the hero's name when the two would meet, its rows no taller than the room over it.
 */
export function standClear(el, node) {
  if (phoneLook(el.ownerDocument)) { for (const p of ['left', 'bottom', '--hi-room']) style(node, p, ''); return; }   // the new phone look: across the hero's sheet (phone.css)
  const bar = insideBar(el), m = el.querySelector('.hi-medal'), medal = m.getBoundingClientRect(), name = m.querySelector('.hi-name').getBoundingClientRect();
  const w = node.offsetWidth, left = (el.ownerDocument.documentElement.clientWidth - w) / 2;
  const top = Math.min(medal.top, name.height ? name.top : medal.top), meets = left < medal.right && left + w > medal.left;
  style(node, 'left', Math.round(left - bar.left) + 'px');
  const foot = meets ? top - 10 : el.querySelector('.hi-bar').getBoundingClientRect().top - 24;
  style(node, 'bottom', Math.round(bar.bottom - foot) + 'px');
  /* never over the hunt's bar: Leave Hunt stays in reach (H24) */
  const hunt = el.ownerDocument.querySelector('.ht-bar.is-iron'), head = (hunt && hunt.offsetHeight ? Math.max(CORNER, hunt.getBoundingClientRect().bottom) + 6 : TOP_BAR) + PLATE;
  style(node, '--hi-room', Math.max(120, Math.round(foot - head - (node.offsetHeight - node.querySelector('.hi-rules').offsetHeight))) + 'px');
}

/**
 * The windows `node` would stand under or over are out of sight while it is open: the newest thing opened is the one read, and two windows never lie
 * through each other (2026-12-23: Supplies opened behind Hunts). Returns what puts them back. Chat is not one of them: it stays, under `node`.
 */
export function standAlone(node) {
  const r = node.getBoundingClientRect(), under = [...node.ownerDocument.querySelectorAll('.hs-layer > .hs-win:not(.is-leaving, [data-hs-win="chat"])')]
    .filter((w) => { const q = w.getBoundingClientRect(); return q.left < r.right && r.left < q.right && q.top < r.bottom && r.top < q.bottom; });
  for (const w of under) cls(w, 'is-behind', true);
  return () => { for (const w of under) cls(w, 'is-behind', false); };
}
const TOP_BAR = 66, CORNER = 50, PLATE = 12;   // the top bar's foot in town, the corner's (Tasks, Heroes, the gold), and how far a title plate rises over its frame

function draw(el, tip, st) {
  const html = st.build();
  if (html !== st.html) { tip.innerHTML = html; st.html = html; }
}

/* A SLOT THAT COMES UNDER A STILL POINTER OPENS NO TOOLTIP (hunting review 2026-12-23 H50: Start Hunt closed its window over the bar, and "Empty Slot" stood
   over the first fight): the browser names it as hovered where the last press was. The pointer's first move there opens it. */
let pressedAt = null;
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('pointerdown', (e) => { pressedAt = e; }, true);
/** Run `show` for the hover `ev` of `at`, or at the pointer's first move over it when it has not moved since its last press. */
export function onHover(ev, at, show) {
  /* within a px: a pointer event carries fractions of one, a mouse event none */
  const still = pressedAt && Math.abs(ev.clientX - pressedAt.clientX) < 1 && Math.abs(ev.clientY - pressedAt.clientY) < 1;
  if (ev.type === 'mouseover' && still) at.addEventListener('pointermove', show, { once: true });
  else show();
}

/** Show the bar's tooltip over `at`; `build` writes it, again at every patch while it shows. */
export function showIronTip(el, at, build) {
  const tip = el.querySelector('.hb-tip');
  hideIronTip(el);
  const st = { at, build, html: '' };
  TIPS.set(el, st);
  draw(el, tip, st);
  if (!tip.id) attr(tip, 'id', 'hi-tip-' + (++ids));
  attr(tip, 'data-for', 'iron');
  attr(at, 'aria-describedby', tip.id);
  cls(tip, 'is-iron', true);
  cls(tip, 'is-on', true);
  standOver(el, tip, at, at.closest('.hi-supwin') ? 8 : undefined);
  /* an offer's stands beside its own column, so the rows it is compared with stay in sight; with no room above a row it stands under it */
  const list = at.closest('.hi-offers'), bar = insideBar(el), row = at.getBoundingClientRect();
  if (!list && tip.getBoundingClientRect().top < TOP_BAR) style(tip, 'bottom', Math.round(bar.bottom - row.bottom - tip.offsetHeight - 8) + 'px');
  if (list) {
    const r = list.getBoundingClientRect(), first = !list.previousElementSibling || !list.previousElementSibling.classList.contains('hi-offers');
    style(tip, 'left', Math.round((first ? r.right + 10 : r.left - tip.offsetWidth - 10) - bar.left) + 'px');
    style(tip, 'bottom', Math.round(bar.bottom - Math.max(r.bottom, 0) + Math.max(0, r.bottom - row.top - tip.offsetHeight)) + 'px');
  }
}

/** Put it away. A fight control's own words (fight-tips.js) share the box and are left alone. */
export function hideIronTip(el) {
  const st = TIPS.get(el), tip = el.querySelector('.hb-tip');
  if (!st) return;
  TIPS.delete(el);
  attr(st.at, 'aria-describedby', null);
  cls(tip, 'is-iron', false);
  if (tip.getAttribute('data-for') !== 'iron') return;
  cls(tip, 'is-on', false);
  attr(tip, 'data-for', null);
  style(tip, 'bottom', '');
}

/** A patch: an open tooltip says what is true now, and goes with the thing it stood over. */
export function patchIronTip(el) {
  const st = TIPS.get(el), tip = el.querySelector('.hb-tip');
  if (!st) return;
  if (!st.at.isConnected || tip.getAttribute('data-for') !== 'iron') { hideIronTip(el); return; }
  draw(el, tip, st);
}
