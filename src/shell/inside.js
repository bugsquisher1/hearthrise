// ════════════════════════════════════════════════════════════════════════
// src/shell/inside.js — THE WINDOWS A COMPUTER OPENS FROM INSIDE ANOTHER (owner 2027-01-01: "anything we can do to simplify").
//
// The Places menu named twelve doors, three of them one building. A row with `inside` (src/data/shell-windows.js) has no line of its own on a computer
// while the window named there is on the row: Havora's Tavern and Town Projects stand in the Great Hearth, the Burning Tower and the Arena in Hunts,
// the Training Yard in Work. A phone keeps its own list. Display only: every door, key and tap that opened the window still does.
//   hostIn(doc, id)        the window that holds `id`'s door on this screen, or null
//   withoutInside(doc, rows)   the rows with a line of their own
//   hallOf(doc, row)       the row whose name a window wears: one that is a page of its host is the same place under the same name
//   openReady(ctx, o)      Hunt Preparation from anywhere: over the map in Hunts on a computer, its own window on a phone. `o`: { slot: another hero shown
//                          first, part: 'reserve' for the Gold Reserve's box }
//   DOOR                   where that door stands, for the coach's ring
// ════════════════════════════════════════════════════════════════════════
import { SHELL_WINDOWS } from '../data/shell-windows.js';
import { uiIron } from '../render/ui-skin.js';
import { phoneLook } from '../render/phone-look.js';

const INSIDE = Object.freeze(Object.fromEntries(SHELL_WINDOWS.flatMap((r) => ('inside' in r ? [[r.id, r.inside]] : []))));
/** The press inside the host that opens it. */
export const DOOR = Object.freeze({
  havora: '[data-hs-win="hearth"] .ti-flag[data-tab="round"]', tower: '[data-hs-win="hunts"] .hi-tower[data-door="tower"]',
  arena: '[data-hs-win="hunts"] .hi-tower[data-door="arena"]', training: '[data-hs-win="skills-trade"] .wk-yard',
});

/** Is this the new interface on a computer? */
export const deskIron = (doc) => uiIron(doc) && !phoneLook(doc);
export const hostIn = (doc, id) => (INSIDE[id] && deskIron(doc) ? INSIDE[id] : null);

/** @type {(doc: Document, row: any) => any} */
export const hallOf = (doc, row) => { const host = hostIn(doc, row.id); return host && (row.pageOf || []).includes(host) ? SHELL_WINDOWS.find((r) => r.id === host) : row; };

export function withoutInside(doc, rows) {
  const ids = new Set(rows.map((r) => r.id));
  return rows.filter((r) => !ids.has(hostIn(doc, r.id)));
}

export function openReady(ctx, { slot = null, part = 'prep' } = {}) {
  const desk = deskIron(ctx.doc);
  if (slot !== null) ctx.goTo?.(slot, desk ? 'hunts' : 'hunt-ready', desk ? part : null);
  else if (desk) ctx.wm.openTab('hunts', part);
  else ctx.wm.open('hunt-ready');
}
