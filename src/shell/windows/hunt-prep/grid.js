// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-prep/grid.js — THE BUILDER'S SLOT GRID: 2 x 10 TILES, DRAG TO MOVE, DROP TO SWAP, PRESS TO CONFIGURE.
//
// The HUD's own tiles (.hb-slot, hunt.css) at the HUD's size, numbered 1 to 20, drawn from the
// picked setup's COPY (builder.js sc.draft) with the server's counts beside them. A pointer drag
// lifts a filled tile (a ghost follows the pointer); dropped on an empty slot it moves there, on a
// filled one the two swap (prep-draft.js dropPlan). A press on any tile (or Enter on a focused
// one) opens Configure action on that slot of the COPY, hosted (bar-draft.js openSlotIn): its
// picker and every condition the engine has, and its Save writes back to the copy. Nothing is sent
// from here: the builder's Save sends the whole setup as ONE intent. Pointer events, so a phone's
// finger drags too (a filled tile takes no scroll: windows.css touch-action). The press reaches the
// tile through the shell (pointerdown); the drag's own moves and release are listened for on the
// document only while the drag runs, so no shell-wide pointermove listener ever exists.
// ════════════════════════════════════════════════════════════════════════
import { text, cls, attr, keyedChild, element } from '../../../render/paint.js';
import { actionIconHtml } from '../../widgets/bits.js';
import { actionName } from '../../action-facts.js';
import { conditionWords, conditionTip, openSlotIn } from '../../bar-draft.js';
import { resetConfigureView } from '../configure-action-door.js';
import { isUltimate } from '../../../data/abilities.js';
import { withPriority } from '../../bar-groups.js';
import { dropPlan, SLOTS } from '../../prep-draft.js';
import { slotStock } from '../../../session/hunt-sections.js';
import { whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { joinWords } from '../../../data/lang.js';
import { CONSUMABLES } from '../../../data/consumables.js';

/* A pointer that moved this far from its press is a drag, not a press. */
const DRAG_START_PX = 6;
/* The click the browser fires after a drag's pointerup is swallowed for this long. */
const SWALLOW_MS = 400;

function slotHtml(i) {
  return '<li class="hb-slot is-empty" data-slot="' + i + '" data-hs-act="b-slot" role="button" tabindex="0">'
    + '<span class="hb-slot-ico"></span><small class="hb-n">' + (i + 1) + '</small><small class="hb-count"></small><span class="hb-plus" aria-hidden="true"></span></li>';
}

/** The grid's skeleton: the well, twenty tiles, the ghost's home. */
export function gridHtml() {
  let h = '';
  for (let i = 0; i < SLOTS; i++) h += slotHtml(i);
  return '<div class="hpb-gridwrap"><ol class="hpb-grid" aria-label="' + t('prep.bar') + '">' + h + '</ol></div>';
}

const keyOf = (w) => (w && w.action ? w.action.type + ':' + w.action.id : '');

/* The slot's one line for its label: switched off, its rule in words (the same words Configure action reads), or that it fires when ready.
   `words` reads each condition: its sentence for the label read aloud, its short label (conditionTip) for the hover title. */
function whenWords(w, words = conditionWords) {
  if (w.enabled === false) return t('prep.slot_off');
  const c = Array.isArray(w.conditions) ? w.conditions : [];
  return c.length ? t('bar.setup_when', { conditions: joinWords(c.map(words)) }) : t('prep.slot_always');
}

/* What a food or drink restores, in words, for the hover: the server's number for a store row, else the catalogue's; '' for anything else. */
function givesWords(a, view) {
  const c = a.type === 'consume' ? CONSUMABLES[a.id] : null, row = c && view ? (view.store || []).find((x) => x.id === a.id) : null, n = row && row.amount ? row.amount : c && c.source !== 'store' ? c.amount : 0;
  return n > 0 ? t(c.kind === 'drink' ? 'bar.restores_mana' : 'bar.restores_health', { amount: n }) : '';
}

/** Patch the tiles from the copy; the counts are the server's (the view's slots, by action). */
export function patchGrid(root, ctx, sc, view, off) {
  const bar = sc.draft ? sc.draft.slots : null;
  const counts = new Map();
  for (const s of view ? view.slots : []) { const own = slotStock(s); if (own) counts.set(keyOf(s), own.n); }
  const g = sc.drag && sc.drag.on ? sc.drag : null;
  for (const li of root.querySelectorAll('.hpb-grid .hb-slot')) {
    const i = Number(li.getAttribute('data-slot'));
    const w = bar ? bar[i] : null;
    const key = keyOf(w);
    if (li.getAttribute('data-item') !== key) {
      attr(li, 'data-item', key);
      keyedChild(li.querySelector('.hb-slot-ico'), key, () => element(ctx.doc, actionIconHtml(ctx.glyphs, w.action)));
    }
    cls(li, 'is-empty', !w);
    cls(li, 'is-off', !!w && w.enabled === false);
    cls(li, 'is-busy', off || !bar);
    cls(li, 'is-lifted', !!g && g.from === i);
    cls(li, 'is-drop', !!g && g.over === i && g.from !== i);
    const n = w && counts.has(key) ? counts.get(key) : null;
    text(li.querySelector('.hb-count'), n ? whole(n) : '');
    attr(li, 'aria-label', w ? t('prep.slot_filled', { n: i + 1, name: actionName(w.action) }) + ' ' + whenWords(w) : t('prep.slot_empty', { n: i + 1 }));
    attr(li, 'title', w ? [actionName(w.action), givesWords(w.action, view), whenWords(w, conditionTip)].filter(Boolean).join(' · ') : null);
  }
}

/* OPEN CONFIGURE ACTION ON SLOT i OF THE COPY: hosted, so its Move up and Move down write to the copy, and its Save and Empty slot
   write the copy and then save it (`save`, the builder's Save): one press keeps the change. */
function openOn(ctx, sc, i, save, kind, grp) {
  const cs = ctx.character;
  const host = {
    bar: () => sc.draft.slots.slice(),
    set: () => sc.view,
    write: (k, slot) => { sc.draft.slots[k] = slot; sc.sorted = false; sc.cleared = false; sc.basic = false; },
    move: (a, b) => { const s = sc.draft.slots; [s[a], s[b]] = [s[b], s[a]]; sc.sorted = false; sc.basic = false; },
    after: () => ctx.refresh('hunt-prep'),
    save,
  };
  openSlotIn(cs, i, host, kind, grp);
  resetConfigureView(cs);
  ctx.show('configure-action');
  ctx.refresh('configure-action');
}

/* The ghost that follows the pointer: the lifted tile's icon, inside the grid's wrap. */
function ghostOf(wrap, doc, html) {
  let g = wrap.querySelector('.hpb-ghost');
  if (!g) { g = doc.createElement('div'); g.className = 'hpb-ghost'; g.setAttribute('aria-hidden', 'true'); wrap.appendChild(g); }
  g.innerHTML = html;
  return g;
}
function moveGhost(wrap, g, ev) {
  const r = wrap.getBoundingClientRect();
  g.style.transform = 'translate(' + Math.round(ev.clientX - r.left - g.offsetWidth / 2) + 'px, ' + Math.round(ev.clientY - r.top - g.offsetHeight / 2) + 'px)';
}
function endGhost(wrap) { const g = wrap && wrap.querySelector('.hpb-ghost'); if (g) g.remove(); }

/* The tile under the pointer, in this grid, or null. The new interface's bar stands in groups (./loadout-bar.js, [data-grp]), and a tile moves inside
   its own, the two ability groups counting as one: `grp` the lifted one's, null on this grid. */
const kindOf = (grp) => (grp && grp !== 'supplies' ? 'abilities' : grp);
const slotOf = (li) => Number(li.getAttribute('data-slot'));
function tileAt(doc, grid, ev, grp) {
  const at = doc.elementFromPoint(ev.clientX, ev.clientY);
  const li = at && at.closest ? at.closest('.hb-slot, .ld-cell[data-slot]') : null;
  return li && grid.contains(li) && kindOf(li.getAttribute('data-grp')) === kindOf(grp) ? li : null;
}

/* THE DRAG: from a press on a filled tile. The document hears the pointer's moves and its release (capture, so a release over
   anything ends it) only while the drag runs; the ghost shows once the pointer has moved DRAG_START_PX. The release drops:
   a move onto an empty tile, a swap with a filled one (prep-draft.js dropPlan), nothing when it lands off the grid. */
function startDrag(ctx, sc, repaint, ev, el) {
  const grid = el.closest('.hpb-grid, .ld-bar'), wrap = el.closest('.hpb-gridwrap, .ld-barwrap'), grp = el.getAttribute('data-grp');
  const doc = ctx.doc;
  const g = { from: Number(el.getAttribute('data-slot')), x: ev.clientX, y: ev.clientY, id: ev.pointerId, on: false, over: null, overGrp: null, off: null };
  const d = () => sc.draft;
  const move = (e) => {
    if (e.pointerId !== g.id || !d()) return;
    if (!g.on) {
      if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < DRAG_START_PX) return;
      g.on = true;
      moveGhost(wrap, ghostOf(wrap, doc, actionIconHtml(ctx.glyphs, d().slots[g.from].action)), e);
    } else moveGhost(wrap, wrap.querySelector('.hpb-ghost'), e);
    const at = tileAt(doc, grid, e, grp), over = at ? slotOf(at) : null, overGrp = at ? at.getAttribute('data-grp') : null;
    if (over !== g.over || overGrp !== g.overGrp) { g.over = over; g.overGrp = overGrp; repaint(); }
    e.preventDefault();
  };
  const end = (e) => {
    if (e.pointerId !== g.id) return;
    g.off();
    sc.drag = null;
    if (!g.on) return;
    endGhost(wrap);
    const to = e.type === 'pointerup' ? tileAt(doc, grid, e, grp) : null;
    /* an ability on an empty tile of either group takes the last priority (../../bar-groups.js) */
    const last = to && kindOf(grp) === 'abilities' && to.classList.contains('is-empty');
    const fixed = (i) => { const w = d().slots[i]; return !!w && isUltimate(w.action.id); };   // an Ultimate goes first: no order to change
    const plan = !d() || !to || fixed(g.from) || (!last && fixed(slotOf(to))) ? null : last ? withPriority(d().slots, g.from, SLOTS) : dropPlan(d().slots, g.from, slotOf(to));
    if (plan) { d().slots = plan; sc.sorted = false; sc.cleared = false; sc.basic = false; }
    sc.swallowUntil = ctx.now() + SWALLOW_MS;
    repaint();
  };
  g.off = () => { doc.removeEventListener('pointermove', move, true); doc.removeEventListener('pointerup', end, true); doc.removeEventListener('pointercancel', end, true); };
  doc.addEventListener('pointermove', move, true);
  doc.addEventListener('pointerup', end, true);
  doc.addEventListener('pointercancel', end, true);
  if (sc.drag && sc.drag.off) sc.drag.off();
  sc.drag = g;
}

/** A tile's events: the press that may start a drag (pointerdown), the press (click, Enter, Space). Returns true when handled.
    `save` saves the copy (the builder's Save); Configure action's Save runs it. */
export function actGrid(ctx, body, sc, repaint, ev, el, save) {
  const i = Number(el.getAttribute('data-slot'));
  const d = sc.draft;
  /* the new interface's groups say what an empty tile is for; today's grid has none */
  const grp = el.getAttribute('data-grp'), kind = !grp ? undefined : grp === 'supplies' ? 'food' : 'spells';
  switch (ev.type) {
    case 'pointerdown':
      if ((ev.pointerType === 'mouse' && ev.button !== 0) || !d || sc.pending || !d.slots[i]) return false;
      startDrag(ctx, sc, repaint, ev, el);
      return false;
    case 'keydown':
      if (!(ev.key === 'Enter' || ev.key === ' ')) return false;
      if (d && !sc.pending) openOn(ctx, sc, i, save, kind, grp);
      return true;
    case 'click':
      if (sc.swallowUntil && ctx.now() < sc.swallowUntil) { sc.swallowUntil = 0; return true; }
      if (d && !sc.pending) openOn(ctx, sc, i, save, kind, grp);
      return true;
    default: return false;
  }
}
