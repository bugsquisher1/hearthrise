// ════════════════════════════════════════════════════════════════════════
// src/shell/next-up.js — WHAT A PLAYER BACK IN TOWN IS SHOWN FIRST, AT MOST THREE LINES (owner 2027-01-01: "the game is too busy").
//
// A "!" or a number stood on six icons at once and none said which to press. On a computer in town one short card says it, in this order
// (widgets/iron-tasks.js draws it in the Tasks list's place while the list is shut); the icons at the bottom carry no mark, and the Tasks list keeps
// the whole of it. A phone keeps its marks.
//
//   NEXT_MAX          the most lines the card has
//   nextStands(ctx)   does the card stand on this screen now: a computer, in town, First Steps done, no tip up, and the player has not hidden the widget
//   nextUp(rows)      of every row there is, the ones it shows. Pure
//   dockMarks(doc, marks)   the marks the icons at the bottom keep: a computer's only what another player asks (a friend request, a trade offer)
//   quietTitle(line)  a title earned, said in Chat alone on a computer: no pop-up and no number on the hero's tab
// Display only: the rows are the Tasks list's own, with its presses.
// ════════════════════════════════════════════════════════════════════════
import { deskIron } from './inside.js';
import { TAKEN } from './ready-marks.js';
import { huntOf } from '../session/hunt-sections.js';
import { laterParts } from '../session/quest-sections.js';

export const NEXT_MAX = 3;
/* What makes the heroes stronger first, then what is owed, then where to hunt, then what can wait. A title or an outfit piece is never here. */
const ORDER = Object.freeze(['ready-talents', 'ready-ultimate', 'quest', 'ready-daily', 'ready-boss', 'ready-clan', 'recruit', 'equip', 'choose', 'ground', 'ready-keys', 'ready-crops']);
const rankOf = (id) => ORDER.indexOf(id.startsWith('quest-') ? 'quest' : id);

/** @template {{ id: string }} R @type {(rows: R[]) => R[]} */
export const nextUp = (rows) => rows.filter((r) => rankOf(r.id) >= 0).sort((a, b) => rankOf(a.id) - rankOf(b.id)).slice(0, NEXT_MAX);

export function nextStands(ctx) {
  const h = huntOf(ctx.character);
  return deskIron(ctx.doc) && !(h && !h.ended) && ctx.hud.isShown('tally') && !laterParts(ctx.peers()).includes('tools')
    && !ctx.doc.querySelector('.hs-launchers > .hs-pointer:not(.is-min)');
}

const taken = new Set(TAKEN);
export const dockMarks = (doc, marks) => (deskIron(doc) ? marks.filter((m) => !taken.has(m.id) && m.id !== 'quests') : marks);
export const quietTitle = (line, doc = globalThis.document) => (line && deskIron(doc) ? { ...line, log: true } : line);
