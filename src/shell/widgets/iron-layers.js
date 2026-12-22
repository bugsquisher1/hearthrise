// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-layers.js — WHAT THE NEW ACTION BAR (?ui=iron) OPENS OVER ITSELF: its one tooltip, and the small panels a press
// opens (a control's list, a slot's menu, the Supplies window). A panel closes on Escape, on a press outside it, and when another of its
// kind opens. Display only: nothing here reads the hero or sends an intent.
// ════════════════════════════════════════════════════════════════════════
import { attr, cls, style } from '../../render/paint.js';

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
 * `keeps(target)`: a press there leaves the panel open. `onClose` runs once, however it closes.
 */
export function openLayer(el, kind, node, { doc, go = null, keeps = null, onClose = null }) {
  closeLayer(el, kind);
  cls(node, 'is-open', true);
  if (go) attr(go, 'aria-expanded', 'true');
  const onKey = (e) => {
    if (!(e.key === 'Escape') || (kind === 'supplies' && layerOpen(el, 'pop'))) return;   // Escape closes the top one only
    e.preventDefault(); e.stopPropagation();
    closeLayer(el, kind);
    if (go && go.isConnected) go.focus();
  };
  const onDown = (e) => { if (!node.contains(e.target) && !(go && go.contains(e.target)) && !(keeps && keeps(e.target))) closeLayer(el, kind); };
  doc.addEventListener('keydown', onKey, true);
  doc.addEventListener('pointerdown', onDown, true);
  if (!LAYERS.has(el)) LAYERS.set(el, new Map());
  LAYERS.get(el).set(kind, () => {
    doc.removeEventListener('keydown', onKey, true);
    doc.removeEventListener('pointerdown', onDown, true);
    cls(node, 'is-open', false);
    if (go) attr(go, 'aria-expanded', 'false');
    if (onClose) onClose();
  });
}

/** Stand `node` over `at`, centred on it and inside the bar's own width, `gap` px above it. */
export function standOver(el, node, at, gap = 8) {
  const bar = el.querySelector('.hi-bar').getBoundingClientRect(), r = at.getBoundingClientRect(), w = node.offsetWidth;
  style(node, 'left', Math.round(Math.max(0, Math.min(bar.width - w, r.left - bar.left + r.width / 2 - w / 2))) + 'px');
  style(node, 'bottom', Math.round(bar.bottom - r.top + gap) + 'px');
}

function draw(el, tip, st) {
  const html = st.build();
  if (html !== st.html) { tip.innerHTML = html; st.html = html; }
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
  standOver(el, tip, at);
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
