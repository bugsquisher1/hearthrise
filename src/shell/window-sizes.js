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

/** The residue adapter for ONE character: { read(id) -> {w, h}|null, write(id, {w, h}) }. */
export function sizeStore(character) {
  const all = () => { const r = character && character.record; const v = r && r.residue && r.residue.winSize; return v && typeof v === 'object' ? v : {}; };
  return {
    read(id) { const s = all()[id]; return Array.isArray(s) && s.length === 2 ? { w: s[0], h: s[1] } : null; },
    write(id, size) {
      if (!character || !size) return;
      character.setResidue('winSize', Object.assign({}, all(), { [id]: [Math.round(size.w), Math.round(size.h)] }));
    },
  };
}

/** The residue adapter for the places, over every open hero: the newest one held counts.
    { read(id) -> {x, y}|null, write(id, {x, y}|null) (null forgets it) }. Stamped by the server's clock. */
export function placeStore(heroes) {
  const held = (cs) => { const p = cs && cs.record && cs.record.residue && cs.record.residue.winPlace; return p && Number.isSafeInteger(p.at) && p.to ? p : { at: 0, to: {} }; };
  const newest = () => heroes().map(held).reduce((a, b) => (b.at > a.at ? b : a), { at: 0, to: {} });
  return {
    read(id) { const p = newest().to[id]; return Array.isArray(p) && p.length === 2 ? { x: p[0], y: p[1] } : null; },
    write(id, at) {
      const was = newest(), to = Object.assign({}, was.to), t0 = serverNowOf(heroes()[0]);
      if (!at && !to[id]) return;
      if (at) to[id] = [Math.round(at.x), Math.round(at.y)]; else delete to[id];
      const pick = { at: Math.max(Number.isFinite(t0) ? Math.floor(t0) : 0, was.at + 1), to };
      for (const cs of heroes()) if (cs && typeof cs.setResidue === 'function') cs.setResidue('winPlace', pick);
    },
  };
}

/* THE GRIPS (Tyler 2026-12-20: "not being able to resize the window is crazy": the one 16 px corner outside the frame went unseen). A home
   window stands on the bottom-left, so its free edges are the top and the right: each is a grip along its whole length, and the top-right
   corner is a marked grip that takes both. */
const GRIPS = Object.freeze([['xy', 'is-corner'], ['y', 'is-top'], ['x', 'is-right']]);

/** The grips' markup for a resizable row (inside its frame): the top edge, the right edge, the marked corner. */
export function gripHtml(row) {
  if (!row.resizable) return '';
  const label = t('shell.resize', { label: esc(row.label) }), tip = t('shell.drag_to_resize');
  return GRIPS.map(([axis, at]) => '<span class="hs-grip ' + at + '" data-hs-grip="' + esc(row.id) + '" data-hs-grip-axis="' + axis + '"'
    + (axis === 'xy' ? ' role="separator" aria-label="' + label + '" title="' + tip + '"' : ' aria-hidden="true"') + '></span>').join('');
}

/**
 * A press on a grip: follow the pointer, resize live, save once on release. Returns true when it was a grip.
 * @param {PointerEvent} e
 * @param {{wm: object, store: {write(id:string, s:object):void}, host: Window}} o
 */
export function pressGrip(e, o) {
  const grip = e.target && e.target.closest ? e.target.closest('[data-hs-grip]') : null;
  if (!grip || e.button !== 0) return false;
  const id = grip.getAttribute('data-hs-grip');
  const start = o.wm.sizeOf(id);
  if (!start || !start.h) return false;
  e.preventDefault();
  const sx = e.clientX, sy = e.clientY, axis = grip.getAttribute('data-hs-grip-axis') || 'xy';
  const move = (m) => {
    o.wm.setSize(id, { w: axis === 'y' ? start.w : start.w + (m.clientX - sx), h: axis === 'x' ? start.h : start.h - (m.clientY - sy) }, true);
  };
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
