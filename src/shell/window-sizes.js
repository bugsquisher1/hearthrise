// ════════════════════════════════════════════════════════════════════════
// src/shell/window-sizes.js — A RESIZABLE WINDOW'S SIZE: ITS GRIP, AND THE RESIDUE THAT KEEPS IT.
//
// A row with `resizable: true` (src/data/shell-windows.js: Chat, Tyler 2026-10-22)
// carries a grip at its top-right corner: dragging it right widens the window and
// dragging it up makes it taller (a window held to the bottom-left corner grows
// away from that corner). The size lives in the window manager while dragging
// (wm.setSize) and is written ONCE, on release, to this character's residue
// `winSize` (src/session/residue.js: a display preference that gates and spends
// nothing), so it comes back after a reload. Desktop only: the phone's sheet has
// its own size and no grip (the mobile query hides it).
//
// WHERE THE PLAYER PUT IT (Tyler 2026-12-19: Enter opened Chat at the bottom right after he had moved it left): a home window (Chat) dragged
// off its corner is kept in the residue `winPlace`, one place for every hero, so a reload, another hero's screen or the next hunt opens it there.
// ════════════════════════════════════════════════════════════════════════
import { escapeHtml as esc } from '../utils/dom.js';
import { t } from '../render/player-text.js';
import { serverNowOf } from '../session/hunt-sections.js';

/* ?ui=iron keeps its own (`iron`): its action bar and buttons stand where today's look left room, and a Chat put or sized there lay over them. */
const keyOf = (id, iron) => (iron() ? 'iron-' : '') + id;
const never = () => false;

/** The residue adapter for ONE character: { read(id) -> {w, h}|null, write(id, {w, h}) }. `peers`: every open hero, who take the size too
    (?ui=iron: a Chat made larger was small again on the next hero, at the same place). */
export function sizeStore(character, peers = () => [], iron = never) {
  const all = () => { const r = character && character.record; const v = r && r.residue && r.residue.winSize; return v && typeof v === 'object' ? v : {}; };
  return {
    read(id) { const s = all()[keyOf(id, iron)]; return Array.isArray(s) && s.length === 2 ? { w: s[0], h: s[1] } : null; },
    write(id, size) {
      if (!character || !size) return;
      id = keyOf(id, iron);
      const at = [Math.round(size.w), Math.round(size.h)];
      character.setResidue('winSize', Object.assign({}, all(), { [id]: at }));
      for (const cs of peers()) if (cs && cs !== character && typeof cs.setResidue === 'function') cs.setResidue('winSize', Object.assign({}, (cs.record && cs.record.residue && cs.record.residue.winSize) || {}, { [id]: at }));
    },
  };
}

/** The residue adapter for the places, over every open hero: the newest one held counts.
    { read(id) -> {x, y}|null, write(id, {x, y}|null) (null forgets it) }. Stamped by the server's clock. */
export function placeStore(heroes, iron = never) {
  const held = (cs) => { const p = cs && cs.record && cs.record.residue && cs.record.residue.winPlace; return p && Number.isSafeInteger(p.at) && p.to ? p : { at: 0, to: {} }; };
  const newest = () => heroes().map(held).reduce((a, b) => (b.at > a.at ? b : a), { at: 0, to: {} });
  return {
    read(id) { const p = newest().to[keyOf(id, iron)]; return Array.isArray(p) && p.length === 2 ? { x: p[0], y: p[1] } : null; },
    write(id, at) {
      id = keyOf(id, iron);
      const was = newest(), to = Object.assign({}, was.to), t0 = serverNowOf(heroes()[0]);
      if (!at && !to[id]) return;
      if (at) to[id] = [Math.round(at.x), Math.round(at.y)]; else delete to[id];
      const pick = { at: Math.max(Number.isFinite(t0) ? Math.floor(t0) : 0, was.at + 1), to };
      for (const cs of heroes()) if (cs && typeof cs.setResidue === 'function') cs.setResidue('winPlace', pick);
    },
  };
}

/** The grip's markup for a resizable row (inside its frame). */
export function gripHtml(row) {
  return row.resizable ? '<span class="hs-grip" data-hs-grip="' + esc(row.id) + '" role="separator" aria-label="' + t('shell.resize', { label: esc(row.label) }) + '" title="' + t('shell.drag_to_resize') + '"></span>' : '';
}

/**
 * A press on a grip: follow the pointer, resize live, save once on release. Returns true when it was a grip.
 * @param {PointerEvent} e
 * @param {{wm: object, store: {write(id:string, s:object):void}, host: Window, shell?: Element}} o  shell: the World's box, for an edge grip
 */
export function pressGrip(e, o) {
  const grip = e.target && e.target.closest ? e.target.closest('[data-hs-grip]') : null;
  if (!grip || e.button !== 0) return false;
  const id = grip.getAttribute('data-hs-grip');
  if (grip.hasAttribute('data-edge')) return pressEdge(e, o, id, grip.getAttribute('data-edge'));
  const start = o.wm.sizeOf(id);
  if (!start || !start.h) return false;
  e.preventDefault();
  const sx = e.clientX, sy = e.clientY;
  const move = (m) => { o.wm.setSize(id, { w: start.w + (m.clientX - sx), h: start.h - (m.clientY - sy) }, true); };
  const up = () => {
    o.host.removeEventListener('pointermove', move);
    o.host.removeEventListener('pointerup', up);
    o.host.removeEventListener('pointercancel', up);
    const now = o.wm.sizeOf(id);
    if (now && (now.w !== start.w || now.h !== start.h)) o.store.write(id, now);
  };
  o.host.addEventListener('pointermove', move);
  o.host.addEventListener('pointerup', up);
  o.host.addEventListener('pointercancel', up);
  return true;
}

/** The box after `edge` ('n', 'se', ...) of box `b` {x, y, w, h} moved by dx, dy: the edges not held stay where they are, it never goes under
    `min` {w, h} nor past the World `wd` {width, height}. Pure. */
export function edgeBox(b, edge, dx, dy, min, wd) {
  let l = b.x, t0 = b.y, r = b.x + b.w, d = b.y + b.h;
  if (edge.includes('e')) r = Math.max(l + min.w, Math.min(wd.width, r + dx));
  if (edge.includes('w')) l = Math.min(r - min.w, Math.max(0, l + dx));
  if (edge.includes('s')) d = Math.max(t0 + min.h, Math.min(wd.height, d + dy));
  if (edge.includes('n')) t0 = Math.min(d - min.h, Math.max(0, t0 + dy));
  return { x: l, y: t0, w: r - l, h: d - t0 };
}

const BAR_GAP = 6;
/** Box `to` {x, y, w, h}, grown from `from` by an edge, held off the action bar `bar` {x, y, w, h}, whose presses it would take (hunting review
    2026-12-23, H111: a wide Chat lay over Supplies): beside the bar it stops at its side, over the bar at its top. A window the player had put over it
    grows as they like. Pure. */
export function offBar(from, to, bar, min) {
  const meets = (b) => b.x < bar.x + bar.w && bar.x < b.x + b.w && b.y < bar.y + bar.h && bar.y < b.y + b.h;
  if (!bar || meets(from) || !meets(to)) return to;
  if (from.y + from.h <= bar.y) return { ...to, h: Math.max(min.h, bar.y - BAR_GAP - to.y) };
  if (from.x + from.w <= bar.x) return { ...to, w: Math.max(min.w, bar.x - BAR_GAP - to.x) };
  const r = to.x + to.w, x = Math.min(r - min.w, bar.x + bar.w + BAR_GAP);
  return { ...to, x, w: r - x };
}

/* A press on an edge or a corner (?ui=iron: Chat): the box follows the pointer, kept once on release, as the corner grip's size is. */
function pressEdge(e, o, id, edge) {
  const win = e.target.closest('.hs-win'), wb = o.shell.getBoundingClientRect(), q = win.getBoundingClientRect();
  const from = { x: q.left - wb.left, y: q.top - wb.top, w: q.width, h: q.height }, min = o.wm.minOf(id);
  const hb = win.ownerDocument.querySelector('.hi-bar'), b = hb && hb.offsetHeight ? hb.getBoundingClientRect() : null, bar = b && { x: b.left - wb.left, y: b.top - wb.top, w: b.width, h: b.height };
  e.preventDefault();
  let took = null;
  win.classList.add('is-sizing');
  const move = (m) => { took = o.wm.setBox(id, offBar(from, edgeBox(from, edge, m.clientX - e.clientX, m.clientY - e.clientY, min, wb), bar, min)) || took; };
  const up = () => {
    for (const [on, fn] of [['pointermove', move], ['pointerup', up], ['pointercancel', up]]) o.host.removeEventListener(on, fn);
    win.classList.remove('is-sizing');
    if (took) o.store.write(id, { w: took.w, h: took.h });
  };
  for (const [on, fn] of [['pointermove', move], ['pointerup', up], ['pointercancel', up]]) o.host.addEventListener(on, fn);
  return true;
}
